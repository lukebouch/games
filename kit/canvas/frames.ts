import { preference } from '../input/store.ts';
import { saving } from './battery.ts';

/** How many frames a second may be drawn, at most. 0 draws on every refresh of the screen. */
export const FRAME_CAPS = [60, 120, 0] as const;
export type FrameCap = typeof FRAME_CAPS[number];
export const capName = (c: FrameCap) => (c ? `${c} FPS` : 'Unlimited');
const kept = preference<FrameCap>('frame-cap', 60, v => FRAME_CAPS.find(c => c === v));
let cap = kept.get();
/** The most frames a second this device draws, in every game. The battery saver draws 30. */
export const frameCap = (): FrameCap => cap;
export function setFrameCap(c: FrameCap) { cap = c; kept.set(c); }
/** Milliseconds between drawn frames, or 0 for every refresh. */
export const frameGap = () => (saving() ? 1000 / 30 : cap ? 1000 / cap : 0);
