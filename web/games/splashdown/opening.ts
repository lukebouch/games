// Sets out everything on the island besides the fight, one part each (parts.ts), before anyone jumps. The order matters:
// each keeps clear of what is there already, and it is also the order they are asked in whenever only one can answer.
import type { World } from '../../engine/world.ts';
import { arms } from './arms/arms.ts';
import { balloons } from './balloons/balloons.ts';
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
import { tempest } from './tempest/tempest.ts';
import { postsOf } from './toys/toy.ts';
import { toys } from './toys/toys.ts';
import { DAYS } from './twists/days.ts';
import { twist } from './twists/server.ts';
import { visitors } from './visitors/server.ts';
import { parties, type Town } from './visitors/town.ts';
import { wardrobe } from './wardrobe/server.ts';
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
  /** Seconds the match lasts, and the room, for which skies it has had. */
  seconds: number;
  room: object;
  /** Who wears a raincoat. */
  smocks: Set<number>;
};
export function openIsland(host: Host, setting: Setting) {
  const { world, town, states } = setting;
  const day = DAYS[setting.day];
  const sky = skies(host, setting.sky, setting.seconds, setting.room);
  if (sky.wind) setting.flight.wind = sky.wind;
  const today = sky.view().sky!;
  // The toys find their places first, and what there is to do in the park keeps clear of them.
  const play = toys(host);
  const toyRoom = play.toys.map(({ x, z, k }) => ({ x, z, room: k.where[0].room }));
  const left = statesOf(states).flatMap(s => s.finds.map(([x, , z]) => ({ x, z })));
  const locals = folk(
    host,
    today,
    toyRoom.map(({ x, z, room }) => ({ x, z, r: room + 1 })),
  );
  const tunes = band(host, [
    ...toyRoom.map(({ x, z, room }) => ({ x, z, r: room })),
    ...left.map(({ x, z }) => ({ x, z, r: 1 })),
  ]);
  world.posts = host.world.posts = [...pylonsOf(host.world), ...postsOf(play.toys), ...locals.posts];
  // The craft are out before the animals to ride, which keep clear of them, but are asked after them.
  const craft = fleet(host);
  const trains: Part = hasRailway(world)
    ? railway(host, day)
    : { view: () => ({ rails: [], riding: [], goods: [], knocks: [0, 0, 0] }) };
  const herd = steeds(host);
  const lines = rides(host);
  const loot = [chests(host, day), drops(host, day)];
  // A guitar or a fiddle has no solid post, but still needs the space where the player stands.
  const instruments = tunes.left.map(p => keepOff(p, BAND_ROOM[p.kind]));
  const occupied = [
    ...toyRoom,
    ...left.map(p => keepOff(p, 1)),
    ...instruments,
    ...tunes.posts.map(p => keepOff(p, p.r)),
    ...world.posts.map(p => keepOff(p, p.r)),
  ];
  const shore = [diving(host), tools(host), coming(host), parklife(host, occupied)];
  const wild = wildlife(host);
  const surprise = twist(host, setting.day);
  const guests = visitors(host, town);
  const dressed = dress(host, states);
  const others = [awards(host), gulls(host)];
  const clothes = wardrobe(host, occupied);
  const guns = arms(host);
  const plants = forage(host, SKIES[today[0]].season, wild.herds, [...occupied, ...clothes.sites]);
  const storms = tempest(host, sky);
  const soak = soaking(host, setting.smocks);
  const help = rescue(host);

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
  const buried = hunt(host, setting.island, taken, locals);
  const occasion = signature(host, world, setting.island);
  const parts: Part[] = [
    help,
    up,
    ...[locals, trains, herd, craft, lines, ...loot, ...shore, wild, surprise, guests, dressed, ...others, clothes],
    ...[play, sky, guns, plants, ...storms, soak, tunes, buried, occasion],
  ];
  return {
    parts,
    guests,
    dressed,
    clothes,
    soak,
    help,
    herds: wild.herds,
    /** What stands about, for whatever still has to find room. */
    taken: [
      ...taken,
      ...instruments,
      ...clothes.sites,
      ...herd.all.map(({ at }) => keepOff(at, 2.5)),
      ...buried.caches.map(({ view }) => keepOff(view.cross, 1.5)),
      ...buried.clues.map(c => keepOff(c, 1)),
    ],
  };
}
export type Opened = ReturnType<typeof openIsland>;
