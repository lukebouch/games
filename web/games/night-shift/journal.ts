// Everything that happens in a night, written down as it goes, to work out afterwards how it went and above all how the
// night manager guarded.
import { isRobot } from '../../kit/robots.ts';
import { COOP, PRACTICE, JAM, guardSpeed, lootName, type GameEvent } from './rules.ts';
import type { NightManager } from './robot.ts';
import type { NightMatch } from './match.ts';
import { TICK } from '../../shared/protocol.ts';
import { r1, r2, type Journal as Lines } from '../../kit/match/journal.ts';
import { comings, journalOf, xy as at } from '../../kit/match/diary.ts';

/** Ticks between lines of where everyone is, and between looks at whether the night manager has changed its mind. */
const EVERY = Math.round(0.5 / TICK);
const MIND = 6;

const LEGEND = {
  about:
    'One night of Night Shift: one guard, everyone else a raccoon. Positions are squares of the floor ' +
    'plan, [x, y], x across and y down from its top left corner. aim is radians: 0 faces +x, and it grows ' +
    'turning toward +y. Plinths, cases (exhibits), exits and galleries are numbered from 0 in the order ' +
    'the match line lists them. Guard id 0 is the night manager, a robot; so is a guard with robot true.',
  match:
    'This line: the museum and its layout, the settings, the loot to win (target), who guards and who are ' +
    'raccoons. statues: the plinths holding real statues. bails: free passes out of jail for a lone ' +
    'raccoon. managerSpeed: squares per second in co-op.',
  at:
    'Every half second of play: left (seconds), the guard and every raccoon, delivered so far, cases ' +
    'still full, decoys standing (plinths), jammed exits (seconds till each opens) and the gallery whose ' +
    'alarm is ringing. Guard: stun (seconds), lit (the gallery whose lights are on), lights (seconds till ' +
    'they can be used again), away (seconds the guard has been disconnected), robot (the night manager ' +
    'has it). Raccoon: jailed, plinth (posing on it), carry (the case whose exhibit it has), work (steal ' +
    "or rescue, and seconds held), safe (seconds it can't be grabbed), decoys left.",
  mind:
    'The night manager changed what it is about, looked at ten times a second. doing: chase (a raccoon it ' +
    'can see; about is its id), check (a statue on a plinth it had seen empty; about is the plinth), ' +
    'search (heading where it last saw a raccoon or suspect), alarm (heading for a gallery whose alarm ' +
    'went; about is the gallery), patrol (a gallery picked at random; about is the gallery). goal: where ' +
    "it is walking. stunned: it grabbed real art and can't move.",
  manager:
    'The night manager took over guarding (on), from a guard who left or in solo practice, or handed back (off).',
  grab: 'The guard grabbed, from at, facing aim, toward to.',
  caught: 'The guard caught a raccoon: posed (it was pretending to be a statue) or running. from: where the guard was.',
  fooled: 'The guard grabbed a statue with nobody in it and is stunned: a real one, or a decoy (which is gone now).',
  lights: "The guard put a gallery's lights on.",
  collapse: 'The dinosaur fell apart, leaving the carrier with the skull.',
  stole: "A raccoon took a case's exhibit, named loot.",
  delivered: 'A raccoon got an exhibit out of an exit, which jams.',
  alarm: "A case's alarm went off in a gallery, a little after the theft.",
  ledger: 'The guard heard how many exhibits are gone, a little after they went.',
  pose: 'A raccoon got up on a plinth to pretend to be a statue.',
  hop: 'A raccoon got down off a plinth, leaving a decoy statue behind or not.',
  freed: 'A raccoon opened the jail door, freeing these.',
  rattle: 'A jailed raccoon rattled the bars.',
  bail: 'A lone raccoon caught was let out on its free pass.',
  won:
    'The night was decided: the guard or the thieves, and why (loot: enough got out; jailed: every ' +
    'raccoon caught; dawn: time ran out).',
  ...comings({ join: 'A person joined or came back, as guard, raccoon or (arriving late) spectator.' }),
  end:
    "The result: who won, loot out of the target, and everyone's totals. Guard: caught, fooled (statues " +
    'grabbed). Raccoon: stole (exhibits got out), caught, freed (raccoons let out), nerves (seconds ' +
    "posing in the guard's light), decoys left.",
};

/** What the match keeps to itself: the night manager, if it has the museum, and the ringing alarm. */
type Peek = () => { bot: NightManager | null; alarm: number };

export class Journal {
  private lines: Lines;
  private m: NightMatch;
  private peek: Peek;
  /** Who is posing on each plinth, since getting down doesn't say. */
  private posers = new Map<number, number>();
  /** What the night manager was last written down as about. */
  private mind = '';
  private guardName: string;
  private formerGuard?: { id: number; name: string; through: number };

  constructor(m: NightMatch, peek: Peek) {
    this.m = m;
    this.peek = peek;
    const s = m.settings;
    const mu = m.museum;
    const g = m.guard;
    this.guardName = g.id ? m.seats.name(g.id) : 'The night manager';
    this.lines = journalOf(LEGEND, m, {
      museum: mu.name,
      minutes: r2(s.time / 60),
      target: m.target,
      beam: s.beam,
      ...(s.guard === COOP && { managerSpeed: guardSpeed(s) }),
      lights: !!s.lights,
      decoys: s.decoys,
      rescue: !!s.rescue,
      guardBy: s.guard === PRACTICE ? 'practice' : s.guard === COOP ? 'manager' : s.guard ? 'random' : 'turns',
      bails: m.bails,
      size: [mu.W, mu.H],
      galleries: mu.galleries.map(([name, x, y, w, h]) => ({ name, from: [x, y], to: [x + w, y + h] })),
      plinths: mu.plinths.map(at),
      statues: m.statues.flatMap((s, i) => (s >= 0 ? [i] : [])),
      cases: mu.cases.map(at),
      exits: mu.exits.map(at),
      door: at(mu.door),
      jail: at(mu.cell),
      post: at(mu.post),
      guard: { id: g.id, name: this.guardName, ...(!g.id && { robot: true }) },
      raccoons: m.thieves.map(t => ({
        id: t.id,
        name: m.seats.name(t.id),
        at: at(t),
        ...(isRobot(t.id) && { robot: true }),
      })),
    });
  }

  private write(k: string, o: object = {}) {
    this.lines.write(k, o);
  }
  private loot(i: number) {
    return lootName(this.m.museum, this.m.lootOffset, i);
  }

  /** Something the match told anyone. */
  event(e: GameEvent) {
    const m = this.m;
    const g = m.guard;
    switch (e.e) {
      case 'grab':
        return this.write('grab', { at: at(g), aim: r2(g.aim), to: [r1(e.x), r1(e.y)] });
      case 'caught':
        return this.write('caught', { id: e.id, posed: e.posed, from: at(g) });
      case 'fooled':
        this.posers.delete(e.plinth);
        return this.write('fooled', { plinth: e.plinth, decoy: e.decoy });
      case 'lights':
      case 'alarm':
        return this.write(e.e, { gallery: e.gallery, name: m.museum.galleries[e.gallery]?.[0] });
      case 'collapse':
        return this.write('collapse', { id: e.id });
      case 'stole':
        return this.write('stole', { swap: e.swap, id: e.id, case: e.loot, loot: this.loot(e.loot) });
      case 'delivered':
        return this.write('delivered', {
          id: e.id,
          helper: e.helper,
          case: e.loot,
          loot: this.loot(e.loot),
          exit: m.jams.indexOf(JAM),
          total: m.delivered,
        });
      case 'ledger':
        return this.write('ledger', { total: e.total });
      case 'pose': {
        const id = m.thieves.find(t => t.plinth === e.plinth)?.id;
        if (id) this.posers.set(e.plinth, id);
        return this.write('pose', { id, plinth: e.plinth });
      }
      case 'hop': {
        const id = this.posers.get(e.plinth);
        this.posers.delete(e.plinth);
        return this.write('hop', { id, plinth: e.plinth, decoy: e.decoy });
      }
      case 'freed':
        return this.write('freed', { by: e.by, ids: e.ids });
      case 'rattle':
      case 'bail':
        return this.write(e.e, { id: e.id });
      case 'manager':
        this.mind = '';
        return this.write('manager', { on: e.on });
    }
  }

  /** Once a match tick, after everything in it. */
  tick() {
    const m = this.m;
    if (!m.phase.is('play')) return;
    const ticks = Math.round(m.time / TICK);
    if (ticks % MIND === 0) this.thinks();
    if (ticks % EVERY === 0) this.where();
  }
  private thinks() {
    const bot = this.peek().bot;
    if (!bot) return;
    const { goal, ...mind } = bot.facts();
    const key = JSON.stringify(mind);
    if (key === this.mind) return;
    this.mind = key;
    this.write('mind', { ...mind, ...(goal && { goal }) });
  }
  private where() {
    const m = this.m;
    const g = m.guard;
    const { bot, alarm } = this.peek();
    this.write('at', {
      left: r1(m.phase.left),
      delivered: m.delivered,
      full: m.cases.filter(Boolean).length,
      guard: {
        at: at(g),
        aim: r2(g.aim),
        ...(g.stun && { stun: r1(g.stun) }),
        ...(g.lit >= 0 && { lit: g.lit }),
        ...(g.lightsIn && { lights: r1(g.lightsIn) }),
        ...(g.away && { away: r1(g.away) }),
        ...(bot && { robot: true }),
      },
      raccoons: m.thieves.map(t => ({
        id: t.id,
        ...(t.jailed ? { jailed: true } : { at: at(t) }),
        ...(t.plinth >= 0 && { plinth: t.plinth }),
        ...(t.carry >= 0 && { carry: t.carry }),
        ...(t.goal && { work: [t.goal, r1(t.work)] }),
        ...(t.safe && { safe: r1(t.safe) }),
        decoys: t.decoys,
      })),
      ...(m.decoys.size && { decoys: [...m.decoys.keys()] }),
      ...(m.jams.some(Boolean) && { jams: m.jams.map(Math.ceil) }),
      ...(alarm >= 0 && { alarm }),
    });
  }

  /** Someone came, went or came back. */
  note(k: 'join' | 'leave' | 'remove', id: number) {
    const m = this.m;
    const role = id === m.guard.id ? 'guard' : m.seats.find(id) ? 'raccoon' : 'spectator';
    this.write(k, { id, name: m.seats.name(id), role });
    if (k === 'remove' && role === 'guard')
      this.formerGuard = { id, name: this.guardName, through: this.lines.page(Infinity).total };
  }

  /** The moment the night is decided, which comes a little before its result. */
  won(winner: 'guard' | 'thieves', why: 'loot' | 'jailed' | 'dawn') {
    this.where();
    this.write('won', { winner, why, delivered: this.m.delivered });
  }

  end(result: string) {
    const m = this.m;
    const g = m.guard;
    this.lines.end({
      result,
      winner: m.winner,
      delivered: m.delivered,
      target: m.target,
      guard: {
        id: g.id,
        ...(g.id ? { name: m.seats.name(g.id) } : { robot: true }),
        caught: g.caught,
        fooled: g.fooled,
      },
      raccoons: m.thieves.map(t => ({
        id: t.id,
        name: m.seats.name(t.id),
        stole: t.stole,
        caught: t.caught,
        freed: t.freed,
        nerves: r1(t.nerves),
        decoys: t.decoys,
      })),
    });
  }

  /** All of it, as a file. */
  text() {
    return this.lines.text();
  }
  page(from?: number) {
    const page = this.lines.page(from);
    return this.formerGuard ? { ...page, formerGuard: this.formerGuard } : page;
  }
}
