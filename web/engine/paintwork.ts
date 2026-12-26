// Paint on the field: every splash's rectangles in one mesh, with what newer paint hides taken away. Or water, for a
// game played with that: the same splashes as dark wet patches that dry.
import { BufferAttribute, BufferGeometry, Mesh, type Material } from 'three';
import { centreOf, Cover, type Entry, type Part } from './cover.ts';
import { PAINT_KEPT } from './numbers.ts';
import { paintMaterial, WET_FOR } from './paint-material.ts';
import { plane, seedOf, type Tile } from './splat.ts';

export { WET_FOR } from './paint-material.ts';

/**
 * Rectangles of paint. A splash is about 6, more where it wraps trim. Paint wholly hidden under newer paint is taken
 * away and partly hidden paint cut down to what shows, so this holds the paint that can be seen. Only when it is full
 * does the oldest go to make room.
 */
const SQUARES = PAINT_KEPT * 8;
/** Seconds until a splash has stopped growing and dripping, and what it hides can go. */
const SETTLE = 2;
/** The deepest part of a fresh splat has lost its sheen by this age. */
export const DRY = 15;
/** Seconds until a wet patch is as wide as it gets. */
export const SETTLED = 0.9;
/** How to draw a splash's rectangles again when they are cut down or moved to another depth. */
type Splat = {
  face: ReturnType<typeof plane>;
  centre: number[];
  col: readonly number[];
  light: number[];
  shape: number[];
  radius: number;
  settled: number;
  slots: Map<Part, number[]>;
  entry?: Entry<Splat>;
};
export class Paintwork {
  readonly mesh: Mesh;
  private geo = new BufferGeometry();
  private pos = new BufferAttribute(new Float32Array(SQUARES * 12), 3);
  private nor = new BufferAttribute(new Int8Array(SQUARES * 16), 4, true);
  private col = new BufferAttribute(new Uint16Array(SQUARES * 16), 4, true);
  private lights = new BufferAttribute(new Uint8Array(SQUARES * 16), 4, true);
  // Where on the shape, and the fleck's radius (zero for a full splash).
  private local = new BufferAttribute(new Float32Array(SQUARES * 12), 3);
  // Seed, birth time and the two drips' lengths.
  private shape = new BufferAttribute(new Float32Array(SQUARES * 16), 4);
  private get all() {
    return [this.pos, this.nor, this.col, this.lights, this.local, this.shape];
  }
  readonly wet = { value: false };
  readonly elapsed = { value: 0 };
  /** How much of it rain has washed out where it lies in the open, 0 to 1. */
  readonly wash = { value: 0 };
  private cover = new Cover<Splat>();
  /** Oldest first. */
  private splats = new Set<Splat>();
  private free: number[] = [];
  private top = 0;
  private active = new Uint8Array(SQUARES);
  private dirty = new Set<number>();
  /** What a splash hid, to take away or cut down once it has settled. */
  private waiting: { at: number; gone: Splat[]; cut: Part[] }[] = [];
  readonly watery: boolean;
  private readonly settle: number;
  /** Everything it is drawn with. */
  readonly materials: Material[];
  constructor(watery = false) {
    this.watery = watery;
    this.settle = watery ? SETTLED : SETTLE;
    const idx = new Uint32Array(SQUARES * 6);
    for (let i = 0; i < SQUARES; i++) idx.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3], i * 6);
    this.geo.setIndex(new BufferAttribute(idx, 1));
    this.geo.setAttribute('position', this.pos);
    this.geo.setAttribute('normal', this.nor);
    this.geo.setAttribute('color', this.col);
    this.geo.setAttribute('light', this.lights);
    this.geo.setAttribute('local', this.local);
    this.geo.setAttribute('shape', this.shape);
    const m = paintMaterial(this);
    this.mesh = new Mesh(this.geo, m);
    this.materials = [m];
    this.mesh.frustumCulled = false;
    this.mesh.receiveShadow = true;
    this.mesh.renderOrder = 1;
    if (watery) {
      // Only the newest patch at each spot shows, so that where a stream plays is one wet place and not a pile of
      // darker and darker ones. Depth is laid down for them all first, before anything else that can be seen through.
      m.transparent = true;
      m.depthWrite = false;
      const first = paintMaterial(this, true);
      const under = new Mesh(this.geo, first);
      first.transparent = true;
      first.colorWrite = false;
      under.frustumCulled = false;
      under.renderOrder = -2;
      this.mesh.renderOrder = -1;
      this.mesh.add(under);
      this.materials.push(first);
    }
    this.geo.setDrawRange(0, 0);
  }
  clear() {
    this.cover.clear();
    this.splats.clear();
    this.free = [];
    this.top = 0;
    this.active.fill(0);
    this.dirty.clear();
    this.waiting = [];
    this.elapsed.value = this.wash.value = 0;
    this.geo.setDrawRange(0, 0);
  }
  /** Rectangles of one splash, with how far it has to drip and, for a fleck, its width. `born` is on `elapsed`. */
  add(
    tiles: readonly Tile[],
    at: readonly number[],
    n: readonly number[],
    seed: number,
    drips: readonly number[],
    fleck: number,
    col: readonly number[],
    light: ArrayLike<number>,
    born: number,
  ) {
    while (this.room() < tiles.length && this.splats.size) this.remove(this.splats.values().next().value!);
    const face = plane(n);
    const s: Splat = {
      face,
      centre: centreOf(tiles, at, face, fleck),
      col,
      light: Array.from(light),
      shape: [seedOf(seed), born, drips[0], drips[1]],
      radius: fleck / 2,
      settled: born + this.settle,
      slots: new Map(),
    };
    const { entry, buried, shrunk, moved } = this.cover.add(s, { tiles, at, n, seed, drips, fleck });
    s.entry = entry;
    this.splats.add(s);
    for (const part of entry.parts) this.place(s, part, part.tiles);
    for (const part of moved) this.deepen(part);
    if (buried.length || shrunk.length) this.waiting.push({ at: s.settled, gone: buried, cut: shrunk });
  }
  /** Takes away and cuts down what settled paint hides. */
  tidy() {
    const now = this.elapsed.value;
    // Oldest first, so the first that is still wet is where to stop.
    if (this.watery) {
      for (const s of this.splats) {
        if (s.shape[1] + WET_FOR > now) break;
        this.remove(s);
      }
    }
    if (!this.waiting.some(w => w.at <= now)) return;
    const due = this.waiting.filter(w => w.at <= now);
    this.waiting = this.waiting.filter(w => w.at > now);
    for (const w of due) {
      for (const s of w.gone) this.remove(s);
    }
    // Paint still growing over a part might not reach where it will, so what is under it stays for now. It is cut again
    // once that settles.
    for (const w of due) {
      for (const part of w.cut) {
        const s = (part.entry as Entry<Splat>).tag;
        const old = s.slots.get(part);
        if (!old || !this.splats.has(s)) continue;
        const tiles = this.cover.trim(part, over => over.tag.settled > now);
        if (!tiles || tiles.length > old.length + this.room()) continue;
        for (const i of old) this.release(i);
        this.place(s, part, tiles);
      }
    }
  }
  /** Water has washed off whatever is where `wet` says. */
  rinse(wet: (x: number, y: number, z: number) => boolean) {
    for (const s of this.splats) {
      if (wet(s.centre[0], s.centre[1], s.centre[2])) this.remove(s);
    }
  }
  private room() {
    return this.free.length + SQUARES - this.top;
  }
  private remove(s: Splat) {
    if (!this.splats.delete(s)) return;
    this.cover.drop(s.entry!);
    for (const slots of s.slots.values()) {
      for (const i of slots) this.release(i);
    }
  }
  /** Out of sight, for the next splash to use. */
  private release(i: number) {
    (this.pos.array as Float32Array).fill(0, i * 12, i * 12 + 12);
    this.active[i] = 0;
    this.free.push(i);
    this.dirty.add(i);
  }
  private place(s: Splat, part: Part, tiles: readonly Tile[]) {
    const slots: number[] = [];
    for (const t of tiles) {
      const i = this.free.pop() ?? this.top++;
      this.active[i] = 1;
      this.tile(i, t, s, part.layer);
      slots.push(i);
    }
    s.slots.set(part, slots);
  }
  /** To its part's new layer. */
  private deepen(part: Part) {
    const s = (part.entry as Entry<Splat>).tag;
    const slots = s.slots.get(part);
    if (!slots) return;
    const { ax, sign } = part.face;
    const P = this.pos.array as Float32Array;
    const off = Paintwork.offset(part.layer);
    part.tiles.forEach((t, k) => {
      const i = slots[k];
      for (let j = 0; j < 4; j++) P[(i * 4 + j) * 3 + ax] = t.p[ax] + sign * off;
      this.dirty.add(i);
    });
  }
  /** Newer paint sits a little further out, so it is drawn over older. */
  private static offset(layer: number) {
    return 0.006 + layer * 0.0007;
  }
  private tile(i: number, { p, w, h }: Tile, s: Splat, layer: number) {
    const { ax, sign, u, v } = s.face;
    const flip = sign > 0 !== (ax === 2);
    const at = s.centre;
    const c = s.col;
    const l = s.light;
    const shape = s.shape;
    const off = Paintwork.offset(layer);
    const P = this.pos.array as Float32Array;
    for (let k4 = 0; k4 < 4; k4++) {
      const right = (k4 === 1 || k4 === 2) !== flip;
      const top = k4 > 1;
      const a = ((right ? 1 : -1) * w) / 2;
      const b = ((top ? 1 : -1) * h) / 2;
      const j = i * 4 + k4;
      const o = j * 3;
      const q = j * 4;
      P[o + ax] = p[ax] + sign * off;
      P[o + u] = p[u] + a;
      P[o + v] = p[v] + b;
      for (let k = 0; k < 3; k++) {
        (this.nor.array as Int8Array)[q + k] = k === ax ? sign * 127 : 0;
        (this.col.array as Uint16Array)[q + k] = c[k] * 65535;
      }
      (this.col.array as Uint16Array)[q + 3] = 65535;
      this.local.setXYZ(j, p[u] + a - at[u], p[v] + b - at[v], s.radius);
      this.shape.setXYZW(j, shape[0], shape[1], shape[2], shape[3]);
      for (let k = 0; k < 4; k++) (this.lights.array as Uint8Array)[q + k] = Math.min(255, l[k] * (k < 3 ? 127 : 255));
    }
    this.dirty.add(i);
  }
  /** Sends what changed to the graphics card, in as few runs as it takes. */
  flush() {
    if (!this.dirty.size) return;
    const d = [...this.dirty].sort((a, b) => a - b);
    this.dirty.clear();
    for (let k = 0; k < d.length;) {
      let e = k;
      while (e + 1 < d.length && d[e + 1] === d[e] + 1) e++;
      for (const q of this.all) {
        q.addUpdateRange(d[k] * 4 * q.itemSize, (d[e] - d[k] + 1) * 4 * q.itemSize);
        q.needsUpdate = true;
      }
      k = e + 1;
    }
    let high = this.top;
    while (high > 0 && !this.active[high - 1]) high--;
    this.geo.setDrawRange(0, high * 6);
  }
  /** Once the card has them. */
  sent() {
    for (const q of this.all) q.clearUpdateRanges();
  }
  dispose() {
    this.geo.dispose();
    for (const m of this.materials) m.dispose();
  }
}
