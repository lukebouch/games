// The wave's water for Ultra: what the shaders in skin.ts do, in three's shading language, over Ultra's own water. Only
// fetched when Ultra draws.
import {
  abs,
  attribute,
  clamp,
  Discard,
  dot,
  float,
  floor,
  Fn,
  fract,
  If,
  length,
  max,
  min,
  mix,
  positionGeometry,
  select,
  sin,
  smoothstep,
  step,
  texture,
  uniform,
  varyingProperty,
  vec2,
  vec3,
  vec4,
} from 'three/tsl';
import type { DataTexture, Node, TextureNode } from 'three/webgpu';
import type { Place } from '../../../engine/ultra/context.ts';
import type { Moved } from '../../../engine/ultra/water.ts';
import { EDGE } from './patches.ts';
import { JOIN } from './skin.ts';
import { LACE, type Uniforms } from './uniforms.ts';
import { CELL } from './water.ts';
import { BACK, LONG } from './wave.ts';

type F = Node<'float'>;
type V2 = Node<'vec2'>;
type V3 = Node<'vec3'>;
type V4 = Node<'vec4'>;
const pixel = (p: V2) => floor(p.mul(6)).add(0.5).div(6);
const bands = (x: F, steps: number) => floor(x.mul(steps).add(0.5)).div(steps);
const PICTURES = ['rise0', 'rise1', 'lean0', 'lean1', 'run0', 'run1', 'far0', 'far1', 'curl', 'lace'] as const;

/** What the shaders read (uniforms.ts), kept as it is now by whatever `place` has of its own each frame. */
function reading(u: Uniforms, time: { value: number }, place?: Place) {
  const t = Object.fromEntries(PICTURES.map(k => [k, texture(u[k].value)])) as Record<
    (typeof PICTURES)[number],
    TextureNode
  >;
  const part = uniform(0);
  const all = uniform(1);
  const crest = uniform(0);
  const clock = uniform(0);
  const way = uniform(u.way.value);
  const size = uniform(u.size.value);
  const grid = uniform(u.grid.value);
  place?.frame.push(() => {
    // The two steps it goes between change places as it goes.
    for (const k of PICTURES) t[k].value = u[k].value as DataTexture;
    part.value = u.part.value;
    all.value = u.all.value;
    crest.value = u.crest.value;
    clock.value = time.value;
  });
  return { t, part, all, crest, clock, way, size, grid, sea: u.sea.value };
}
type Reading = ReturnType<typeof reading>;
/** What each corner tells the pixels: `foam` and `run` as vFoam and vRun in skin.ts. */
const telling = () => ({
  foam: varyingProperty('vec4', 'waveFoam') as unknown as V4,
  run: varyingProperty('vec4', 'waveRun') as unknown as V4,
  shallows: varyingProperty('float', 'waveShallows') as unknown as F,
  rough: varyingProperty('float', 'waveRough') as unknown as F,
});
type Telling = ReturnType<typeof telling>;

/** The smooth surface through the cells, from four of the card's own blends (a cubic B-spline). */
function smoothly(a: TextureNode, at: V2, size: Reading['size']): V4 {
  const p = at.mul(size).sub(0.5);
  const i = floor(p);
  const f = p.sub(i);
  const o = f.oneMinus();
  const f2 = f.mul(f);
  const o2 = o.mul(o);
  const f3 = f2.mul(f);
  const w = o2
    .mul(o)
    .div(6)
    .add(f3.mul(3).sub(f2.mul(6)).add(4).div(6))
    .toVar();
  const b = w.oneMinus().toVar();
  const l = i
    .sub(0.5)
    .add(f3.mul(3).sub(f2.mul(6)).add(4).div(6).div(w))
    .div(size)
    .toVar();
  const h = i.add(1.5).add(f3.div(6).div(b)).div(size).toVar();
  const of = (q: V2) => a.sample(q).level(float(0)) as unknown as V4;
  return w.y
    .mul(w.x.mul(of(l)).add(b.x.mul(of(vec2(h.x, l.y)))))
    .add(b.y.mul(w.x.mul(of(vec2(l.x, h.y))).add(b.x.mul(of(h))))) as unknown as V4;
}

/** Where a corner on the still sea is now, and what there is to know of the water there: SETUP in skin.ts. */
const placed = ({ t, part, all, crest, clock, way, size, grid, sea }: Reading, told: Telling, open: boolean) =>
  Fn(() => {
    const strip = (s: F, row: number): V4 => {
      const at = vec2(s, (row + 0.5) / 3);
      return mix(t.far0.sample(at).level(float(0)), t.far1.sample(at).level(float(0)), part) as unknown as V4;
    };
    const spot = open ? vec4(0, 0, 9, 0) : (attribute('spot', 'vec4') as unknown as V4);
    const side = vec2(way.y.negate(), way.x);
    const p = (
      open ? way.mul(positionGeometry.x.add(crest)).add(side.mul(positionGeometry.z)) : positionGeometry.xz.add(spot.xy)
    ).toVar();
    const uv = p.sub(grid.xy).div(grid.zw);
    const edge = min(p.sub(grid.xy), grid.xy.add(grid.zw).sub(p));
    const join = smoothstep(4, JOIN, min(edge.x, edge.y)).toVar();
    const s = dot(p, way).toVar();
    const along = s.add(BACK).div(LONG * CELL);
    // Far out it is drawn taller than it is, or it would be lost in the haze.
    const tall = smoothstep(420, 1000, s.negate()).mul(2.1).add(1);
    const rise = strip(along, 0).toVar();
    const lean = strip(along, 1).toVar();
    const run = strip(along, 2).toVar();
    rise.x.mulAssign(tall);
    lean.x.mulAssign(tall);
    lean.y.mulAssign(tall);
    If(join.greaterThan(0), () => {
      rise.assign(mix(rise, mix(smoothly(t.rise0, uv, size), smoothly(t.rise1, uv, size), part), join));
      lean.assign(mix(lean, mix(smoothly(t.lean0, uv, size), smoothly(t.lean1, uv, size), part), join));
      run.assign(mix(run, mix(smoothly(t.run0, uv, size), smoothly(t.run1, uv, size), part), join));
    });
    const wet = rise.y;
    const much = max(wet, 0.001);
    const deep = rise.w.div(much).toVar();
    const hard = length(lean.zw).toVar();
    const q = float(0).toVar();
    const y = mix(run.z.sub(1.2), rise.x.div(much), smoothstep(0.04, 0.5, wet)).toVar();
    const to = vec3(p.x, y, p.y).toVar();
    // The lip of a breaker is thrown out ahead of it.
    If(hard.greaterThan(0.02), () => {
      const foot = lean.x.div(hard);
      const h = max(0.1, lean.y.div(hard).sub(foot)).toVar();
      const dir = lean.zw.div(hard).toVar();
      const ragged = dot(p, vec2(dir.y.negate(), dir.x)).toVar();
      const thrown = smoothstep(0.08, 0.7, hard)
        .mul(
          sin(ragged.mul(0.21).add(clock.mul(0.9)))
            .mul(sin(ragged.mul(0.083).sub(clock.mul(0.4))))
            .mul(0.18)
            .add(0.82),
        )
        .toVar();
      q.assign(clamp(y.sub(foot).div(h), 0, 1));
      const c = (t.curl.sample(vec2(q.mul(63).add(0.5).div(64), 0.5)).level(float(0)) as unknown as V4).xy.toVar();
      const out = h.mul(thrown).mul(c.x);
      to.x.addAssign(dir.x.mul(out));
      to.z.addAssign(dir.y.mul(out));
      to.y.assign(mix(y, foot.add(h.mul(c.y)), thrown));
    });
    to.y.assign(to.y.mul(all).add(sea));
    told.foam.assign(vec4(rise.z.div(much).mul(all), max(0, deep), q, hard.mul(all)));
    told.run.assign(vec4(run.xy.div(much).mul(all), s, dot(p, side)));
    const over = clamp(deep.div(0.7), 0, 1);
    told.shallows.assign(deep.max(0).div(0.7).oneMinus());
    told.rough.assign(over.mul(smoothstep(1, 4, spot.z).oneMinus()).mul(hard.mul(-0.7).add(1)));
    if (!open) to.y.addAssign(positionGeometry.y.mul(letDown(spot.w)));
    return to;
  })();
/** Whether the skirt at a corner is let down, 1 or 0, by which edges of its patch are (patches.ts). */
function letDown(edges: F) {
  const bit = select(
    positionGeometry.x.lessThanEqual(0),
    float(1),
    select(
      positionGeometry.x.greaterThanEqual(EDGE),
      float(2),
      select(positionGeometry.z.lessThanEqual(0), float(4), float(8)),
    ),
  );
  return fract(floor(edges.div(bit)).mul(0.5)).mul(2);
}

/** A pixel of it: its colour and foam so far, which way is up there, and where it is. */
type Pixel = { diffuse: V3; foam: F; up: V3; world: V3 };
/** Foam, and the light that comes through a wall of water, over the still sea's own colours: COVER in skin.ts. */
function covered({ t, clock, sea }: Reading, told: Telling, { diffuse, foam, up, world }: Pixel) {
  const { foam: vFoam, run: vRun } = told;
  const over = (a: V2) => t.lace.sample(a) as unknown as V4;
  const fast = length(vRun.xy);
  const hard = vFoam.w;
  const q = vFoam.z;
  const deep = vFoam.y;
  const age = clock.mul(0.3);
  const a0 = fract(age);
  const a1 = fract(age.add(0.5));
  const spot = pixel(world.xz);
  const off = vRun.xy.mul(3.3);
  // The same foam twice, each carried along with the water and faded out as it is taken back.
  const f = mix(
    over(spot.sub(off.mul(a0.sub(0.5))).div(LACE)),
    over(
      spot
        .sub(off.mul(a1.sub(0.5)))
        .div(LACE)
        .add(0.37),
    ),
    abs(a0.mul(2).sub(1)),
  ).toVar();
  const breaking = smoothstep(0.06, 0.3, hard).toVar();
  const steep = smoothstep(0.7, 0.93, up.y).oneMinus().toVar();
  const face = breaking
    .mul(steep)
    .mul(smoothstep(0.02, 0.12, q))
    .mul(smoothstep(0.8, 0.88, q).oneMinus())
    .toVar();
  const glass = mix(
    mix(diffuse.mul(0.8), vec3(0.03, 0.5, 0.47), smoothstep(0.1, 0.7, q)),
    vec3(0.16, 0.78, 0.66),
    smoothstep(0.45, 0.8, q),
  );
  diffuse.assign(mix(diffuse, glass, face.mul(0.92)));
  const drawn = over(vec2(pixel(vRun.ww as unknown as V2).x.mul(0.043), q.mul(0.11).sub(clock.mul(0.13)))).toVar();
  const streak = smoothstep(0.6, 0.76, drawn.x.add(q.mul(0.2)).sub(0.1)).mul(face);
  const lip = smoothstep(
    0.6,
    0.68,
    q.add(drawn.z.sub(0.5).mul(0.34)).add(f.y.sub(0.5).mul(0.2)).add(drawn.x.sub(0.5).mul(0.1)),
  )
    .mul(breaking)
    .toVar();
  const toe = smoothstep(0.02, 0.1, q.add(f.y.sub(0.5).mul(0.06)))
    .oneMinus()
    .mul(smoothstep(0.25, 0.6, hard))
    .mul(step(0.0005, q));
  const much = clamp(max(vFoam.x.mul(face.oneMinus()), max(lip.mul(0.95), toe.mul(0.85))), 0, 1).toVar();
  const least = much.mul(-0.74).add(1).toVar();
  const web = smoothstep(least, least.add(0.1), f.x).mul(step(0.05, much));
  const cover = max(max(web, lip), streak.mul(0.8)).toVar();
  // The last of it running up or off a beach is all lace, with the sand between.
  const thin = smoothstep(0.04, 0.3, deep).oneMinus();
  cover.assign(max(cover, thin.mul(step(0.5, f.x))));
  Discard(deep.lessThan(0.16).and(f.x.add(f.y.mul(0.5)).lessThan(deep.mul(-2.6).add(0.72))));
  const mud = smoothstep(0.2, 2.6, deep)
    .oneMinus()
    .mul(smoothstep(0.8, 4, fast));
  diffuse.assign(mix(diffuse, vec3(0.3, 0.4, 0.33), mud.mul(0.5)));
  const froth = mix(
    vec3(0.42, 0.62, 0.7),
    vec3(0.8, 0.88, 0.9),
    bands(
      f.y
        .mul(0.55)
        .add(0.2)
        .add(smoothstep(least, least.add(0.35), f.x).mul(0.55)),
      4,
    ),
  ).mul(mix(vec3(1), vec3(0.8, 0.97, 1), breaking.mul(steep)));
  diffuse.assign(mix(diffuse, froth, bands(clamp(cover, 0, 1), 4)));
  foam.assign(cover.mul(0.4));
  return {
    // The mirror is of the sea at rest, and shows the wrong things on water that stands well above it, or that breaks.
    mirrors: max(smoothstep(0.4, 1.8, world.y.sub(sea)), max(cover, breaking))
      .oneMinus()
      .toVar(),
    hides: max(max(bands(clamp(cover, 0, 1), 4), face), max(mud.mul(0.6), breaking.mul(0.75))).toVar(),
  };
}

/** Leaves out the open sea where the grid's own water is. */
function outside(world: V3, grid: Reading['grid']) {
  const inside = abs(world.xz.sub(grid.xy).sub(grid.zw.mul(0.5)))
    .sub(grid.zw.mul(0.5))
    .add(6);
  Discard(max(inside.x, inside.y).lessThan(0));
}

/** `open` is for the sea beyond the grid. */
export function moved(u: Uniforms, time: { value: number }, open: boolean, place?: Place): Moved {
  const read = reading(u, time, place);
  const told = telling();
  return {
    at: placed(read, told, open) as unknown as Moved['at'],
    shallows: told.shallows,
    channel: vec4(0, 0, 0, told.rough) as unknown as V4,
    cover(diffuse, foam, up, world) {
      if (open) outside(world, read.grid);
      return covered(read, told, { diffuse, foam, up, world });
    },
  };
}
