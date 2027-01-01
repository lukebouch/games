// Draws the sides of boxes and of the ground into meshes: only what shows, in pieces small enough for their light.
import { cut } from '../kit.ts';
import { groundColour } from '../land/ground-colour.ts';
import type { Bounds, World } from '../world.ts';
import { FaceGrid } from './face-grid.ts';
import type { MeshOut } from './mesh-out.ts';
import { DAY } from './packed.ts';
import type { Quality } from './quality.ts';
import type { Shader } from './shader.ts';
import { faceKey, type SharedFaces } from './shared-faces.ts';
import { DOWN, OUT_AT, U_AT, V_AT } from './sides.ts';
import type { Solids } from './solids.ts';

/** Edges go on this far into what they meet, to seal the crack. */
const LAP = 0.0015;
// On the islands the cliff bands and the stacked layers of rock meet on one plane. A whole millimetre
// shows as a line of flickering pixels up close. Leave a sliver to cover rounding at T-junctions.
const ISLAND_LAP = 0.00015;
/** How far to either side of an edge to look for what it meets. */
const BESIDE = 0.004;
/** All four edges of a face, a bit each, as `emit` takes them. */
const ALL_EDGES = 15;
/** Faces this small have one light, and this narrow one for each end, in a quick bake. */
const SMALL = 1.05;
const NARROW = 0.65;

/** Where along an edge to look for what it meets: its middle, then near its ends. */
const PROBE_AT = [0, -0.9, 0.9];
/** Whether a quad on side `f` goes round by `u` first, so that it looks outwards. */
const turnsU = (f: number) => f === 0 || f === DOWN || f === 4;

/** How a face is drawn. */
export type Paint = {
  colour: readonly number[];
  /** Its light and bounced light all over, packed, or null to work them out. */
  light: number | null;
  bounce: number;
  /** Whether to leave out what is covered by boxes other than `not`. */
  hide: boolean;
  not: number;
  /** How far apart to take the light, in metres. */
  stretch: number;
};
/** For a face with nothing against it. */
export const showing = (colour: readonly number[], light: number | null, stretch: number): Paint => ({
  colour,
  light,
  bounce: 0,
  hide: false,
  not: -1,
  stretch,
});

export class Faces {
  /** Where faces go, and where those go that must not vanish with distance. */
  out: MeshOut;
  readonly fixed: MeshOut;
  /** Whether edges get lapped. */
  laps = true;

  /** The four corners of the quad at hand, and their light. */
  private readonly at = new Float64Array(12);
  private readonly light = [0, 0, 0, 0];
  private readonly bounce = [0, 0, 0, 0];
  private readonly middle = [0.5, 0.5, 0.5];
  private readonly probe = [0.5, 0.5, 0.5];
  private readonly bounds = new Float64Array(6);
  private readonly cells = new FaceGrid();
  private readonly overlap: number;
  private readonly w: World;
  private readonly quality: Quality;
  readonly solids: Solids;
  readonly shader: Shader;
  private readonly shared: SharedFaces;

  constructor(w: World, quality: Quality, solids: Solids, shader: Shader, shared: SharedFaces, out: MeshOut) {
    this.w = w;
    this.overlap = w.backdrop.land?.far ? ISLAND_LAP : LAP;
    this.quality = quality;
    this.solids = solids;
    this.shader = shader;
    this.shared = shared;
    this.out = this.fixed = out;
  }

  /** A colour from a map or a piece, as it is drawn. */
  colour(c: string) {
    return groundColour(c, this.w.backdrop.ground);
  }

  /** All six sides of a box. `id` is which of the world's it is, or -1 for one that isn't among them. */
  box(b: Bounds, id: number, paint: Paint) {
    const { bounds, out } = this;
    const { holed, permanent, holes } = this.shared;
    this.measure(b);
    for (let f = 0; f < 6; f++) {
      const at = bounds[OUT_AT[f]];
      const u0 = bounds[U_AT[f]];
      const v0 = bounds[V_AT[f]];
      const u1 = bounds[U_AT[f] + 3];
      const v1 = bounds[V_AT[f] + 3];
      const side = 1 << f;
      if (id >= 0 && permanent[id] & side) this.out = this.fixed;
      const omitted = id >= 0 && holed[id] & side ? holes.get(faceKey(id, f)) : undefined;
      if (!omitted) this.face(f, at, u0, v0, u1, v1, paint);
      else for (const r of cut([u0, v0, u1, v1], omitted)) this.face(f, at, r[0], r[1], r[2], r[3], paint);
      this.out = out;
    }
  }
  /** A box by itself, all lit alike, ready to be turned: whole sides, nothing lapped. */
  plainBox(b: Bounds, colour: readonly number[], light: number, bottom: boolean) {
    const { bounds } = this;
    this.measure(b);
    this.setLight(light, 0);
    for (let f = 0; f < 6; f++) {
      if (f === DOWN && !bottom) continue;
      const u = U_AT[f];
      const v = V_AT[f];
      this.place(f, bounds[OUT_AT[f]], bounds[u], bounds[v], bounds[u + 3], bounds[v + 3]);
      this.out.quad(this.at, f, colour, this.light, this.bounce);
    }
  }
  private measure(b: Bounds) {
    const { bounds } = this;
    bounds[0] = b.x0;
    bounds[1] = b.y0;
    bounds[2] = b.z0;
    bounds[3] = b.x1;
    bounds[4] = b.y1;
    bounds[5] = b.z1;
  }

  /** What shows of side `f` of something, `out` along its axis, and from `u0`, `v0` to `u1`, `v1` along its edges. */
  face(f: number, out: number, u0: number, v0: number, u1: number, v1: number, paint: Paint) {
    const { stretch, light } = paint;
    const whole = light !== null && !paint.hide;
    const nu = whole ? 1 : Math.max(1, Math.ceil((u1 - u0) / stretch - 0.01));
    const nv = whole ? 1 : Math.max(1, Math.ceil((v1 - v0) / stretch - 0.01));
    if (nu === 1 && nv === 1) {
      if (!this.covered(f, out, u0, v0, u1, v1, paint)) this.piece(f, out, u0, v0, u1, v1, paint);
      return;
    }
    const { cells } = this;
    cells.begin(f, out, u0, v0, u1, v1, nu, nv);
    let any = false;
    for (let j = 0; j < nv; j++) {
      for (let i = 0; i < nu; i++) {
        if (this.covered(f, out, cells.uAt(i), cells.vAt(j), cells.uAt(i + 1), cells.vAt(j + 1), paint)) continue;
        cells.mark(i, j);
        any = true;
      }
    }
    if (!any) return;
    if (light === null) cells.shadeWith(this.shader, this.quality.quick);
    else cells.fillWith(light, paint.bounce);
    this.mergeCells(f, out, paint);
  }
  /** Draw what `cells` has left in as few quads as the light allows. */
  private mergeCells(f: number, out: number, { colour, light }: Paint) {
    const { cells } = this;
    const { nu, nv, columns } = cells;
    const { lightSlack, bounceSlack } = this.quality;
    const blends = (i0: number, j0: number, i1: number, j1: number) =>
      light !== null || cells.blends(i0, j0, i1, j1, lightSlack, bounceSlack);
    // The second corner of a quad is along `u` on some sides and along `v` on others (`place`).
    const second = turnsU(f) ? 1 : 3;
    for (let j0 = 0; j0 < nv; j0++) {
      for (let i0 = 0; i0 < nu; i0++) {
        if (!cells.isOpen(i0, j0)) continue;
        let i1 = i0 + 1;
        while (i1 < nu && cells.isOpen(i1, j0) && blends(i0, j0, i1 + 1, j0 + 1)) i1++;
        let j1 = j0 + 1;
        while (j1 < nv && cells.rowOpen(j1, i0, i1) && blends(i0, j0, i1, j1 + 1)) j1++;
        cells.close(i0, j0, i1, j1);
        this.place(f, out, cells.uAt(i0), cells.vAt(j0), cells.uAt(i1), cells.vAt(j1));
        this.setCorner(0, cells.light[j0 * columns + i0], cells.bounce[j0 * columns + i0]);
        this.setCorner(second, cells.light[j0 * columns + i1], cells.bounce[j0 * columns + i1]);
        this.setCorner(2, cells.light[j1 * columns + i1], cells.bounce[j1 * columns + i1]);
        this.setCorner(4 - second, cells.light[j1 * columns + i0], cells.bounce[j1 * columns + i0]);
        const outer = (i0 === 0 ? 1 : 0) | (i1 === nu ? 2 : 0) | (j0 === 0 ? 4 : 0) | (j1 === nv ? 8 : 0);
        this.emit(this.out, f, colour, light !== DAY, outer);
      }
    }
  }
  /** Whether a piece is covered. If it is only partly, draw the rest of it here and now. */
  private covered(f: number, out: number, u0: number, v0: number, u1: number, v1: number, paint: Paint) {
    const { hide, not } = paint;
    if (!hide) return false;
    if (this.solids.buried(f, out, u0, v0, u1, v1, not)) return true;
    const upright = f >> 1 !== 1;
    const walls = upright && not >= 0 ? this.solids.walls(f, out, u0, v0, u1, v1, not) : null;
    if (!walls) return false;
    for (const r of cut([u0, v0, u1, v1], walls)) this.piece(f, out, r[0], r[1], r[2], r[3], paint);
    return true;
  }
  /** One quad. */
  private piece(f: number, out: number, u0: number, v0: number, u1: number, v1: number, paint: Paint) {
    this.place(f, out, u0, v0, u1, v1);
    if (paint.light !== null) this.setLight(paint.light, paint.bounce);
    else if (this.quality.quick) this.shadeQuickly(f);
    else {
      for (let i = 0; i < 4; i++) this.take(i, i, f);
    }
    this.emit(this.out, f, paint.colour, paint.light !== DAY);
  }

  /** Put the quad at hand on side `f` of something. */
  place(f: number, out: number, u0: number, v0: number, u1: number, v1: number) {
    const { at } = this;
    const axis = f >> 1;
    const u = U_AT[f];
    const v = V_AT[f];
    at[axis] = at[axis + 3] = at[axis + 6] = at[axis + 9] = out;
    const second = turnsU(f) ? 3 : 9;
    at[u] = u0;
    at[v] = v0;
    at[second + u] = u1;
    at[second + v] = v0;
    at[6 + u] = u1;
    at[6 + v] = v1;
    at[12 - second + u] = u0;
    at[12 - second + v] = v1;
  }
  setCorner(i: number, light: number, bounce: number) {
    this.light[i] = light;
    this.bounce[i] = bounce;
  }
  setLight(light: number, bounce: number) {
    for (let i = 0; i < 4; i++) this.setCorner(i, light, bounce);
  }
  /** Take the light half way between two corners of the quad at hand, for them both. */
  private take(a: number, b: number, f: number) {
    const { at, shader } = this;
    const mx = (at[0] + at[6]) * 0.5;
    const my = (at[1] + at[7]) * 0.5;
    const mz = (at[2] + at[8]) * 0.5;
    const x = (at[a * 3] + at[b * 3]) * 0.5;
    const y = (at[a * 3 + 1] + at[b * 3 + 1]) * 0.5;
    const z = (at[a * 3 + 2] + at[b * 3 + 2]) * 0.5;
    const shade = shader.shade(x, y, z, f, mx, my, mz);
    this.setCorner(a, shader.light[shade], shader.bounce[shade]);
    this.setCorner(b, shader.light[shade], shader.bounce[shade]);
  }
  /** Light a quad with as few samples as its size allows. */
  private shadeQuickly(f: number) {
    const { at } = this;
    const across = Math.abs(at[3] - at[0]) + Math.abs(at[4] - at[1]) + Math.abs(at[5] - at[2]);
    const down = Math.abs(at[9] - at[0]) + Math.abs(at[10] - at[1]) + Math.abs(at[11] - at[2]);
    if (across <= SMALL && down <= SMALL) {
      this.take(0, 2, f);
      this.setLight(this.light[0], this.bounce[0]);
    } else if (across <= NARROW) {
      this.take(0, 1, f);
      this.take(2, 3, f);
    } else if (down <= NARROW) {
      this.take(0, 3, f);
      this.take(1, 2, f);
    } else {
      for (let i = 0; i < 4; i++) this.take(i, i, f);
    }
  }

  /** Write the quad at hand. `edges` has a bit for each that may be lapped: from and to along `u`, then `v`. */
  emit(out: MeshOut, f: number, colour: readonly number[], lap: boolean, edges = ALL_EDGES) {
    if (lap && this.laps && edges) this.lap(f, edges);
    out.quad(this.at, f, colour, this.light, this.bounce);
  }
  /** Stretch the quad at hand over each edge where the surface it lies on goes on under something. */
  private lap(f: number, edges: number) {
    const { at, middle } = this;
    for (let k = 0; k < 3; k++) middle[k] = (at[k] + at[6 + k]) * 0.5;
    const axis = f >> 1;
    let edge = 1;
    for (let k = 0; k < 3; k++) {
      if (k === axis) continue;
      for (let sign = -1; sign <= 1; sign += 2) {
        const wanted = edges & edge;
        edge <<= 1;
        if (!wanted) continue;
        const a = (at[k] - middle[k]) * sign;
        const b = (at[6 + k] - middle[k]) * sign;
        const end = middle[k] + (a > b ? a : b) * sign;
        if (!this.meets(f, k, end + sign * BESIDE)) continue;
        for (let i = k; i < 12; i += 3) if ((at[i] - middle[k]) * sign > 0) at[i] = end + sign * this.overlap;
      }
    }
  }
  /** Whether, `beside` an edge across axis `k`, there is something behind the face but nothing in front of it. */
  private meets(f: number, k: number, beside: number) {
    const { at, middle, probe, solids } = this;
    const axis = f >> 1;
    const along = 3 - axis - k;
    const outwards = f & 1 ? -BESIDE : BESIDE;
    const half = at[along] - middle[along];
    probe[k] = beside;
    const probes = this.quality.quick || Math.abs(half) < 0.25 ? 1 : 3;
    for (let i = 0; i < probes; i++) {
      probe[along] = middle[along] + half * PROBE_AT[i];
      probe[axis] = middle[axis] - outwards;
      if (!solids.filled(probe[0], probe[1], probe[2])) continue;
      probe[axis] = middle[axis] + outwards;
      if (!solids.filled(probe[0], probe[1], probe[2])) return true;
    }
    return false;
  }
}
