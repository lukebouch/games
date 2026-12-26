// Draws the field and all on it, for the game and its tutorial. Everything is in the field's own units.
import { H, RADIUS, W, home, type Spot } from './physics.ts';
import { COLORS } from '../../shared/protocol.ts';
import { pen } from '../../shared/client/draw.ts';

export const INK = '#2a1c12';
const SHADE = '#1f3b1f44';
/** What never changes: grass and stumps. */
export function paintField(g: CanvasRenderingContext2D) {
  const { disc } = pen(g);
  g.beginPath();
  g.roundRect(0, 0, W, H, 0.5);
  g.fillStyle = '#7fb24d';
  g.fill();
  g.lineWidth = 0.16;
  g.strokeStyle = INK;
  g.stroke();
  g.save();
  g.clip();
  g.fillStyle = '#8bbd57';
  for (let x = 0; x < W; x += 4) g.fillRect(x, 0, 2, H);
  g.restore();
  for (let slot = 0; slot < 8; slot++) {
    const { x, y } = home(slot);
    disc(x, y + 0.1, 0.82, SHADE);
    disc(x, y, 0.78, '#8a5a34');
    disc(x, y, 0.62, '#d9a869');
    disc(x, y, 0.4, '#c48f53');
  }
}
/** Whose stump it is. */
export function paintHome(g: CanvasRenderingContext2D, slot: number, color: number) {
  const { x, y } = home(slot);
  pen(g).ring(x, y, 0.8, COLORS[color], 0.16);
}
export function paintAcorn(g: CanvasRenderingContext2D, x: number, y: number, size = 1) {
  g.save();
  g.translate(x, y);
  g.scale(size, size);
  g.lineWidth = 0.06;
  g.strokeStyle = INK;
  g.lineJoin = 'round';
  g.beginPath();
  g.moveTo(-0.17, -0.03);
  g.quadraticCurveTo(-0.15, 0.22, 0, 0.28);
  g.quadraticCurveTo(0.15, 0.22, 0.17, -0.03);
  g.closePath();
  g.fillStyle = '#d98f3c';
  g.fill();
  g.stroke();
  g.beginPath();
  g.roundRect(-0.23, -0.17, 0.46, 0.17, 0.07);
  g.fillStyle = '#7a4a26';
  g.fill();
  g.stroke();
  g.beginPath();
  g.moveTo(0, -0.17);
  g.lineTo(0.04, -0.28);
  g.stroke();
  g.restore();
}
type Look = Spot & { vx: number; vy: number; carry: number; color: number; rest: number };
export function paintSquirrel(g: CanvasRenderingContext2D, s: Look, face: number, now: number, mine = false) {
  const { disc, ring } = pen(g);
  const color = COLORS[s.color];
  const run = Math.min(1, Math.hypot(s.vx, s.vy) / 3);
  const wag = Math.sin(now * 14) * 0.16 * run;
  disc(s.x, s.y + 0.1, RADIUS * 1.05, SHADE);
  if (mine) ring(s.x, s.y, RADIUS * 1.35, '#fff', 0.07);
  g.save();
  g.translate(s.x, s.y);
  g.rotate(face);
  g.lineWidth = 0.07;
  g.strokeStyle = INK;
  const furry = (outline: () => void) => {
    g.beginPath();
    outline();
    g.fillStyle = color;
    g.fill();
    g.stroke();
  };
  furry(() => g.ellipse(-0.5, wag, 0.34, 0.23, wag, 0, 7)); // tail
  for (const side of [-1, 1]) furry(() => g.arc(0.05, side * 0.27, 0.13, 0, 7)); // ears
  furry(() => g.arc(0, 0, RADIUS * 0.92, 0, 7)); // body
  for (const y of [-0.13, 0.13]) {
    disc(0.18, y, 0.075, '#fff');
    disc(0.21, y, 0.04, INK);
  }
  disc(0.36, 0, 0.05, INK);
  g.restore();
  for (let i = 0; i < s.carry; i++) paintAcorn(g, s.x + (i - (s.carry - 1) / 2) * 0.32, s.y - 0.62, 0.8);
}
