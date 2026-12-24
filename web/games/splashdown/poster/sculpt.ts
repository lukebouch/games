// What the island's landmarks are drawn as: whole shapes in place of the boxes they are touched as. A model asks for one by name (`sculpt` in visitors/models/parts.ts), and built.ts draws it, each in one draw call.
// They are in metres about the middle of their bottom, facing south as their models do, and have to keep to their boxes to within a hand's breadth or so, as those are what stops people and paint.
import { BoxGeometry, type BufferGeometry, CylinderGeometry, Euler, ExtrudeGeometry, Matrix4, Quaternion, Shape, SphereGeometry, TorusGeometry, Vector2, Vector3 } from 'three';
import { Cut } from './growth-shapes.ts';
import { familyNumber } from './families.ts';
import { SCULPTS } from './sculpts/index.ts';

export type P3 = readonly [x: number, y: number, z: number];
/** A colour as painted, or one for each cell of a grid: `i` goes along a row and `j` from row to row. Null leaves that one out. */
export type Paint = string | ((i: number, j: number) => string | null);
export type Sculpt = (c: Clay) => void;

export class Clay {
  private readonly cut = new Cut();
  private at: Matrix4 | null = null;
  /** Any mesh, in one colour. */
  add(g: BufferGeometry, c: string, at: P3 = [0, 0, 0], turn: P3 = [0, 0, 0]) {
    g.applyMatrix4(new Matrix4().compose(new Vector3(...at), new Quaternion().setFromEuler(new Euler(...turn)), new Vector3(1, 1, 1)));
    if (this.at) g.applyMatrix4(this.at);
    this.cut.add(g, familyNumber(c)); return this;
  }
  /** Everything `f` adds, turned (x, then y, then z, as Euler angles) and moved. May be nested. */
  placed(at: P3, turn: P3, f: () => void) {
    const was = this.at, m = new Matrix4().compose(new Vector3(...at), new Quaternion().setFromEuler(new Euler(...turn)), new Vector3(1, 1, 1));
    this.at = was ? was.clone().multiply(m) : m; f(); this.at = was; return this;
  }
  /** By its middle, as all of these are but where it says otherwise. */
  box(w: number, h: number, d: number, c: string, x: number, y: number, z: number, turn?: P3) { return this.add(new BoxGeometry(w, h, d), c, [x, y, z], turn); }
  /** A ball stretched to fill a box. */
  ball(w: number, h: number, d: number, c: string, x: number, y: number, z: number, turn?: P3, fine = 20) { return this.add(new SphereGeometry(0.5, fine, Math.round(fine * 0.6)).scale(w, h, d), c, [x, y, z], turn); }
  /** Standing along y, `low` and `high` in radius at either end. */
  can(low: number, high: number, h: number, c: string, x: number, y: number, z: number, turn?: P3, sides = 24) { return this.add(new CylinderGeometry(high, low, h, sides), c, [x, y, z], turn); }
  /** Lying flat: how far its middle line is out, and how thick it is. */
  ring(out: number, thick: number, c: string, x: number, y: number, z: number, turn: P3 = [0, 0, 0], sides = 40) { return this.add(new TorusGeometry(out, thick / 2, 10, sides).rotateX(Math.PI / 2), c, [x, y, z], turn); }
  /** An outline cut from a board `deep` thick, the outline seen from the front (+z), x to the right and y up, the board's middle at `at`. */
  board(outline: readonly (readonly [x: number, y: number])[], deep: number, c: string, at: P3, turn?: P3, holes: readonly (readonly (readonly [number, number])[])[] = []) {
    const s = new Shape(outline.map(([x, y]) => new Vector2(x, y))); for (const h of holes) s.holes.push(new Shape(h.map(([x, y]) => new Vector2(x, y))));
    return this.add(new ExtrudeGeometry(s, { depth: deep, bevelEnabled: false }).translate(0, 0, -deep / 2), c, at, turn);
  }
  /** Rows of points joined up into one smooth skin, whose face is to whoever sees the rows go up from them and each row to the right. `closed` joins the end of each row to its start. `both` shows it from behind as well, and `sharp` keeps every cell flat. */
  loft(rows: readonly (readonly P3[])[], c: Paint, { closed = false, both = false, sharp = false } = {}) {
    const n = rows[0].length, m = rows.length, cells = closed ? n : n - 1, nor: Vector3[] = Array.from({ length: n * m }, () => new Vector3()), p = (j: number, i: number) => new Vector3(...rows[j][i % n]), face = (j: number, i: number) => p(j + 1, i + 1).sub(p(j, i)).cross(p(j + 1, i).sub(p(j, i + 1)));
    for (let j = 0; j < m - 1; j++) for (let i = 0; i < cells; i++) { const f = face(j, i); for (const [a, b] of [[j, i], [j, i + 1], [j + 1, i], [j + 1, i + 1]]) nor[a * n + b % n].add(f); }
    for (const v of nor) v.normalize();
    const by = new Map<string, { pos: number[]; nor: number[] }>();
    for (let j = 0; j < m - 1; j++) for (let i = 0; i < cells; i++) {
      const col = typeof c === 'string' ? c : c(i, j); if (!col) continue;
      let q = by.get(col); if (!q) by.set(col, q = { pos: [], nor: [] });
      const own = sharp ? face(j, i).normalize() : null, put = (a: number, b: number, back: boolean) => { const v = own ?? nor[a * n + b % n], s = back ? -1 : 1; q.pos.push(...rows[a][b % n]); q.nor.push(v.x * s, v.y * s, v.z * s); };
      for (const [a, b] of [[j, i], [j, i + 1], [j + 1, i + 1], [j, i], [j + 1, i + 1], [j + 1, i]]) put(a, b, false);
      if (both) for (const [a, b] of [[j, i], [j + 1, i + 1], [j, i + 1], [j, i], [j + 1, i], [j + 1, i + 1]]) put(a, b, true);
    }
    for (const [col, q] of by) this.mesh(q.pos, q.nor, col);
    return this;
  }
  /** Turned on a lathe about a line up through x, z: how far out it is at each height, from the bottom up. `from` and `to` are angles from east toward south for less than all the way round. A paint's `i` goes round and its `j` up. */
  lathe(profile: readonly (readonly [out: number, up: number])[], c: Paint, x: number, y: number, z: number, { sides = 32, from = 0, to = Infinity, both = false, inside = false }: { sides?: number; from?: number; to?: number; both?: boolean; inside?: boolean } = {}) {
    if (to === Infinity) to = from + Math.PI * 2;
    const whole = to - from > 6.283, rows = profile.map(([r, h]) => Array.from({ length: whole ? sides : sides + 1 }, (_, i): P3 => { const a = to + (from - to) * i / sides; return [x + Math.cos(a) * Math.max(r, 1e-4), y + h, z + Math.sin(a) * Math.max(r, 1e-4)]; }));
    const paint: Paint = typeof c === 'string' ? c : (i, j) => c(sides - 1 - i, inside ? profile.length - 2 - j : j);
    return this.loft(inside ? rows.reverse() : rows, paint, { closed: whole, both });
  }
  /** Along points, smoothly round each corner, as thick as it says at each (half across, or half across and half up and down), with round ends. */
  tube(points: readonly P3[], thick: readonly (number | readonly [number, number])[], c: Paint, { sides = 12, steps = 4 } = {}) {
    const N = points.length, V = points.map(q => new Vector3(...q)), rows: P3[][] = [], T = thick.map(t => typeof t === 'number' ? [t, t] : t), side = new Vector3(), up = new Vector3(), way = new Vector3();
    const at = (u: number) => { const i = Math.min(N - 2, Math.floor(u)), t = u - i, a = V[Math.max(0, i - 1)], b = V[i], d = V[i + 1], e = V[Math.min(N - 1, i + 2)], f = (k: 'x' | 'y' | 'z') => 0.5 * (2 * b[k] + (d[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * d[k] - e[k]) * t * t + (3 * b[k] - a[k] - 3 * d[k] + e[k]) * t * t * t); return new Vector3(f('x'), f('y'), f('z')); };
    const row = (o: Vector3, w: number, h: number) => { rows.push(Array.from({ length: sides }, (_, i): P3 => { const a = i / sides * Math.PI * 2, x = Math.cos(a) * w, y = Math.sin(a) * h; return [o.x + side.x * x + up.x * y, o.y + side.y * x + up.y * y, o.z + side.z * x + up.z * y]; })); };
    const total = (N - 1) * steps;
    for (let s = 0; s <= total; s++) {
      const u = s / steps, o = at(u), i = Math.min(N - 2, Math.floor(u)), t = u - i, w = T[i][0] + (T[i + 1][0] - T[i][0]) * t, h = T[i][1] + (T[i + 1][1] - T[i][1]) * t;
      way.copy(at(Math.min(N - 1, u + 0.02))).sub(at(Math.max(0, u - 0.02))).normalize();
      // Kept from twisting: each goes on from the one before.
      if (!s) side.set(0, 1, 0).cross(way); else side.addScaledVector(way, -side.dot(way));
      if (side.lengthSq() < 1e-4) side.set(1, 0, 0).addScaledVector(way, -way.x); side.normalize(); up.crossVectors(way, side);
      const cap = (k: number) => row(o.clone().addScaledVector(way, k * Math.min(w, h) * 0.9), 0, 0);
      if (!s) { cap(-1); for (const a of [0.85, 0.4]) row(o.clone().addScaledVector(way, -Math.sin(a * 1.571) * Math.min(w, h) * 0.9), w * Math.cos(a * 1.571), h * Math.cos(a * 1.571)); }
      row(o, w, h);
      if (s === total) { for (const a of [0.4, 0.85]) row(o.clone().addScaledVector(way, Math.sin(a * 1.571) * Math.min(w, h) * 0.9), w * Math.cos(a * 1.571), h * Math.cos(a * 1.571)); cap(1); }
    }
    return this.loft(rows, c, { closed: true });
  }
  /** Along x through each of these places in turn, smoothly: how far it is to each side there, and its bottom and top. `square` is 2 for an egg and more for flatter sides and top. A paint's `i` starts at the top and goes by way of +z. */
  hull(places: readonly (readonly [x: number, half: number, low: number, high: number])[], c: Paint, { z = 0, square = 3, sides = 24, steps = 3 } = {}) {
    const N = places.length, rows: P3[][] = [], row = ([x, w, a, b]: readonly number[], k = 1) => { rows.push(Array.from({ length: sides }, (_, i): P3 => { const t = i / sides * Math.PI * 2, f = (v: number) => Math.sign(v) * Math.abs(v) ** (2 / square); return [x, (a + b) / 2 + f(Math.cos(t)) * (b - a) / 2 * k, z + f(Math.sin(t)) * w * k]; })); };
    row(places[0], 0);
    for (let s = 0; s <= (N - 1) * steps; s++) { const i = Math.min(N - 2, Math.floor(s / steps)), t = s / steps - i, [p, q, r, o] = [places[Math.max(0, i - 1)], places[i], places[i + 1], places[Math.min(N - 1, i + 2)]]; row([0, 1, 2, 3].map(k => 0.5 * (2 * q[k] + (r[k] - p[k]) * t + (2 * p[k] - 5 * q[k] + 4 * r[k] - o[k]) * t * t + (3 * q[k] - p[k] - 3 * r[k] + o[k]) * t ** 3))); }
    row(places[N - 1], 0);
    return this.loft(rows, c, { closed: true });
  }
  /** From one point to another, round at both ends, `a` and `b` in radius. */
  limb(p: P3, q: P3, a: number, b: number, c: string) { return this.tube([p, q], [a, b], c, { steps: 1 }); }
  /** Triangles by their corners, three numbers each. */
  mesh(pos: number[], nor: number[], c: string) { if (this.at) { const v = new Vector3(), m = this.at; for (const [l, dir] of [[pos, false], [nor, true]] as const) for (let i = 0; i < l.length; i += 3) { v.set(l[i], l[i + 1], l[i + 2]); if (dir) v.transformDirection(m); else v.applyMatrix4(m); l[i] = v.x; l[i + 1] = v.y; l[i + 2] = v.z; } } this.cut.raw(pos, nor, familyNumber(c)); return this; }
  done() { return this.cut.done(); }
}

/** One of SCULPTS as a mesh of its own. */
export function sculpted(name: string): BufferGeometry {
  const c = new Clay(), of = SCULPTS[name]; if (!of) throw new Error(`Nobody has sculpted ${name}`);
  of(c); return c.done();
}
