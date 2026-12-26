// The paper a sketch is on: old, folded in four at some time, a corner gone, and somebody's cup stood on it, or it got
// wet.
import { hash, noise } from './noise.ts';

const COLOUR = [236, 217, 178] as const;
/** How far a crease goes to either side, and how wide the ring a cup left is, in dots. */
const CREASE = 5;
const RING = 3.2;

export class Paper {
  /** The dot last looked at: how far it is from where the paper was torn, below 0 if there is none there. */
  left = 0;
  r = 0;
  g = 0;
  b = 0;
  /** How rough it is there, and how much ink takes, 0 to 1: a drawing stops short of the edge, raggedly. */
  grain = 0;
  cover = 0;
  private readonly w: number;
  private readonly h: number;
  private readonly seed: number;
  private readonly foldX: number;
  private readonly foldY: number;
  private readonly cupX: number;
  private readonly cupY: number;
  private readonly cup: number;
  private readonly torn: number;
  private readonly tear: number;
  constructor(w: number, h: number, seed: number) {
    this.w = w;
    this.h = h;
    this.seed = seed;
    this.foldX = w * (0.5 + 0.03 * hash(seed, 1));
    this.foldY = h * (0.5 + 0.03 * hash(seed, 2));
    this.cupX = w * (0.5 + 0.42 * hash(seed, 3));
    this.cupY = h * (0.5 + 0.44 * hash(seed, 4));
    this.cup = w * 0.075;
    this.torn = Math.floor((hash(seed, 5) + 1) * 2) & 3;
    this.tear = w * (0.05 + 0.025 * hash(seed, 6));
  }
  /** How much lighter or darker a fold is, `d` dots to one side of it. */
  private crease(d: number, along: number) {
    const a = Math.abs(d + noise(along / 30, this.seed) * 0.8);
    if (a < 1) return -11 - 7 * noise(along / 9, d);
    return a < CREASE ? (CREASE - a) * (d > 0 ? 2.1 : -1.4) : 0;
  }
  private stain(x: number, y: number) {
    const ring = Math.abs(Math.hypot(x - this.cupX, y - this.cupY) - this.cup - noise(x / 40, y / 40) * 3);
    return ring < RING ? (RING - ring) * 3.4 * Math.max(0, 0.6 + 0.7 * noise(x / 45 + 30, y / 45)) : 0;
  }
  /** Looks at one dot of it. False if there is nothing there: off the edge, or round the corner that has gone. */
  look(x: number, y: number): boolean {
    const { w, h, seed } = this;
    const fray = 5 + 3.4 * noise(x / 24 + seed, y / 24) + 1.7 * noise(x / 5, y / 5 + seed);
    const cornerX = this.torn & 1 ? w - x : x;
    const cornerY = this.torn & 2 ? h - y : y;
    const inside = Math.min(x, w - 1 - x, y, h - 1 - y, (cornerX + cornerY - this.tear) * 0.7);
    this.left = inside - fray;
    if (this.left <= 0) return false;
    // Blotches, fibres and a stain round the edges.
    const blot = noise(x / 130 + seed, y / 130) * 0.6 + noise(x / 38, y / 38 + seed) * 0.28;
    const grain = hash(x + seed, y) * 0.5 + noise(x / 2.4, y / 9) * 0.5;
    const ex = Math.min(x, w - x) / w;
    const ey = Math.min(y, h - y) / h;
    const rim = Math.max(0, 1 - Math.min(ex, ey) * 9 + blot * 0.35);
    const fold = this.crease(x - this.foldX, y) + this.crease(y - this.foldY, x);
    const stain = this.stain(x, y);
    const edge = this.left < 2 ? 26 : 0;
    this.r = COLOUR[0] + blot * 7 + grain * 3.4 - rim * 30 + fold - stain * 0.7 - edge;
    this.g = COLOUR[1] + blot * 9 + grain * 3.4 - rim * 38 + fold - stain * 1.2 - edge;
    this.b = COLOUR[2] + blot * 12 + grain * 3.4 - rim * 44 + fold * 0.9 - stain * 1.9 - edge;
    this.grain = grain;
    const inset = Math.min(ex * w, ey * h) - 16 - 13 * noise(x / 31 + 5, y / 31 + seed) - 5 * noise(x / 7, y / 7);
    this.cover = Math.max(0, Math.min(1, inset / 14));
    return true;
  }
}
