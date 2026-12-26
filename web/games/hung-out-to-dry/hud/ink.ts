// What is drawn over the game: the laundry, windsock and clothespins, in the same shapes and with the same ink round
// them as in it. It must load without three.js.
import {
  ACROSS,
  DOTS,
  DOWN,
  FLOWERS,
  GHOST,
  GINGHAM,
  HEARTS,
  KNIT,
  LAUNDRY,
  STARS,
  WIDE,
  edge,
  rows,
  wayOf,
  type Sheet,
} from '../line/cloth.ts';
import { CLOTH, INK } from '../scene/look.ts';
import { h } from '../../../kit/ui/parts.ts';

const n1 = (n: number) => Math.round(n * 10) / 10;
/** How big a metre of cloth is drawn. */
const SIZE = 13;
const at = (x: number, y: number) => `${n1(x * SIZE)} ${n1(y * SIZE)}`;
const shape = (pts: readonly (readonly [number, number])[]) =>
  pts.length > 2 ? `M${pts.map(([x, y]) => at(x, y)).join('L')}Z` : '';
/** What there is of a sheet between two heights and two sides. */
function part(s: Sheet, y0: number, y1: number, x0 = -9, x1 = 9) {
  const top = Math.max(y0, s.left[0][1]);
  const low = Math.min(y1, s.left.at(-1)![1]);
  if (top >= low) return '';
  const ys = [top, ...rows(s, 9).filter(y => y > top && y < low), low];
  const hold = (x: number) => Math.max(x0, Math.min(x1, x));
  const l = ys.map(y => [hold(edge(s.left, y)), y] as const);
  const r = ys.map(y => [hold(edge(s.right, y)), y] as const);
  return l.some((p, i) => r[i][0] - p[0] > 0.02) ? shape([...l, ...r.reverse()]) : '';
}
/**
 * A piece hanging from 0, 0: its outline, what is printed on it, and its trim. Prints are bigger than in the game, as
 * the pieces are smaller.
 */
function draw(kind: number, seed: number) {
  const { sheets, marks } = LAUNDRY[kind];
  const [print, base, other] = wayOf(kind, seed);
  const all = (n: number, f: (s: Sheet, i: number) => string) =>
    sheets.map(s => Array.from({ length: n }, (_, i) => f(s, i)).join('')).join('');
  const across = (every: number) => all(8, (s, i) => part(s, (i + 0.5) * every, (i + 1) * every));
  const down = (every: number) => all(12, (s, i) => part(s, -9, 9, (i - 6) * every, (i - 5.5) * every));
  const spots = (r: number) =>
    all(35, (s, i) => {
      const y = 0.24 + Math.floor(i / 7) * 0.32;
      const x = ((i % 7) - 3 + (Math.floor(i / 7) % 2) / 2) * 0.36;
      const fits = y < s.left.at(-1)![1] - r && x - r > edge(s.left, y) && x + r < edge(s.right, y);
      if (!fits) return '';
      const half = `a${n1(r * SIZE)} ${n1(r * SIZE)} 0 1 0`;
      return `M${at(x - r, y)}${half} ${n1(r * 2 * SIZE)} 0${half} ${n1(-r * 2 * SIZE)} 0`;
    });
  const made: Record<number, () => string[]> = {
    [ACROSS]: () => [across(0.32)],
    [WIDE]: () => [across(0.52)],
    [KNIT]: () => [across(0.4)],
    [DOWN]: () => [down(0.28)],
    [GINGHAM]: () => [across(0.32), down(0.32)],
    [DOTS]: () => [spots(0.08)],
    [STARS]: () => [spots(0.08)],
    [HEARTS]: () => [spots(0.1)],
    [FLOWERS]: () => [spots(0.09)],
    [GHOST]: () => [
      [-0.2, 0.2]
        .map(x =>
          shape([
            [x - 0.09, 0.4],
            [x + 0.09, 0.4],
            [x + 0.09, 0.66],
            [x - 0.09, 0.66],
          ]),
        )
        .join(''),
    ],
  };
  return {
    whole: sheets.map(s => part(s, -9, 9)).join(''),
    prints: made[print]?.() ?? [],
    faint: print === GINGHAM,
    trim: marks
      .filter(m => m.how === 'trim' && !m.wide)
      .map(m => shape(m.pts))
      .join(''),
    base,
    other,
  };
}
const drawn = new Map<string, ReturnType<typeof draw>>();
/** A piece of laundry and what holds it. `seed` picks how it is dyed, as it does in the game. */
export const Piece = ({ kind, seed }: { kind: number; seed: number }) => {
  const id = `${kind} ${LAUNDRY[kind].ways.indexOf(wayOf(kind, seed))}`;
  let p = drawn.get(id);
  if (!p) drawn.set(id, (p = draw(kind, seed)));
  return h(
    'g',
    null,
    h('path', { class: 'hd-edge', d: p.whole }),
    h('path', { d: p.whole, fill: p.base }),
    p.prints.map((d, i) => h('path', { key: i, d, fill: p.other, opacity: p.faint ? 0.55 : 1 })),
    h('path', { d: p.trim, fill: p.other === INK ? CLOTH.cream : p.other }),
    h('path', { class: 'hd-peg', d: 'M0-3V4' }),
  );
};
/** A length of rope. */
export const Rope = ({ d }: { d: string }) => h('g', { class: 'hd-rope' }, h('path', { d }), h('path', { d }));

/** A clothespin on a line at 0, 0. `f` is how much of it there is. */
export const Pin = ({ f }: { f: number }) => {
  const d = 'M-4.4-9-3.6 15Q-3.4 17-1.6 17L-.4 1 .4 1 1.6 17Q3.4 17 3.6 15L4.4-9Q0-12-4.4-9Z';
  return h(
    'g',
    { class: f >= 1 ? 'hd-pin' : 'hd-pin spent' },
    h('path', { d }),
    h('path', { class: 'wood', d, style: { clipPath: `inset(${Math.round((1 - f) * 100)}% 0 0)` } }),
    h('path', { class: 'spring', d: 'M-5.4 0H5.4' }),
  );
};
