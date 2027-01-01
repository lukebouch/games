// What is drawn into the field and said over it that a level hasn't: the plane, the way down, the finds and the ring
// here, and then each part's own (parts.ts).
import type { Aloft, Given, Hang } from './screen/given.ts';
import type { Solid } from '../../engine/behind.ts';
import type { Light } from '../../kit/three/boxes.ts';
import type { Rig } from '../../kit/three/rig.ts';
import type { World } from '../../engine/world.ts';
import type { Control, Vec } from '../../engine/control.ts';
import type { Item } from './fight/numbers.ts';
import { showRescue } from './rescue/show.ts';
import { showSoak } from './soak/show.ts';
import { still } from '../../kit/canvas/motion.ts';
import { colorOf } from './screen/look.ts';
import { heightOver } from './drop.ts';
import { showArms } from './arms/show.ts';
import { showBalloons } from './balloons/show.ts';
import { showBand } from './band/show.ts';
import { showCompass } from './compass.ts';
import { showChests } from './chests/show.ts';
import { showRailway } from './railway/show.ts';
import { showFleet } from './fleet/show.ts';
import { showFolk } from './folk/show.ts';
import { showForage } from './forage/show.ts';
import { showGadgets } from './gadgets/show.ts';
import { showHorizon } from './horizon/show.ts';
import { showHunt } from './hunt/show.ts';
import { showLife } from './sea/life.ts';
import { showRides } from './rides/show.ts';
import { showSteeds } from './steeds/show.ts';
import { showSwimmers } from './sea/show.ts';
import { showWildlife } from './wildlife/show.ts';
import { showWave } from './wave/show.ts';
import { showAvalanche } from './tempest/avalanche-show.ts';
import { showTwister } from './tempest/twister-show.ts';
import { showToys } from './toys/show.ts';
import { showEvent } from './events/show.ts';
import type { Mine, Seat, Shown, Spot, Stage } from './parts.ts';
import { smock } from './models.ts';
import { chartOf } from './chart.ts';
import { namesOf } from './stock.ts';
import { showDrops } from './drops/show.ts';
import { showPark } from './parklife/show.ts';
import { DAYS, isCalled } from './twists/days.ts';
import { showTwist } from './twists/show.ts';
import { showVisitors } from './visitors/show.ts';
import { showDress } from './dress/show.ts';
import { showTrip } from './finale/show.ts';
import { showSkies } from './skies/show.ts';
import { Air } from './radio/air.ts';
import { voice } from './radio/sounds.ts';
import { showGulls } from './gull/show.ts';
import { showSound } from './sound/show.ts';
import { showWardrobe } from './wardrobe/show.ts';
import { showPals } from './pals/show.ts';
import { USE_FIND, type Own, type View } from './protocol.ts';
import { RADAR } from './rules.ts';
import { Jumpers } from './ride/jumpers.ts';
import { Lying } from './ride/lying.ts';
import { Plane } from './ride/plane.ts';
import { aboardWords, foundWords, readyWords, ringWords, waterWords, wayWords } from './ride/words.ts';

/**
 * In the order each is asked, whenever only one can answer: match.ts has the same parts in the same order. Those only
 * for looks come last.
 */
const shows = [
  showRescue,
  showBalloons,
  showFolk,
  showRailway,
  showSteeds,
  showFleet,
  showRides,
  showChests,
  showDrops,
  showSwimmers,
  showGadgets,
  showPark,
  showWildlife,
  showTwist,
  showVisitors,
  showEvent,
  showDress,
  showTrip,
  showGulls,
  showLife,
  showHorizon,
  showWardrobe,
  showToys,
  showSkies,
  showSound,
  showWave,
  showTwister,
  showAvalanche,
  showArms,
  showForage,
  showSoak,
  showBand,
  showHunt,
  showPals,
  showCompass,
];

export function ride(given: Given) {
  const { me, myId, left, tell, say, yaw } = given;
  let v: View | null = null;
  let time = 0;
  const colours = new Map<number, string>();
  /** How many finds they had when last told. */
  let got: number | null = null;
  /** What the server says a press of G is for (protocol.ts Own). */
  let use: string | undefined;
  const mine = () => me() as Mine | null;
  const air = new Air();
  const stage: Stage = {
    ...given,
    news: (words, urgent) => air.news(words, urgent),
    radio: () => air.on,
    me: mine,
    view: () => v,
    colour: id => colours.get(id) ?? '#f4ecd6',
    now: () => (still() ? 0 : time),
    veiled: (...way) => parts.some(p => p.veils?.(...way)),
    heave: (x, z) => first(p => p.heave?.(x, z)) ?? 0,
    laden: id => wings(id) || parts.some(p => p.back?.(id)),
  };
  const parts: Shown[] = shows.map(open => open(stage));
  const plane = new Plane();
  const jumpers = new Jumpers(stage, id => first(p => p.cloth?.(id)) ?? undefined);
  const lying = new Lying(stage, parts);
  /** The first answer any of them has. */
  const first = <T>(ask: (p: Shown) => T | null | undefined): T | null => {
    for (const p of parts) {
      const a = ask(p);
      if (a !== null && a !== undefined) return a;
    }
    return null;
  };
  /** Those a ball may hit something of, asked about for every ball in the air. */
  const solid = parts.filter(p => p.blocks);
  const things = () => parts.flatMap(p => p.things?.() ?? []);
  function wings(id: number) {
    const m = id === myId ? mine() : null;
    return m ? !!m.glide : !!v?.gliding.includes(id);
  }
  /**
   * What G is for, or Q. Until the server has said, each part says what it makes of it, and from then on only the one it
   * would go to.
   */
  const pressWords = (v: View, m: Mine) =>
    (use && first(p => (p.is === use ? p.ask?.() : null))) ||
    (use === USE_FIND && lying.swap(v, m)) ||
    first(p => (use && p.is && p.is !== use ? null : p.ask?.())) ||
    (!use && lying.swap(v, m)) ||
    null;
  return {
    world: (w: World, next: View) => parts.reduce((a, p) => p.world?.(a, next) ?? a, w),
    view(next: View, o: Own) {
      v = next;
      for (const p of v.players) colours.set(p.id, colorOf(p));
      const n = o.got?.n ?? 0;
      if (o.got && got !== null && n > got) say(...foundWords(o.got));
      got = n;
      use = o.use;
      for (const p of parts) p.view?.(v, o);
    },
    worn() {
      const m = mine();
      if (!m) return [];
      const own = [
        v?.smocks.includes(myId) && 'Raincoat',
        m.wings && 'Wings',
        m.boots && 'Boots',
        m.radar && 'Radar',
        m.key && 'Golden key',
      ];
      return [...own.filter(s => typeof s === 'string'), ...parts.flatMap(p => p.worn?.() ?? [])];
    },
    finds(x: number, z: number) {
      const m = mine();
      if (m?.radar && Math.hypot(x - m.x, z - m.z) < RADAR) return true;
      if (m && v && DAYS[v.day]?.goes === 'rollcall' && v.phase === 'play' && isCalled(left())) return true;
      return parts.some(p => p.finds?.(x, z));
    },
    soft: (at: Vec) => parts.some(p => p.soft?.(at)),
    wings,
    dress(id: number) {
      const o = first(p => p.dress?.(id));
      return first(p => p.alter?.(id, o)) ?? o;
    },
    frame(dt: number, tick: number, part: number) {
      if (!v) return;
      time += dt;
      const m = mine();
      plane.frame(dt, v, m, tick, part);
      jumpers.frame(dt, v, m);
      for (const p of parts) p.frame?.(dt, tick, part);
      if (air.tick(dt) && air.on && v.phase === 'play') tell(voice(air.on), 0, 0.5);
    },
    seat: (id: number): Seat | null => (v && plane.seat(id, v)) ?? first(p => p.seat?.(id)),
    around: (): Solid | null =>
      v && (v.phase === 'ready' || mine()?.aboard) ? plane.around(v) : first(p => p.around?.()),
    hang: (id: number): Hang | null => jumpers.hang(id) ?? first(p => p.hang?.(id)),
    air: (): Aloft | null => jumpers.air() ?? first(p => p.air?.()),
    wear(id: number, r: Rig) {
      if (v?.smocks.includes(id)) smock(r);
      for (const p of parts) p.wear?.(id, r);
    },
    draw(now: number, light: Light, at: (id: number) => Spot | undefined) {
      if (!v) return;
      const { things } = given.field;
      things.light = light;
      plane.draw(given.field, v, now);
      jumpers.draw(now, at);
      things.light = light;
      lying.draw(v, now);
      for (const p of parts) {
        things.light = light;
        p.draw?.(now, light, at);
      }
      things.light = light;
    },
    ask(): string | null {
      const m = mine();
      if (!v || v.phase === 'over') return null;
      if (!m) return first(p => p.ask?.());
      if (m.aboard) return aboardWords(v.phase, m.aboard);
      if (m.air) return jumpers.ask(m);
      return first(p => p.warn?.()) || pressWords(v, m) || waterWords(m);
    },
    status() {
      if (!v) return '';
      if (v.phase === 'ready') return readyWords(v);
      const m = mine();
      const w = given.world();
      const up = m?.air || (m?.rail?.on === 'balloon' && !m.rail.q.down);
      const high = up && w ? `${Math.round(heightOver(w, m))} m up · ` : '';
      return high + ringWords(v, left(), m, yaw());
    },
    way: () => wayWords(v?.ring, left(), mine(), yaw()),
    idle() {
      const m = mine();
      return !!m && (!!(m.aboard || m.air) || parts.some(p => p.idle?.()));
    },
    carried() {
      const m = mine();
      return (
        !!m &&
        !!(m.drive || m.seat || m.rail || m.mount || m.swim || m.glide || m.tumble || m.whirl || m.snow || m.line)
      );
    },
    get names() {
      return namesOf(chartOf(given.world()));
    },
    meters: () => parts.flatMap(p => p.meters?.() ?? []),
    radio: () => air.on,
    pins: () => parts.flatMap(p => p.pins?.() ?? []),
    flood: () => first(p => p.flood?.()),
    gadget: () => first(p => p.gadget?.()),
    lens: () => first(p => p.lens?.()),
    things,
    /** What is plainest to them is a find to swap something for. */
    finding: () => use === USE_FIND,
    row: (): readonly (Item | null)[] | null => mine()?.slots ?? null,
    used() {
      for (const p of parts) p.used?.();
    },
    veils: (...way: Parameters<NonNullable<Shown['veils']>>) => parts.some(p => p.veils?.(...way)),
    hides: (id: number) => parts.some(p => p.hides?.(id)),
    dots: () => parts.flatMap(p => p.dots?.() ?? []),
    after: (k: Control, seq: number) => parts.some(p => p.after?.(k, seq)),
    soul: (dt: number) => first(p => p.soul?.(dt)),
    turns: parts.find(p => p.turns)?.turns ?? null,
    keepsake: () => first(p => p.keepsake?.()),
    blocks: (...way: Parameters<NonNullable<Shown['blocks']>>) => {
      let near: number | null = null;
      for (const p of solid) {
        const at = p.blocks?.(...way) ?? null;
        if (at !== null && (near === null || at < near)) near = at;
      }
      return near;
    },
  };
}
