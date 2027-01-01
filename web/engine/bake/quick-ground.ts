// The tops of the ground in a quick bake. Level stretches are drawn as single quads and get their colour and light from
// textures; what the light changes too sharply on for that is drawn cell by cell into the map's own mesh.
//
// Cells are a metre square. Corners are numbered in rows one longer than the cells', and a cell's four own corners go
// left to right, then down.
import { srgb } from '../../kit/three/color.ts';
import { EARTH } from '../finish.ts';
import type { GroundTex } from './model.ts';
import type { Job } from './job.ts';
import { insideGrid } from './grid.ts';
import { MeshOut } from './mesh-out.ts';
import { average2, average4, Corners, DAY, near } from './packed.ts';
import { UP } from './sides.ts';

/** The most cells along either side of a quad, where it is lit from the textures and where it isn't. */
const LONGEST = 32;
const LONGEST_EDGE = 16;
/** How far off, out of 255, the textures' light may be from a cell's own. */
const LIGHT_SLACK = 10;
const BOUNCE_SLACK = 14;
/** Colours this close may share a quad. */
const ALIKE = 0.015;
const WHITE: readonly number[] = [1, 1, 1];

type Colour = [linear: readonly number[], red: number, green: number, blue: number];
const lights = new Corners();
const bounces = new Corners();
const alike = (a: readonly number[], b: readonly number[]) =>
  Math.abs(a[0] - b[0]) <= ALIKE && Math.abs(a[1] - b[1]) <= ALIKE && Math.abs(a[2] - b[2]) <= ALIKE;

export class QuickGround {
  private readonly out = new MeshOut(1 << 13);
  private readonly columns: number;
  private readonly colours = new Map<string, Colour>();
  /** The textures. */
  private readonly data: Uint8Array;
  private readonly lightData: Uint8Array;
  private readonly bounceData: Uint8Array;
  /** The cells whose tops show and are still to be drawn, and those of them that the textures can light. */
  private readonly shows: Uint8Array;
  private readonly smooth: Uint8Array;
  /** The light at the four corners of each cell. */
  private readonly cellLight: Uint32Array;
  private readonly cellBounce: Uint32Array;
  /** The corners in the middle of four level cells that show: how high they are, and whether nothing stands there. */
  private readonly level: Uint8Array;
  private readonly levelY: Float32Array;
  private readonly clear: Uint8Array;
  /** Where the shader keeps the light of such a corner, or -1. */
  private readonly shaded: Int32Array;
  /** The one light each corner has in the textures. */
  private readonly cornerLight: Uint32Array;
  private readonly cornerBounce: Uint32Array;
  /** From a corner to those its light can be averaged from. */
  private readonly beside: readonly number[];
  private readonly aboveBelow: readonly number[];
  private readonly diagonal: readonly number[];
  private readonly job: Job;

  constructor(job: Job) {
    this.job = job;
    const { w: W, d: D } = job.w;
    const cells = W * D;
    const columns = (this.columns = W + 1);
    const corners = columns * (D + 1);
    this.data = new Uint8Array(cells * 4);
    this.lightData = new Uint8Array(corners * 4);
    this.bounceData = new Uint8Array(corners * 4);
    this.shows = new Uint8Array(cells);
    this.smooth = new Uint8Array(cells);
    this.cellLight = new Uint32Array(cells * 4);
    this.cellBounce = new Uint32Array(cells * 4);
    this.level = new Uint8Array(corners);
    this.levelY = new Float32Array(corners);
    this.clear = new Uint8Array(corners);
    this.shaded = new Int32Array(corners).fill(-1);
    this.cornerLight = new Uint32Array(corners);
    this.cornerBounce = new Uint32Array(corners);
    this.beside = [-1, 1];
    this.aboveBelow = [-columns, columns];
    this.diagonal = [-columns - 1, -columns + 1, columns - 1, columns + 1];
  }

  /** Step 1: the colour of every cell, and whether it shows. */
  colourRows(from: number, to: number) {
    const { w, shader, solids, covered } = this.job;
    const { h, cap } = w.terrain;
    const { data } = this;
    for (let k = from; k < to; k++) {
      for (let i = 0; i < w.w; i++) {
        const cell = k * w.w + i;
        const y = h[cell];
        const [linear, red, green, blue] = this.colourOf(cap[cell]);
        shader.tops[cell] = linear;
        data[cell * 4] = red;
        data[cell * 4 + 1] = green;
        data[cell * 4 + 2] = blue;
        data[cell * 4 + 3] = 255;
        if (y < covered[cell] - 0.01) continue;
        const x = i - w.w / 2;
        const z = k - w.d / 2;
        const underBox = solids.grid.cellMaxY[cell] > y + 0.012 || solids.trim.cellMaxY[cell] > y + 0.012;
        if (!underBox || !solids.buried(UP, y, x, z, x + 1, z + 1, -1)) this.shows[cell] = 1;
      }
    }
  }
  private colourOf(cap: string): Colour {
    let colour = this.colours.get(cap);
    if (!colour) {
      const linear = this.job.faces.colour(cap);
      this.colours.set(cap, (colour = [linear, srgb(linear[0]), srgb(linear[1]), srgb(linear[2])]));
    }
    return colour;
  }

  /** Step 2: find the corners that all four cells round them share. */
  findLevel() {
    const { w, solids } = this.job;
    const { w: W, d: D } = w;
    const { h } = w.terrain;
    const { shows } = this;
    const { cellMaxY } = solids.grid;
    for (let k = 1; k < D; k++) {
      for (let i = 1; i < W; i++) {
        const c11 = k * W + i;
        const c01 = c11 - 1;
        const c10 = c11 - W;
        const c00 = c10 - 1;
        if (!shows[c00] || !shows[c10] || !shows[c01] || !shows[c11]) continue;
        const y = h[c00];
        if (h[c10] !== y || h[c01] !== y || h[c11] !== y) continue;
        if (insideGrid(solids.grid, i - W / 2, y + 0.03, k - D / 2)) continue;
        const corner = k * this.columns + i;
        this.level[corner] = 1;
        this.levelY[corner] = y;
        if (cellMaxY[c00] <= y && cellMaxY[c10] <= y && cellMaxY[c01] <= y && cellMaxY[c11] <= y)
          this.clear[corner] = 1;
      }
    }
  }
  /** The corners to average this one from: every other one either way is worked out, and those between are not. */
  private neighbours(i: number, k: number): readonly number[] | null {
    if (k & 1) return i & 1 ? this.diagonal : this.aboveBelow;
    return i & 1 ? this.beside : null;
  }
  /** Step 3: work out the light at every other one of them, and wherever something stands near. Rows start at 1. */
  shadeRows(from: number, to: number) {
    const { w, shader } = this.job;
    for (let k = from; k < to; k++) {
      for (let i = 1; i < w.w; i++) {
        const corner = k * this.columns + i;
        if (!this.level[corner]) continue;
        const neighbours = this.neighbours(i, k);
        if (neighbours && this.clear[corner] && this.allLevel(corner, neighbours)) continue;
        const x = i - w.w / 2;
        const y = this.levelY[corner];
        const z = k - w.d / 2;
        this.shaded[corner] = shader.shade(x, y, z, UP, x, y, z);
      }
    }
  }
  private allLevel(corner: number, neighbours: readonly number[]) {
    for (let n = 0; n < neighbours.length; n++) {
      const other = corner + neighbours[n];
      if (!this.level[other] || !this.clear[other] || this.levelY[other] !== this.levelY[corner]) return false;
    }
    return true;
  }
  /** Step 4: average the rest. */
  averageLevel() {
    const { w, shader } = this.job;
    const { shaded } = this;
    for (let k = 1; k < w.d; k++) {
      for (let i = 1; i < w.w; i++) {
        const corner = k * this.columns + i;
        const neighbours = this.neighbours(i, k);
        if (!this.level[corner] || shaded[corner] >= 0 || !neighbours) continue;
        const { light, bounce } = shader;
        const a = shaded[corner + neighbours[0]];
        const b = shaded[corner + neighbours[1]];
        if (neighbours.length === 2)
          shaded[corner] = shader.keep(average2(light[a], light[b]), average2(bounce[a], bounce[b]));
        else {
          const c = shaded[corner + neighbours[2]];
          const d = shaded[corner + neighbours[3]];
          shaded[corner] = shader.keep(
            average4(light[a], light[b], light[c], light[d]),
            average4(bounce[a], bounce[b], bounce[c], bounce[d]),
          );
        }
      }
    }
  }
  /** Step 5: give every cell the light at its corners, and work out what is still missing. */
  shadeCells(from: number, to: number) {
    const { w, shader } = this.job;
    const { h } = w.terrain;
    for (let k = from; k < to; k++) {
      for (let i = 0; i < w.w; i++) {
        const cell = k * w.w + i;
        if (!this.shows[cell]) continue;
        const x = i - w.w / 2;
        const z = k - w.d / 2;
        for (let corner = 0; corner < 4; corner++) {
          const right = corner & 1;
          const down = corner >> 1;
          let at = this.shaded[(k + down) * this.columns + i + right];
          if (at < 0) at = shader.shade(x + right, h[cell], z + down, UP, x + 0.5, h[cell], z + 0.5);
          this.cellLight[cell * 4 + corner] = shader.light[at];
          this.cellBounce[cell * 4 + corner] = shader.bounce[at];
        }
      }
    }
  }

  /** Step 6: draw it all, stopping for breath in between. */
  *draw(): Generator<void> {
    this.fillTextures();
    yield;
    this.findSmooth();
    this.drawSmooth();
    yield;
    const { d } = this.job.w;
    for (let k = 0; k < d; k += LONGEST) {
      this.drawEdges(k, Math.min(d, k + LONGEST));
      yield;
    }
  }

  private fillTextures() {
    const { w: W, d: D } = this.job.w;
    const { light, bounce } = this.job.shader;
    for (let k = 0; k <= D; k++) {
      for (let i = 0; i <= W; i++) {
        const corner = k * this.columns + i;
        const at = this.shaded[corner];
        if (at >= 0) {
          this.cornerLight[corner] = light[at];
          this.cornerBounce[corner] = bounce[at];
        } else this.blendCorner(i, k, corner);
        writeBytes(this.lightData, corner * 4, this.cornerLight[corner]);
        writeBytes(this.bounceData, corner * 4, this.cornerBounce[corner]);
        this.bounceData[corner * 4 + 3] = 255;
      }
    }
  }
  /** Where the cells round a corner differ, take the middle of those at the height most of them are, or the higher. */
  private blendCorner(i: number, k: number, corner: number) {
    const { w: W, d: D, terrain } = this.job.w;
    const { h } = terrain;
    let count = 0;
    for (let n = 0; n < 4; n++) {
      const ci = i - (n & 1);
      const ck = k - (n >> 1);
      if (ci < 0 || ck < 0 || ci >= W || ck >= D) continue;
      const cell = ck * W + ci;
      if (this.shows[cell]) ROUND[count++] = cell * 4 + n;
    }
    if (!count) return;
    let height = 0;
    let most = 0;
    for (let a = 0; a < count; a++) {
      const y = h[ROUND[a] >> 2];
      let same = 0;
      for (let b = 0; b < count; b++) if (h[ROUND[b] >> 2] === y) same++;
      if (same > most || (same === most && y > height)) {
        most = same;
        height = y;
      }
    }
    let kept = 0;
    for (let a = 0; a < count; a++) if (h[ROUND[a] >> 2] === height) ROUND[kept++] = ROUND[a];
    this.cornerLight[corner] = middleOf(this.cellLight, kept);
    this.cornerBounce[corner] = middleOf(this.cellBounce, kept);
  }

  /** The cells whose own light is near enough that of the textures. They no longer count as still to be drawn. */
  private findSmooth() {
    const { w: W, d: D } = this.job.w;
    for (let cell = 0; cell < W * D; cell++) {
      if (!this.shows[cell] || !this.isSmooth(cell, Math.floor(cell / W) * this.columns + (cell % W))) continue;
      this.smooth[cell] = 1;
      this.shows[cell] = 0;
    }
  }
  private isSmooth(cell: number, first: number) {
    for (let n = 0; n < 4; n++) {
      const corner = first + (n & 1) + (n >> 1) * this.columns;
      if (!near(this.cellLight[cell * 4 + n], this.cornerLight[corner], LIGHT_SLACK)) return false;
      if (!near(this.cellBounce[cell * 4 + n], this.cornerBounce[corner], BOUNCE_SLACK)) return false;
    }
    return true;
  }

  private drawSmooth() {
    const { w, faces } = this.job;
    const { w: W, d: D } = w;
    const { smooth } = this;
    const { h } = w.terrain;
    for (let k0 = 0; k0 < D; k0++) {
      for (let i0 = 0; i0 < W; i0++) {
        const y = h[k0 * W + i0];
        const joins = (i: number, k: number) => smooth[k * W + i] === 1 && h[k * W + i] === y;
        if (!smooth[k0 * W + i0]) continue;
        let i1 = i0 + 1;
        while (i1 < W && i1 - i0 < LONGEST && joins(i1, k0)) i1++;
        let k1 = k0 + 1;
        while (k1 < D && k1 - k0 < LONGEST && rowJoins(joins, k1, i0, i1)) k1++;
        for (let k = k0; k < k1; k++) smooth.fill(0, k * W + i0, k * W + i1);
        faces.place(UP, y, i0 - W / 2, k0 - D / 2, i1 - W / 2, k1 - D / 2);
        faces.setLight(DAY, 0);
        faces.emit(this.out, UP, WHITE, true);
      }
    }
  }
  private drawEdges(from: number, to: number) {
    const { w, faces, shader } = this.job;
    const { w: W, d: D } = w;
    const { shows, cellLight, cellBounce } = this;
    const { h } = w.terrain;
    const { tops } = shader;
    for (let k0 = from; k0 < to; k0++) {
      for (let i0 = 0; i0 < W; i0++) {
        const first = k0 * W + i0;
        if (!shows[first]) continue;
        const joins = (i: number, k: number) => {
          const cell = k * W + i;
          return shows[cell] === 1 && h[cell] === h[first] && alike(tops[cell], tops[first]);
        };
        let i1 = i0 + 1;
        while (i1 < W && i1 - i0 < LONGEST_EDGE && joins(i1, k0) && this.blends(i0, k0, i1 + 1, k0 + 1)) i1++;
        let k1 = k0 + 1;
        while (k1 < D && k1 - k0 < LONGEST_EDGE && rowJoins(joins, k1, i0, i1) && this.blends(i0, k0, i1, k1 + 1)) k1++;
        for (let k = k0; k < k1; k++) shows.fill(0, k * W + i0, k * W + i1);
        faces.place(UP, h[first], i0 - W / 2, k0 - D / 2, i1 - W / 2, k1 - D / 2);
        // A quad's corners go round, and a cell's row by row.
        const last = (k1 - 1) * W + i1 - 1;
        const below = (k1 - 1) * W + i0;
        const right = k0 * W + i1 - 1;
        faces.setCorner(0, cellLight[first * 4], cellBounce[first * 4]);
        faces.setCorner(1, cellLight[below * 4 + 2], cellBounce[below * 4 + 2]);
        faces.setCorner(2, cellLight[last * 4 + 3], cellBounce[last * 4 + 3]);
        faces.setCorner(3, cellLight[right * 4 + 1], cellBounce[right * 4 + 1]);
        const { out } = faces;
        faces.emit(out, UP, tops[first], true);
        if (w.undergrowth) for (let i = out.n - 4; i < out.n; i++) out.nor[i * 4 + 3] = EARTH << 4;
      }
    }
  }
  /** Whether the light of a rectangle of cells is near enough what its four corners alone would give. */
  private blends(i0: number, k0: number, i1: number, k1: number) {
    const W = this.job.w.w;
    const { cellLight, cellBounce } = this;
    const { lightSlack, bounceSlack } = this.job.quality;
    const c00 = (k0 * W + i0) * 4;
    const c10 = (k0 * W + i1 - 1) * 4 + 1;
    const c01 = ((k1 - 1) * W + i0) * 4 + 2;
    const c11 = ((k1 - 1) * W + i1 - 1) * 4 + 3;
    lights.set(cellLight[c00], cellLight[c10], cellLight[c11], cellLight[c01]);
    bounces.set(cellBounce[c00], cellBounce[c10], cellBounce[c11], cellBounce[c01]);
    bounces.splitsFirst = lights.splitsFirst;
    for (let k = k0; k < k1; k++) {
      for (let i = i0; i < i1; i++) {
        for (let n = 0; n < 4; n++) {
          const u = (i - i0 + (n & 1)) / (i1 - i0);
          const v = (k - k0 + (n >> 1)) / (k1 - k0);
          const at = (k * W + i) * 4 + n;
          if (!lights.fits(u, v, cellLight[at], lightSlack)) return false;
          if (!bounces.fits(u, v, cellBounce[at], bounceSlack)) return false;
        }
      }
    }
    return true;
  }

  done(): GroundTex {
    const { w, d } = this.job.w;
    const { data, lightData, bounceData } = this;
    return { w, d, data, lightData, bounceData, mesh: this.out.done() };
  }
}

function rowJoins(joins: (i: number, k: number) => boolean, k: number, i0: number, i1: number) {
  for (let i = i0; i < i1; i++) if (!joins(i, k)) return false;
  return true;
}
function writeBytes(into: Uint8Array, at: number, packed: number) {
  into[at] = packed & 255;
  into[at + 1] = (packed >> 8) & 255;
  into[at + 2] = (packed >> 16) & 255;
  into[at + 3] = packed >>> 24;
}
/** The cells' corners that meet at the corner at hand. */
const ROUND = [0, 0, 0, 0];
/** The average of the first few of those, byte by byte. */
function middleOf(packed: Uint32Array, count: number) {
  let out = 0;
  for (let s = 0; s < 32; s += 8) {
    let sum = 0;
    for (let a = 0; a < count; a++) sum += (packed[ROUND[a]] >>> s) & 255;
    out |= Math.round(sum / count) << s;
  }
  return out >>> 0;
}
