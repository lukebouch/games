// How big a balloon is, for the flying of it, for whoever stands in it and for the paint that hits it. All of it is
// measured from the middle of the basket's floor, in metres. The models are made to fit.

/**
 * The basket: half its width from outside, how high its rim is, how high its floor is off what it stands on, and how
 * far from its middle whoever stands in it can get.
 */
export const BASKET = { half: 1.15, high: 1.16, floor: 0.16, room: 0.72, tall: 2.6 } as const;
/**
 * The cloth against cliffs and trees: half its width, and from how low to how high. It gives, so this is less than is
 * drawn.
 */
export const BAG = { half: 3.4, low: 6.4, high: 15 } as const;
/** The middle of the cloth, about which it is as good as round, and how far it reaches from there. */
export const MIDDLE = 10.6;
export const REACH = 5;
/** The most who fit in one. */
export const SEATS = 4;
/** How far from the side of one they can climb in, in metres. */
export const NEAR = 1.8;
