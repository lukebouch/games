// Everything that happens in a match, written down as it goes, to work out afterwards how it went and above all how
// robots played.
import { BOX, FIXED, FLOOR, type GameEvent, type Life, type Vec } from './rules.ts';
import { r1, r2, type Journal } from '../../kit/match/journal.ts';
import { Latest, comings, journalOf, who } from '../../kit/match/diary.ts';
import { isRobot } from '../../kit/robots.ts';
import { TICK } from '../../shared/protocol.ts';
import type { BoomMatch } from './match.ts';
import type { Crew } from './robot.ts';

type Player = BoomMatch['players']['list'][number];

/** Ticks between lines of where everyone is. */
const EVERY = Math.round(0.5 / TICK);

const LEGEND = {
  about:
    'One Boom Party match. The map is a grid of squares. Positions are in squares, [x, y], from the top ' +
    "left corner, x going right and y going down, so a square's middle is at its column and row plus 0.5. " +
    'A square on its own is [column, row]. Angles are radians: 0 points right, and they grow toward down. ' +
    'Times are seconds. Robots have negative ids.',
  match:
    "This line: the settings in effect, the map's size and its squares at the start (one string a row: . " +
    'floor, b brick, S steel), and who played, where each started.',
  go: 'The countdown is over and play starts.',
  at:
    'Every half second of play: everyone, the bombs down and the bricks left. life: alive, dying (just ' +
    'hit), ghost (out, riding the rim and lobbing bombs) or spectator (out for good). lives counts the ' +
    'one they are on. shield is seconds of it left; reload is seconds until the turret can fire; cooldown ' +
    "is a ghost's seconds until it can lob. Bombs: whose, where, seconds of fuse left, and ghost for a " +
    'lobbed one.',
  mind:
    'A robot changed what it is about. doing: flee (to a square no blast will reach), cornered (nowhere ' +
    'is safe, so it puts it off), idle (nobody left to go after), bomb (dropped a bomb to catch after, ' +
    'the ids of those it means to get), chase (driving toward the nearest foe), roam (off to a spot for a ' +
    "while, so as not to sit by someone it can't bomb), dig (going to where a bomb would open the way to " +
    'a foe), brick (dropped a bomb on bricks in the way), wait (for its bombs to go off, or to be able to ' +
    'drop another), haunt (a ghost riding the rim toward after, to lob at them). to is the square it is ' +
    'heading for; aiming means it has a shot lined up.',
  drop:
    'A bomb put down: whose, on what square, and its reach in squares. ghost: lobbed by a ghost, which ' +
    'breaks no bricks.',
  lob: 'A ghost threw a bomb from the rim, to land on a square.',
  shot: 'A turret fired: whose, from where, and at what angle.',
  boom: 'A bomb went off: whose, where, how many squares it burned and how many bricks it broke.',
  out:
    "Someone was hit: by whom (themselves if by is on), with a bomb's blast or a shot, where, and how " +
    'many lives they have left. What each robot of the two was about just then.',
  life: 'Someone came back (alive, with a shield), turned into a ghost, or was out for good (spectator).',
  over:
    'Play stopped. A team victory gives winningTeam, an individual victory gives a nonzero winner. Otherwise they drew. ' +
    'The reason is last (one side or none left) or time.',
  ...comings({ join: 'A person joined, to wait for the next match, or came back.' }),
  end: "The result, and everyone's lives left and kills.",
};

const SQUARE: Record<number, string> = { [FLOOR]: '.', [BOX]: 'b', [FIXED]: 'S' };

export class Diary {
  private j: Journal;
  private m: BoomMatch;
  private robot: (p: Player) => ReturnType<Crew['about']>;
  /** Each player's life as last written down, and each robot's mind. */
  private lives = new Map<number, Life>();
  private minds = new Latest();
  /** Whose each bomb on the map is, by its square, so a blast can be put down to someone. */
  private bombs = new Map<number, number>();
  private playing = false;

  constructor(m: BoomMatch, robot: (p: Player) => ReturnType<Crew['about']>) {
    this.m = m;
    this.robot = robot;
    const s = m.settings;
    const g = m.grid;
    this.j = journalOf(LEGEND, m, {
      settings: { ...s, skill: ['Easy', 'Normal', 'Hard'][s.skill] },
      size: [g.W, g.H],
      map: Array.from({ length: g.H }, (_, y) =>
        m.map
          .slice(y * g.W, (y + 1) * g.W)
          .map(v => SQUARE[v])
          .join(''),
      ),
      players: m.players.list.map(p => ({ ...this.who(p), ...(p.life === 'alive' && { at: this.at(p) }) })),
    });
    for (const p of m.players.list) this.lives.set(p.id, p.life);
  }

  text() {
    return this.j.text();
  }
  page(from?: number) {
    return this.j.page(from);
  }

  private who(p: Player) {
    return { ...who(p.id, this.m.players.name(p.id)), ...(p.team && { team: p.team }) };
  }
  private at(p: Vec) {
    return [r1(p.x), r1(p.y)];
  }
  private square(c: number) {
    return [c % this.m.grid.W, Math.floor(c / this.m.grid.W)];
  }
  private mind(p: Player | undefined) {
    const a = p && isRobot(p.id) && this.robot(p);
    return a ? { ...a, ...(a.to !== undefined && { to: this.square(a.to) }) } : undefined;
  }

  /** Something the match told everyone. Bounces are left out. */
  event(e: GameEvent) {
    const m = this.m;
    switch (e.e) {
      case 'drop': {
        const b = m.bombs.findLast(b => b.cell === e.cell);
        if (b) this.bombs.set(b.cell, b.owner);
        return this.j.write('drop', {
          by: b?.owner,
          on: this.square(e.cell),
          ...(b && { reach: b.range }),
          ...(b?.ghost && { ghost: true }),
        });
      }
      case 'lob':
        return this.j.write('lob', { by: m.lobs.at(-1)?.owner, to: this.square(e.cell) });
      case 'shot': {
        const p = m.players.find(e.by);
        return this.j.write('shot', { by: e.by, ...(p && { from: this.at(p), aim: r2(p.aim) }) });
      }
      case 'boom': {
        // A blast spreads from its bomb, so the first square it burns is where the bomb was.
        const c = e.cells[0];
        const by = this.bombs.get(c);
        this.bombs.delete(c);
        return this.j.write('boom', { by, at: this.square(c), burned: e.cells.length, bricks: e.boxes.length });
      }
      case 'dead': {
        const on = m.players.find(e.id);
        const by = m.players.find(e.by);
        const onMind = this.mind(on);
        const byMind = e.by !== e.id ? this.mind(by) : undefined;
        if (on) this.lives.set(on.id, on.life);
        return this.j.write('out', {
          by: e.by,
          on: e.id,
          with: e.shot ? 'shot' : 'blast',
          ...(on && { at: this.at(on), lives: on.lives }),
          ...(onMind && { onMind }),
          ...(byMind && { byMind }),
        });
      }
    }
  }

  /** Once a match tick, after everything in it. */
  tick() {
    const m = this.m;
    if (!this.playing && m.phase.is('play')) {
      this.playing = true;
      this.j.write('go');
    }
    if (!this.playing) return;
    for (const p of m.players.list) {
      if (this.lives.get(p.id) !== p.life) {
        this.lives.set(p.id, p.life);
        this.j.write('life', { id: p.id, life: p.life, ...(p.life === 'alive' && { at: this.at(p) }) });
      }
      if (isRobot(p.id) && (p.life === 'alive' || p.life === 'ghost')) this.think(p);
    }
    if (m.phase.is('play') && Math.round(m.time / TICK) % EVERY === 0) this.where();
  }
  private think(p: Player) {
    const a = this.mind(p);
    if (!a || a.doing === 'start') return;
    // Only what it is doing, and to whom: where it is going changes all the time.
    if (!this.minds.changed(p.id, a.doing + a.after)) return;
    this.j.write('mind', { id: p.id, at: this.at(p), ...a });
  }
  private where() {
    const m = this.m;
    this.j.write('at', {
      left: r1(m.phase.left),
      players: m.players.list.map(p => ({
        id: p.id,
        life: p.life,
        ...(p.life !== 'spectator' && { at: this.at(p) }),
        lives: p.lives,
        kills: p.kills,
        ...(p.shield > 0 && { shield: r1(p.shield) }),
        ...(p.reload > 0 && { reload: r1(p.reload) }),
        ...(p.life === 'ghost' && { cooldown: r1(p.cooldown) }),
      })),
      bombs: m.bombs.map(b => ({
        by: b.owner,
        on: this.square(b.cell),
        fuse: r1(b.fuse),
        ...(b.ghost && { ghost: true }),
      })),
      bricks: m.map.filter(v => v === BOX).length,
    });
  }

  /** Play has stopped, and who won. */
  over(winner: number, why: 'last' | 'time') {
    this.where();
    this.j.write('over', { winner, ...(this.m.winningTeam && { winningTeam: this.m.winningTeam }), why });
  }

  /** Someone came, went or came back. */
  note(k: 'join' | 'leave' | 'remove', id: number) {
    const p = this.m.players.find(id);
    if (p && !this.lives.has(id)) this.lives.set(id, p.life);
    this.j.write(k, p ? this.who(p) : { id, name: this.m.players.name(id) });
  }

  end(result: string) {
    const m = this.m;
    this.j.end({
      result,
      winner: m.winner,
      ...(m.winningTeam && { winningTeam: m.winningTeam }),
      players: m.players.list.map(p => ({ ...this.who(p), life: p.life, lives: p.lives, kills: p.kills })),
    });
  }
}
