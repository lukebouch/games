// The faces the lots show the street: false fronts, and the boardwalks and balconies before them.
import { FLOOR, type Kit, type Opening, type Rect, type Side } from '../../kit.ts';
import { BOARD, both, BRASS, GOLD, TIMBER } from '../parts.ts';
import { boards, clear, glow, IVORY, LAMPLIGHT, lettering, paint, shade } from './paint.ts';

/** A raised gilt frame, turned end posts and a little carved diamond set
 * into each shoulder. Everything sits against existing solid siding. */
function fascia(k: Kit, text: string, z: number, y: number, top: number, w: number, pw: number, size: number) {
  const c = paint(text);
  const mid = y + top / 2;
  const h = top - 0.32;
  k.deco(pw + 0.12, h + 0.12, 0.14, shade(c, 0.61), 0, mid - h / 2 - 0.06, z + 0.075);
  k.deco(pw, h, 0.08, GOLD, 0, mid - h / 2, z + 0.15);
  k.deco(pw - 0.16, h - 0.16, 0.07, c, 0, mid - h / 2 + 0.08, z + 0.201);
  lettering(k, text, mid, z + 0.247, size, IVORY);
  k.deco(pw + 0.46, 0.1, 0.16, c, 0, y + top + 0.04, z + 0.11);
  for (const s of both) {
    const x = s * (pw / 2 + 0.07);
    k.deco(0.18, top, 0.24, c, x, y, z + 0.085);
    for (const h of [y + 0.1, y + top - 0.18]) k.deco(0.23, 0.09, 0.26, GOLD, x, h, z + 0.1);
    if ((4 * text.length - 1) * size < pw - 1.42)
      k.deco(0.27, 0.27, 0.06, GOLD, x - s * 0.58, mid - 0.135, z + 0.245, { rz: Math.PI / 4 });
    const length = (w - pw) / 2 - 0.61;
    if (length < 1.1) continue;
    const at = s * (w / 2 - 0.5 - length / 2);
    k.deco(length, 0.12, 0.11, c, at, y + 0.29, z + 0.078);
    k.deco(0.49, 0.49, 0.115, c, at, y + 0.12, z + 0.101, { rz: Math.PI / 4 });
    k.deco(0.28, 0.28, 0.08, GOLD, at, y + 0.225, z + 0.146, { rz: Math.PI / 4 });
  }
}

/** A building on the street: its size, colours and word, and the openings in it, storey by storey. */
type Lot = {
  w: number;
  d: number;
  /** How far the panel of its false front rises over the roof. */
  top: number;
  c: string;
  trim: string;
  text: string;
  floors: Partial<Record<Side, Opening[]>>[];
  /** Gaps in the parapet of its roof. */
  gaps: [Side, number, number][];
};
/**
 * The face a lot shows the street: clapboards, corner boards, and over the roof deck a false front, braced from behind, with a cornice and the lot's word. Returns
 * the panel's width.
 */
export function front(k: Kit, { w, d, top, c, trim, text, floors, gaps }: Lot) {
  const z = d / 2;
  const y = floors.length * FLOOR;
  const pw = Math.max(4, 0.45 * w);
  const size = Math.min(0.22, (pw - 0.6) / (4 * text.length + 2));
  const bw = (4 * text.length + 2) * size;
  const mid = y + top / 2;
  const line = shade(c);
  k.off(pw, top - 0.8, 0.3, c, 0, y + 0.8, z - 0.15);
  k.deco(pw + 0.5, 0.18, 0.56, trim, 0, y + top, z - 0.15);
  k.deco(pw + 0.24, 0.12, 0.42, trim, 0, y + top - 0.12, z - 0.15);
  for (const s of both) {
    k.deco((w - pw) / 2 + 0.1, 0.1, 0.42, trim, (s * (w + pw + 0.2)) / 4, y + 0.8, z - 0.15);
    for (const j of both) k.deco(0.6, y + 0.8, 0.6, trim, s * (w / 2 - 0.2), 0, j * (z - 0.2));
    k.deco(0.12, (top - 0.3) * 1.42, 0.12, TIMBER, (s * pw) / 3, y + (top - 0.3) * -0.21, z - 0.3 - (top - 0.3) / 2, {
      rx: Math.PI / 4,
    });
  }
  const holes = (s: Side) => [
    ...floors.flatMap((o, f) => clear(o[s] ?? [], f * FLOOR)),
    ...gaps.filter(([side]) => side === s).map(([, at, width]): Rect => [at - width / 2, y, at + width / 2, y + 0.8]),
  ];
  // A blind at the head of each front window, lit from inside: by night the windows glow.
  floors.forEach((o, f) => {
    for (const [at, l, lo, hi] of o.s ?? []) {
      if (lo) k.deco(l - 0.04, 0.24, 0.06, LAMPLIGHT, at, f * FLOOR + hi - 0.25, z - 0.2, glow);
    }
  });
  boards(k, 'x', z, 1, 0.5 - w / 2, w / 2 - 0.5, 0.3, y + 0.75, line, holes('s'));
  k.deco(w - 1, 0.3, 0.1, trim, 0, y - 0.3, z);
  for (const s of both) {
    boards(k, 'z', (s * w) / 2, s, 0.5 - z, z - 0.5, 0.3, y + 0.75, line, holes(s > 0 ? 'e' : 'w'));
    k.deco(0.1, 0.3, d - 1, trim, (s * w) / 2, y - 0.3, 0);
  }
  boards(
    k,
    'x',
    z,
    1,
    -pw / 2,
    pw / 2,
    y + 0.95,
    y + top - 0.2,
    line,
    text === 'none' ? [] : [[-bw / 2 - 0.1, mid - 4 * size, bw / 2 + 0.1, mid + 4 * size]],
  );
  if (text !== 'none') fascia(k, text, z, y, top, w, pw, size);
  return pw;
}
/** Where a porch's posts stand: at its ends and every 3.5 m or so between, but in no doorway. */
export const posts = (w: number, s: Opening[], n = Math.max(1, Math.round(w / 3.5))) =>
  Array.from({ length: n + 1 }, (_, i) => (i / n - 0.5) * (w - 0.4)).filter(
    x => !s.some(q => !q[2] && Math.abs(x - q[0]) < 1),
  );
/** Paints a veranda in the colours of its sign. `edge` is its front, and y the underside of what its posts carry. */
function signwrite(k: Kit, sign: string, w: number, edge: number, y: number, xs: number[], deck: boolean) {
  const enamel = paint(sign);
  const at = edge - 0.2;
  for (const x of xs) {
    k.deco(0.27, 0.51, 0.27, enamel, x, 0, at);
    k.deco(0.29, 0.095, 0.29, BRASS, x, 0.51, at);
    k.deco(0.24, 0.16, 0.24, enamel, x, y - 0.36, at);
    k.deco(0.35, 0.07, 0.31, GOLD, x, y - 0.26, at);
  }
  // The edge of the upper deck is visible at eye level from the roofs
  // opposite. Smaller shops have a striped canvas valance instead.
  if (!deck) {
    valance(k, sign, w, edge, y);
    return;
  }
  k.deco(w + 0.18, 0.19, 0.13, enamel, 0, y, edge + 0.111);
  k.deco(w + 0.18, 0.074, 0.28, enamel, 0, y + 0.975, edge - 0.08);
  for (let i = 1; i < xs.length; i++) {
    const x = (xs[i - 1] + xs[i]) / 2;
    k.deco(0.49, 0.49, 0.08, enamel, x, y + 0.3, edge + 0.073, { rz: Math.PI / 4 });
    k.deco(0.23, 0.23, 0.07, GOLD, x, y + 0.43, edge + 0.114, { rz: Math.PI / 4 });
  }
}
function valance(k: Kit, sign: string, w: number, edge: number, y: number) {
  const enamel = paint(sign);
  const count = 2 * Math.round(w / 1.46) + 1;
  for (let i = 0; i < count; i++) {
    const width = (w + 0.36) / count;
    const x = width * (i + 0.5 - count / 2);
    const colour = i % 2 ? IVORY : sign === 'BARBER' && i % 4 ? '#22609e' : enamel;
    k.deco(width, 0.31, 0.095, colour, x, y - 0.14, edge + 0.22);
    k.deco(0.81 * width, 0.084, 0.09, colour, x, y - 0.22, edge + 0.22);
  }
}
/**
 * A boardwalk `d` out from a wall at z, and posts at `xs` carrying whatever has its underside at y: a roof nobody
 * stands on, or with `deck` a balcony and its railing.
 */
export function veranda(
  k: Kit,
  w: number,
  z: number,
  d: number,
  y: number,
  xs: number[],
  c: string,
  deck = false,
  sign = 'none',
) {
  const m = z + d / 2;
  k.deco(w, 0.03, d, BOARD, 0, 0, m);
  for (let x = 0.5 - w / 2; x < w / 2; x++) k.deco(0.04, 0.035, d, TIMBER, x, 0, m);
  for (const x of xs) {
    k.off(0.18, y, 0.18, c, x, 0, z + d - 0.2);
    for (const i of [1, 2]) k.deco(0.84 - i * 0.22, 0.1, 0.2, c, x, y - i * 0.1, z + d - 0.2);
  }
  if (sign !== 'none') signwrite(k, sign, w, z + d, y, xs, deck);
  if (!deck) {
    k.off(w + 0.3, 0.15, d + 0.15, TIMBER, 0, y, m + 0.075);
    k.deco(w + 0.36, 0.22, 0.08, c, 0, y - 0.04, z + d + 0.17);
    return;
  }
  k.box(w, 0.2, d, BOARD, 0, y, m);
  k.rail('x', 0, y + 0.2, z + d - 0.08, w, [], 0.7, BOARD);
  for (const s of both) k.rail('z', s * (w / 2 - 0.08), y + 0.2, m - 0.08, d - 0.16, [], 0.7, BOARD);
  k.deco(w + 0.1, 0.08, 0.26, c, 0, y + 0.9, z + d - 0.08);
  k.deco(w + 0.06, 0.2, 0.06, c, 0, y, z + d + 0.03);
  for (let x = 0.25 - w / 2; x < w / 2; x += 0.5) k.deco(0.1, 0.7, 0.05, c, x, y + 0.2, z + d + 0.02);
}
