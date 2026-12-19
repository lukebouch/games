import { preference } from '../input/store.ts';

const kept = preference<boolean>('battery-saver', false, v => (typeof v === 'boolean' ? v : undefined));
let on = kept.get();
/** Whether this device should draw fewer frames and pixels, to last longer on battery. It holds for every game. */
export const saving = () => on;
export function save(v: boolean) { on = v; kept.set(v); }
