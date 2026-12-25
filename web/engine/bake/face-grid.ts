// A face cut into cells with the light taken at every corner, and put together again wherever the light allows it.
import { Corners } from './packed.ts';
import type { Shader } from './shader.ts';

/** A side this narrow has its light taken along its middle, in a quick bake. */
const THIN = 0.55;

const lights = new Corners();
const bounces = new Corners();

export class FaceGrid {
  /** Cells along each edge, and corners in a row. */
  nu = 1;
  nv = 1;
  columns = 2;
  private f = 0;
  private out = 0.5;
  private u0 = 0.5;
  private v0 = 0.5;
  private u1 = 0.5;
  private v1 = 0.5;
  private du = 0.5;
  private dv = 0.5;
  /** Whether each cell is still to be drawn. */
  private open = new Uint8Array(64);
  /** The light at each corner, and whether it was taken. */
  light = new Uint32Array(81);
  bounce = new Uint32Array(81);
  private taken = new Uint8Array(81);

  begin(f: number, out: number, u0: number, v0: number, u1: number, v1: number, nu: number, nv: number) {
    this.f = f;
    this.out = out;
    this.u0 = u0;
    this.v0 = v0;
    this.u1 = u1;
    this.v1 = v1;
    this.nu = nu;
    this.nv = nv;
    this.columns = nu + 1;
    this.du = (u1 - u0) / nu;
    this.dv = (v1 - v0) / nv;
    const cells = nu * nv;
    const corners = this.columns * (nv + 1);
    if (this.open.length < cells) this.open = new Uint8Array(cells);
    if (this.light.length < corners) {
      this.light = new Uint32Array(corners);
      this.bounce = new Uint32Array(corners);
      this.taken = new Uint8Array(corners);
    }
    this.open.fill(0, 0, cells);
    this.taken.fill(0, 0, corners);
  }
  /** Where a line of the grid is along each edge. */
  uAt(i: number) {
    return this.u0 + this.du * i;
  }
  vAt(j: number) {
    return this.v0 + this.dv * j;
  }
  isOpen(i: number, j: number) {
    return this.open[j * this.nu + i] === 1;
  }
  mark(i: number, j: number) {
    this.open[j * this.nu + i] = 1;
  }

  /** Give every corner of what is left to draw the same light. */
  fillWith(light: number, bounce: number) {
    const corners = this.columns * (this.nv + 1);
    this.light.fill(light, 0, corners);
    this.bounce.fill(bounce, 0, corners);
  }
  /** Take the light at every corner of what is left to draw. */
  shadeWith(shader: Shader, quick: boolean) {
    const thinU = quick && this.nu === 1 && this.u1 - this.u0 <= THIN;
    const thinV = quick && this.nv === 1 && this.v1 - this.v0 <= THIN;
    for (let j = 0; j < this.nv; j++) {
      for (let i = 0; i < this.nu; i++) {
        if (!this.isOpen(i, j)) continue;
        this.take(shader, i, j, thinU, thinV);
        this.take(shader, i + 1, j, thinU, thinV);
        this.take(shader, i, j + 1, thinU, thinV);
        this.take(shader, i + 1, j + 1, thinU, thinV);
      }
    }
  }
  private take(shader: Shader, i: number, j: number, thinU: boolean, thinV: boolean) {
    const { taken, columns } = this;
    const at = j * columns + i;
    if (taken[at]) return;
    taken[at] = 1;
    // Across a thin face, the light is the same as at the other edge.
    let across = -1;
    if (thinU && i === 1 && taken[j * columns]) across = j * columns;
    else if (thinV && j === 1 && taken[i]) across = i;
    if (across >= 0) {
      this.light[at] = this.light[across];
      this.bounce[at] = this.bounce[across];
      return;
    }
    const axis = this.f >> 1;
    const { out } = this;
    const midU = (this.u0 + this.u1) * 0.5;
    const midV = (this.v0 + this.v1) * 0.5;
    const u = thinU ? midU : this.uAt(i);
    const v = thinV ? midV : this.vAt(j);
    const shade = shader.shade(
      axis === 0 ? out : u,
      axis === 0 ? u : axis === 1 ? out : v,
      axis === 2 ? out : v,
      this.f,
      axis === 0 ? out : midU,
      axis === 0 ? midU : axis === 1 ? out : midV,
      axis === 2 ? out : midV,
    );
    this.light[at] = shader.light[shade];
    this.bounce[at] = shader.bounce[shade];
  }

  /** Whether the light over a rectangle of cells is near enough what its four corners alone would give. */
  blends(i0: number, j0: number, i1: number, j1: number, lightSlack: number, bounceSlack: number) {
    const { light, bounce, columns } = this;
    const c00 = j0 * columns + i0;
    const c10 = j0 * columns + i1;
    const c11 = j1 * columns + i1;
    const c01 = j1 * columns + i0;
    lights.set(light[c00], light[c10], light[c11], light[c01]);
    bounces.set(bounce[c00], bounce[c10], bounce[c11], bounce[c01]);
    bounces.splitsFirst = lights.splitsFirst;
    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= i1; i++) {
        if ((i === i0 || i === i1) && (j === j0 || j === j1)) continue;
        const u = (i - i0) / (i1 - i0);
        const v = (j - j0) / (j1 - j0);
        if (!lights.fits(u, v, light[j * columns + i], lightSlack)) return false;
        if (!bounces.fits(u, v, bounce[j * columns + i], bounceSlack)) return false;
      }
    }
    return true;
  }
  /** Whether cells `i0` up to `i1` of a row are all left to draw. */
  rowOpen(j: number, i0: number, i1: number) {
    for (let i = i0; i < i1; i++) if (!this.isOpen(i, j)) return false;
    return true;
  }
  close(i0: number, j0: number, i1: number, j1: number) {
    for (let j = j0; j < j1; j++) this.open.fill(0, j * this.nu + i0, j * this.nu + i1);
  }
}
