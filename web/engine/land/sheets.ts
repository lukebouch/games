// The meshes the country goes into: three rings of eight wedges, so that what is behind you, or out of reach of the
// shadows, can be left out.
import type { Country } from './country.ts';
import { LandMesh } from './mesh.ts';

const WEDGES = 8;
/** How far beyond the fence the shadow map reaches, and the middle ring. */
const SHADOWED = 48;
const MIDDLE = 190;

const some = (n: number) => Array.from({ length: n }, () => new LandMesh());
/** Which eighth of the way round a place is. */
function wedgeOf(x: number, z: number) {
  const wide = Math.abs(x) > Math.abs(z);
  const deep = Math.abs(z) > Math.abs(x);
  if (z < 0) {
    if (x < 0) return wide ? 0 : 1;
    return deep ? 2 : 3;
  }
  if (x >= 0) return wide ? 4 : 5;
  return deep ? 6 : 7;
}

export class Sheets {
  readonly parts = some(WEDGES * 3);
  /** Trees farther off, kept apart so that they can be left out. Only on a map baked for its own bounds. */
  private woods: LandMesh[] | null;
  private water = { pos: [] as number[], idx: [] as number[] };
  private country: Country;

  constructor(country: Country, woods: boolean) {
    this.country = country;
    this.woods = woods ? some(WEDGES) : null;
  }

  numberAt(x: number, z: number) {
    const out = this.country.out(x, z);
    if (out < SHADOWED) return wedgeOf(x, z);
    return wedgeOf(x, z) + (out < MIDDLE ? WEDGES : WEDGES * 2);
  }
  at(x: number, z: number) {
    return this.parts[this.numberAt(x, z)];
  }
  /** The outermost ring's, whatever lies there. */
  outermost(x: number, z: number) {
    return this.parts[WEDGES * 2 + wedgeOf(x, z)];
  }
  /** Where a tree goes, `out` from the fence. */
  forTree(x: number, z: number, out: number) {
    return this.woods && out > 50 ? this.woods[wedgeOf(x, z)] : this.at(x, z);
  }

  /** Water all over a rectangle. */
  flood(x0: number, z0: number, x1: number, z1: number) {
    const { pos, idx } = this.water;
    const y = this.country.ground.water;
    const n = pos.length / 3;
    pos.push(x0, y, z0, x0, y, z1, x1, y, z1, x1, y, z0);
    idx.push(n, n + 1, n + 2, n, n + 2, n + 3);
  }

  done() {
    const used = this.parts.map(m => m.n > 0);
    const near = used.slice(0, WEDGES).filter(Boolean).length;
    const mid = used.slice(0, WEDGES * 2).filter(Boolean).length;
    const written = (list: LandMesh[]) => list.filter(m => m.n).map(m => m.done());
    const trees = written(this.woods ?? []);
    const { pos, idx } = this.water;
    return {
      parts: written(this.parts),
      near,
      mid,
      ...(trees.length ? { trees } : {}),
      water: pos.length ? { pos: new Float32Array(pos), idx: new Uint32Array(idx) } : null,
    };
  }
}
