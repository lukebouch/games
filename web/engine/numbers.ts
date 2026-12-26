// The sizes and speeds of whoever walks about a field, and of what is about them there. Whatever a game decides for
// itself, such as what its guns do, is its own.
import { TICK } from '../shared/protocol.ts';

/** Player ticks are TICK (1/60 s). Countdowns kept in ticks end at 0. */
export const ticks = (seconds: number) => Math.round(seconds / TICK);

// The player, in metres and seconds. `y` is always the feet.
export const HALF = 0.3;
export const TALL = 1.8;
export const LOW = 1.2;
export const EYE = 1.65;
export const EYE_LOW = 1.05;
/** TUCK is crouching off the ground, which a jump up into a crawl space needs. */
export const RUN = 6;
export const CROUCH = 2;
export const TUCK = 3;
export const WADE = 0.7;
export const CLIMB = 3.5;
/** How fast an elevator carries you, in metres a second. */
export const LIFT = 4;
export const STEP_UP = 0.55;
export const JUMP_UP = 1.15;
export const JUMP = 7;
export const GRAVITY = 20;
export const FALL = 30;
/**
 * The elytra, which everyone has when the match's `elytra` setting is on, flies from a double tap of jump, the second
 * within DOUBLE_TAP ticks and in the air, until they land.
 * Its wing pushes back GLIDE_GRIP of their speed across it for each metre a second they go, keeping GLIDE_KEEP of what
 * that takes as speed ahead, or when going backward pushes back GLIDE_STALL of it, while the air takes GLIDE_DRAG
 * likewise, and they go no faster than GLIDE_TOP metres a second. Each shot in flight kicks them SHOT_KICK metres a
 * second opposite to where they fire, scaled by the gun's `lift`, though rising no faster than MAX_RISE. Shots do not
 * kick them until they are flying.
 */
export const DOUBLE_TAP = ticks(0.5);
export const GLIDE_GRIP = 0.5;
export const GLIDE_KEEP = 0.9;
export const GLIDE_DRAG = 0.006;
export const GLIDE_STALL = 0.1;
export const GLIDE_TOP = 30;
export const SHOT_KICK = 4;
export const MAX_RISE = 5 * Math.SQRT2;
export const GROUND_ACCEL = 60;
export const AIR_ACCEL = 14;
/** How close a player's middle may come to the edge of the world. */
export const EDGE = 0.5;
/** How high the sky goes over a map's ground, as far as the ring's wall reaches. */
export const CEILING = 48;

/** The usual size of a ball in flight, as the distance from its middle at which it touches someone. */
export const BALL_R = 0.07;

/** Half of how wide a flashlight shines, in radians, and how far, at the middle brightness. */
export const BEAM = 0.8;
export const BEAM_FAR = 32;
/** How near to a lamp someone has to be to show, and how near to you with no light at all. */
export const LAMP_NEAR = 4.5;
export const DARK_NEAR = 6;

/** How many old marks the server remembers for newcomers, and about how many a browser keeps on the walls. */
export const PAINT_KEPT = 5000;
