// The sea while a great wave is about, in place of the still one: the water round and over the island from the
// simulation, and the open sea out to the horizon with the same wave coming in over it.
import { DataUtils, Mesh, type DataTexture, type Material, type Vector3 } from 'three';
import type { Place } from '../../../engine/ultra/context.ts';
import type { Bed } from './bed.ts';
import type { Break, Frame } from './look.ts';
import { EDGE, PATCH, ocean, square } from './patches.ts';
import { skin, type Stuff } from './skin.ts';
import { DRY } from './tide.ts';
import { picture, uniforms, type Uniforms } from './uniforms.ts';
import { CELL } from './water.ts';
import { LONG } from './wave.ts';

/**
 * How wide the squares of each fineness are and how far off it is drawn, in metres. The finest is only for where the
 * water breaks, and those under PLAIN aren't for whoever has the simplest water.
 */
const FINE = [
  [0.5, 60],
  [1, 130],
  [2, 300],
  [4, Infinity],
] as const;
const EVERYWHERE = 1;
const PLAIN = 2;
/** How far round a spot where it breaks the finest squares go, in metres. */
const ROUGH = 12;
/** An eye no higher than this counts as down by the water, in metres. */
const TOP = 12;
/** 1 as a half float, for what is wet. */
const WET = 15360;

export class Sea {
  readonly meshes: Mesh[] = [];
  readonly u: Uniforms;
  /** Where the water is and has been, for everything that is under it or wet from it. */
  readonly map: DataTexture;
  private readonly told: Uint16Array;
  private readonly bed: Bed;
  /** The patches of each fineness, and the open sea. */
  private readonly squares: ReturnType<typeof square>[] = [];
  private readonly wide: Mesh;
  /** What the patches and the open sea are made of, and the same for the simplest water. */
  private readonly made: Material[][];
  private plain = false;
  /** How many patches there are each way. */
  private readonly px: number;
  private readonly pz: number;
  /** Patches with water in them after the last step, and those where it breaks. */
  private readonly wet: Uint8Array;
  private readonly rough: Uint8Array;
  /** How fine each patch is, or -1 where none is drawn. */
  private readonly fine: Int8Array;
  /** Whether Ultra has been taught to draw it, or nothing before it is asked to. */
  private taught?: boolean;

  constructor(b: Bed, stuff: Stuff) {
    this.bed = b;
    this.u = uniforms(b);
    this.px = Math.ceil((b.nx - 1) / PATCH);
    this.pz = Math.ceil((b.nz - 1) / PATCH);
    this.wet = new Uint8Array(this.px * this.pz);
    this.rough = new Uint8Array(this.px * this.pz);
    this.fine = new Int8Array(this.px * this.pz);
    this.told = new Uint16Array(b.nx * b.nz * 4);
    this.map = picture(this.told, b.nx, b.nz);
    this.made = [false, true].map(fast => [skin(stuff, this.u, fast, false), skin(stuff, this.u, fast, true)]);
    for (const [step] of FINE) {
      const s = square(step, this.px * this.pz);
      this.squares.push(s);
      this.meshes.push(new Mesh(s.g, this.made[0][0]));
    }
    this.wide = new Mesh(ocean(), this.made[0][1]);
    this.meshes.push(this.wide);
    for (const m of this.meshes) {
      m.frustumCulled = false;
      m.receiveShadow = true;
      m.renderOrder = stuff.clear && m !== this.wide ? -1 : 1;
      m.matrixAutoUpdate = false;
      m.userData.water = true;
    }
    this.wide.matrixAutoUpdate = true;
  }

  /** Gets it ready for Ultra to draw. Whether it is. */
  ultra(time: { value: number }) {
    if (this.taught === undefined) {
      this.taught = false;
      import('./ultra.ts').then(
        ({ moved }) => {
          for (const m of this.made[0]) {
            const r = m.userData.ultra as { open: boolean };
            m.userData.ultra = { ...r, kind: 'water', moved: (place?: Place) => moved(this.u, time, r.open, place) };
          }
          this.taught = true;
        },
        // Without it the sea stays as it always is.
        () => {},
      );
    }
    return !!this.taught;
  }

  /** Takes in a step as the later of the two it goes between: round the island, and `far` along the open sea. */
  take(near: Frame, far: Frame, level: Float32Array, breaks: readonly Break[]) {
    this.swap(near, far);
    this.markWet(level);
    this.markRough(breaks);
  }
  private swap(near: Frame, far: Frame) {
    const { u } = this;
    for (const k of ['rise', 'lean', 'run'] as const) {
      const was = u[`${k}0`].value;
      u[`${k}0`].value = u[`${k}1`].value;
      u[`${k}1`].value = was;
      was.image.data = near[k];
      was.needsUpdate = true;
    }
    const was = u.far0.value;
    const data = was.image.data as unknown as Uint16Array;
    u.far0.value = u.far1.value;
    u.far1.value = was;
    data.set(far.rise, 0);
    data.set(far.lean, LONG * 4);
    data.set(far.run, LONG * 8);
    was.needsUpdate = true;
  }
  private markWet(level: Float32Array) {
    const {
      bed: { nx, nz },
      wet,
      px,
      pz,
    } = this;
    wet.fill(0);
    for (let k = 0; k < nz; k++) {
      // The curve through the cells reaches one farther, on every side.
      const q0 = Math.floor(Math.max(0, k - 2) / PATCH);
      const q1 = Math.min(pz - 1, Math.floor((k + 1) / PATCH));
      for (let i = 0; i < nx; i++) {
        if (level[k * nx + i] === DRY) continue;
        const p0 = Math.floor(Math.max(0, i - 2) / PATCH);
        const p1 = Math.min(px - 1, Math.floor((i + 1) / PATCH));
        for (let q = q0; q <= q1; q++) {
          for (let p = p0; p <= p1; p++) wet[q * px + p] = 1;
        }
        // The rest of this patch says nothing new until the next one is in reach.
        const near = Math.floor(i / PATCH) * PATCH + PATCH - 3;
        if (i < near) i = near;
      }
    }
  }
  private markRough(breaks: readonly Break[]) {
    const {
      bed: { x0, z0 },
      rough,
      px,
      pz,
    } = this;
    rough.fill(0);
    for (const b of breaks) {
      for (const dx of [-ROUGH, ROUGH]) {
        for (const dz of [-ROUGH, ROUGH]) {
          const p = Math.floor((b.x + dx - x0 - CELL / 2) / CELL / PATCH);
          const q = Math.floor((b.z + dz - z0 - CELL / 2) / CELL / PATCH);
          if (p >= 0 && q >= 0 && p < px && q < pz) rough[q * px + p] = 1;
        }
      }
    }
  }

  /**
   * How the water stands now, and how damp and how high up it has left what it has been over, cell by cell. `damp` goes
   * from 0 to 1.
   */
  tell(level: Float32Array, damp: Float32Array, mark: Float32Array) {
    const {
      told,
      bed: { nx, nz, sea },
    } = this;
    for (let k = 0, c = 0; k < nz; k++) {
      for (let i = 0; i < nx; i++, c++) {
        const o = c * 4;
        const wet = level[c] !== DRY;
        told[o] = wet ? WET : 0;
        told[o + 1] = DataUtils.toHalfFloat(wet ? level[c] - sea : this.beside(level, i, k));
        told[o + 2] = DataUtils.toHalfFloat(damp[c]);
        told[o + 3] = DataUtils.toHalfFloat(mark[c]);
      }
    }
    this.map.needsUpdate = true;
  }
  /**
   * How high over the sea's level the water next to a dry cell stands, or 0 where there is none: the dry one counts as
   * just as high, so that the blend from cell to cell doesn't sink towards the edge.
   */
  private beside(level: Float32Array, i: number, k: number) {
    const { nx, nz, sea } = this.bed;
    const c = k * nx + i;
    let y = 0;
    let of = 0;
    if (i > 0 && level[c - 1] !== DRY) {
      y += level[c - 1] - sea;
      of++;
    }
    if (i + 1 < nx && level[c + 1] !== DRY) {
      y += level[c + 1] - sea;
      of++;
    }
    if (k > 0 && level[c - nx] !== DRY) {
      y += level[c - nx] - sea;
      of++;
    }
    if (k + 1 < nz && level[c + nx] !== DRY) {
      y += level[c + nx] - sea;
      of++;
    }
    return of ? y / of : 0;
  }

  /**
   * Before each frame: which patches are in sight, how fine, and where the crest of the open sea is. `plain` is for the
   * simplest water.
   */
  show(eye: Vector3, sees: (x: number, y: number, z: number, r: number) => boolean, crest: number, plain: boolean) {
    if (plain !== this.plain) this.dress(plain);
    this.choose(eye, sees, plain);
    this.place();
    this.u.crest.value = crest;
  }
  private dress(plain: boolean) {
    this.plain = plain;
    for (const m of this.meshes) {
      m.material = this.made[plain ? 1 : 0][m === this.wide ? 1 : 0];
      m.receiveShadow = !plain;
    }
  }
  /** How fine each patch is to be. */
  private choose(eye: Vector3, sees: (x: number, y: number, z: number, r: number) => boolean, plain: boolean) {
    const { px, pz, wet, rough, fine } = this;
    const { x0, z0 } = this.bed;
    const half = EDGE / 2;
    const least = plain ? PLAIN : EVERYWHERE;
    fine.fill(-1);
    for (let q = 0; q < pz; q++) {
      for (let p = 0; p < px; p++) {
        const c = q * px + p;
        if (!wet[c]) continue;
        const x = x0 + CELL / 2 + p * EDGE;
        const z = z0 + CELL / 2 + q * EDGE;
        if (!sees(x + half, 2, z + half, 34)) continue;
        const d = Math.hypot(
          Math.max(0, Math.abs(eye.x - x - half) - half),
          Math.max(0, Math.abs(eye.z - z - half) - half),
          Math.max(0, eye.y - TOP),
        );
        fine[c] = FINE.findIndex(([step, far]) => d < far && (step >= least || !!rough[c]));
      }
    }
  }
  /** Puts them all in their places. */
  private place() {
    const { squares, px, pz, fine } = this;
    const { x0, z0 } = this.bed;
    for (const s of squares) s.g.instanceCount = 0;
    for (let q = 0; q < pz; q++) {
      for (let p = 0; p < px; p++) {
        const n = fine[q * px + p];
        if (n < 0) continue;
        const { g, spot } = squares[n];
        const x = x0 + CELL / 2 + p * EDGE;
        const z = z0 + CELL / 2 + q * EDGE;
        spot.setXYZW(g.instanceCount++, x, z, FINE[n][0], this.skirts(p, q));
      }
    }
    for (const [i, { g, spot }] of squares.entries()) {
      this.meshes[i].visible = g.instanceCount > 0;
      if (!g.instanceCount) continue;
      spot.clearUpdateRanges();
      spot.addUpdateRange(0, g.instanceCount * 4);
      spot.needsUpdate = true;
    }
  }
  /**
   * Which edges of a patch have a skirt let down (patches.ts): only where the next one is coarser, as the water is
   * clear, and a skirt shows through it.
   */
  private skirts(p: number, q: number) {
    const { px, pz, fine } = this;
    const c = q * px + p;
    const n = fine[c];
    return (
      (p > 0 && fine[c - 1] > n ? 1 : 0) +
      (p + 1 < px && fine[c + 1] > n ? 2 : 0) +
      (q > 0 && fine[c - px] > n ? 4 : 0) +
      (q + 1 < pz && fine[c + px] > n ? 8 : 0)
    );
  }

  dispose() {
    for (const m of this.meshes) {
      m.removeFromParent();
      m.geometry.dispose();
    }
    for (const m of this.made.flat()) m.dispose();
    this.map.dispose();
    for (const v of Object.values(this.u)) (v.value as Partial<DataTexture>).dispose?.();
  }
}
