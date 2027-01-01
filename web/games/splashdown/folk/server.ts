// The server's side of the people who live on the island: who is about this match, what each is doing about whatever
// goes on round them, and what they would like done.
// Browsers are told only what each is doing (act.ts), never where they have got to.
import type { Post } from '../../../engine/world.ts';
import { KINDS } from '../gear.ts';
import type { Host, Part } from '../parts.ts';
import { dreadOf } from '../tempest/great.ts';
import { onto } from '../tempest/slide.ts';
import { fieldOf, strewn } from '../toys/toy.ts';
import { GONE, dm } from './act.ts';
import { dance, gather, thinks } from './days.ts';
import { drops, errandsGoOn, facing, hands, press, talksTo } from './errands.ts';
import { FAVOURS, SPLAT } from './favours.ts';
import type { Busy } from './homes.ts';
import { Paint } from './paint.ts';
import { settleIn } from './settlers.ts';
import { DONE, NONE, TODO, type Told, type ToldOne } from './told.ts';
import { THINK, Village, type Folk, type Offer } from './village.ts';
import { firstOffers } from './wants.ts';
import { scouts } from './wave.ts';

/** Toys with a tune in them. */
const TUNES = ['bell', 'gong', 'chimes', 'piano', 'jukebox', 'cuckoo'];

export type Residents = Part & { readonly folk: readonly Folk[]; readonly posts: readonly Post[] };
/**
 * Takes a few steps for each of them, to look for somewhere to live. `only` is for a page or a test that wants somebody
 * of its own, in some home of theirs.
 */
export function* folk(
  host: Host,
  sky: readonly [number, number] = [0, 0],
  room: readonly Busy[] = [],
  only?: readonly number[],
): Generator<void, Residents> {
  const village = new Village(host, sky, room);
  const paint = new Paint(village);
  const { world, all, errands, talks } = village;
  /** There is snow on its way down. */
  let slides = false;
  yield* settleIn(village, room, only);
  yield;
  yield* firstOffers(village);

  return {
    is: 'folk',
    folk: all,
    get posts() {
      return strewn(world);
    },
    reach: p => facing(village, p)?.at ?? null,
    press(p) {
      const f = talksTo(village, p);
      if (f) press(village, p, f);
      return !!f;
    },
    tick() {
      const now = host.ticks;
      const wave = !!world.surge;
      const still = slides;
      slides = !!dreadOf(world)?.until;
      if (still && !slides) ontoSnow(village);
      for (const f of all) {
        if (f.act[0] === GONE) continue;
        village.moves(f);
        if (f.gift && now >= f.gift.at) hands(village, f);
        if ((now + f.i * 3) % THINK === 0) thinks(village, f, wave);
      }
      if (wave) scouts(village);
      errandsGoOn(village);
    },
    did(p, what, which) {
      if (what === 'tune') gather(village, p);
      if (what !== 'toy') return;
      const e = errands.get(p.id);
      const toy = fieldOf(world)?.toys[which];
      if (e?.stage === TODO && FAVOURS[e.offer.favour].sort === SPLAT && e.offer.on === which) e.stage = DONE;
      if (toy && TUNES.includes(toy.k.name)) dance(village, toy);
    },
    blocks: (ox, oy, oz, dx, dy, dz) => paint.blocks(ox, oy, oz, dx, dy, dz),
    hit: (p, at) => paint.hit(p, at),
    painted: (id, at) => paint.lands(at, host.find(id)),
    boom: (p, at, reach) => paint.bursts(at, reach, p),
    out(p) {
      drops(village, p.id);
      talks.delete(p.id);
    },
    view: () => ({ folk: toldOfAll(village) }),
    own(id): ToldOne {
      const e = errands.get(id);
      const talk = talks.get(id);
      return { ...(e ? { errand: [e.asker.i, e.stage] } : {}), ...(talk === undefined ? {} : { talk }) };
    },
  };
}

/** What is theirs is on top of the snow that has come down from now on, not under it. */
function ontoSnow({ world, all }: Village) {
  for (const { home, offer } of all) {
    for (const p of [home.work, home.bed, home.quay, ...home.yard, ...(offer ? [offer.at] : [])]) onto(world, p);
  }
}
const toldOfAll = ({ who, all }: Village): Told['folk'] => ({
  who,
  acts: all.map(f => f.act),
  coats: all.map(f => f.coat),
  wares: all.flatMap(f => wareOf(f.offer)),
  says: all.flatMap(f => f.line),
});
const wareOf = (offer: Offer | null): number[] => {
  if (!offer) return [NONE, -1, 0, 0, 0, -1, 0];
  const { favour, kind, at, on, has } = offer;
  return [favour, KINDS.indexOf(kind), dm(at.x), dm(at.y), dm(at.z), on, has];
};
