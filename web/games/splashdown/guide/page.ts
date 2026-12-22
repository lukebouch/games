// What a page of the field guide is. A chapter is a list of them, and any folder can have one of its own: chapters.ts is where they are put together.
import type { Rig } from '../../../kit/three/rig.ts';
import type { Ground } from './grounds.ts';

/** Something more to find on a page than the animal itself: another coat, a young one, or something it does. */
export type More = {
  /** Its own part of the id that `glimpse` is given: `bison/calf`. */ id: string;
  /** What it is, once found, and what to look for until then. */ name: string; hint: string;
  /** Hardly ever there: it is noted with more of a fuss. */ rare?: true;
  /** Where its own picture isn't as the page's is. */ on?: Ground; fill?: number; tip?: number; night?: true;
};
export type Page = {
  /** What `glimpse` is given. Never change one, as it is what is kept on people's devices. */ id: string;
  name: string; /** In Latin, or near enough. */ latin: string;
  /** Where and when it is likely to be seen, a few words each. */ where: string; when: string;
  /** One dry, true-sounding line. */ line: string;
  /** What is said of it before anybody has seen it. */ hint: string;
  /** Where it may be, for the page of what is about here: middles and how far out, in metres. */ homes?: readonly (readonly [x: number, z: number, r: number])[];
  /** Rooted under water, though it isn't in the chapter of what lives there: it is only seen from in the water. */ under?: true;
  /** What it stands on in its picture (grounds.ts), and how far it is turned from side on, in radians: over 0 it comes toward whoever looks. */ on: Ground; turn?: number;
  /** How much of the picture it fills, 1 being as much as most, and how far it is tipped over to show its back, in radians. */ fill?: number; tip?: number;
  /** Draws it as it is in its picture, standing at the rig with its nose toward -z, in metres. `more` is one of `more` below, to draw it as that. */ draw(r: Rig, more?: string): void;
  more?: readonly More[];
};
export type Chapter = { id: string; name: string; /** Said under its name. */ about: string; /** The colour of its tab. */ c: string; pages: readonly Page[] };
