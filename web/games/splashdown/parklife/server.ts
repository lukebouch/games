// The server's side of things to do in the park: which are set out, and what people and robots do at them.
import { shuffle } from '../../../kit/math.ts';
import { FIRE, GADGET, JUMP, USE } from '../fight/messages.ts';
import type { Host, Part } from '../parts.ts';
import { Idlers } from './idlers.ts';
import { Pastimes } from './pastimes.ts';
import { HOLD, ROOM, SHARE, standsOf, type Stand } from './stand.ts';

export type Told = {
  /** Which of standsOf are set out this match. */
  park: number[];
  /**
   * Who is at one, USE numbers each: their id, which of standsOf, what they are doing, the tick they began, and which
   * of CATCHES it is, if any.
   */
  using: number[];
  /** Fires that are lit, two numbers each: which, and the tick it caught. */
  lit: number[];
  /** Jugs that have been drunk from, two numbers each: which, and how many cups are left. */
  jugs: number[];
  /** Whose next hit will slide off them, after a soak, and who has had lemonade. */
  clean: number[];
  zippy: number[];
};
export type ToldOne = {
  /** Who their side has spotted from afar, by id. Left out while there is nobody. */
  spotted?: number[];
  /** Seconds left of steady hands, of paint sliding off, and of lemonade. Each is left out when there is none. */
  steady?: number;
  clean?: number;
  zip?: number;
  /** Which rods brought them up a bottle with a map in it. */
  charts?: number[];
};
/** Whatever else has been put about the island for this match, and how much room it takes. */
type Other = { x: number; z: number; room: number };

/** Deals which of them are set out this match, clear of whatever else is there: a share of each kind. */
function setOut(stands: readonly (Stand | null)[], others: readonly Other[], rnd: () => number): number[] {
  const out = new Set<number>();
  for (const kind of new Set(stands.flatMap(s => s?.kind ?? []))) {
    const clear = stands.flatMap((s, i) =>
      s?.kind === kind && others.every(o => Math.hypot(o.x - s.x, o.z - s.z) > o.room + ROOM[kind]) ? [i] : [],
    );
    for (const i of shuffle(clear, rnd).slice(0, Math.ceil(clear.length * SHARE[kind]))) out.add(i);
  }
  return [...out].sort((a, b) => a - b);
}

export const parklife = (host: Host, others: readonly Other[] = []): Part => {
  const stands = standsOf(host.world);
  const park = setOut(stands, others, host.rnd);
  const pastimes = new Pastimes(host, stands, park);
  const idlers = new Idlers(host, pastimes);
  const { using, lit, jugs, charts, perks, spotting } = pastimes;
  return {
    is: 'camp',
    press: p => pastimes.press(p),
    reach: p => (using.has(p.id) ? p.body : (stands[pastimes.handy(p)] ?? null)),
    moved(p, { b: buttons }) {
      const u = using.get(p.id);
      // Whoever holds up a fish has a hand free.
      const ends = FIRE | USE | JUMP | (u?.what === HOLD ? 0 : GADGET);
      if (u && buttons & ends) pastimes.stop(p.id);
      if (perks.steady.has(p.id)) p.body.calm = true;
      else delete p.body.calm;
    },
    tick: () => pastimes.tick(),
    spared: p => perks.clean.delete(p.id),
    quest: p => idlers.quest(p),
    steps: p => idlers.steps(p),
    floored(p) {
      pastimes.stop(p.id);
      idlers.forget(p.id);
    },
    out(p) {
      pastimes.forget(p);
      idlers.forget(p.id);
    },
    view: () => ({
      park,
      using: [...using].flatMap(([id, u]) => [id, u.n, u.what, u.at, u.fish]),
      lit: [...lit].flat(),
      jugs: [...jugs].flat(),
      clean: [...perks.clean.keys()],
      zippy: [...perks.zip.keys()],
    }),
    own(id) {
      const p = host.find(id);
      if (!p) return {};
      const told: ToldOne = {};
      const spotted = spotting.by(p);
      const steady = perks.left(perks.steady, id);
      const clean = perks.left(perks.clean, id);
      const zip = perks.left(perks.zip, id);
      const maps = charts.get(id);
      if (spotted) told.spotted = spotted;
      if (steady !== undefined) told.steady = steady;
      if (clean !== undefined) told.clean = clean;
      if (zip !== undefined) told.zip = zip;
      if (maps) told.charts = maps;
      return told;
    },
  };
};
