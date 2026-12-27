import { preference } from '../input/store.ts';

const kept = preference<boolean>('battery-saver', false, v => (typeof v === 'boolean' ? v : undefined));
let on = kept.get();
/** Whether this device should draw fewer frames and pixels, to last longer on battery. It holds for every game. */
export const saving = () => on;
export function save(v: boolean) {
  on = v;
  kept.set(v);
}

let eased = false;
/**
 * Whether 3D games should draw as cheaply as they can whatever lighting was chosen, as an admin asked for this player.
 * Unlike the battery saver it draws every frame, and it is forgotten when they leave the room.
 */
export const easing = () => eased;
export const ease = (on: boolean) => void (eased = on);

/** The FPS caps a player can choose, slowest first. 0 draws every refresh of the screen. */
export const CAPS = [30, 40, 60, 90, 120, 144, 0] as const;
const keptCap = preference<number>('fps-cap', 0, v => CAPS.find(c => c === v));
let cap: number = keptCap.get();
/** The most frames a second this device draws, in every game, or 0 for as many as the screen shows. */
export const capped = () => cap;
export function setCap(v: number) {
  cap = v;
  keptCap.set(v);
}
