import { arc, box, oval, paint, shape, TAU, type Pen } from './brush.ts';
import { COLORS } from '../../shared/protocol.ts';
import type { Rower } from './rules.ts';

const brown = '#743e2a',
  dark = '#3c2630',
  tan = '#efad64',
  cream = '#ffe7ba';
const orange = '#fa5f27';
export const foam = '#f9ffef';

/** Life ring, one metre across each side from the middle. */
export function ring(g: Pen, x: number, y: number, size: number) {
  g.save();
  g.translate(x, y);
  g.scale(size, size);
  const cap = g.lineCap;
  g.lineCap = 'butt';
  arc(g, 0, 0.07, 0.83, 0, TAU, '#742a23', 0.41);
  arc(g, 0, 0, 0.83, 0, TAU, orange, 0.35);
  for (let j = 0; j < 4; j++) {
    const start = (Math.PI * j) / 2 - 0.24;
    arc(g, 0, 0, 0.83, start, start + 0.48, foam, 0.36);
  }
  arc(g, 0, 0, 0.94, -2.8, -0.35, '#ffffff9e', 0.06);
  g.lineCap = cap;
  g.restore();
}

/** The pups have round ears, a pale muzzle and two paws just above the surface. */
export function otter(g: Pen, blink = false, helmet?: string) {
  for (const s of [-1, 1]) {
    oval(g, s * 0.79, -0.57, 0.27, 0.28, brown, dark, 0.085);
    oval(g, s * 0.8, -0.56, 0.15, 0.16, '#dd8357');
  }
  oval(g, 0, 0, 1, 0.86, brown, dark, 0.085);
  oval(g, 0, -0.1, 0.9, 0.7, '#a55a32');
  oval(g, 0, 0.24, 0.89, 0.59, tan);
  for (const s of [-1, 1]) {
    oval(g, s * 0.42, 0.03, 0.4, 0.39, tan);
    if (blink) arc(g, s * 0.44, -0.09, 0.14, 0.25, Math.PI - 0.25, dark, 0.08);
    else {
      oval(g, s * 0.43, -0.025, 0.127, 0.16, '#231b22');
      oval(g, s * 0.43 - 0.04, -0.084, 0.04, 0.053, 'white');
    }
    oval(g, s * 0.26, 0.33, 0.35, 0.26, cream);
    oval(g, s * 0.64, 0.22, 0.108, 0.058, '#f4916c');
    for (const y of [0.25, 0.41]) shape(g, [s * 0.52, y, s * 1.11, y + (y - 0.3) * 1.32], '', dark, 0.046);
  }
  arc(g, -0.13, 0.33, 0.13, 0, Math.PI, dark, 0.053);
  arc(g, 0.13, 0.33, 0.13, 0, Math.PI, dark, 0.053);
  oval(g, 0, 0.22, 0.2, 0.129, dark);
  oval(g, -0.05, 0.18, 0.069, 0.026, '#ad8273');
  if (helmet) {
    g.beginPath();
    g.ellipse(0, -0.27, 1.05, 0.81, 0, Math.PI, TAU);
    g.lineTo(0.98, -0.29);
    g.lineTo(-0.98, -0.29);
    g.closePath();
    paint(g, helmet, dark, 0.09);
    box(g, -1.1, -0.42, 2.2, 0.22, 0.11, helmet, dark, 0.08);
    arc(g, -0.18, -0.29, 0.59, -2.72, -1.66, '#fff9', 0.1);
    box(g, -0.11, -0.91, 0.22, 0.42, 0.05, foam);
  }
}

export function pup(g: Pen, size: number, t: number, safe: boolean) {
  g.save();
  g.scale(size, size);
  oval(g, 0, 0.44, 1.21, 0.69, '#0a435c8a');
  if (safe) ring(g, 0, 0.43, 1.15);
  else {
    oval(g, 0, 0.31, 1.23, 0.76, '', '#f4fff0', 0.1);
    oval(g, 0, 0.35, 1.44, 0.8, '', '#c3fff98c', 0.055);
  }
  g.translate(0, -0.24 + Math.sin(t * 4.5) * 0.085);
  otter(g, Math.cos(t * 2.3) > 0.993);
  for (const s of [-1, 1]) {
    oval(g, s * 0.62, 0.82, 0.24, 0.22, brown, dark, 0.072);
    oval(g, s * 0.62, 0.78, 0.16, 0.125, tan);
  }
  g.restore();
}

/** Upstream wake and the inflatable. Each seat gets its own helmet and blade. */
export function boat(
  g: Pen,
  players: readonly Rower[],
  me: number,
  t: number,
  turn: number,
  flash: boolean,
  angle = 0,
) {
  g.save();
  g.rotate(turn);
  oval(g, 0.14, 0.24, 1.84, 2.52, '#0034517d');
  box(g, -1.64, -2.46, 3.28, 5.04, 1.46, '#9c3822', dark, 0.12);
  box(g, -1.64, -2.56, 3.28, 4.99, 1.48, flash ? '#ff8451' : '#ff932a', dark, 0.09);
  box(g, -1.5, -2.48, 3, 4.7, 1.35, '#ffc935');
  box(g, -1.12, -2.04, 2.24, 3.92, 0.99, '#9c5329', '#fff38b', 0.09);
  box(g, -1.08, -1.88, 2.16, 3.72, 0.96, '#23434a');
  for (let i = -2; i <= 2; i++) {
    const w = Math.abs(i) === 2 ? 0.78 : 1;
    box(g, -w, i * 0.65 - 0.22, 2 * w, 0.49, 0.13, '#487070');
    box(g, -w + 0.07, i * 0.65 - 0.21, 2 * w - 0.14, 0.095, 0.04, '#759694');
  }
  for (const s of [-1, 1]) {
    for (const y of [-1.15, 0.78]) {
      box(g, s * 1.38 - 0.27, y, 0.54, 0.37, 0.05, '#ed6228');
      box(g, s * 1.39 - 0.23, y + 0.09, 0.46, 0.19, 0.04, '#fffae9');
    }
    box(g, s * 1.41 - 0.054, -0.68, 0.108, 1.35, 0.054, '#fff4ac');
    shape(g, [s * 1.38, -1.2, s * 1.61, -0.35, s * 1.39, 0.98], '', '#713c2b', 0.078);
  }
  ring(g, 0, -2.12, 0.52);
  const rows = Math.ceil(players.length / 2);
  for (const [i, p] of players.entries()) {
    const color = COLORS[p.color];
    const side = i % 2 === 0 ? -1 : 1;
    const only = i === players.length - 1 && i % 2 === 0;
    const x = only ? 0 : 0.61 * side;
    const y = (Math.floor(i / 2) - (rows - 1) / 2) * (rows === 4 ? 0.86 : 1.08) + 0.09;
    const strength = Math.hypot(p.dx, p.dy);
    const beat = Math.sin(t * (strength > 0.1 ? 8 : 3) + 0.43 * i);
    g.save();
    g.translate(x, y);
    g.save();
    g.rotate(side * beat * (0.14 + 0.23 * strength));
    const reach = side * (only ? 2.26 : 1.65);
    shape(g, [0, 0, reach, 0], '', dark, 0.15);
    shape(g, [0, 0, reach, 0], '', cream, 0.078);
    box(g, reach - 0.36, -0.16, 0.72, 0.32, 0.11, color, dark, 0.075);
    box(g, reach - 0.18, -0.11, 0.29, 0.06, 0.03, '#fff9');
    g.restore();
    oval(g, 0, 0, 0.48, 0.51, color, dark, 0.066);
    if (p.id === me) oval(g, 0, -0.08, 0.53, 0.55, '', foam, 0.093);
    g.translate(0, -0.09);
    g.scale(rows === 4 ? 0.406 : 0.46, rows === 4 ? 0.406 : 0.46);
    g.rotate(-angle);
    otter(g, false, color);
    g.restore();
  }
  g.restore();
}
