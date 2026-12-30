// The map a visit, picture or soak test was asked for. The file name is stable even if the menu order changes.
import { MAPS, ISLAND } from '../games/splashdown/maps.ts';

const file = process.env.MAP ?? MAPS[ISLAND].file;
export const map = MAPS.findIndex(m => m.file === file);
if (map < 0) throw new Error(`Unknown map ${file}. Use one of ${MAPS.map(m => m.file).join(', ')}.`);
export const chosen = MAPS[map];
