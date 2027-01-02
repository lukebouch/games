// Sets out everything on the island besides the fight, one part each (parts.ts), before anyone jumps. The order matters:
// each keeps clear of what is there already, and it is also the order they are asked in whenever only one can answer.
import type { World } from '../../engine/world.ts';
import { arms } from './arms/arms.ts';
import { balloons, clearing } from './balloons/balloons.ts';
import { anywhere, surveyInSteps } from './balloons/place.ts';
import { ROOM as BAND_ROOM } from './band/places.ts';
import { band } from './band/server.ts';
import { chests } from './chests/chests.ts';
import { dress } from './dress/server.ts';
import { statesOf } from './dress/deal.ts';
import { signature } from './events/server.ts';
import { drops } from './drops/server.ts';
import { awards } from './finale/awards.ts';
import type { Flight } from './flight.ts';
import { fleet } from './fleet/fleet.ts';
import { folk } from './folk/server.ts';
import { forage } from './forage/server.ts';
import { tools } from './gadgets/tools.ts';
import { gulls } from './gull/server.ts';
import { hunt } from './hunt/server.ts';
import { pals } from './pals/server.ts';
import { parklife } from './parklife/server.ts';
import type { Host, Part } from './parts.ts';
import { hasRailway } from './railway/line.ts';
import { railway } from './railway/railway.ts';
import { pylonsOf } from './rides/lines.ts';
import { rescue } from './rescue/server.ts';
import { rides } from './rides/rides.ts';
import { diving } from './sea/diving.ts';
import { DAYS as SKIES } from './skies/days.ts';
import { skies } from './skies/skies.ts';
import { soaking } from './soak/server.ts';
import { steeds } from './steeds/steeds.ts';
import { isLaden } from './tempest/avalanche.ts';
import { hillInSteps } from './tempest/hill.ts';
import { tempest } from './tempest/tempest.ts';
import { postsOf } from './toys/toy.ts';
import { toys } from './toys/toys.ts';
import { DAYS } from './twists/days.ts';
import { twist } from './twists/server.ts';
import { visitors } from './visitors/server.ts';
import { parties, type Town } from './visitors/town.ts';
import { wardrobe, type Wardrobe } from './wardrobe/server.ts';
import { coming } from './wave/coming.ts';
import { wildlife } from './wildlife/wildlife.ts';

type Spot = { x: number; z: number };
/** Somewhere something stands, for what comes after to keep `room` metres off. */
const keepOff = ({ x, z }: Spot, room: number) => ({ x, z, room });

/** What was settled before: the island and the day it is. */
type Setting = {
  /** The island itself, or null on any other field, and the same with this match's own things on it. */
  island: World | null;
  world: World;
  flight: Flight;
  /** What is different about its places (dress/deal.ts), and who is visiting. */
  states: number;
  town: Town;
  /** Which of twists/days.ts DAYS and skies/days.ts DAYS it is. */
  day: number;
  sky: number;
  /** Seconds the match lasts. */
  seconds: number;
  /** Who wears a raincoat. */
  smocks: Set<number>;
};
export type Opened = {
  parts: readonly Part[];
  guests: ReturnType<typeof visitors>;
  dressed: ReturnType<typeof dress>;
  clothes: Wardrobe;
  soak: ReturnType<typeof soaking>;
  help: ReturnType<typeof rescue>;
};
/**
 * A step for each part, or a few for one that takes long. It may be done before there is anybody to play, so none of
 * them may ask the host who is there until the match goes on.
 */
export function* openIsland(host: Host, setting: Setting): Generator<void, Opened> {
  const { world, town, states } = setting;
  const day = DAYS[setting.day];
  const sky = skies(host, setting.sky, setting.seconds);
  if (sky.wind) setting.flight.wind = sky.wind;
  const today = sky.view().sky!;
  yield;
  // The toys find their places first, and what there is to do in the park keeps clear of them.
  const play = toys(host);
  const toyRoom = play.toys.map(({ x, z, k }) => ({ x, z, room: k.where[0].room }));
  const left = statesOf(states).flatMap(s => s.finds.map(([x, , z]) => ({ x, z })));
  yield;
  const locals = yield* folk(
    host,
    today,
    toyRoom.map(({ x, z, room }) => ({ x, z, r: room + 1 })),
  );
  yield;
  const tunes = yield* band(host, [
    ...toyRoom.map(({ x, z, room }) => ({ x, z, r: room })),
    ...left.map(({ x, z }) => ({ x, z, r: 1 })),
  ]);
  world.posts = host.world.posts = [...pylonsOf(host.world), ...postsOf(play.toys), ...locals.posts];
  yield;
  // The craft are out before the animals to ride, which keep clear of them, but are asked after them.
  const craft = fleet(host);
  yield;
  const trains: Part = hasRailway(world)
    ? railway(host, day)
    : { view: () => ({ rails: [], riding: [], goods: [], knocks: [0, 0, 0] }) };
  yield;
  const herd = steeds(host);
  yield;
  const lines = rides(host);
  yield;
  const loot: Part[] = [chests(host, day)];
  yield;
  loot.push(drops(host, day));
  yield;
  // A guitar or a fiddle has no solid post, but still needs the space where the player stands.
  const instruments = tunes.left.map(p => keepOff(p, BAND_ROOM[p.kind]));
  const occupied = [
    ...toyRoom,
    ...left.map(p => keepOff(p, 1)),
    ...instruments,
    ...tunes.posts.map(p => keepOff(p, p.r)),
    ...world.posts.map(p => keepOff(p, p.r)),
  ];
  const shore: Part[] = [diving(host), tools(host)];
  yield;
  shore.push(coming(host));
  yield;
  shore.push(parklife(host, occupied));
  yield;
  const wild = yield* wildlife(host);
  yield;
  const surprise = twist(host, setting.day);
  yield;
  const guests = visitors(host, town);
  yield;
  const dressed = dress(host, states);
  yield;
  const others: Part[] = [awards(host)];
  yield;
  others.push(gulls(host));
  yield;
  const clothes = yield* wardrobe(host, occupied);
  yield;
  const guns = arms(host);
  yield;
  const plants = yield* forage(host, SKIES[today[0]].season, wild.herds, [...occupied, ...clothes.sites]);
  yield;
  if (isLaden(today[0])) yield* hillInSteps(host.world);
  yield;
  const storms = tempest(host, sky);
  yield;
  const soak = soaking(host, setting.smocks);
  const help = rescue(host);
  yield;
  yield* surveyInSteps(host.world);
  yield;

  // The balloons keep clear of all that, and whoever is in one gets out before anything else is asked.
  const up = balloons(
    host,
    today,
    [
      ...toyRoom,
      ...herd.all.map(({ at }) => keepOff(at, 2)),
      ...plants.plants.map(p => keepOff(p, 1.5)),
      ...tunes.posts.map(p => keepOff(p, 1.5)),
    ],
    wild.legend,
    parties(town).find(p => p.visitor.id === 'balloons')?.ground,
  );
  const taken = [
    ...toyRoom,
    ...left.map(at => keepOff(at, 0)),
    ...plants.plants.map(p => keepOff(p, 1)),
    ...wild.herds.herds.flatMap(({ den }) => (den ? [keepOff(den, 3)] : [])),
    ...tunes.posts.map(p => keepOff(p, 1.5)),
    ...up.balloons.map(({ at }) => keepOff(at, 4)),
  ];
  yield;
  const buried = yield* hunt(host, setting.island, taken, locals);
  yield;
  const occasion = signature(host, world, setting.island);
  const parts: Part[] = [
    help,
    up,
    ...[locals, trains, herd, craft, lines, ...loot, ...shore, wild, surprise, guests, dressed, ...others, clothes],
    ...[play, sky, guns, plants, ...storms, soak, tunes, buried, occasion],
  ];
  yield;
  // The small animals that take to people find room among everything else, and are the last that G is for.
  const full = [
    ...taken,
    ...instruments,
    ...clothes.sites,
    ...herd.all.map(({ at }) => keepOff(at, 2.5)),
    ...buried.caches.map(({ view }) => keepOff(view.cross, 1.5)),
    ...buried.clues.map(c => keepOff(c, 1)),
  ];
  parts.push(yield* pals(host, full, wild.herds));
  yield;
  // The one flying carpet of the match lies out in the open, anywhere that can be walked to.
  const isClear = clearing(host.world, full);
  const lies = anywhere(host.world, host.rnd, (x, z) => isClear(x, z, 2.5));
  if (lies) craft.unroll(lies);
  return { parts, guests, dressed, clothes, soak, help };
}
