import {
  BLINK,
  BOMB_RADIUS,
  FLAME,
  FLOOR,
  GAME,
  LOB_BLAST,
  LOB_CHARGE,
  LOB_FLIGHT,
  LOB_FUSE,
  ROBOTS,
  SHIELD,
  SHOT_ARM,
  SHOT_RADIUS,
  SHOT_RELOAD,
  SHOUT,
  TANK_RADIUS,
  fuseLook,
  inEffect,
  robotsFor,
  wire,
  type BombView,
  type Control,
  type GameEvent,
  type Input,
  type LobView,
  type Own,
  type Phase,
  type PlayerView,
  type Settings,
  type ShotView,
  type Team,
  type View,
} from './rules.ts';
import { deal, winningSide } from './teams.ts';
import { generate } from './generate.ts';
import type { Grid } from './grid.ts';
import { Crew } from './robot.ts';
import { Diary } from './journal.ts';
import { read } from './input.ts';
import { SONGS } from '../../shared/music.ts';
import { TICK } from '../../shared/protocol.ts';
import { mmss } from '../../kit/format.ts';
import type { GameMatch, ServerContext } from '../../kit/game.ts';
import { Events } from '../../kit/match/events.ts';
import { NotTwice, countIn, endMusic, shift } from '../../kit/match/music.ts';
import { Phases } from '../../kit/match/phase.ts';
import { Seats } from '../../kit/match/seats.ts';
import { leaders, outcome } from '../../kit/match/standings.ts';
import { Metered } from '../../kit/net/inbox.ts';
import { isRobot } from '../../kit/robots.ts';
import { round } from '../../kit/math.ts';

type Player = PlayerView & { dying: number; inbox: Metered<Control>; held: boolean; holding: number };
type Bomb = BombView & { owner: number };
type Shot = ShotView & { owner: number; armed: boolean };
type Lob = LobView & { owner: number };
type Flame = { cells: number[]; ttl: number; owner: number };

const DYING = 1.5; // seconds a tank burns before it is back, a ghost or out
const FIRST_LOB = 1; // seconds before a new ghost can lob
const HURRY = 30; // seconds left when the music hurries
const SETTLE = 1; // seconds the last tank has to live on, so tanks that die together draw
const SCORCH = 0.15; // half the size of the part of a tank that fire has to touch

const songs = new NotTwice();

export class BoomMatch implements GameMatch<View, Own, Input> {
  players: Seats<Player>;
  settings: Settings;
  grid: Grid;
  map: number[];
  bombs: Bomb[] = [];
  lobs: Lob[] = [];
  shots: Shot[] = [];
  flames: Flame[] = [];
  phase = new Phases<Phase>('countdown', 3);
  settle = 0;
  time = 0;
  winner = 0;
  winningTeam?: Team;
  private teams?: Map<number, Team>;
  result: string | null = null;
  readonly size: number; // players who started this match, robots included
  private crew: Crew;
  private level = 0; // how intense the battle music is
  private nextId = 1;
  private mapDirty = true;
  private events = new Events<GameEvent>();
  private ctx: ServerContext<Settings>;
  private diary: Diary;

  constructor(ctx: ServerContext<Settings>) {
    this.ctx = ctx;
    this.settings = inEffect(ctx.settings);
    const roster = ctx.players();
    const active = roster.filter(p => p.connected);
    this.players = new Seats(
      ctx,
      (id, color): Player => ({
        id,
        color,
        x: 0,
        y: 0,
        angle: -Math.PI / 2,
        go: 0,
        aim: -Math.PI / 2,
        reload: 0,
        life: 'spectator',
        cooldown: 0,
        charge: 0,
        lives: 0,
        kills: 0,
        shield: 0,
        dying: 0,
        inbox: new Metered(),
        held: false,
        holding: 0,
      }),
      ROBOTS,
    );
    for (const p of roster) this.players.add(p.id, p.color);
    this.players.staff(robotsFor(this.settings, active.length));
    const tanks = [...active, ...this.players.robots];
    const { grid, map, spawns } = generate(tanks.length, this.settings);
    this.grid = grid;
    this.map = map;
    this.size = tanks.length;
    tanks.forEach((p, i) =>
      Object.assign(this.players.find(p.id)!, grid.center(spawns[i]), { life: 'alive', lives: this.settings.lives }),
    );
    if (this.settings.teams && this.size > 1) {
      this.teams = deal(
        active.map(p => p.id),
        this.players.robots.map(p => p.id),
      );
      for (const p of this.players.list) if (this.teams.has(p.id)) p.team = this.teams.get(p.id);
    }
    this.crew = new Crew(this);
    this.diary = new Diary(this, p => this.crew.about(p));
    countIn(ctx, 3, 'battle', { seed: songs.seed(ctx, Math.floor(Math.random() * 2 ** 30), SONGS) });
  }

  join(id: number, color: number) {
    this.mapDirty = true;
    const back = this.players.find(id);
    if (back) {
      this.letGo(back);
      back.inbox.reset();
    } else {
      this.players.newcomer(id, color); // they wait for the next match, but no robot may wear their color
    }
    this.diary.note('join', id);
  }
  leave(id: number) {
    const p = this.players.find(id);
    if (p) {
      this.letGo(p);
      this.diary.note('leave', id);
    }
  }
  remove(id: number) {
    const p = this.players.find(id);
    if (p) {
      this.diary.note('remove', id);
      this.players.drop(p);
    }
  }
  journal() {
    return this.diary.text();
  }
  journalPage(from?: number) {
    return this.diary.page(from);
  }
  monitor() {
    return {
      facts: {
        Phase: this.phase.name,
        'Time left': mmss(this.phase.left),
        'Map size': `${this.grid.W} × ${this.grid.H}`,
        Standing: this.standing().length,
        Bombs: this.bombs.length,
        Robots: this.players.robots.length,
      },
      players: this.players.list.map(p => ({
        id: p.id,
        name: this.players.name(p.id),
        stats: { ...(p.team && { Team: p.team }), Status: p.life, Lives: p.lives, Kills: p.kills },
      })),
    };
  }
  /** Tells everyone, and the journal. */
  private say(e: GameEvent) {
    this.events.must(e);
    this.diary.event(e);
  }
  private letGo(p: Player) {
    p.inbox.drop();
    Object.assign(p, { held: false, holding: 0, charge: 0 });
  }

  input(id: number, { seq, ...k }: Input) {
    if (this.phase.is('play')) this.players.find(id)?.inbox.push(seq, k);
  }

  tick() {
    this.step();
    this.diary.tick();
  }
  private step() {
    const { phase } = this;
    const up = phase.tick();
    this.time += TICK;
    if (phase.is('play')) this.play(TICK);
    else if (!up) return;
    else if (phase.is('countdown')) {
      phase.enter('play', this.settings.time);
    } else {
      const name = this.winningTeam ? 'Team ' + this.winningTeam : this.players.name(this.winner);
      this.result = outcome([name], { none: this.size === 1 ? 'Practice over' : 'Draw!' });
      this.diary.end(this.result);
    }
  }

  /** Raises the stakes on the next bar line without restarting the song. */
  private intensify(level: number) {
    if (level > this.level && shift(this.ctx, level === 2 ? 'hurry' : 'duel', ['battle', 'duel'])) this.level = level;
  }

  private play(dt: number) {
    for (const p of this.players.list) {
      this.wear(p, dt);
      if (p.life === 'dying' && (p.dying -= dt) <= 0 && !this.afterDeath(p)) continue;
      if (!isRobot(p.id)) p.inbox.drain(k => this.apply(p, k));
    }
    // Robots go after people, and all of them see the same board: what they drop is only there for the next tick.
    const orders = this.players.robots.map(p => [p, this.crew.control(p)] as const);
    for (const [p, k] of orders) this.apply(p, k);
    this.landLobs(dt);
    this.burnFuses(dt);
    this.moveShots(dt); // before the blasts, so a bomb that gets shot goes off this tick
    this.blowUp();
    this.burn(dt);
    this.judge(dt);
  }

  private wear(p: Player, dt: number) {
    p.cooldown = Math.max(0, p.cooldown - dt);
    p.reload = Math.max(0, p.reload - dt);
    p.shield = Math.max(0, p.shield - dt);
  }

  /** What becomes of someone who has burned out. Only a new ghost still gets to use what they hold this tick. */
  private afterDeath(p: Player): boolean {
    if (p.lives) {
      this.respawn(p);
      return false;
    }
    if (!this.settings.lobs) {
      p.life = 'spectator';
      return false;
    }
    p.life = 'ghost';
    p.cooldown = FIRST_LOB;
    p.held = true;
    p.holding = 0;
    this.grid.toRim(p);
    return true;
  }

  private landLobs(dt: number) {
    for (const l of this.lobs) {
      if ((l.left -= dt) <= 0) this.place(l.cell, l.owner, l.color, true);
    }
    this.lobs = this.lobs.filter(l => l.left > 0);
  }

  /** Burns fuses down, and makes a bomb a wall for whoever has driven off it. */
  private burnFuses(dt: number) {
    for (const b of this.bombs) {
      b.fuse -= dt;
      b.pass = b.pass.filter(id => {
        const p = this.players.find(id);
        return p?.life === 'alive' && this.grid.overlaps(p, b.cell);
      });
    }
  }

  /** All bombs due this tick see the same map, so order never changes the result. */
  private blowUp() {
    const due = this.bombs.filter(b => b.fuse <= 0);
    this.bombs = this.bombs.filter(b => b.fuse > 0);
    const broken = new Set<number>();
    for (const b of due) {
      const hit = this.grid.blast(this.map, b.cell, b.range);
      const boxes = b.ghost ? [] : hit.boxes;
      boxes.forEach(c => broken.add(c));
      this.flames.push({ cells: hit.cells, ttl: FLAME, owner: b.owner });
      this.say({ e: 'boom', cells: hit.cells, boxes });
      // Any bomb the blast reaches joins this loop, so a whole chain goes off at once.
      due.push(...this.bombs.filter(o => hit.cells.includes(o.cell)));
      this.bombs = this.bombs.filter(o => !hit.cells.includes(o.cell));
    }
    for (const c of broken) {
      this.map[c] = FLOOR;
      this.mapDirty = true;
    }
  }

  private burn(dt: number) {
    for (const f of this.flames) {
      f.ttl -= dt;
      for (const p of this.players.list) {
        if (this.canHit(p, f.owner) && f.cells.some(c => this.grid.overlaps(p, c, SCORCH))) this.kill(p, f.owner);
      }
    }
    this.flames = this.flames.filter(f => f.ttl > 0);
  }

  /** Raises the music when it gets close, and ends the match once it is decided. */
  private judge(dt: number) {
    const { phase } = this;
    const standing = this.standing();
    if (phase.left < HURRY) this.intensify(2);
    else if (standing.length === 2 && this.size > 2) this.intensify(1);
    // A short settle lets simultaneous deaths count as a draw. Solo practice ends only on the last death.
    const last = this.teams
      ? standing.every(p => p.team === standing[0].team)
      : standing.length <= (this.size > 1 ? 1 : 0);
    if (last) this.settle += dt;
    const settled = this.settle > SETTLE;
    if (!settled && phase.left !== 0) return;
    phase.enter('over', 4);
    if (this.teams) {
      this.winningTeam = winningSide(this.players.list);
    } else {
      const w = settled ? standing[0] : this.leader(standing);
      if (w) this.winner = w.id;
    }
    this.diary.over(this.winner, settled ? 'last' : 'time');
    endMusic(this.ctx, this.winner || this.winningTeam ? 'champ' : 'draw');
  }

  /** Everyone still in the match, including those about to come back. */
  private standing() {
    return this.players.list.filter(p => p.life === 'alive' || (p.life === 'dying' && p.lives > 0));
  }
  /** Who wins when time runs out: most lives, then most kills. With one life each, surviving isn't enough. */
  private leader(standing: Player[]) {
    if (this.size === 1 || this.settings.lives === 1) return;
    const best = leaders(
      standing,
      p => p.lives,
      p => p.kills,
    );
    return best.length === 1 ? best[0] : undefined;
  }
  allied(a: number, b: number) {
    return a === b || (!!this.teams?.has(a) && this.teams.get(a) === this.teams.get(b));
  }

  private canHit(p: Player, by: number) {
    return p.life === 'alive' && !p.shield && (this.settings.friendly > 0 || !this.allied(p.id, by));
  }

  private respawn(p: Player) {
    Object.assign(p, this.grid.center(this.wayBackIn()), {
      life: 'alive',
      go: 0,
      shield: SHIELD,
      cooldown: 0,
      reload: 0,
      charge: 0,
      holding: 0,
      held: true,
    });
  }

  /** Where someone comes back: away from everyone, but hard to predict. */
  private wayBackIn(): number {
    const { grid } = this;
    const others = this.players.list.filter(q => q.life === 'alive');
    const cells = this.safeCells();
    // Best of several random spots, like the starts.
    let best = cells[0];
    let bestD = -1;
    for (let k = 0; k < 20; k++) {
      const c = cells[Math.floor(Math.random() * cells.length)];
      const at = grid.center(c);
      const d = Math.min(99, ...others.map(q => Math.hypot(q.x - at.x, q.y - at.y)));
      if (d > bestD) {
        best = c;
        bestD = d;
      }
    }
    return best;
  }

  /** The open squares that meet as many wishes as can be met. */
  private safeCells(): number[] {
    const { grid, map, settings } = this;
    const open = (c: number) => map[c] === FLOOR;
    const taken = new Set([...this.bombs, ...this.lobs].map(b => b.cell));
    const marked = new Set(this.bombs.flatMap(b => grid.blast(map, b.cell, b.range).cells));
    const roomToRun = (c: number) => Math.max(...grid.flood(c, open, settings.blast + 1).values()) > settings.blast;
    // Most important first; one nothing meets is dropped.
    const wishes = [(c: number) => !taken.has(c), roomToRun, (c: number) => !marked.has(c)];
    let cells = [...map.keys()].filter(open);
    for (const ok of wishes) {
      const met = cells.filter(ok);
      if (met.length) cells = met;
    }
    return cells;
  }

  private moveShots(dt: number) {
    this.shots = this.shots.filter(s => {
      const hits = this.grid.moveShot(s, dt, this.map);
      if (hits) this.events.add({ e: 'bounce', cell: this.grid.cellOf(s.x, s.y) });
      if (s.bounces < 0) return false;
      const owner = this.players.find(s.owner);
      if (!owner || Math.hypot(s.x - owner.x, s.y - owner.y) > SHOT_ARM) s.armed = true;
      const hit = this.tankHitBy(s);
      if (hit) {
        this.kill(hit, s.owner, true);
        return false;
      }
      const bomb = this.bombHitBy(s);
      if (bomb) bomb.fuse = 0;
      return !bomb;
    });
  }

  private tankHitBy(s: Shot) {
    return this.players.list.find(
      p =>
        this.canHit(p, s.owner) &&
        (s.armed || p.id !== s.owner) &&
        Math.hypot(p.x - s.x, p.y - s.y) < TANK_RADIUS + SHOT_RADIUS,
    );
  }

  /** Only a shot coming at a bomb sets it off, so a tank on top of one can shoot away from it. */
  private bombHitBy(s: Shot) {
    return this.bombs.find(b => {
      const c = this.grid.center(b.cell);
      const dx = c.x - s.x;
      const dy = c.y - s.y;
      return Math.hypot(dx, dy) < BOMB_RADIUS + SHOT_RADIUS && dx * s.vx + dy * s.vy > 0;
    });
  }

  kill(p: Player, by: number, shot = false) {
    p.lives--;
    const killer = this.allied(by, p.id) ? undefined : this.players.find(by);
    if (killer) killer.kills++;
    p.life = 'dying';
    p.dying = DYING;
    p.holding = 0;
    p.charge = 0;
    p.go = 0;
    this.say({ e: 'dead', id: p.id, by, shot });
  }

  apply(p: Player, i: Control) {
    const pressed = i.a && !p.held;
    if (p.life === 'alive') this.drive(p, i, pressed);
    else if (p.life === 'ghost') this.ride(p, i, pressed);
    p.held = i.a;
  }

  private drive(p: Player, i: Control, pressed: boolean) {
    this.grid.moveTank(p, i, p.id, this.map, this.bombs, this.settings.speed);
    const c = this.grid.cellOf(p.x, p.y);
    if (pressed && this.canDrop(p, c)) this.place(c, p.id, p.color, false);
    p.aim = i.aim ?? p.angle;
    if (this.settings.turrets && i.f && p.reload === 0 && !this.settle) this.shoot(p, c);
  }

  private canDrop(p: Player, cell: number) {
    const taken = this.bombs.some(b => b.cell === cell);
    return !taken && this.bombs.filter(b => b.owner === p.id && !b.ghost).length < this.settings.bombs;
  }

  private shoot(p: Player, cell: number) {
    p.reload = SHOT_RELOAD;
    p.shield = 0;
    const id = this.nextId++;
    this.shots.push({ id, color: p.color, ...this.grid.fire(p, p.aim, this.map), owner: p.id, armed: false });
    this.say({ e: 'shot', cell, by: p.id, id });
  }

  /** A ghost holds the button to charge a lob, and lets go to throw it. */
  private ride(p: Player, i: Control, pressed: boolean) {
    this.grid.moveGhost(p, i);
    const ready = p.cooldown === 0 && !this.settle;
    if (pressed && ready) {
      p.holding = TICK;
    } else if (p.holding) {
      if (i.a) {
        p.holding = Math.min(LOB_CHARGE, p.holding + TICK);
      } else {
        const cell = this.grid.lobTarget(p, p.holding, this.map);
        if (cell >= 0 && ready) this.lob(p, cell);
        p.holding = 0;
      }
    }
    p.charge = p.holding;
  }

  private lob(p: Player, cell: number) {
    const from = { x: p.x, y: p.y };
    this.lobs.push({ id: this.nextId++, color: p.color, from, cell, left: LOB_FLIGHT, owner: p.id });
    this.say({ e: 'lob', cell });
    // Ghosts slow down once it's a duel so they don't decide it.
    p.cooldown = this.settings.lobs * (this.standing().length <= 2 ? 2 : 1);
  }

  place(cell: number, owner: number, color: number, ghost: boolean) {
    this.bombs.push({
      id: this.nextId++,
      color,
      cell,
      owner,
      ...(this.teams && { team: this.teams.get(owner) }),
      ghost,
      fuse: ghost ? LOB_FUSE : this.settings.fuse,
      range: ghost ? LOB_BLAST : this.settings.blast,
      pass: this.players.list.filter(p => p.life === 'alive' && this.grid.overlaps(p, cell)).map(p => p.id),
    });
    this.say({ e: 'drop', cell });
  }

  /**
   * Numbers go to the thousandth (see `near`): below a pixel however big the board is drawn, and below anything a
   * countdown shows. Kept exact: shots, which each screen flies on through walls itself; a lob's time left, which
   * flings it across the map; a ghost's charge, which picks the square its lob is aimed at. Each player's own tank goes
   * exact in `viewFor`, as that is what their screen predicts from. view.test.ts holds all of this.
   */
  view(): View {
    const { settings } = this;
    const full = (b: BombView) => (b.ghost ? LOB_FUSE : settings.fuse);
    const shout = settings.time - SHOUT;
    const view: View = {
      time: Math.round(this.time / TICK) * TICK,
      clock: round(this.ctx.music.now()),
      phase: this.phase.name,
      left: near(this.phase.left, (a, b) => a > shout === b > shout),
      winner: this.winner,
      ...(this.winningTeam && { winningTeam: this.winningTeam }),
      solo: this.size === 1,
      players: this.players.list.map(playerView),
      bombs: this.bombs.map(({ owner, ...b }) => ({
        ...b,
        fuse: near(b.fuse, (x, y) => same(fuseLook(x, full(b)), fuseLook(y, full(b)))),
      })),
      lobs: this.lobs.map(({ owner, ...l }) => ({ ...l, from: { x: round(l.from.x), y: round(l.from.y) } })),
      shots: this.shots.map(({ owner, armed, ...s }) => s),
      events: this.events.take(),
      ...(this.mapDirty ? { map: { w: this.grid.W, h: this.grid.H, cells: this.map } } : {}),
    };
    this.mapDirty = false;
    return view;
  }
  watch() {
    this.mapDirty = true;
  }
  viewFor(id: number): Own {
    const p = this.players.find(id);
    const moving = p?.life === 'alive' || p?.life === 'ghost';
    return {
      ack: p?.inbox.ack ?? 0,
      me: p && moving ? { x: p.x, y: p.y, angle: p.angle, go: p.go, reload: p.reload } : null,
    };
  }
}

/** What everyone sees of a player. */
const playerView = (p: Player): PlayerView => ({
  ...(p.team && { team: p.team }),
  id: p.id,
  color: p.color,
  x: round(p.x),
  y: round(p.y),
  angle: round(p.angle),
  go: round(p.go),
  life: p.life,
  cooldown: near(p.cooldown),
  charge: p.charge,
  aim: round(p.aim),
  reload: near(p.reload),
  lives: p.lives,
  kills: p.kills,
  shield: near(p.shield, (a, b) => a < BLINK === b < BLINK),
});

/**
 * `v` to the thousandth, or the next one up or down when that would take it past a whole number or change what `same`
 * says. So a countdown shown in whole seconds, or tested against 0, changes on the very tick it did.
 */
export function near(v: number, same = (_a: number, _b: number) => true) {
  const k = Math.round(v * 1000);
  for (const c of [k, k + 1, k - 1]) {
    const r = c / 1000;
    if (Math.floor(r) === Math.floor(v) && Math.ceil(r) === Math.ceil(v) && same(r, v)) return r;
  }
  return v;
}
const same = (a: ReturnType<typeof fuseLook>, b: ReturnType<typeof fuseLook>) =>
  a.hot === b.hot && a.spark === b.spark && a.lit === b.lit;

export const boomParty = GAME.server({ input: read, start: ctx => new BoomMatch(ctx), wire });
