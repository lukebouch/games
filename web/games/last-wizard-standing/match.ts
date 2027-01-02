import './music.ts';
import { Bot, G, Wire, plain, row, selfOf, type Robot } from './engine.ts';
import { FairSim, type Seat } from './fair.ts';
import { read } from './input.ts';
import { CLOSING, GAME, LEVELS, MAPS, OPENING } from './rules.ts';
import type { Ahead, Input, Own, Phase, Settings, View } from './rules.ts';
import { TICK } from '../../shared/protocol.ts';
import type { GameMatch, ServerContext } from '../../kit/game.ts';
import { shuffle } from '../../kit/math.ts';
import type { MatchStats } from '../../shared/server/match.ts';

const { FOLK } = G;
const ROLES = ['wizard', 'wizard', 'wizard', 'warrior', 'hunter', 'assassin'] as const;
const IDLE = { fwd: 0, right: 0, jump: false, primary: false, secondary: false, pitch: 0 };
/** Seconds someone may send nothing before a robot fights for them. */
const ABSENT = 20;
/** The most controls of one person's that wait their turn. */
const WAITING = 30;

/** A map and two peoples, never the same people twice. */
export function deal(settings: Settings): Ahead {
  const map = MAPS[settings.map ? settings.map - 1 : Math.floor(Math.random() * MAPS.length)].id;
  return { map, kinds: G.drawFolk(Math.random) };
}

export class LastWizardMatch implements GameMatch<View, Own, Input> {
  readonly sim: FairSim;
  phase: Phase = 'opening';
  result: string | null = null;
  private readonly ctx: ServerContext<Settings, Ahead>;
  /** By the person's id. */
  private readonly people = new Map<number, Seat>();
  private robots: Robot[];
  private readonly ready = new Set<number>();
  private events: Record<string, unknown>[] = [];
  /** Seconds the phase has gone on. */
  private gone = 0;

  constructor(ctx: ServerContext<Settings, Ahead>) {
    this.ctx = ctx;
    const { map, kinds } = ctx.ahead ?? deal(ctx.settings);
    const names = kinds.map(k => shuffle(FOLK[k].bots));
    const roster = [0, 1].flatMap(team =>
      ROLES.map((role, i) => ({ team: team as 0 | 1, role, name: names[team][i], human: false })),
    );
    this.sim = new FairSim(roster, Math.floor(Math.random() * 1e9), map, kinds);
    this.sim.events.length = 0;
    this.robots = this.sim.players.map(p => this.robot(p.id));
    for (const p of shuffle(ctx.players())) this.seat(p.id);
    for (const p of ctx.players()) if (!p.connected) this.leave(p.id);
    ctx.music.cue('wizards');
  }
  private robot(seat: number) {
    return new Bot(this.sim, seat, LEVELS[this.ctx.settings.robots]);
  }

  // ---- Who is in it. A person takes a robot's place, and a robot takes it back.

  private seat(id: number) {
    const { players } = this.sim;
    const taken = [...this.people.values()];
    const on = (team: number) => taken.filter(s => players[s.seat].team === team).length;
    const side = on(0) === on(1) ? Math.floor(Math.random() * 2) : on(0) < on(1) ? 0 : 1;
    const free = players.filter(p => !taken.some(s => s.seat === p.id));
    const wanted = free.filter(p => p.team === side);
    const [p] = shuffle(wanted.length ? wanted : free);
    if (!p) return;
    const s: Seat = { id, seat: p.id, queue: [], ack: 0, last: 0, credit: 0, quiet: 0, resting: false, silent: 0 };
    this.people.set(id, s);
    p.human = true;
    this.wake(s);
  }
  private wake(s: Seat) {
    const p = this.sim.players[s.seat];
    Object.assign(s, { queue: [], ack: 0, last: 0, credit: 0, quiet: 0, resting: false, silent: 0 });
    this.sim.seats[s.seat] = s;
    this.sim.cmd[s.seat] = { ...IDLE, yaw: p.yaw };
    p.lock = true;
    this.robots = this.robots.filter(r => r.id !== s.seat);
  }
  private rest(s: Seat) {
    if (s.resting) return;
    s.resting = true;
    s.queue = [];
    this.sim.lag[s.seat] = 0;
    this.robots.push(this.robot(s.seat));
  }
  join(id: number) {
    const s = this.people.get(id);
    if (s) this.wake(s);
    else this.seat(id);
    // They see the opening out while it lasts.
    this.ready.delete(id);
  }
  leave(id: number) {
    const s = this.people.get(id);
    if (s) this.rest(s);
  }
  remove(id: number) {
    const s = this.people.get(id);
    if (!s) return;
    this.rest(s);
    this.people.delete(id);
    this.ready.delete(id);
    const { players, seats } = this.sim;
    const p = players[s.seat];
    const used = new Set(players.map(q => q.name));
    p.human = false;
    p.name = FOLK[p.kind].bots.find(n => !used.has(n)) ?? p.name;
    seats[s.seat] = null;
  }
  accepting() {
    return this.phase !== 'over';
  }

  input(id: number, data: Input) {
    const s = this.people.get(id);
    if (!s) return;
    if (data.a === 'ready') {
      this.ready.add(id);
    } else if (data.a === 'role') {
      this.sim.choose(s.seat, data.role);
    } else if (data.a === 'rest') {
      this.ready.add(id);
      this.rest(s);
    } else if (this.phase !== 'opening') this.control(s, data);
  }
  private control(s: Seat, { seq, keys, yaw, pitch, seen }: Input & { a: 'run' }) {
    // One far ahead of the others was never counted up to, and would leave them deaf to the rest.
    if (seq <= s.last || seq > s.last + 1e5) return;
    if (s.resting) this.wake(s);
    s.last = seq;
    s.silent = 0;
    if (s.queue.length > WAITING) s.queue.shift();
    s.queue.push({ ...Wire.unpack(keys, Math.atan2(Math.sin(yaw), Math.cos(yaw)), pitch), seq, seen });
  }

  // ---- Playing it

  tick() {
    this.gone += TICK;
    if (this.phase === 'opening') {
      const here = this.ctx.players().filter(p => p.connected && this.people.has(p.id));
      if (this.gone >= OPENING || (here.length && here.every(p => this.ready.has(p.id)))) this.enter('play');
      return;
    }
    for (const s of this.people.values()) if (!s.resting && ++s.silent * TICK > ABSENT) this.rest(s);
    for (const r of this.robots) r.update(TICK);
    this.sim.step();
    this.events.push(...this.sim.events.splice(0));
    if (this.phase === 'play' && this.sim.over) this.enter('over');
    else if (this.phase === 'over' && this.gone >= CLOSING) {
      this.result = `The ${FOLK[this.sim.kinds[this.sim.winner]].name} win!`;
      this.ctx.music.cue('lobby');
    }
  }
  private enter(phase: Phase) {
    this.phase = phase;
    this.gone = 0;
  }

  // ---- What is sent

  view(): View {
    const { sim } = this;
    const names = new Map(this.ctx.players().map(p => [p.id, p.name]));
    const sitting = new Map([...this.people.values()].map(s => [s.seat, s.id]));
    for (const [seat, id] of sitting) sim.players[seat].name = names.get(id) ?? sim.players[seat].name;
    const events = this.events.map(e => plain(e) as Record<string, unknown>);
    this.events = [];
    return {
      phase: this.phase,
      tick: sim.time60,
      map: sim.world.id,
      kinds: [sim.kinds[0], sim.kinds[1]],
      players: sim.players.map(p => ({ id: sitting.get(p.id) ?? -1 - p.id, seat: p.id })),
      fighters: sim.players.map(p => row(p, Wire.PLAYER)),
      shots: Object.fromEntries(sim.shots.map(s => [s.id, row(s, Wire.SHOT)])),
      souls: Object.fromEntries(sim.souls.map(s => [s.id, row(s, Wire.SOUL)])),
      held: plain(sim.occ),
      carts: sim.carts.map(c => Math.round(c.at * 1000) / 1000),
      events,
      won: sim.over ? [sim.winner, sim.how] : null,
    };
  }
  viewFor(id: number): Own {
    const s = this.people.get(id);
    if (!s) return { ack: 0, seat: -1, queued: 0, self: null };
    return { ack: s.ack, seat: s.seat, queued: s.queue.length, self: selfOf(this.sim.players[s.seat]) };
  }
  monitor(): MatchStats {
    const { sim } = this;
    return {
      facts: {
        Map: MAPS.find(m => m.id === sim.world.id)!.name,
        Teams: sim.kinds.map(k => FOLK[k].name).join(' and '),
        Phase: this.phase,
      },
      players: [...this.people.values()].map(s => {
        const p = sim.players[s.seat];
        return {
          id: s.id,
          name: p.name,
          stats: { Role: p.role, Kills: p.kills, Wizards: p.wizardKills, Deaths: p.deaths },
        };
      }),
    };
  }
}

export const lastWizardStanding = GAME.server({
  input: read,
  start: ctx => new LastWizardMatch(ctx),
  // A map and the ways through it take a moment to work out the first time.
  prepare(_settings, ahead, spent = 0) {
    const world = ahead && spent < 4 && G.getWorld(ahead.map);
    if (world && !world.nav) Bot.learn(world);
  },
  ahead: { by: ['map'], deal },
});
