// Plays a match in a real Room, with nothing left to chance: the same luck, the same clock and the same inputs every
// time.
import crypto from 'node:crypto';
import { syncBuiltinESMExports } from 'node:module';
import { games } from '../../games/server.ts';
import { dice } from '../../kit/testing/match.ts';
import { TICK, seatsFor, type ClientMsg, type ServerMsg, type Settings } from '../../shared/protocol.ts';
import { Room, type Player, type Spectator } from '../../shared/server/room.ts';
import { Headless, type Script } from './client.ts';

/** How seats get filled and who says what. */
export type Plan = {
  game: string;
  /** On top of the game's defaults. */
  settings: Settings;
  /** How many people join before the match starts. */
  people: number;
  /** Their connections drop once it starts, so the game's robots play their seats. They go on being sent everything. */
  away?: boolean;
  /**
   * What each person's browser does, made afresh for each with luck of its own. Fed to the room unless they are away.
   */
  script?: (random: () => number) => Script;
  /** How seats were given to robots, for the results. */
  how: string;
};
export type Run = {
  plan: Plan;
  ticks: number;
  seed?: number;
  /** A spectator watches from the start. */
  spectator?: boolean;
  /** Someone new joins after the last tick, and is played on until their first view. */
  late?: boolean;
  /** Where every string the room sends goes instead of a Headless, for timing. */
  stub?: (s: string) => void;
  /** Inputs to play instead of running scripts, as recorded by an earlier run: by person, by tick. */
  replay?: ClientMsg[][][];
  /** Hears every string sent to each person while counting, by their place in the plan. */
  listen?: (i: number, s: string) => void;
  /** Called around each room.tick(), for timing. */
  timer?: { start(): void; stop(): void };
};
export type Played = {
  people: Headless[];
  spectator: Headless | null;
  late: Headless | null;
  /** The tick the match had a result at, or null if it went on. */
  ended: number | null;
  seats: number;
  /** What each person sent, by tick, to replay. */
  sent: ClientMsg[][][];
};

/** As in main.ts, which answers syncs and says hello outside the Room. Same length as a real build id and token. */
const BUILD = 'b'.repeat(12);
const TOKEN = 't'.repeat(36);
const answer = (m: ClientMsg, clock: number): ServerMsg | null =>
  m.t === 'sync' ? { t: 'sync', at: m.at, clock } : null;

/**
 * Fixes everything a match could leave to chance while `f` runs: Math.random, node:crypto's randomInt (Last Cage Up's
 * mines) and performance.now, which some robots use to share out thinking time. That clock is the match's, so it
 * stands still during a tick: robots that think "for a millisecond" think until their other limit instead.
 */
export function fixed<T>(seed: number, clock: { time: number }, f: () => T): T {
  const roll = dice(seed);
  const random = Math.random;
  const randomInt = crypto.randomInt;
  const now = performance.now;
  Math.random = roll;
  crypto.randomInt = ((a: number, b?: number) =>
    b === undefined ? Math.floor(roll() * a) : a + Math.floor(roll() * (b - a))) as typeof crypto.randomInt;
  syncBuiltinESMExports();
  performance.now = () => clock.time * 1000;
  try {
    return f();
  } finally {
    Math.random = random;
    crypto.randomInt = randomInt;
    performance.now = now;
    syncBuiltinESMExports();
  }
}

export function play(run: Run): Played {
  const { plan, ticks, seed = 1 } = run;
  const clock = { time: 0 };
  return fixed(seed, clock, () => {
    const game = games.find(g => g.info.id === plan.game)!;
    const room = new Room('BYT', games, () => clock.time);
    const players: Player[] = [];
    const people: Headless[] = [];
    const sent: ClientMsg[][][] = [];
    const say = (c: Headless, m: ServerMsg) => c.got(JSON.stringify(m));
    const to = (i: number, s: string) => {
      people[i].got(s);
      if (people[i].counting) run.listen?.(i, s);
    };
    let now = 0;
    let watcher: Spectator | null = null;
    /** What the server does with something a browser says. Inputs are kept, to replay. */
    const heard = (c: Headless, p: Player | null, i: number, m: ClientMsg) => {
      const back = answer(m, clock.time);
      if (back) return run.stub ? run.stub(JSON.stringify(back)) : say(c, back);
      if (m.t === 'resync') {
        const who = p ?? (c === spectator ? watcher : null);
        if (who) room.resync(who);
        return;
      }
      if (m.t !== 'input' || !p || (plan.away && !p.connected)) return;
      room.input(p, m.match, m.data);
      if (i >= 0) (sent[i][now] ??= []).push(m);
    };
    const make = (script: Script | undefined, to: () => Player | null, i = -1) => {
      const c: Headless = new Headless(script, m => heard(c, to(), i, m), game.wire);
      return c;
    };
    for (let i = 0; i < plan.people; i++) {
      const c = make(plan.script?.(dice(seed * 1000 + i)), () => players[i], i);
      const p = room.join(`p${i + 1}`, `token-${i}`, run.stub ?? (s => to(i, s)));
      if (typeof p === 'string') throw new Error(p);
      players.push(p);
      people.push(c);
      sent.push([]);
      if (!run.stub) say(c, { t: 'joined', id: p.id, code: room.code, token: TOKEN, created: i === 0, build: BUILD });
    }
    let spectator: Headless | null = null;
    const host = players[0];
    room.pick(host, plan.game, plan.settings);
    for (const [k, v] of Object.entries(plan.settings)) room.configure(host, k, v);
    room.start(host);
    if (room.phase !== 'match') throw new Error(`${plan.game} did not start`);
    if (plan.away) {
      for (const [i, p] of players.entries()) {
        room.leave(p);
        p.send = run.stub ?? (s => to(i, s));
      }
    }

    if (run.spectator) {
      const s = (spectator = make(undefined, () => null));
      room.watch((watcher = { send: run.stub ?? (m => s.got(m)), close() {} }));
      if (!run.stub) say(s, { t: 'watching', code: room.code, build: BUILD });
    }

    let ended: number | null = null;
    const step = (t: number) => {
      clock.time += TICK;
      now = t;
      for (const [i, c] of people.entries()) {
        if (run.replay) {
          for (const m of run.replay[i][t] ?? []) heard(c, players[i], i, m);
        } else {
          c.tick();
        }
      }
      spectator?.tick();
      if (plan.away) {
        for (const p of players) p.gone = 0;
      }
      run.timer?.start();
      room.tick();
      run.timer?.stop();
      if (ended === null && room.phase === 'ended') ended = t + 1;
    };
    for (let t = 0; t < ticks; t++) step(t);

    for (const c of people) c.counting = false;
    if (spectator) spectator.counting = false;
    let late: Headless | null = null;
    if (run.late) {
      const c = (late = make(undefined, () => p as Player));
      const p = room.join('late', 'token-late', s => c.got(s));
      if (typeof p === 'string') throw new Error(p);
      say(c, { t: 'joined', id: p.id, code: room.code, token: TOKEN, created: false, build: BUILD });
      for (let t = ticks; !c.first && t < ticks + 10; t++) step(t);
    }
    return { people, spectator, late, ended, seats: seatsFor(game.info, room.settings), sent };
  });
}
