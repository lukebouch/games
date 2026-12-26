// The snow of an avalanche as it is drawn: in columns a metre square, like the ground it lies on, that heave and jostle
// while it runs and stand still in steps once it has set. And the crack it begins with.
import { DynamicDrawUsage } from 'three';
import { rgb } from '../../../kit/three/color.ts';
import { TICK } from '../../../shared/protocol.ts';
import { hash } from '../../../engine/kit.ts';
import type { World } from '../../../engine/world.ts';
import type { Break } from '../wave/look.ts';
import { COLOUR, PLACE, crowd, disposeCrowd, sendCrowd } from './crowd.ts';
import { CELL } from './flow.ts';
import { CRACK, SIDE, type Slide, type Still } from './slide.ts';

/**
 * The most columns there can be, and how far down into the ground each goes, in metres, so that nobody sees under it.
 */
const MOST = 14_000;
const ROOT = 0.35;
const WIDE = SIDE * CELL;
/** Less than this of it isn't drawn, in metres. */
const LEAST = 0.07;
/** The most places it breaks at that are kept. */
const BREAKS = 90;
const WHITE = rgb('#f6f9fd');
const BLUE = rgb('#bccde0');
const DIRT = rgb('#8d7f72');
const DARK = rgb('#54688a');
/** How fast the crack runs along the slope, in metres a second. */
const RUNS = 26;

/** The steps of the flow on either side of now, `b` null while it isn't known, and how far it is from `a` to `b`. */
type Between = { a: Still; b: Still | null; part: number };
/** What is the same for every column in one frame. */
type Moment = {
  /** Seconds since the face cracked. */
  clock: number;
  /** How far the crack has opened, 0 to 1, and 0 again once it goes. */
  opening: number;
  /** How much of the way each is eased to where it should be. */
  ease: number;
  /** The steps of the flow on either side of now, and how far it is from the one to the other. */
  a: Still;
  b: Still;
  part: number;
  /** The ground as it stands with what has set. */
  high: Float64Array;
};
/** What is the same for every column in one cell: how deep the snow is there and how fast it goes, if it does. */
type Cell = { deep: number; v: number; moves: boolean; slab: boolean };

export class Drift {
  readonly mesh = crowd(MOST);
  /** Where its front is, for what flies off that. */
  readonly breaks: Break[] = [];
  /** How far down the hill its middle is from there, and how fast it goes on the whole, for the ears. */
  readonly heart = { x: 0, y: 0, z: 0, v: 0, much: 0 };
  private readonly s: Slide;
  private readonly w: World;
  /** The first column and row of the field that it is on. */
  private readonly x0: number;
  private readonly z0: number;
  /** How high it is drawn over the ground on every square metre, and a number of its own for each. */
  private readonly up = new Float32Array(WIDE * WIDE);
  private readonly seeds = new Float32Array(WIDE * WIDE);
  private readonly crown: Crown[];
  /** Frames drawn since it came to rest, and frames since the whole flow was done. */
  private still = 0;
  private last = 0;
  /** How many columns there are in this frame so far. */
  private n = 0;
  private readonly cell: Cell = { deep: 0, v: 0, moves: false, slab: false };

  constructor(w: World, s: Slide) {
    this.w = w;
    this.s = s;
    this.x0 = Math.round(s.x0 + w.w / 2);
    this.z0 = Math.round(s.z0 + w.d / 2);
    this.mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    this.mesh.instanceColor!.setUsage(DynamicDrawUsage);
    for (let k = 0; k < WIDE; k++) {
      for (let i = 0; i < WIDE; i++) this.seeds[k * WIDE + i] = hash(i + this.x0, k + this.z0, 611);
    }
    this.crown = crownOf(s);
  }

  /**
   * `t` ticks since it cracked, or below 0 while it holds, over the ground `high`.
   */
  draw(dt: number, t: number, { a, b, part }: Between, high: Float64Array, calm: boolean) {
    const { s, mesh } = this;
    // What has set and been drawn so needs no drawing again.
    const running = (t >= 0 && !s.done) || (t >= CRACK && this.last < 60);
    if (!running && this.still > 2) return;
    this.still = running ? 0 : this.still + 1;
    this.last = s.done ? this.last + 1 : 0;
    const now: Moment = {
      clock: t * TICK,
      opening: t >= 0 && t < CRACK ? t / CRACK : 0,
      ease: this.still ? 1 : 1 - Math.exp(-dt * 13),
      a,
      b: b ?? a,
      part,
      high,
    };
    this.n = 0;
    this.breaks.length = 0;
    this.columns(now, t >= CRACK);
    if (now.opening) this.crack(now, calm);
    mesh.count = this.n;
    sendCrowd(mesh, 0, this.n);
  }

  private columns(now: Moment, gone: boolean) {
    const { s, heart, cell } = this;
    const { i0, i1, k0, k1, bed } = s.flow;
    const { a, b, part } = now;
    heart.x = heart.y = heart.z = heart.v = heart.much = 0;
    for (let k = Math.max(1, k0); k < Math.min(SIDE - 1, k1); k++) {
      for (let i = Math.max(1, i0); i < Math.min(SIDE - 1, i1); i++) {
        const c = k * SIDE + i;
        const deep = a.deep[c] * (1 - part) + b.deep[c] * part;
        const v = gone ? Math.sqrt(b.vx[c] * b.vx[c] + b.vz[c] * b.vz[c]) : 0;
        cell.deep = deep;
        cell.v = v;
        cell.moves = v > 0.55 && deep > 0.1;
        cell.slab = s.slab[c] === 1;
        if (cell.moves) {
          const much = deep * v;
          heart.x += (s.x0 + (i + 0.5) * CELL) * much;
          heart.z += (s.z0 + (k + 0.5) * CELL) * much;
          heart.y += bed[c] * much;
          heart.v += v * much;
          heart.much += much;
          if (v > 4 && deep > 0.25 && this.breaks.length < BREAKS) this.front(now, i, k);
        }
        for (let j = 0; j < CELL * CELL; j++) this.column(now, c, i * CELL + (j % CELL), k * CELL + (j >> 1));
      }
    }
    if (heart.much > 0) {
      heart.x /= heart.much;
      heart.y /= heart.much;
      heart.z /= heart.much;
      heart.v /= heart.much;
    }
  }

  /** It breaks where there is none of it yet a little further the way it goes, and here and there behind that. */
  private front({ b }: Moment, i: number, k: number) {
    const { s, cell, seeds } = this;
    const { deep, v } = cell;
    const c = k * SIDE + i;
    const vx = b.vx[c];
    const vz = b.vz[c];
    const foot = s.flow.bed[c];
    const first = b.deep[c + Math.round(vx / v) + Math.round(vz / v) * SIDE] < 0.1;
    if (!first && seeds[k * CELL * WIDE + i * CELL] >= 0.05) return;
    this.breaks.push({
      x: s.x0 + (i + 0.5) * CELL,
      z: s.z0 + (k + 0.5) * CELL,
      vx,
      vz,
      hard: Math.min(1, v / 13) * (first ? 1 : 0.4),
      top: foot + deep + 0.7,
      foot,
      wall: false,
    });
  }

  /** The column of cell `c` on the square metre `p` across and `r` down from its corner. */
  private column(now: Moment, c: number, p: number, r: number) {
    const { w, s, up, seeds, x0, z0, cell } = this;
    const { clock, opening } = now;
    const { moves, v, slab } = cell;
    const here = r * WIDE + p;
    const o = (z0 + r) * w.w + x0 + p;
    const ground = w.terrain.h[o];
    const seed = seeds[here];
    let want = now.high[o] - ground;
    if (moves && want < 0.01) want = this.tossed(now, c, p, r, ground, seed);
    up[here] += (want - up[here]) * now.ease;
    const tall = up[here];
    if (tall < LEAST || this.n >= MOST) return;
    const tilt = moves ? Math.min(0.22, v * 0.02) : opening * opening * 0.1;
    const lean = Math.sin(clock * (3 + seed * 4) + seed * 90) * tilt;
    const over = Math.cos(clock * (2.5 + seed * 5) + seed * 50) * tilt;
    // Before it goes, the slab breaks up and creeps.
    const creep = opening && slab ? opening * opening * opening * (0.3 + 0.7 * seed) : 0;
    const m = this.mesh.instanceMatrix.array;
    const at = this.n * PLACE;
    m[at] = 1;
    m[at + 1] = lean;
    m[at + 2] = 0;
    m[at + 3] = 0;
    m[at + 4] = -lean * 0.4;
    m[at + 5] = tall + ROOT;
    m[at + 6] = -over * 0.4;
    m[at + 7] = 0;
    m[at + 8] = 0;
    m[at + 9] = over;
    m[at + 10] = 1;
    m[at + 11] = 0;
    m[at + 12] = p + x0 - w.w / 2 + 0.5 + s.face.dx * creep;
    m[at + 13] = ground + (tall - ROOT) / 2 - creep * 0.25;
    m[at + 14] = r + z0 - w.d / 2 + 0.5 + s.face.dz * creep;
    m[at + 15] = 1;
    // Mostly white, bluer where it is broken, and here and there a clod of the hill in it.
    let blue = 0.24 * seed * seed;
    if (moves) blue = 0.12 + 0.5 * Math.abs(Math.sin(clock * 3 + seed * 70)) * Math.min(1, v / 7);
    else if (slab && !s.n) blue = 0.05 * seed;
    const dirt = !slab && seed > 0.985 && s.n ? 0.6 : 0;
    const shade = 0.94 + 0.06 * seed;
    const colours = this.mesh.instanceColor!.array;
    for (let x = 0; x < COLOUR; x++) {
      const base = WHITE[x] + (BLUE[x] - WHITE[x]) * blue;
      colours[this.n * COLOUR + x] = (base + (DIRT[x] - base) * dirt) * shade;
    }
    this.n++;
  }

  /** How high over the ground snow on the move stands there: it tumbles as it goes, a piece at a time. */
  private tossed({ a, b, part, clock }: Moment, c: number, p: number, r: number, ground: number, seed: number) {
    const { bed } = this.s.flow;
    const { deep, v } = this.cell;
    // Between the four cells round it, as it is for whoever is in it.
    const right = p % CELL;
    const below = r % CELL;
    const o = (below ? c : c - SIDE) - (right ? 0 : 1);
    const x = right ? 0.25 : 0.75;
    const y = below ? 0.25 : 0.75;
    const nw = bed[o] + a.deep[o] * (1 - part) + b.deep[o] * part;
    const ne = bed[o + 1] + a.deep[o + 1] * (1 - part) + b.deep[o + 1] * part;
    const s = o + SIDE;
    const sw = bed[s] + a.deep[s] * (1 - part) + b.deep[s] * part;
    const se = bed[s + 1] + a.deep[s + 1] * (1 - part) + b.deep[s + 1] * part;
    const top = (nw * (1 - x) + ne * x) * (1 - y) + (sw * (1 - x) + se * x) * y;
    const tumble = Math.min(0.5, v * 0.035) * Math.sin(clock * (4 + seed * 5) + seed * 40) * Math.min(1, deep * 1.5);
    return Math.min(top - ground, deep * 1.8 + 0.1) + tumble;
  }

  /** It runs from the middle of the top edge out to both sides, and gapes. */
  private crack({ clock, high }: Moment, calm: boolean) {
    const across = this.w.w;
    const places = this.mesh.instanceMatrix.array;
    const colours = this.mesh.instanceColor!.array;
    for (const c of this.crown) {
      const late = clock - c.far / RUNS;
      if (late < 0 || this.n >= MOST) continue;
      const i = Math.floor(c.x + across / 2);
      const k = Math.floor(c.z + this.w.d / 2);
      const top = Math.max(high[k * across + i], high[k * across + i - 1], high[(k - 1) * across + i]);
      const gape = Math.min(1, late * 2.5) * (0.16 + 0.3 * Math.min(1, clock / 2.4));
      const shake = calm ? 0 : Math.sin(clock * 60 + c.far) * 0.02 * Math.max(0, 1 - late);
      const o = this.n * PLACE;
      places.fill(0, o, o + PLACE);
      places[o] = c.along === 'x' ? CELL * 1.06 : gape;
      places[o + 5] = 0.12;
      places[o + 10] = c.along === 'x' ? gape : CELL * 1.06;
      places[o + 12] = c.x + shake;
      places[o + 13] = top + 0.01;
      places[o + 14] = c.z + shake;
      places[o + 15] = 1;
      for (let x = 0; x < COLOUR; x++) colours[this.n * COLOUR + x] = DARK[x];
      this.n++;
    }
  }

  /** Some of what had set has been cleared away. */
  stir() {
    this.last = Math.min(this.last, 20);
  }

  dispose() {
    disposeCrowd(this.mesh);
  }
}

/** One side of a cell where the face breaks open: its middle, how far that is from the middle of the face, and its way. */
type Crown = { x: number; z: number; far: number; along: 'x' | 'z' };
const SIDES = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
] as const;
/** Where it breaks open: along whichever sides of the face look up the hill. */
function crownOf({ face, slab, x0, z0 }: Slide): Crown[] {
  const { dx, dz, x, z } = face;
  const crown: Crown[] = [];
  for (let k = 1; k < SIDE - 1; k++) {
    for (let i = 1; i < SIDE - 1; i++) {
      const c = k * SIDE + i;
      if (!slab[c]) continue;
      for (const [p, q] of SIDES) {
        if (slab[c + p + q * SIDE] || p * dx + q * dz >= -0.3) continue;
        const cx = x0 + (i + 0.5 + p / 2) * CELL;
        const cz = z0 + (k + 0.5 + q / 2) * CELL;
        crown.push({ x: cx, z: cz, far: Math.abs((cx - x) * -dz + (cz - z) * dx), along: p ? 'z' : 'x' });
      }
    }
  }
  return crown;
}
