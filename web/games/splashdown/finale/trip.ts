// Someone's own trip round the island, kept by their browser as they go, and what a postcard home says of it.
import { pick } from '../../../kit/math.ts';
import { PLACES } from '../places.ts';
import type { Hour, Today, Weather } from '../skies/today.ts';

type Place = { name: string; x: number; z: number; r: number };
/** The ways there are to get about besides on foot, as they are told of. */
const WAYS = {
  balloon: 'went up in a balloon',
  ride: 'rode the Comet',
  glide: 'flew on wings',
  swim: 'went for a swim',
  drive: 'took something for a drive',
  seat: 'got a lift',
  zip: 'whizzed down a wire',
  car: 'took the cable car',
  shot: 'was fired out of a cannon',
  tumble: 'was carried off by a wave',
  line: 'swung about on a hook',
} as const;
type Way = keyof typeof WAYS;
export type Trip = {
  places: readonly Place[];
  /** Metres on foot. */ walked: number;
  /** Where they came down, and seconds of play until then. */ landed: {
    x: number;
    z: number;
    at: number;
    wet: boolean;
  } | null;
  /**
   * Names from PLACES in the order they got to them, the highest their feet have been, in metres, and how else they got
   * about.
   */
  seen: string[];
  high: number;
  ways: Way[];
  /** Where they have been: x and z in turn, a little apart. */ route: number[];
  /** Seconds of play when they were last in. */ until: number;
};
export const newTrip = (): Trip => ({
  places: PLACES,
  walked: 0,
  landed: null,
  seen: [],
  high: 0,
  ways: [],
  route: [],
  until: 0,
});
/** How far apart the route is written down, in metres, and how many there are at most. */
const APART = 5;
const MOST = 1600;

type Body = { x: number; y: number; z: number; ground: boolean; wade?: boolean; aboard?: unknown; air?: unknown } & {
  [K in Way]?: unknown;
} & { rail?: { on: string } };
/** Called a few times a second while they are in. */
export function note(t: Trip, b: Body, played: number) {
  const { route: r } = t;
  const n = r.length;
  const d = n ? Math.hypot(b.x - r[n - 2], b.z - r[n - 1]) : Infinity;
  t.until = played;
  if (b.aboard) return;
  if (d >= APART && n < MOST) {
    r.push(Math.round(b.x * 10) / 10, Math.round(b.z * 10) / 10);
    if (t.landed && b.ground && d < 12 && n) t.walked += d;
  }
  if (b.air) return;
  t.landed ??= { x: b.x, z: b.z, at: played, wet: !!(b.swim || b.wade) };
  t.high = Math.max(t.high, b.y);
  for (const w of Object.keys(WAYS) as Way[]) {
    if ((b[w] || b.rail?.on === w) && !t.ways.includes(w)) t.ways.push(w);
  }
  for (const p of t.places) {
    if (Math.hypot(p.x - b.x, p.z - b.z) < p.r && !t.seen.includes(p.name)) t.seen.push(p.name);
  }
}

const far = (m: number) => (m < 950 ? `${Math.round(m / 10) * 10} m` : `${(m / 1000).toFixed(1)} km`);
/** The place nearest to a spot, by its edge, as it is said in the middle of a sentence. */
export const nearest = (x: number, z: number, places: readonly Place[] = PLACES): string =>
  places
    .reduce((a, p) => (Math.hypot(p.x - x, p.z - z) - p.r < Math.hypot(a.x - x, a.z - z) - a.r ? p : a))
    .name.replace(/^The /, 'the ');
/** Where a spot is, in words. */
export function where(x: number, z: number, places: readonly Place[] = PLACES): string {
  const by = places.reduce((a, p) => (Math.hypot(p.x - x, p.z - z) - p.r < Math.hypot(a.x - x, a.z - z) - a.r ? p : a));
  const name = by.name.replace(/^The /, 'the ');
  return Math.hypot(by.x - x, by.z - z) < by.r ? `at ${name}` : `near ${name}`;
}
const AS: Record<Weather, string> = {
  clear: 'fine',
  cloud: 'cloudy',
  fog: 'foggy',
  rain: 'rainy',
  storm: 'stormy',
  snow: 'snowy',
};
const WHEN: Record<Hour, string> = { dawn: 'dawn', day: 'day', golden: 'evening', dusk: 'evening', night: 'night' };
/** What sort of day it was: `a snowy winter evening`. */
export const sort = (d: Pick<Today, 'season' | 'hour' | 'weather'>) =>
  `${/^[aeiou]/.test(AS[d.weather]) ? 'an' : 'a'} ${AS[d.weather]} ${d.season} ${WHEN[d.hour]}`;
/** How it went: `fate` is what put them out, if anything did, and `by` who. */
export type End = {
  won: boolean;
  tied?: boolean;
  fate: string | null;
  by: string | null;
  splats: number;
  finds: number;
  gold: number;
  day: string | null;
  /** What sort of day it was, as `sort` has it. */ sky?: string | null;
  /** Helpings of fries eaten and heads hit as a gull, if they were one. */ gull?: readonly [number, number] | null;
};
/** One of a few ways to put something. */
type Say = (...of: string[]) => string;
/** What the postcard says, a line at a time, put differently from one match to the next. */
export function words(t: Trip, e: End, rnd: () => number): string[] {
  const say: Say = (...of) => pick(of, rnd);
  const end = t.route.length ? where(t.route[t.route.length - 2], t.route[t.route.length - 1], t.places) : '';
  const lines = [
    say('Dear all,', 'Dear everyone at home,', 'Hello from the island!', 'Dear diary,', 'To whoever finds this,'),
  ];
  if (!t.landed)
    return [
      ...lines,
      say('Never got as far as the ground.', 'The plane was lovely. That is all I saw.'),
      say('Next time I will jump.', 'Send a boat.'),
    ];
  lines.push(landing(t.landed, say, t.places));
  if (t.walked > 60) lines.push(walk(t, say));
  if (t.ways.length) {
    const list = t.ways.slice(0, 3).map(w => WAYS[w]);
    lines.push(`I ${list.length > 1 ? `${list.slice(0, -1).join(', ')} and ${list.at(-1)}` : list[0]}.`);
  } else if (t.high > 30) {
    const high = Math.round(t.high);
    lines.push(say(`I climbed to ${high} m. You can see everything.`, `The view from ${high} m up is worth it.`));
  }
  if (e.finds > 2) {
    const gold = e.gold ? `, ${e.gold === 1 ? 'one' : e.gold} of them gold` : '';
    lines.push(`Found ${e.finds} things${gold}.`);
  }
  if (e.day || e.sky) lines.push(`It was ${[e.day, e.sky].filter(Boolean).join(', on ')}.`);
  if (e.splats) lines.push(say(`I soaked ${e.splats} of them.`, `Soaked: ${e.splats}. They were very good about it.`));
  lines.push(outcome(e, end, say));
  if (e.gull) lines.push(asGull(...e.gull));
  lines.push(say('Wish you were here.', 'See you soon.', 'Same again tomorrow?', 'Water the plants.'));
  return lines;
}
function landing({ x, z, wet }: NonNullable<Trip['landed']>, say: Say, places: readonly Place[]) {
  const there = where(x, z, places);
  return wet
    ? say(`I came down in the water ${there}.`, `Splashdown! Right in the water ${there}.`)
    : say(`I came down ${there}.`, `Landed ${there}, feet first.`, `A soft landing ${there}.`);
}
function walk(t: Trip, say: Say) {
  const saw = t.seen.length;
  const places = saw > 1 ? ` and saw ${saw} of the ${t.places.length} places` : '';
  return `I walked ${far(t.walked)}${places}${saw > 8 ? say(', and my feet hurt.', '. What a day!') : '.'}`;
}
/** How it ended for them, `end` being where. */
function outcome(e: End, end: string, say: Say) {
  if (e.tied) return say('Nobody won, or everybody did.', 'We called it a draw.');
  if (e.won) return say('We came home dry!', 'Not a drop on us at the end.', 'And we won!');
  if (e.fate === 'ring') return say(`The ring caught me up ${end}.`, `I stayed too long ${end}.`);
  if (e.fate === 'sea') return 'I ran out of breath down there.';
  if (e.fate && e.by) return say(`Then ${e.by} got me ${end}.`, `All went well until I met ${e.by} ${end}.`);
  return e.fate ? `It ended ${end}.` : say('We nearly had it.', 'So close!');
}
/** What they ate and whom they hit. */
function asGull(fries: number, heads: number) {
  const ate = fries === 1 ? 'somebody’s fries' : `${fries} helpings of fries`;
  const whom = heads === 1 ? 'someone' : `${heads} people`;
  if (!fries) return heads ? `Then I was a seagull, and pooped on ${whom}.` : 'Then I was a seagull.';
  return `Then I was a seagull, and had ${ate}.${heads ? ` Pooped on ${whom}.` : ''}`;
}
