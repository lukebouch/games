import type { Own, View } from './rules.ts';

/** How everything stood when the server last said so: `v` is what everyone sees, `own` only you. */
export type Snap = { time: number; v: View; own: Own };
