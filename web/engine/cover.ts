// Which splash is on top of each pixel of paint, so paint hidden under newer paint can go.
// Shared by the browser, which frees the rectangles of buried splashes and keeps newer paint drawn above older,
// and the server, which leaves buried marks out of what joiners get.
// A pixel counts as the settled shape on the graphics card draws it: `distance` here, `shapeAt` there.
import { CELL, distance, form, merge, plane, PX, seedOf, snap, type Form, type Tile } from './splat.ts';

type Face = ReturnType<typeof plane>;
/**
 * Pixels this close to a shape's edge might go either way on the graphics card. They show the splash but hide nothing
 * under it.
 */
const EDGE = 1e-4;
/** Depth steps paint can stack on one plane, newer further out. */
export const LAYERS = 24;
/** The smallest fleck, as in `fleckAt`. */
const FLECK = 0.047;

/** Where the shape is measured from, on the grid of pixels. Flecks are measured from their one square. */
export function centreOf(tiles: readonly Tile[], at: readonly number[], face: Face, fleck: number) {
  const c = [...(fleck ? tiles[0].p : at)];
  c[face.u] = snap(c[face.u]);
  c[face.v] = snap(c[face.v]);
  return c;
}

/** The part of a splash on one plane: its rectangles, the pixels it surely draws and those on its very edge. */
export type Part = {
  id: number;
  key: string;
  tiles: Tile[];
  face: Face;
  sure: number[];
  edge: number[];
  layer: number;
  shown: number;
  entry: Entry<unknown>;
};
export type Entry<T> = { tag: T; parts: Part[]; buried: boolean; dropped: boolean };
type Plane = { chunks: Map<number, Uint32Array>; edges: Map<number, Part[]>; parts: Set<Part> };
/** A splash to cover with: its rectangles, the hit and its normal, the seed, the drips and, for a fleck, its width. */
export type Painted = {
  tiles: readonly Tile[];
  at: readonly number[];
  n: readonly number[];
  seed: number;
  drips: readonly number[];
  fleck?: number;
};

// Pixels on a plane are numbered from a corner far outside any map.
const OFF = 1 << 15;
const SPAN = 1 << 16;

export class Cover<T> {
  private planes = new Map<string, Plane>();
  private parts = new Map<number, Part>();
  private next = 0;
  /** Without layers, as on the server, nothing works out depths. */
  private layered: boolean;
  constructor(layered = true) {
    this.layered = layered;
  }
  clear() {
    this.planes.clear();
    this.parts.clear();
  }

  /**
   * Lays a splash over what is there. Says which older splashes are now wholly hidden, which are partly hidden and
   * could be trimmed, and which parts changed layer to keep newer ones above.
   */
  add(tag: T, s: Painted): { entry: Entry<T>; buried: T[]; shrunk: Part[]; moved: Part[] } {
    const face = plane(s.n);
    const fleck = s.fleck ?? 0;
    const shape: Shape = {
      centre: centreOf(s.tiles, s.at, face, fleck),
      form: fleck ? null : form(seedOf(s.seed)),
      half: Math.max(fleck / 2, FLECK),
      drips: s.drips,
    };
    const entry: Entry<T> = { tag, parts: [], buried: false, dropped: false };
    const covered = { buried: [] as T[], shrunk: new Set<Part>() };
    const moved: Part[] = [];
    for (const [key, tiles] of byPlane(s.tiles, face)) {
      let pl = this.planes.get(key);
      if (!pl) this.planes.set(key, (pl = { chunks: new Map(), edges: new Map(), parts: new Set() }));
      const part: Part = { id: ++this.next, key, tiles, face, sure: [], edge: [], layer: 0, shown: 0, entry };
      for (const t of tiles) pixels(t, shape, part);
      const layer = this.lay(pl, part, covered);
      part.layer = Math.min(layer, LAYERS - 1);
      this.parts.set(part.id, part);
      pl.parts.add(part);
      entry.parts.push(part);
      if (this.layered && layer >= LAYERS) moved.push(...this.relayer(pl));
    }
    // A splash that draws nothing once it settles is hidden from the start.
    if (!entry.parts.some(q => q.shown)) {
      entry.buried = true;
      covered.buried.push(tag);
    }
    return {
      entry,
      buried: covered.buried,
      shrunk: [...covered.shrunk].filter(p => !p.entry.buried),
      moved: moved.filter(p => p.entry !== entry),
    };
  }
  /** Give a part its pixels, noting what loses any. Returns the layer that is above whatever might show under it. */
  private lay(pl: Plane, part: Part, covered: { buried: T[]; shrunk: Set<Part> }) {
    let layer = 0;
    const above = (o: Part) => {
      layer = Math.max(layer, o.layer + 1);
    };
    const lose = (o: Part) => {
      above(o);
      covered.shrunk.add(o);
      if (--o.shown || o.entry.buried || o.entry.parts.some(q => q.shown)) return;
      o.entry.buried = true;
      covered.buried.push(o.entry.tag as T);
    };
    // Read ownership once, before replacing it. Edge pixels never take ownership.
    for (const p of part.edge) {
      const owner = this.parts.get(this.owner(pl, p));
      if (owner) above(owner);
      pl.edges.get(p)?.forEach(above);
    }
    for (const p of part.sure) {
      const owner = this.parts.get(this.owner(pl, p));
      if (owner) lose(owner);
      const edges = pl.edges.get(p);
      if (edges) {
        pl.edges.delete(p);
        edges.forEach(lose);
      }
      this.own(pl, p, part.id);
    }
    for (const p of part.edge) {
      const edges = pl.edges.get(p);
      if (edges) edges.push(part);
      else pl.edges.set(p, [part]);
    }
    part.shown = part.sure.length + part.edge.length;
    return layer;
  }

  /** Cuts a partly hidden part down to the squares that still show some of it, merged again. Null, and
   * the part left as it was, if nothing would go or it would take more than `most` rectangles.
   * What is cut is under newer paint for good, so it no longer counts for depths either. */
  trim(part: Part, showing: (over: Entry<T>) => boolean = () => false, most = Infinity): Tile[] | null {
    if (part.entry.dropped || part.entry.buried) return null;
    const pl = this.planes.get(part.key)!;
    const seen = new Set<number>();
    // Under paint that `showing` says to treat as not there yet, it still shows.
    const mine = (p: number) => {
      const o = this.owner(pl, p);
      return o === part.id || (!!o && showing(this.parts.get(o)!.entry as Entry<T>));
    };
    for (const p of part.sure) {
      if (mine(p)) seen.add(p);
    }
    for (const p of part.edge) {
      if (pl.edges.get(p)?.includes(part) || mine(p)) seen.add(p);
    }
    const { u, v } = part.face;
    const keep: Tile[] = [];
    const kept = new Set<number>();
    let all = 0;
    for (const t of part.tiles) {
      for (let a = 0; a < Math.round(t.w / CELL); a++) {
        for (let b = 0; b < Math.round(t.h / CELL); b++) {
          all++;
          const p: Tile['p'] = [...t.p];
          p[u] = t.p[u] - t.w / 2 + (a + 0.5) * CELL;
          p[v] = t.p[v] - t.h / 2 + (b + 0.5) * CELL;
          const i = Math.round((p[u] - CELL / 2) / PX) + OFF;
          const j = Math.round((p[v] - CELL / 2) / PX) + OFF;
          const four = [i * SPAN + j, i * SPAN + j + 1, (i + 1) * SPAN + j, (i + 1) * SPAN + j + 1];
          if (!four.some(q => seen.has(q))) continue;
          keep.push({ p, w: CELL, h: CELL });
          for (const q of four) kept.add(q);
        }
      }
    }
    if (keep.length === all) return null;
    const tiles = merge(keep, part.face);
    if (tiles.length > most) return null;
    part.tiles = tiles;
    part.sure = part.sure.filter(p => kept.has(p));
    part.edge = part.edge.filter(p => kept.has(p));
    return part.tiles;
  }

  /** Forgets a splash that is no longer drawn. */
  drop(entry: Entry<T>) {
    if (entry.dropped) return;
    entry.dropped = true;
    for (const part of entry.parts) {
      const pl = this.planes.get(part.key)!;
      for (const p of part.sure) {
        if (this.owner(pl, p) === part.id) this.own(pl, p, 0);
      }
      for (const p of part.edge) {
        const e = pl.edges.get(p)?.filter(q => q !== part);
        if (e?.length) pl.edges.set(p, e);
        else pl.edges.delete(p);
      }
      pl.parts.delete(part);
      this.parts.delete(part.id);
      if (!pl.parts.size) this.planes.delete(part.key);
    }
  }

  /** Each part as low as it can go and still be above everything under where it shows, oldest first. */
  private relayer(pl: Plane) {
    const top = new Map<number, number>();
    const moved: Part[] = [];
    for (const part of pl.parts) {
      let layer = 0;
      for (const p of part.sure) {
        if (this.owner(pl, p) === part.id) layer = Math.max(layer, (top.get(p) ?? -1) + 1);
      }
      for (const p of part.edge) layer = Math.max(layer, (top.get(p) ?? -1) + 1);
      layer = Math.min(layer, LAYERS - 1);
      for (const list of [part.sure, part.edge]) {
        for (const p of list) top.set(p, Math.max(top.get(p) ?? -1, layer));
      }
      if (layer !== part.layer) {
        part.layer = layer;
        moved.push(part);
      }
    }
    return moved;
  }

  private owner(pl: Plane, p: number) {
    return pl.chunks.get(chunk(p))?.[cell(p)] ?? 0;
  }
  private own(pl: Plane, p: number, id: number) {
    const k = chunk(p);
    let c = pl.chunks.get(k);
    if (!c) {
      if (!id) return;
      pl.chunks.set(k, (c = new Uint32Array(256)));
    }
    c[cell(p)] = id;
  }
}

const chunk = (p: number) => (Math.floor(p / SPAN) >> 4) * 4096 + ((p % SPAN) >> 4);
const cell = (p: number) => (Math.floor(p / SPAN) & 15) * 16 + ((p % SPAN) & 15);

/** A splash's rectangles by the plane they lie on, as trim lifts some of them out. */
function byPlane(tiles: readonly Tile[], { ax, sign }: Face) {
  const planes = new Map<string, Tile[]>();
  for (const t of tiles) {
    const key = `${ax}${sign}${Math.round(t.p[ax] * 1000)}`;
    const on = planes.get(key);
    if (on) on.push(t);
    else planes.set(key, [t]);
  }
  return planes;
}

/** The settled shape round its centre. A fleck has no form, only how wide it is, to `half`. */
type Shape = { centre: readonly number[]; form: Form | null; half: number; drips: readonly number[] };

/** Sorts the pixels of one of a part's rectangles into those the settled shape surely draws and those on its edge. */
function pixels(t: Tile, { centre, form: f, half, drips }: Shape, part: Part) {
  const { u, v } = part.face;
  const i0 = Math.round((t.p[u] - t.w / 2) / PX);
  const i1 = Math.round((t.p[u] + t.w / 2) / PX);
  const j0 = Math.round((t.p[v] - t.h / 2) / PX);
  const j1 = Math.round((t.p[v] + t.h / 2) / PX);
  for (let i = i0; i < i1; i++) {
    for (let j = j0; j < j1; j++) {
      const x = (i + 0.5) * PX - centre[u];
      const y = (j + 0.5) * PX - centre[v];
      const d = f ? distance(f, x, y, drips, -EDGE) : Math.max(Math.abs(x), Math.abs(y)) - half;
      if (d > EDGE) continue;
      (d < -EDGE ? part.sure : part.edge).push((i + OFF) * SPAN + j + OFF);
    }
  }
}
