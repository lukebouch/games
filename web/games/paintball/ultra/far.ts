// Ultra's twin of the far scenery (far/look.ts): the same sunlight, finishes and haze, and the open sea going into the sky.
import { attribute, cameraPosition, diffuseColor, float, floor, Fn, fwidth, If, mix, normalWorld, positionWorld, reference, select, smoothstep, step, varying, vec2, vec3, vec4 } from 'three/tsl';
import { MeshBasicNodeMaterial, type Color, type Node } from 'three/webgpu';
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
  const veil = smoothstep(0, .22, u.weather.x).mul(-.94).add(1);
  sky.addAssign((moon ? vec3(.04, .08, .16) : vec3(1.07, .69, .23)).mul(smoothstep(0, .6, d).oneMinus().div(d.mul(42).add(1))).mul(veil));
  if (!moon) sky.addAssign(u.sunColour.mul(u.glow.mul(.21).div(d.mul(78).add(1))).mul(veil));
  return sky;
}
/** The sea as `col` at `at`, gone into the sky by the time it gets there. */
export function intoSky(col: V3, at: V3, high: V3, night: boolean, moon = night) {
  const off = at.sub(cameraPosition), d = off.length();
  return mix(col, behind(off.div(d), high, night, moon), smoothstep(u.clear.mul(.4), u.clear.mul(1.5), d).mul(step(at.y, cameraPosition.y)));
}

const chance = (p0: V2) => {
  const p = p0.mul(vec2(.1031, .1030)).fract().toVar();
  p.addAssign(p.dot(p.yx.add(33.33)));
  return p.x.add(p.y).mul(p.x).fract();
};

function farMaterial(r: { sky: Color; boxes: boolean }, night: boolean, moon: boolean) {
  const m = new MeshBasicNodeMaterial({ fog: false });
  const high = reference('sky', 'color', r) as unknown as V3, a = attribute('light', 'vec4');
  const kind = varying(r.boxes ? a.x : a.x.mul(255).round()).setInterpolation('flat'), open = varying(a.y), sunlit = varying(a.z), root = r.boxes ? null : varying(attribute('tint', 'vec4').rgb);
  const is = (k: number) => kind.sub(k).abs().lessThan(.5);
  m.outputNode = Fn(() => {
    const at = positionWorld, n = normalWorld.normalize(), paint: V3 = root ? root.mul(root) : diffuseColor.rgb;
    const toEye = cameraPosition.sub(at), dist = toEye.length(), dir = toEye.div(dist.max(.01)).negate();
    const beam = lit.sun.div(Math.PI).mul(select(is(5), n.dot(u.sun).max(0).mul(.65).add(.35), n.dot(u.sun).max(0))).mul(sunlit).toVar();
    beam.assign(select(is(6), vec3(1, 1.07, 1.16).mul(beam.g), beam.mul(vec3(1.3, 1.22, 1.07))));
    const fill = select(is(5), mix(skyLight(n), lit.sky, .5), skyLight(n)).div(Math.PI).mul(open).mul(vec3(1.12, 1.22, 1.4));
    const light = fill.mul(u.weather.z).add(beam.mul(cloudLight(at, u.sun)).mul(u.weather.y)).toVar();
    const side = n.y.abs().lessThan(.6);
    // Along the face, and up it, in metres.
    const uv = select(side, vec2(at.xz.dot(vec2(n.z, n.x.negate())), at.y), at.xz).toVar();
    // Every pattern goes plain by the time its cells are as small as pixels. How big those are has to be asked out here, not within an If.
    const px = fwidth(uv).toVar(), plain = (x: number, y: number): F => smoothstep(.28, .8, px.x.div(x).max(px.y.div(y))).oneMinus();
    const col = paint.mul(light).toVar(), clearer = float(0).toVar();
    If(is(0), () => {
      col.mulAssign(chance(floor(uv.div(vec2(5, 3.2)))).sub(.5).mul(.17).mul(plain(5, 3.2)).add(1));
    }).ElseIf(is(1).and(side), () => {
      const p = uv.div(vec2(5.4, 6.2)), f = p.fract(), q = floor(uv.div(vec2(16.2, 24.8)));
      const pane = mix(float(.62), step(.2, f.x).mul(step(.26, f.y)), plain(5.4, 6.2)), lot = chance(q.add(3));
      const out = dir.reflect(n), lean = out.xz.add(1e-4).normalize(), turn = lot.sub(.5).mul(1.5), c = turn.cos(), s = turn.sin();
      const blaze = smoothstep(.988, .999, vec2(lean.x.mul(c).sub(lean.y.mul(s)), lean.x.mul(s).add(lean.y.mul(c))).dot(u.sun.xz.normalize())).mul(step(.3, chance(q.add(9)))).mul(beam.g);
      const glass = mix(vec3(.055, .12, .2), vec3(.5, .72, .92), lot.mul(.4).add(.2)).mul(light.g.mul(.75).add(.35)).toVar();
      if (moon) glass.assign(mix(glass.mul(.4), vec3(1, .72, .34), step(.55, chance(floor(p).add(5))).mul(.9)));
      col.assign(mix(col, glass, pane.mul(.8)).add(vec3(2.6, 1.6, .5).mul(blaze)));
      clearer.assign(blaze.mul(.72));
    }).ElseIf(is(2), () => {
      const x = uv.x.div(2.1), y = at.y.add(u.drift.mul(21)).div(15).add(chance(vec2(floor(x), 3)).mul(7));
      const thread = mix(float(.5), chance(floor(vec2(x, y))), plain(2.1, 15));
      col.assign(mix(vec3(.5, .78, .9), vec3(1.25), thread).mul(light.mul(.4).add(.62))); clearer.assign(.4);
    }).ElseIf(is(3), () => {
      col.assign(paint.mul(1.35)); clearer.assign(.62);
    }).ElseIf(is(4), () => {
      const p = select(side, vec2(uv.x, at.y.add(u.drift.mul(5))), uv.add(vec2(.7, .4).mul(u.drift))).div(9);
      const crust = mix(float(.35), step(.64, chance(floor(p))), plain(9, 9)), beat = u.drift.mul(1.7).add(at.dot(vec3(.011))).sin().mul(.12).add(.88);
      col.assign(mix(vec3(1.7, .4, .03), vec3(.5, .07, .03), crust).mul(beat)); clearer.assign(.7);
    });
    // Bluer first, as far hills are, and then away into the sky, sooner by the water.
    const far = dist.div(u.clear.mul(1.6)).pow(1.25).negate().exp().oneMinus(), foot = at.y.max(0).div(dist.mul(.012).add(16)).negate().exp();
    const sea = smoothstep(u.clear.mul(.06), u.clear, dist), haze = far.max(mix(far, sea.mul(.96), foot.mul(.85))).mul(clearer.oneMinus());
    const sky = behind(dir, high, night, moon);
    return vec4(mix(highlights(col), night ? u.air : mix(vec3(u.ridge), sky, far.mul(.5).add(.42)), haze), 1);
  })();
  return m;
}

export const makers: Record<string, Maker> = {
  far: (_, r, c) => farMaterial(r as unknown as Parameters<typeof farMaterial>[0], c.place?.night ?? false, !!(c.place?.night || c.place?.w.heavens?.moon)),
};
