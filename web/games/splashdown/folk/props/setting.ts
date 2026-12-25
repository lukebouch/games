// How what stands about the island's people is to be drawn, and the colours several of them share.
export const RED = '#c0503e';
export const LOAM = '#5b3f2b';
/**
 * How they are to be drawn: `far` as in Pose, `t` the seconds, `turn` how far round to the left whoever works there is,
 * `busy` whether they are at it now, `dark` whether it is night, and `less` what is missing. `glow` as in Pose.
 */
export type Setting = {
  far: number;
  t: number;
  turn: number;
  busy: boolean;
  dark: boolean;
  less: string;
  glow(on: boolean): void;
};
