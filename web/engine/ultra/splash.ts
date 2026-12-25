// The shape of a splash of paint for Ultra: the same squares, drips and shine as splat.ts SHAPE.
import { exp, float, Fn, If, select, uint, vec2 } from 'three/tsl';
import type { Node, VarNode } from 'three/webgpu';

type F = Node<'float'>;
type V2 = Node<'vec2'>;
type U = Node<'uint'>;
type Var = VarNode<'float', F>;

/** The same number from the same seed and index here and in `roll` (splat.ts). */
const roll = Fn(([seed, i]: [U, U]) => {
  const h = seed
    .mul(uint(0x9e3779b1))
    .add(i.mul(uint(0x85ebca77)))
    .toVar();
  h.assign(h.bitXor(h.shiftRight(uint(15))).mul(uint(0x2c1b3c6d)));
  h.assign(h.bitXor(h.shiftRight(uint(12))).mul(uint(0x297a2d39)));
  h.assign(h.bitXor(h.shiftRight(uint(15))));
  return float(h).div(4294967296);
}).setLayout({
  name: 'paintRoll',
  type: 'float',
  inputs: [
    { name: 'seed', type: 'uint' },
    { name: 'i', type: 'uint' },
  ],
}) as unknown as (seed: U, i: U) => F;
const rollAt = (seed: U, i: number) => roll(seed, uint(i));

/** The nearer of two distances, blended where they are within `k` of each other. */
const smin = (a: F, b: F, k: number) => {
  const h = float(k).sub(a.sub(b).abs()).max(0).div(k);
  return a.min(b).sub(h.mul(h).mul(k * 0.25));
};
const box = (p: V2) => p.x.abs().max(p.y.abs());
/** A square-ended bar `r` thick from `a` to `b`. */
const capsule = (p: V2, a: V2, b: V2, r: F) => {
  const pa = p.sub(a);
  const ba = b.sub(a);
  const h = pa.dot(ba).div(ba.dot(ba).max(1e-6)).clamp(0, 1);
  return box(pa.sub(ba.mul(h))).sub(r);
};
/** A spring: 0 at first, up past 1, then settling on 1. */
const pop = (t: F, a: number, b: number) =>
  select(
    t.lessThanEqual(0),
    float(0),
    select(t.greaterThan(2), float(1), exp(t.mul(-a)).mul(t.mul(b).cos()).oneMinus()),
  );
const TAU = Math.PI * 2;
const BLEND = 0.04;
/** The most arms, and loose blobs about them, that a splash has. */
const MOST = 5;

/** What a splash's seed gives it: how big it is, which way it is turned, and how many arms it has. */
type Splash = { seed: U; R: Var; ang: Var; n: Var };

/** The body and its arms, `sc` of their full size, and the shine on them. */
function body({ seed, R, ang, n }: Splash, p: V2, sc: Var, d: Var, shine: Var) {
  const q = p.div(sc).toVar();
  const o = ang.add(float(Math.PI).div(n));
  const off = vec2(o.cos(), o.sin()).mul(R.mul(0.3));
  const b = smin(box(q).sub(R), box(q.sub(off)).sub(R.mul(0.82)), BLEND).toVar();
  for (let k = 0; k < MOST; k++)
    If(n.greaterThan(k), () => {
      const turn = rollAt(seed, 3 + k)
        .sub(0.5)
        .mul(0.3)
        .add(k);
      const a = ang.add(float(TAU).mul(turn).div(n));
      const long = rollAt(seed, 8 + k)
        .mul(0.6)
        .add(1.2);
      const wide = rollAt(seed, 13 + k)
        .mul(0.12)
        .add(0.24);
      const tip = R.mul(wide);
      const e = vec2(a.cos(), a.sin()).mul(R.mul(long)).toVar();
      b.assign(smin(b, capsule(q, vec2(0), e, tip.mul(0.62)).min(box(q.sub(e)).sub(tip)), BLEND));
    });
  d.assign(b.mul(sc));
  // A jelly-bean shine along the upper left of the body, and a dot beside it.
  const s0 = q.sub(vec2(-0.4, 0.36).mul(R));
  const c = 0.7071;
  const s1 = vec2(s0.x.mul(c).add(s0.y.mul(c)), s0.y.mul(c).sub(s0.x.mul(c)));
  const bean = s1.div(vec2(0.34, 0.16)).length().sub(R).mul(0.16);
  shine.assign(bean.min(q.sub(vec2(-0.02, 0.66).mul(R)).length().sub(R.mul(0.1))).mul(sc));
}

/** Loose blobs flung out between the arms, each a little after the last. */
function blobs({ seed, R, ang, n }: Splash, p: V2, age: F, d: Var) {
  const m = rollAt(seed, 20).mul(3).floor().add(3).toVar();
  for (let j = 0; j < MOST; j++)
    If(m.greaterThan(j), () => {
      const s = pop(age.sub(0.008 + 0.01 * j), 26, 50).toVar();
      If(s.greaterThan(0), () => {
        const stray = rollAt(seed, 21 + j)
          .sub(0.5)
          .mul(0.35);
        const a = ang.add(float(TAU).mul(float(j).mod(n).add(0.5).add(stray)).div(n));
        const out = rollAt(seed, 26 + j)
          .mul(0.6)
          .add(1.75)
          .add(select(n.lessThanEqual(j), float(0.55), float(0)));
        const dist = R.mul(out);
        const wide = rollAt(seed, 31 + j)
          .mul(0.12)
          .add(0.14);
        d.assign(d.min(box(p.sub(vec2(a.cos(), a.sin()).mul(dist))).sub(R.mul(wide).mul(s))));
      });
    });
}

/** The two drips that run down from it, as long as `drips` says. */
function runs({ seed, R }: Splash, p: V2, age: F, drips: V2, d: Var) {
  const g = pop(age.sub(0.1), 8, 16).min(1.22).toVar();
  for (let k = 0; k < 2; k++) {
    const len = (k ? drips.y : drips.x).mul(g).toVar();
    If(len.greaterThan(0), () => {
      const thick = rollAt(seed, 42 + k)
        .mul(0.08)
        .add(0.17);
      const stem = R.mul(thick);
      const aside = rollAt(seed, 40 + k)
        .mul(0.45)
        .add(0.1);
      const x = R.mul(aside).mul(k ? 1 : -1);
      const top = R.mul(-0.5);
      const end = vec2(x, top.sub(len)).toVar();
      d.assign(smin(d, smin(capsule(p, vec2(x, top), end, stem), box(p.sub(end)).sub(stem.mul(1.5)), BLEND), BLEND));
    });
  }
}

/** Distance to the edge, negative inside, and how far into the shine. */
export const shapeAt = Fn(([p, seed, age, drips]: [V2, U, F, V2]) => {
  const R = rollAt(seed, 0).mul(0.07).add(0.16).toVar();
  const sc = pop(age, 23, 45).toVar();
  const reach = R.mul(3.15).mul(sc.max(1));
  const outside = p.x
    .abs()
    .greaterThan(reach)
    .or(p.y.greaterThan(reach))
    .or(p.y.lessThan(reach.add(drips.x.max(drips.y).mul(1.25)).negate()));
  const ang = rollAt(seed, 1).mul(TAU).toVar();
  const n = rollAt(seed, 2).mul(3).floor().add(3).toVar();
  const d = float(1e3).toVar();
  const shine = float(1e3).toVar();
  const splash = { seed, R, ang, n };
  If(sc.greaterThan(0), () => {
    body(splash, p, sc, d, shine);
  });
  blobs(splash, p, age, d);
  runs(splash, p, age, drips, d);
  return select(outside, vec2(1), vec2(d, shine));
}).setLayout({
  name: 'paintShapeAt',
  type: 'vec2',
  inputs: [
    { name: 'p', type: 'vec2' },
    { name: 'seed', type: 'uint' },
    { name: 'age', type: 'float' },
    { name: 'drips', type: 'vec2' },
  ],
}) as unknown as (p: V2, seed: U, age: F, drips: V2) => V2;

/** A single square fleck of the given half-width, never less than the two by two pixels about its middle. */
export const fleckAt = Fn(([p, r0, age]: [V2, F, F]) => {
  const sc = pop(age, 26, 50).toVar();
  const r = r0.max(0.047);
  const at = vec2(box(p).sub(r.mul(sc)), p.sub(vec2(-0.32, 0.32).mul(r).mul(sc)).length().sub(r.mul(0.22).mul(sc)));
  return select(sc.lessThanEqual(0), vec2(1e3), at);
}).setLayout({
  name: 'paintFleckAt',
  type: 'vec2',
  inputs: [
    { name: 'p', type: 'vec2' },
    { name: 'r', type: 'float' },
    { name: 'age', type: 'float' },
  ],
}) as unknown as (p: V2, r: F, age: F) => V2;
