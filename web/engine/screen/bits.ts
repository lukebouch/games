// The bits of a control's buttons that everything here goes by, besides JUMP and CROUCH (control.ts). A game may give
// others a meaning of its own, but not these: a test in each game that uses this checks that it agrees.

export const FIRE = 4;
export const RELOAD = 8;
/** Throws or places what is in hand, once for each control that has it. */
export const USE = 128;
/** They look down what is in hand. */
export const ZOOM = 256;
export const DROP = 1048576;
