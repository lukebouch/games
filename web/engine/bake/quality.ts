// The two ways to bake: finely, sending out many rays, and quickly, for playing on right away.
import { BOUNCE_FAR, FAR, FINE_RAYS, QUICK_FAR, QUICK_RAYS, type RaySet } from './rays.ts';

export type Quality = {
  quick: boolean;
  /** What each of the six sides sends out. */
  rays: RaySet[];
  /** How far away the sky and what throws light back stop counting. */
  far: number;
  bounceFar: number;
  /** How many rays bounced light is shared over. */
  bounceRays: number;
  /** How far off something can stand in the sun's way, and how many spots to a metre remember whether it does. */
  sunFar: number;
  sunSpots: number;
  /** How long a stretch of a face, or of a side of the ground, goes between light samples, in metres. */
  stretch: number;
  wallStretch: number;
  /** How far off, out of 255, light and bounced light may be where faces lit alike are drawn as one. */
  lightSlack: number;
  bounceSlack: number;
};

export const FINE: Quality = {
  quick: false,
  rays: FINE_RAYS,
  far: FAR,
  bounceFar: BOUNCE_FAR,
  bounceRays: 8,
  sunFar: 60,
  sunSpots: 0.5,
  stretch: 1.5,
  wallStretch: 1.4,
  lightSlack: 8,
  bounceSlack: 13,
};
export const QUICK: Quality = {
  quick: true,
  rays: QUICK_RAYS,
  far: QUICK_FAR,
  bounceFar: QUICK_FAR,
  // Two rays, and half a one for the ground it doesn't trace.
  bounceRays: 2.5,
  sunFar: 24,
  sunSpots: 0.25,
  stretch: 6,
  wallStretch: 8,
  lightSlack: 14,
  bounceSlack: 20,
};
