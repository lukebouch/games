// Ultra's twin of the far scenery (far/look.ts): the same sunlight, finishes and haze, and the open sea going into
// the sky.
import {
  attribute,
  cameraPosition,
  diffuseColor,
  float,
  floor,
  Fn,
  fwidth,
  If,
  mix,
  normalWorld,
  positionWorld,
  reference,
  select,
  smoothstep,
  step,
  varying,
  vec2,
  vec3,
  vec4,
} from 'three/tsl';
import { MeshBasicNodeMaterial, type Color, type Node, type VarNode } from 'three/webgpu';
import { FALL, GLASS, GLOW, ICE, LAVA, PLAIN, SOFT } from '../far/finish.ts';
import { cloudLight, highlights } from './common.ts';
import type { Maker } from './context.ts';
import { lit, skyLight } from './light.ts';
import { gradient } from './sky.ts';
import { u } from './uniforms.ts';

type F = Node<'float'>;
type V2 = Node<'vec2'>;
type V3 = Node<'vec3'>;

/** The sky behind whatever is `dir` from the eye, all but the sun itself. */
export function behind(dir: V3, high: V3, night: boolean, moon = night) {
  const sky = gradient(dir, u.sun, u.air, high, night).toVar();
  if (night) return sky;
  const d = dir.dot(u.sun).oneMinus().max(0);
  const veil = smoothstep(0, 0.22, u.weather.x).mul(-0.94).add(1);
  sky.addAssign(
    (moon ? vec3(0.04, 0.08, 0.16) : vec3(1.07, 0.69, 0.23))
      .mul(smoothstep(0, 0.6, d).oneMinus().div(d.mul(42).add(1)))
      .mul(veil),
  );
  if (!moon) sky.addAssign(u.sunColour.mul(u.glow.mul(0.21).div(d.mul(78).add(1))).mul(veil));
  return sky;
}
/** The sea as `col` at `at`, gone into the sky by the time it gets there. */
export function intoSky(col: V3, at: V3, high: V3, night: boolean, moon = night) {
  const off = at.sub(cameraPosition);
  const d = off.length();
  return mix(
    col,
    behind(off.div(d), high, night, moon),
    smoothstep(u.clear.mul(0.4), u.clear.mul(1.5), d).mul(step(at.y, cameraPosition.y)),
  );
}

const chance = (p0: V2) => {
  const p = p0.mul(vec2(0.1031, 0.103)).fract().toVar();
  p.addAssign(p.dot(p.yx.add(33.33)));
  return p.x.add(p.y).mul(p.x).fract();
};

/** A pixel of the far scenery, as its patterns need it. */
type Far = {
  /** Whether it is made of a kind of thing (far/sheet.ts). */
  is: (kind: number) => Node<'bool'>;
  at: V3;
  n: V3;
  /** From the eye. */
  dir: V3;
  /** Its own colour, and the light on it. */
  paint: V3;
  light: V3;
  beam: V3;
  side: Node<'bool'>;
  /** Along the face, and up it, in metres. */
  uv: V2;
  /** 1 while cells of this many metres are bigger than pixels, and 0 once they are as small. */
  plain: (x: number, y: number) => F;
  moon: boolean;
};
type Var<T extends 'float' | 'vec3'> = VarNode<T, Node<T>>;

/** Rows of windows, some lit by night, and the low sun blazing in a few of them. */
function windows(s: Far, col: Var<'vec3'>, clearer: Var<'float'>) {
  const p = s.uv.div(vec2(5.4, 6.2));
  const f = p.fract();
  const q = floor(s.uv.div(vec2(16.2, 24.8)));
  const pane = mix(float(0.62), step(0.2, f.x).mul(step(0.26, f.y)), s.plain(5.4, 6.2));
  const lot = chance(q.add(3));
  const out = s.dir.reflect(s.n);
  const lean = out.xz.add(1e-4).normalize();
  // Each stretch of glass is set a little off true.
  const turn = lot.sub(0.5).mul(1.5);
  const cos = turn.cos();
  const sin = turn.sin();
  const thrown = vec2(lean.x.mul(cos).sub(lean.y.mul(sin)), lean.x.mul(sin).add(lean.y.mul(cos)));
  const blaze = smoothstep(0.988, 0.999, thrown.dot(u.sun.xz.normalize()))
    .mul(step(0.3, chance(q.add(9))))
    .mul(s.beam.g);
  const glass = mix(vec3(0.055, 0.12, 0.2), vec3(0.5, 0.72, 0.92), lot.mul(0.4).add(0.2))
    .mul(s.light.g.mul(0.75).add(0.35))
    .toVar();
  if (s.moon) glass.assign(mix(glass.mul(0.4), vec3(1, 0.72, 0.34), step(0.55, chance(floor(p).add(5))).mul(0.9)));
  col.assign(mix(col, glass, pane.mul(0.8)).add(vec3(2.6, 1.6, 0.5).mul(blaze)));
  clearer.assign(blaze.mul(0.72));
}

/** Threads of falling water. */
function falls(s: Far, col: Var<'vec3'>, clearer: Var<'float'>) {
  const x = s.uv.x.div(2.1);
  const y = s.at.y
    .add(u.drift.mul(21))
    .div(15)
    .add(chance(vec2(floor(x), 3)).mul(7));
  const thread = mix(float(0.5), chance(floor(vec2(x, y))), s.plain(2.1, 15));
  col.assign(mix(vec3(0.5, 0.78, 0.9), vec3(1.25), thread).mul(s.light.mul(0.4).add(0.62)));
  clearer.assign(0.4);
}

/** Lava, with a crust drifting on it, that swells and fades. */
function lava(s: Far, col: Var<'vec3'>, clearer: Var<'float'>) {
  const p = select(s.side, vec2(s.uv.x, s.at.y.add(u.drift.mul(5))), s.uv.add(vec2(0.7, 0.4).mul(u.drift))).div(9);
  const crust = mix(float(0.35), step(0.64, chance(floor(p))), s.plain(9, 9));
  const beat = u.drift
    .mul(1.7)
    .add(s.at.dot(vec3(0.011)))
    .sin()
    .mul(0.12)
    .add(0.88);
  col.assign(mix(vec3(1.7, 0.4, 0.03), vec3(0.5, 0.07, 0.03), crust).mul(beat));
  clearer.assign(0.7);
}

/** Paints each kind of surface over `col`. `clearer` is how much of it shows through the haze. */
function addPattern(s: Far, col: Var<'vec3'>, clearer: Var<'float'>) {
  const { is } = s;
  If(is(PLAIN), () => {
    const patch = chance(floor(s.uv.div(vec2(5, 3.2))));
    col.mulAssign(patch.sub(0.5).mul(0.17).mul(s.plain(5, 3.2)).add(1));
  })
    .ElseIf(is(GLASS).and(s.side), () => {
      windows(s, col, clearer);
    })
    .ElseIf(is(FALL), () => {
      falls(s, col, clearer);
    })
    .ElseIf(is(GLOW), () => {
      col.assign(s.paint.mul(1.35));
      clearer.assign(0.62);
    })
    .ElseIf(is(LAVA), () => {
      lava(s, col, clearer);
    });
}

function farMaterial(r: { sky: Color; boxes: boolean }, night: boolean, moon: boolean) {
  const m = new MeshBasicNodeMaterial({ fog: false });
  const high = reference('sky', 'color', r) as unknown as V3;
  const a = attribute('light', 'vec4');
  const kind = varying(r.boxes ? a.x : a.x.mul(255).round()).setInterpolation('flat');
  const open = varying(a.y);
  const sunlit = varying(a.z);
  const root = r.boxes ? null : varying(attribute('tint', 'vec4').rgb);
  const is = (k: number) => kind.sub(k).abs().lessThan(0.5);
  m.outputNode = Fn(() => {
    const at = positionWorld;
    const n = normalWorld.normalize();
    const paint: V3 = root ? root.mul(root) : diffuseColor.rgb;
    const toEye = cameraPosition.sub(at);
    const dist = toEye.length();
    const dir = toEye.div(dist.max(0.01)).negate();
    const beam = lit.sun
      .div(Math.PI)
      .mul(select(is(SOFT), n.dot(u.sun).max(0).mul(0.65).add(0.35), n.dot(u.sun).max(0)))
      .mul(sunlit)
      .toVar();
    beam.assign(select(is(ICE), vec3(1, 1.07, 1.16).mul(beam.g), beam.mul(vec3(1.3, 1.22, 1.07))));
    const fill = select(is(SOFT), mix(skyLight(n), lit.sky, 0.5), skyLight(n))
      .div(Math.PI)
      .mul(open)
      .mul(vec3(1.12, 1.22, 1.4));
    const light = fill
      .mul(u.weather.z)
      .add(beam.mul(cloudLight(at, u.sun)).mul(u.weather.y))
      .toVar();
    const side = n.y.abs().lessThan(0.6);
    const uv = select(side, vec2(at.xz.dot(vec2(n.z, n.x.negate())), at.y), at.xz).toVar();
    // Every pattern goes plain by the time its cells are as small as pixels. How big those are has to be asked out
    // here, not within an If.
    const px = fwidth(uv).toVar();
    const plain = (x: number, y: number): F => smoothstep(0.28, 0.8, px.x.div(x).max(px.y.div(y))).oneMinus();
    const col = paint.mul(light).toVar();
    const clearer = float(0).toVar();
    addPattern({ is, at, n, dir, paint, light, beam, side, uv, plain, moon }, col, clearer);
    // Bluer first, as far hills are, and then away into the sky, sooner by the water.
    const far = dist.div(u.clear.mul(1.6)).pow(1.25).negate().exp().oneMinus();
    const foot = at.y.max(0).div(dist.mul(0.012).add(16)).negate().exp();
    const sea = smoothstep(u.clear.mul(0.06), u.clear, dist);
    const haze = far.max(mix(far, sea.mul(0.96), foot.mul(0.85))).mul(clearer.oneMinus());
    const sky = behind(dir, high, night, moon);
    return vec4(mix(highlights(col), night ? u.air : mix(vec3(u.ridge), sky, far.mul(0.5).add(0.42)), haze), 1);
  })();
  return m;
}

export const makers: Record<string, Maker> = {
  far: (_, r, c) =>
    farMaterial(
      r as unknown as Parameters<typeof farMaterial>[0],
      c.place?.night ?? false,
      !!(c.place?.night || c.place?.w.heavens?.moon),
    ),
};
