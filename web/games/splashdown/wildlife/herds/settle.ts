// Finding a herd of each kind somewhere to be as the match starts, and putting it there.
import { BURROW, LODGE, STUMP } from '../dens.ts';
import { beside, cave, gap, ledges, pasture, perches, shores, summit, type Perch } from '../haunts.ts';
import { KINDS, LEADER, MOST, PLAIN, YOUNG, type Home, type Kind, type Life } from '../kinds.ts';
import { tenths } from '../land.ts';
import { CALM, LOOK, PERCH, SLEEP, SOAR, dm, newAt, ticks, type Act } from '../way.ts';
import type { Animal, Herd, Wild } from './wild.ts';

/** What one of them does first, and what is its own from the start. */
type First = { act: Act } & Pick<Partial<Animal>, 'perch' | 'dry' | 'deep'>;
/** Puts `many` of a herd somewhere in its home, or gives null if that is no good to them. */
type Settle = (w: Wild, h: Herd, many: number) => Generator<void, First[] | null>;

const sits = (p: Perch): First => ({
  act: [PERCH, 0, tenths(p.x), tenths(p.z), dm(p.y), Math.round(p.yaw * 100)],
  perch: p,
});

const perch: Settle = function* (w, h, many) {
  h.roosts = yield* perches(w.host.world, w.land, h.home, many * 3, w.rnd);
  return h.roosts.length < many ? null : h.roosts.slice(0, many).map(sits);
};
const soar: Settle = function* ({ land }, { k, home }, many) {
  const [x, z] = home;
  const [wide, high] = k.wheel!;
  const y = summit(land, home) + high;
  yield;
  return Array.from({ length: many }, () => ({
    act: [SOAR, 0, dm(x), dm(z), dm(y), dm(x), dm(z), dm(y), dm(wide)],
  }));
};
const hang: Settle = function* (w, h, many) {
  const c = cave(w.host.world, w.land, h.home, many, w.rnd);
  if (!c) return null;
  yield;
  h.out = c.out;
  h.x = c.roof[0].x;
  h.z = c.roof[0].z;
  return c.roof.map(sits);
};
const crag: Settle = function* ({ land, rnd }, h, many) {
  h.crags = yield* ledges(land, h.k, h.home, rnd);
  if (h.crags.length < 12) return null;
  const first = h.crags[0];
  const near = [...h.crags].sort((a, b) => gap(a, first) - gap(b, first));
  h.x = first.x;
  h.z = first.z;
  return Array.from({ length: many }, (_, i) => {
    const p = near[i * 2];
    return { act: [LOOK, 0, tenths(p.x), tenths(p.z), Math.round(rnd() * 628)] };
  });
};
const shore: Settle = function* (w, h, many) {
  const { k } = h;
  const all = yield* shores(w.land, k, h.home, many, w.rnd);
  if (all.length < many) return null;
  const { dry, deep } = all[0];
  h.x = dry.x;
  h.z = dry.z;
  if (k.name === 'beaver') {
    const f = 0.55;
    h.den = { x: dry.x + (deep.x - dry.x) * f, z: dry.z + (deep.z - dry.z) * f };
    w.dens.push(LODGE, tenths(h.den.x), tenths(h.den.z));
  }
  return all
    .slice(0, many)
    .map(p => ({ act: [k.lies ? SLEEP : CALM, 0, tenths(p.dry.x), tenths(p.dry.z)], dry: p.dry, deep: p.deep }));
};
const DIGS: readonly string[] = ['rabbit', 'marmot'];
const ground: Settle = function* (w, h, many) {
  const { k } = h;
  const { land, rnd } = w;
  const at = pasture(land, k, h.home, many, rnd);
  if (!at) return null;
  yield;
  h.x = at.x;
  h.z = at.z;
  const long = k.size[0];
  const all = Array.from({ length: many }, (_, i) => {
    const p = i ? (beside(land, k.needs, at, 2 + Math.sqrt(many) * long, rnd, long) ?? at) : at;
    // Nothing goes by this number, but without it all that is dealt after it would be another match's.
    rnd();
    return { act: [CALM, 0, tenths(p.x), tenths(p.z)] };
  });
  if (k.life === 'thief' || DIGS.includes(k.name)) {
    const den = beside(land, k.needs, at, 9, rnd, 3) ?? at;
    h.den = den;
    w.dens.push(k.life === 'thief' ? STUMP : BURROW, tenths(den.x), tenths(den.z));
  }
  return all;
};
const SETTLES: Record<Life, Settle> = {
  perch,
  soar,
  cave: hang,
  crag,
  shore,
  graze: ground,
  flock: ground,
  burrow: ground,
  thief: ground,
};

/** Puts a herd somewhere in one of its homes. False if there is no room for it there, or for any more at all. */
function* settle(w: Wild, k: Kind, home: Home): Generator<void, boolean> {
  const [least, most] = k.herd;
  const many = Math.min(MOST - w.all.length, Math.round(w.span(least, most)));
  if (many < least) return false;
  const h: Herd = {
    k,
    home,
    all: [],
    x: home[0],
    z: home[1],
    move: ticks(w.span(8, 40)),
    watched: 0,
    calm: 0,
    den: null,
    out: [],
    roosts: [],
    crags: [],
    hoard: 0,
    tempt: null,
  };
  const firsts = yield* SETTLES[k.life](w, h, many);
  if (!firsts) return false;
  yield;
  const young = k.young ? Math.round(w.span(0, Math.min(k.young, many - 1))) : 0;
  firsts.forEach((first, i) => {
    if (i === 0 && k.led) join(w, h, first, LEADER);
    else join(w, h, first, i >= many - young ? YOUNG : PLAIN);
  });
  w.herds.push(h);
  return true;
}
function join(w: Wild, h: Herd, first: First, look: number) {
  const { k } = h;
  const a: Animal = {
    i: w.all.length,
    k,
    h,
    look,
    was: first.act,
    at: newAt(),
    until: ticks(w.span(2, 14)),
    crowded: 0,
    calm: 0,
    mad: null,
    load: null,
    quest: null,
    under: false,
    ...first,
  };
  w.all.push(a);
  if (k.temper) w.tempers.push(a);
  h.all.push(a);
  w.coat.push([]);
  w.place(a, 0);
}

/** Decides who is about this match. `only` names the only kinds there may be, whatever its luck. */
export function* populate(w: Wild, only?: readonly string[]): Generator<void> {
  const { rnd } = w;
  const about = KINDS.map(k => ({ k: k as Kind, luck: rnd() * 10 })).filter(q =>
    only ? only.includes(q.k.name) : q.luck < q.k.often,
  );
  // Whoever is met first in a match differs, and so does who is left out when it is full.
  about.sort((a, b) => a.luck - b.luck);
  for (const { k } of about) {
    const homes = [...k.homes];
    const herds = 1 + Math.floor(rnd() * k.herds);
    for (let i = 0; i < herds && homes.length; i++) {
      let settled = false;
      while (!settled && homes.length) {
        const [home] = homes.splice(Math.floor(rnd() * homes.length), 1);
        settled = yield* settle(w, k, home);
        yield;
      }
    }
  }
}
