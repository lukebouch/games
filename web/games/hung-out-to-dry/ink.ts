// What is drawn over the game: the laundry, windsock and clothespins, in the same shapes and with the same ink round them as in it. It must load without three.js.
import { OFFSET, SHEETS } from './cloth.ts';
import { CLOTH } from './look.ts';
import { h } from '../../kit/ui/parts.ts';

const n1 = (n: number) => Math.round(n * 10) / 10;
/** How big a metre of cloth is drawn. */
const SIZE = 13;
/** Each kind of laundry, hanging from 0, 0: its outline, and the bands across it. */
const PIECES = SHEETS.map((sheets, kind) => {
  const at = (x: number, y: number) => `${n1(x * SIZE)} ${n1(y * SIZE)}`, N = 6, B = 14;
  let whole = '', bands = '';
  sheets.forEach((s, k) => {
    const y = (u: number) => u * s.h + OFFSET[kind][k], pts: string[] = [];
    for (let i = 0; i <= N; i++) pts.push(at(s.left(i / N) * s.w, y(i / N)));
    for (let i = N; i >= 0; i--) pts.push(at(s.right(i / N) * s.w, y(i / N)));
    whole += `M${pts.join('L')}Z`;
    for (let i = 0; i < B; i++) {
      const a = i / B, b = (i + 1) / B;
      if (s.tint((s.left(a) + s.right(a)) / 2 + 0.2, (a + b) / 2) < 0.9) bands += `M${at(s.left(a) * s.w, y(a))}L${at(s.right(a) * s.w, y(a))}L${at(s.right(b) * s.w, y(b))}L${at(s.left(b) * s.w, y(b))}Z`;
    }
  });
  return { whole, bands };
});
/** The color of piece `i` on the line of whoever has this color, as flight.ts hangs it. */
export const clothOf = (i: number, kind: number, color: number) => CLOTH[(Math.imul(i * 5 + kind + color + 1, 2654435761) >>> 24) % CLOTH.length];
export const Piece = ({ kind, color }: { kind: number; color: string }) => {
  const p = PIECES[kind % PIECES.length];
  return h('g', null, h('path', { class: 'hd-edge', d: p.whole }), h('path', { d: p.whole, fill: color }), h('path', { class: 'hd-band', d: p.bands }));
};
/** A length of rope. */
export const Rope = ({ d }: { d: string }) => h('g', { class: 'hd-rope' }, h('path', { d }), h('path', { d }));

/** A clothespin on a line at 0, 0. `f` is how much of it there is. */
export const Pin = ({ f }: { f: number }) => {
  const d = 'M-4.4-9-3.6 15Q-3.4 17-1.6 17L-.4 1 .4 1 1.6 17Q3.4 17 3.6 15L4.4-9Q0-12-4.4-9Z';
  return h('g', { class: f >= 1 ? 'hd-pin' : 'hd-pin spent' }, h('path', { d }), h('path', { class: 'wood', d, style: { clipPath: `inset(${Math.round((1 - f) * 100)}% 0 0)` } }), h('path', { class: 'spring', d: 'M-5.4 0H5.4' }));
};
