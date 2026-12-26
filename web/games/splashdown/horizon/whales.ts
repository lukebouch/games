// Every so often a whale leaps out over there, comes down flat, and shows its tail.
import { hash } from '../../../engine/kit.ts';
import { SOFT, SOLID, leap, whale } from './models.ts';
import { WHALES } from './routes.ts';
import { slap } from './sounds.ts';
import { mod, type Vista } from './vista.ts';

const { cos, floor, sin, PI } = Math;
/** Seconds from one whale to the next, and that its leap takes. */
const DIVE = 41;
const LEAP = 3.4;
/** Seconds after it first blows that it leaps, that its tail shows, and that it is all over, and how far into its leap it lands. */
const LEAPS = 6;
const TAIL = 11;
const OVER = 16;
const LANDS = LEAP * 0.86;
const BLUE = '#3f5570';

/** Where one comes up, which way it heads, and how many seconds ago it first blew. */
type Whale = { x: number; z: number; yaw: number; e: number };

export function drawWhales(v: Vista) {
  const n = floor(v.t / DIVE);
  const e = mod(v.t, DIVE);
  const { x, z } = WHALES[floor(hash(n, v.seed, 402) * WHALES.length)];
  const one = { x, z, yaw: hash(n, v.seed, 403) * 6.3, e };
  v.hear(slap, x, z, n * DIVE + LEAPS + LANDS, 0.3);
  if (e > OVER || !v.sees(x, v.sea + 8, z, 40)) return;
  blows(v, one);
  leaps(v, one);
  splashes(v, one);
  showsTail(v, one);
}

/** First it blows, so that whoever is looking that way has time to see it come. */
function blows(v: Vista, { x, z, e }: Whale) {
  v.boxes.light = SOFT;
  if (e >= 3) return;
  for (let i = 0; i < 5; i++) {
    const a = e / 3 - i * 0.07;
    if (a <= 0) continue;
    const wide = 1.6 + a * 2.4;
    const up = a * 12 * (1 - i * 0.12) - a * a * 6;
    v.at(x, 0, z).up(wide, 2.2, wide, '#eef8fc', sin(i * 2) * a * 2, up, 0);
  }
}

function leaps(v: Vista, { x, z, yaw, e }: Whale) {
  const u = (e - LEAPS) / LEAP;
  if (u <= 0 || u >= 1) return;
  const { y, nose, roll } = leap(u);
  whale(v.boxes, {
    x: x - sin(yaw) * (u - 0.5) * 22,
    y: v.sea + y,
    z: z - cos(yaw) * (u - 0.5) * 22,
    yaw,
    nose,
    roll,
  });
}

/** Water thrown up as it goes out, and far more as it comes back. */
function splashes(v: Vista, { x, z, yaw, e }: Whale) {
  v.boxes.light = SOFT;
  for (let i = 0; i < 26; i++) {
    const back = i > 7;
    const a = e - LEAPS - (back ? LANDS : 0.1) - (i % 4) * 0.05;
    const up = (back ? 15 : 9) * (0.5 + 0.7 * hash(i, 1, 404));
    const life = up / 4.9;
    if (a < 0 || a > life) continue;
    const way = i * 2.4;
    const out = (back ? 3 + 5.5 * a : 2 + 2 * a) * (0.6 + 0.6 * hash(i, 2, 404));
    const s = (back ? 4.6 : 2.6) * (1 - (a / life) * 0.7);
    const f = back ? -9 : 9;
    v.boxes.rig
      .reset()
      .move(x - sin(yaw) * f + sin(way) * out, v.sea - 1 + up * a - 4.9 * a * a, z - cos(yaw) * f + cos(way) * out)
      .ry(way)
      .box(s, s, s, i % 3 ? '#f3fbfd' : '#c8ebf4');
  }
}

/** Its tail last, straight up and then gone. */
function showsTail(v: Vista, { x, z, yaw, e }: Whale) {
  const u = (e - TAIL) / 4;
  if (u <= 0 || u >= 1) return;
  v.boxes.light = SOLID;
  const y = 11 * sin(u * PI) - 8;
  v.at(x - sin(yaw) * 20, y, z - cos(yaw) * 20)
    .ry(yaw)
    .up(2.4, 9, 2, BLUE)
    .up(4.4, 2.6, 1.6, BLUE, -2.6, 7.6)
    .up(4.4, 2.6, 1.6, BLUE, 2.6, 7.6)
    .up(2, 1.6, 1.6, BLUE, -5.4, 9.6)
    .up(2, 1.6, 1.6, BLUE, 5.4, 9.6);
}
