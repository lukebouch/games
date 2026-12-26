// What the field (arena.ts) gives whatever is drawn into it (ride.ts), and how that says where someone is, which way up
// they are and what they have.
import type { Body, Weapon } from '../fight/guns.ts';
import type { Item } from '../fight/numbers.ts';
import type { Motion } from '../../../engine/spatial.ts';
import type { Field } from '../../../engine/scene.ts';
import type { World } from '../../../engine/world.ts';
import type { Rig } from '../../../kit/three/rig.ts';
import type { Pose } from './models.ts';
import type { Sound } from './sounds.ts';

/**
 * An odd gun: what firing it, one bouncing, one landing and one going off sound like, and how one looks in the air,
 * drawn from its middle with -z the way it is going. `film` is the same place for what can be seen through: a box there
 * shows by its -z side, and fades to nothing at the other.
 */
export type Arm = {
  sound: Sound;
  hop?: Sound;
  land?: Sound;
  burst?: Sound;
  ball(r: Rig, c: string, age: number, seed: number, film: Rig): void;
};
/**
 * Some of a kind of thing they have to throw or set down: what using it does, in a word, and how it looks in the hand.
 */
export type Pocket = { item: Item; name: string; n: number; act: string; hold?(r: Rig, c: string): void };
/** How many times nearer it brings things, and how far it turns from `yaw`, in radians: to either side, down and up. */
export type Lens = { near: number; yaw: number; wide: number; low: number; high: number };
/**
 * Which way up someone in the air or in something is, turned about their chest: a yaw, then nose up and over to the
 * right. And where their hands are, if not on their gun, and whether they sit.
 */
export type Hang = {
  yaw: number;
  pitch: number;
  roll: number;
  hands?: Pose['hands'];
  sit?: Pose['sit'];
  twist?: number;
  /** What their left hand holds on to, with their gun in the other. */ grip?: Pose['grip'];
  /** Swimming, when they face the way they look, and `follow` is how much of the way that looks up or down they take on. */ swim?: NonNullable<
    Pose['swim']
  > & { readonly follow: number };
  /** How high over their feet they are turned about, if not their chest. */ up?: number;
  /** Their gun points where they look, however far over they lean. */ aims?: boolean;
  /** As in Pose. */ legs?: Pose['legs'];
  nod?: number;
  turn?: number;
};
/** A camera of its own, and how far over it leans. */
export type Soul = { x: number; y: number; z: number; yaw: number; pitch: number; roll: number };
/**
 * The camera while they are in the air or in something: it is turned as `yaw` turns, leans over by `roll`, and stands
 * `back` from a spot `up` over their eye.
 */
export type Aloft = {
  yaw: number;
  roll: number;
  up: number;
  back: number;
  pitch?: number;
  /** It only turns the view round with it, and leaves the camera where it is. */ only?: boolean;
};

export type Given = {
  field: Field;
  /** Aborts as the game closes. */ signal: AbortSignal;
  myId: number;
  /** What lies over the picture, to add to. */ hud: HTMLElement;
  /** What they have in hand. */ holding(): Item;
  /** Which way they look. */ yaw(): number;
  me(): (Body & Weapon) | null;
  world(): World | null;
  /** Seconds of the match left. */ left(): number;
  /** Plays a sound in your own ears. */ tell(s: Sound, side?: number, loud?: number): void;
  /** Says something for a moment, with a sound: a fanfare if it is `rare`. */ say(words: string, rare: boolean): void;
  /** What someone goes by. */ name(id: number): string;
  /** Plays a sound at a place. `follow` is where it has got to, for one that moves. */ sound(
    s: Sound,
    x: number,
    y: number,
    z: number,
    loud?: number,
    motion?: Motion,
  ): void;
  /** Water thrown up from its surface, from about 0.2 for a pebble to 1 or more. */ splash(
    x: number,
    y: number,
    z: number,
    strength: number,
  ): void;
  /** Drops of a colour thrown out from a place, the way of `n`. */ burst(
    at: readonly number[],
    n: readonly number[],
    c: string,
    count: number,
    wide?: number,
    stain?: boolean,
  ): void;
};
