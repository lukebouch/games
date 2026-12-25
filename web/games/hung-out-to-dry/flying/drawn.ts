import type { Trail } from '../line/line.ts';
/** A plane as it is drawn, between one view and the next. */
export type Drawn = {
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  w: number;
  roll: number;
  side: number;
  v: number;
  flags: number;
  on: boolean;
  life: number;
  trail: Trail;
  hang: number[];
};
