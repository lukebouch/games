// A page's picture, from its page: whoever it is of, turned the way they stand in it, on their scrap of ground.
import { SHINE, dull, shine } from './coats.ts';
import { hash } from '../../paintball/kit.ts';
import { fitOf, lay, washOf } from './grounds.ts';
import type { Scene } from './painter.ts';
import type { Page } from './page.ts';

/** Drawn in this while nobody has seen it, as in the explorer's log. */
export const BLANK = '#cdb98a';
/** Colours that shine by themselves wherever they are. */
const GLOWS = new Set(['#9ffff0', '#7ff6ff', '#5cffd8', '#e8fffa', '#d9f6ff', '#e6fbff', '#d4f5ff', '#fdfeff', '#ffd6f2', SHINE]);
const LAMPS = new Set([...GLOWS, '#ff9fd8', '#ff5fb4', '#ffd98a', '#ffe2a0', '#7ffbe0', '#d6fff2', '#8ffbe0', '#a7f5df', '#7fe8cc', '#c8fff0']);
/** Nose to the left, and coming toward you a little, unless a page has it otherwise. */
const TURN = 0.5;
export function sceneOf(p: Page, seen: boolean, id?: string): Scene {
  const m = p.more?.find(q => q.id === id), on = m?.on ?? p.on, { fill, up } = fitOf(on), night = !!m?.night;
  return {
    who: r => { r.rx(-(m?.tip ?? p.tip ?? 0)).ry(-Math.PI / 2 + (p.turn ?? TURN)); if (night) shine(r); p.draw(r, id); if (night) dull(r); r.reset(); },
    round: (r, s) => lay(r, on, s, 1 + Math.floor(hash(p.id.length, p.id.charCodeAt(0) * 31 + p.id.charCodeAt(p.id.length - 1), 631) * 900)),
    fill: (m?.fill ?? p.fill ?? 1) * fill, up, night: night && seen, wash: !seen ? '#e9dcb6' : night ? '#1f2a55' : washOf(on), glows: night ? LAMPS : GLOWS, ...(seen ? {} : { blank: BLANK }),
  };
}
