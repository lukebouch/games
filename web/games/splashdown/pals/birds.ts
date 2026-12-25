// What the ducks, their ducklings and the parrots among the pals look like: wildlife's own birds (wildlife/fowl.ts),
// dressed up a little.
import type { Rig } from '../../../kit/three/rig.ts';
import { GLINT, INK, type Pose } from '../wildlife/bones.ts';
import { chickOf, duckOf, macawOf, type Bird } from '../wildlife/fowl.ts';

/** One with something more to its head, seen from near. */
const topped = (b: Bird, more: (r: Rig, p: Pose) => void): Bird => ({
  ...b,
  head(r, p) {
    b.head(r, p);
    if (p.far < 2) more(r, p);
  },
});
/** How wide the beak of the parrot being drawn is open, 0 to 1. */
export const beak = { open: 0 };
export const DUCKS: readonly Bird[] = [
  duckOf('#8a6544', '#b48d62', '#a37b52', '#8a6544', null, '#e59038'),
  // A straw hat, for the sun.
  topped(duckOf('#f4f1ea', '#ffffff', '#ffffff', '#ffffff', null, '#ff9d2e'), r =>
    r
      .move(0, 0.125, -0.01)
      .rz(0.1)
      .box(0.27, 0.022, 0.27, '#f0cd78')
      .box(0.15, 0.075, 0.15, '#f6d98d', 0, 0.045, 0)
      .box(0.156, 0.028, 0.156, '#4f8fe0', 0, 0.026, 0)
      .box(0.045, 0.045, 0.02, '#ff6f91', 0.05, 0.035, -0.085),
  ),
  duckOf('#2b3140', '#363e50', '#1f6e58', '#1f7a5c', null, '#5e6675'),
  topped(duckOf('#4d4a8c', '#e8a04b', '#7a3a78', '#1f7f6a', '#fff6e6', '#e8483c'), r =>
    r
      .box(0.175, 0.055, 0.14, '#fff6e6', 0, 0.055, 0.005)
      .push()
      .move(0, 0.12, 0.05)
      .rx(-0.4)
      .box(0.09, 0.045, 0.17, '#e8713a', 0, 0, 0.02)
      .pop(),
  ),
  duckOf('#8b8f9c', '#d9d6d0', '#7a3f2a', '#17805a', '#fff6e6', '#ffc93f'),
];
const YELLOW = chickOf('#ffdf5c', '#f28a2c', true);
const BROWN = chickOf('#c99a5b', '#e59038', true);
const DARK = chickOf('#5d5a66', '#8f93a0', true);
/** What comes after each duck, in the order they go: the last of the rarest is not like the others. */
const CYGNET = chickOf('#a7a5ad', '#4a4852', true);
export const BROODS: readonly (readonly Bird[])[] = [
  [BROWN, BROWN, BROWN, BROWN],
  [YELLOW, YELLOW, YELLOW, YELLOW, YELLOW],
  [DARK, DARK, DARK, DARK],
  [BROWN, BROWN, BROWN, BROWN, BROWN],
  [YELLOW, YELLOW, YELLOW, YELLOW, CYGNET],
];
export const isCygnet = (b: Bird) => b === CYGNET;
const crest = (c: string, tall: number) => (r: Rig, p: Pose) => {
  if (p.far) return;
  for (let i = 0; i < 4; i++)
    r.push()
      .move(0, 0.13, 0.03 - i * 0.03)
      .rx(1.1 - i * 0.18 - p.alert * 0.75)
      .up(0.035, tall - i * 0.02, 0.035, c)
      .pop();
};
export const PARROTS: readonly Bird[] = [
  macawOf('#ef4137', '#ff4d34', '#ff733d', '#ffbd18', '#1674cc', '#fff1c9'),
  macawOf('#0a86c8', '#12a7b7', '#ffb52e', '#0f9ad8', '#284982', '#fff1c9'),
  macawOf('#45b04a', '#6cc24a', '#ffd23f', '#2f9e58', '#e2452f', '#fff1c9'),
  macawOf('#8f94a3', '#a9aebc', '#c5c9d4', '#7c8191', '#d63a3a', '#eceef3'),
  topped(macawOf('#fffaf2', '#ffffff', '#fff3d6', '#f3eee2', '#ffe27a', '#ffffff'), crest('#ffd23f', 0.17)),
  // Somebody's idea of a joke.
  topped(macawOf('#d8342e', '#e23c33', '#ff733d', '#2f9e58', '#1f4f9e', '#fff1c9'), (r, p) => {
    r.box(0.226, 0.075, 0.08, '#1b1b24', 0.004, 0.055, -0.075);
    r.box(0.225, 0.02, 0.215, '#1b1b24', 0, 0.09, -0.03);
    if (p.far) return;
    r.push()
      .move(0, 0.15, -0.01)
      .box(0.23, 0.05, 0.22, '#1b1b24')
      .box(0.3, 0.09, 0.04, '#1b1b24', 0, 0.03, -0.11)
      .box(0.18, 0.07, 0.16, '#1b1b24', 0, 0.05, 0.02)
      .box(0.31, 0.02, 0.045, '#ffc93f', 0, 0.075, -0.11)
      .box(0.05, 0.05, 0.02, GLINT, 0, 0.03, -0.135)
      .pop();
  }),
];
// A beak that opens as it speaks: its lower half, over the one that is drawn shut.
export const TALKERS = PARROTS.map(b =>
  topped(b, (r, p) => {
    if (beak.open > 0.05 && !p.far)
      r.push()
        .move(0, -0.02, -0.14)
        .rx(-0.7 * beak.open)
        .box(0.07, 0.035, 0.1, INK, 0, -0.02, -0.03)
        .pop();
  }),
);
