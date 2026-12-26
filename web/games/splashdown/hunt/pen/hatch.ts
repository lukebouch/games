// How dark places are filled in by pencil: strokes, scribbles for leaves and ripples for water.
import { hash, noise } from './noise.ts';

/** How far apart strokes are, how dark it has to be for the first set of them, and how much darker for each after it. */
const APART = 5.2;
const FIRST = 0.34;
const NEXT = 0.19;
/** How each set after the first is turned from it. */
const TURNS = [0, 0.7, -0.55];
/** Which way strokes go on each side a thing can have (boxes.ts NORMALS), and on the rest of them. */
const SLANTS = [1.12, 1.12, 0.08, 0.5];
const SLANT = 2.02;

/** Less of it the further off, in metres. */
const fading = (far: number) => Math.min(1, 0.45 + 40 / far);

/** Rows of little loops, each a bit out of line with the next, and closer where it is darker. */
export function scribbled(x: number, y: number, dark: number, far: number) {
  const size = 8.5 * Math.max(0.55, Math.min(1.25, 16 / far));
  const row = Math.floor(y / size);
  const across = x / size + (row & 1 ? 0.5 : 0);
  const col = Math.floor(across);
  const a = hash(col, row);
  const b = hash(row + 9, col);
  const dx = across - col - 0.5 - 0.22 * b;
  const dy = y / size - row - 0.55 - 0.2 * a;
  const off = Math.abs(Math.sqrt(dx * dx + dy * dy * 1.5) - (0.36 + 0.12 * a)) * size;
  let lead = 0;
  if (dy < 0.12 + 0.2 * b && a > 0.55 - dark * 1.75) lead = Math.max(0, 1.05 - off) * Math.min(0.8, 0.35 + dark * 0.7);
  if (dark > 0.55) {
    const slant = (x * 0.62 + y * 0.78) / 5 + 0.4 * noise(x / 30, y / 30);
    const beside = Math.abs(slant - Math.floor(slant) - 0.5) * 5;
    lead = Math.max(lead, Math.max(0, 1.05 - beside) * Math.min(1, (dark - 0.55) * 4) * 0.6);
  }
  return lead * fading(far);
}
/** Strokes, a set at a time as it gets darker, and turned with the side they are on. */
export function hatched(x: number, y: number, dark: number, far: number, face: number) {
  const slant = SLANTS[face] ?? SLANT;
  let lead = 0;
  for (let set = 0; set < TURNS.length; set++) {
    const from = FIRST + set * NEXT;
    if (dark < from) break;
    const a = slant + TURNS[set];
    const c = Math.cos(a);
    const s = Math.sin(a);
    const across = (x * s - y * c) / APART + 0.35 * noise(x / 40 + set * 9, y / 40);
    const row = Math.floor(across);
    const along = (x * c + y * s) / 34 + hash(row, set) * 5;
    const off = Math.abs(across - row - 0.5) * APART;
    const long = noise(along, row * 3.7 + set) * 0.5 + 0.5;
    const weight = Math.min(1, (dark - from) * 5 + 0.25);
    lead = Math.max(
      lead,
      Math.max(0, Math.min(1, 0.95 + 0.35 * weight - off)) *
        weight *
        (long > 0.17 ? 1 : 0.15) *
        (0.75 + 0.25 * noise(along * 3, row)),
    );
  }
  return lead * (0.62 * fading(far));
}
/** Water, a broken line here and there. */
export function rippled(x: number, y: number) {
  const down = y / 7 + noise(x / 50, y / 20) * 0.7;
  const row = Math.floor(down);
  const off = Math.abs(down - row - 0.5) * 7;
  return noise(x / 28 + hash(row, 7) * 9, row * 2.3) > 0.32 ? Math.max(0, 1 - off) * 0.5 : 0;
}
