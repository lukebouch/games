// What grows wild on the island to be eaten: where each likes to be, when it is ripe, and what it does to whoever eats it. Both sides go by this table.
import { ticks } from '../../paintball/rules.ts';
import type { Season } from '../skies/days.ts';

/** What someone has eaten can be doing to them. The numbers are sent. */
export const HOT = 1, GLOW = 2, LIGHT = 3, REEK = 4, STUCK = 5, LUNGS = 6, HOP = 7, SLIP = 8, FROST = 9, FROG = 10, HONK = 11, ITCH = 12, HEAD = 13, HICCUP = 14, RAINBOW = 15;
export type Effect = typeof HOT | typeof GLOW | typeof LIGHT | typeof REEK | typeof STUCK | typeof LUNGS | typeof HOP | typeof SLIP | typeof FROST | typeof FROG | typeof HONK | typeof ITCH | typeof HEAD | typeof HICCUP | typeof RAINBOW;
/** How each effect goes on: for how many seconds, what is written by the time that is left, and the colour of that. */
export const EFFECTS: Record<Effect, { lasts: number; label: string; c: string }> = {
  [HOT]: { lasts: 11, label: 'On fire', c: '#ff5a2a' }, [GLOW]: { lasts: 40, label: 'Glowing', c: '#5ff0c8' }, [LIGHT]: { lasts: 18, label: 'Weightless', c: '#f4f6ee' }, [REEK]: { lasts: 45, label: 'Reeking', c: '#a9c24a' },
  [STUCK]: { lasts: 25, label: 'Sticky', c: '#ffb52e' }, [LUNGS]: { lasts: 80, label: 'One big breath', c: '#8f7bff' }, [HOP]: { lasts: 13, label: 'Jumping', c: '#d98a3a' }, [SLIP]: { lasts: 16, label: 'Slippery', c: '#c98542' },
  [FROST]: { lasts: 24, label: 'Ice cold', c: '#8fdcff' }, [FROG]: { lasts: 24, label: 'Froggy', c: '#6fc93f' }, [HONK]: { lasts: 30, label: 'A bit of a goose', c: '#fffaf0' }, [ITCH]: { lasts: 20, label: 'Itching', c: '#ff5a6e' },
  [HEAD]: { lasts: 30, label: 'Big headed', c: '#ff8fc4' }, [HICCUP]: { lasts: 25, label: 'Hiccups', c: '#b58cff' }, [RAINBOW]: { lasts: 30, label: 'Colourful', c: '#ffd23c' },
};
export const lasting = (e: Effect) => ticks(EFFECTS[e].lasts);

/**
 * The kind of place a plant wants, for place.ts to know one by: the hot sand of the canyon, the dark of a cave, a meadow, under trees, up the trunk of one, the bed of the sea, the edge of the trees, among the high pines, snow,
 * still water, along walls and hedges, by the shore, and as far as it can get from everybody.
 */
export type Haunt = 'desert' | 'cave' | 'meadow' | 'wood' | 'trunk' | 'seabed' | 'glade' | 'pines' | 'snow' | 'pond' | 'hedge' | 'dune' | 'nowhere';
export type Plant = {
  /** Its name for the code, and for people. */ id: string; name: string;
  haunt: Haunt;
  /** What it does, or null for one that goes off instead, and for the one that is something else each match. */ does: Effect | null;
  /** How many patches of it there are in spring, summer, autumn and winter, and how much of a patch is ripe then. */ patches: Seasonal; ripe: Seasonal;
  /** How many grow in a patch, and how far apart, in metres. */ many: readonly [least: number, most: number]; apart: number;
  /** How far off its middle can be to be reached, and how tall it is, both in metres. */ reach: number; tall: number;
  /** Told as it is eaten, and never before. */ line: string;
};
type Seasonal = readonly [spring: number, summer: number, autumn: number, winter: number];
export const SEASONS: readonly Season[] = ['spring', 'summer', 'autumn', 'winter'];

export const PLANTS = [
  { id: 'pepper', name: 'Dragon Pepper', haunt: 'desert', does: HOT, patches: [3, 3, 3, 0], ripe: [0.55, 0.8, 0.7, 0], many: [4, 6], apart: 1.35, reach: 1.7, tall: 0.95, line: 'Dragon pepper. Your feet have made other plans' },
  { id: 'lantern', name: 'Lantern Cap', haunt: 'cave', does: GLOW, patches: [3, 3, 4, 4], ripe: [0.6, 0.6, 0.75, 0.6], many: [5, 8], apart: 1.05, reach: 1.6, tall: 0.8, line: 'Lantern cap. You can see everything, and everything can see you' },
  { id: 'clock', name: 'Dandelion Clock', haunt: 'meadow', does: LIGHT, patches: [5, 5, 2, 0], ripe: [0.55, 0.75, 0.6, 0], many: [7, 11], apart: 0.95, reach: 1.5, tall: 1.05, line: 'Dandelion clock. You weigh about the same as a letter' },
  { id: 'garlic', name: 'Wild Garlic', haunt: 'wood', does: REEK, patches: [5, 3, 0, 0], ripe: [0.75, 0.55, 0, 0], many: [8, 12], apart: 0.85, reach: 1.5, tall: 0.55, line: 'Wild garlic. The animals would like a word, from over there' },
  { id: 'honey', name: 'Wild Honey', haunt: 'trunk', does: STUCK, patches: [2, 5, 3, 0], ripe: [1, 1, 1, 0], many: [1, 1], apart: 0, reach: 1.9, tall: 2.2, line: 'Wild honey. You will be here for some time' },
  { id: 'grape', name: 'Sea Grapes', haunt: 'seabed', does: LUNGS, patches: [3, 3, 3, 4], ripe: [0.6, 0.7, 0.7, 0.5], many: [5, 8], apart: 1.1, reach: 2, tall: 1.5, line: 'Sea grapes. That was a very large breath' },
  { id: 'puffball', name: 'Giant Puffball', haunt: 'glade', does: null, patches: [0, 3, 5, 0], ripe: [0, 0.6, 0.75, 0], many: [4, 6], apart: 1.5, reach: 0.85, tall: 0.65, line: 'Giant puffball. Mind where you put your feet' },
  { id: 'bean', name: 'Jumping Bean', haunt: 'desert', does: HOP, patches: [2, 3, 3, 0], ripe: [0.5, 0.7, 0.8, 0], many: [4, 6], apart: 1.3, reach: 1.7, tall: 1.15, line: 'Jumping bean. It would like to be let out' },
  { id: 'jack', name: 'Slippery Jack', haunt: 'pines', does: SLIP, patches: [0, 2, 4, 0], ripe: [0, 0.6, 0.75, 0], many: [5, 8], apart: 1.05, reach: 1.5, tall: 0.5, line: 'Slippery Jack. You have eaten the brakes' },
  { id: 'ice', name: 'Iceberry', haunt: 'snow', does: FROST, patches: [1, 1, 2, 6], ripe: [0.5, 0.4, 0.6, 0.75], many: [4, 6], apart: 1.25, reach: 1.6, tall: 0.6, line: 'Iceberry. Water goes hard when it sees you coming' },
  { id: 'frogbit', name: 'Frogbit', haunt: 'pond', does: FROG, patches: [3, 3, 2, 0], ripe: [0.5, 0.7, 0.5, 0], many: [6, 9], apart: 1.1, reach: 1.7, tall: 0.45, line: 'Frogbit. You have legs for this now' },
  { id: 'goosegrass', name: 'Goosegrass', haunt: 'hedge', does: HONK, patches: [4, 5, 2, 0], ripe: [0.7, 0.7, 0.4, 0], many: [5, 8], apart: 0.95, reach: 1.5, tall: 0.9, line: 'Goosegrass. Honk' },
  { id: 'rosehip', name: 'Rosehip', haunt: 'dune', does: ITCH, patches: [3, 3, 5, 9], ripe: [0, 0.3, 0.8, 0.8], many: [3, 4], apart: 1.8, reach: 1.8, tall: 1.35, line: 'Rosehip. That was itching powder' },
  { id: 'nameless', name: 'The Berry Nobody Has Named', haunt: 'nowhere', does: null, patches: [1, 1, 1, 2], ripe: [0.8, 0.8, 0.8, 0.8], many: [4, 5], apart: 1.35, reach: 1.7, tall: 0.95, line: 'Nobody has named this berry' },
] as const satisfies readonly Plant[];
export type Id = (typeof PLANTS)[number]['id'];
export const plantOf = (n: number): Plant => PLANTS[n];
export const numberOf = (id: Id) => PLANTS.findIndex(p => p.id === id);
export const PUFFBALL = numberOf('puffball'), NAMELESS = numberOf('nameless');

/** What the nameless berry may do, one of them each match and the same for everybody, and what is said of it then. */
export const ODD: readonly (readonly [Effect, string])[] = [
  [HEAD, 'Nobody has named this berry. It has gone to your head'], [HICCUP, 'Nobody has named this berry. They never got the word out'], [RAINBOW, 'Nobody has named this berry. It tastes of most colours'],
  [HOP, 'Nobody has named this berry. They could not hold the pen still'], [LIGHT, 'Nobody has named this berry. Everyone who tried floated off'], [HONK, 'Nobody has named this berry. Except a goose, perhaps'],
  [SLIP, 'Nobody has named this berry. The label slid off'], [GLOW, 'Nobody has named this berry. It speaks for itself, in green'],
];
/** The most plants to a patch, which is what a plant's number counts in: its patch's times this, and its own place in the patch. */
export const SLOTS = 16;
/** How many numbers each patch is sent as: which of PLANTS, x and z of its middle in metres, the seed it is laid out by, and which of its places have a plant and which of those are ripe, a bit each. */
export const PATCH = 6;
/** The same for a cloud of spores, the puffball it came out of and the tick it did; and for someone with something at work in them, their id, its effect, the tick it began and which of PLANTS it was. */
export const PUFF = 2, ATE = 4;
