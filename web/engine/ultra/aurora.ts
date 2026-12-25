// Ultra's northern lights over Alpine Pass (engine/aurora.ts).
import { asin, atan, cos, exp2, float, Fn, If, mix, sin, smoothstep, vec2, vec3 } from 'three/tsl';
import type { Node } from 'three/webgpu';
import { u } from './uniforms.ts';

type F = Node<'float'>;
type V2 = Node<'vec2'>;
type V3 = Node<'vec3'>;

const falloff = (h: F, width: F | number) => {
  const d = h.div(width);
  return exp2(d.mul(d).negate());
};

/** A low wash over the peaks and a higher curtain (aurora.ts `northernLights`). */
export function northernLights(dir: V3): V3 {
  return Fn(() => {
    const out = vec3(0).toVar();
    If(dir.y.greaterThanEqual(0.022).and(dir.y.lessThanEqual(0.992)), () => {
      const tau = 6.28318531;
      const a = atan(dir.x, dir.z);
      const y = asin(dir.y);
      const t = u.aurora.x;
      const weather = (p: V2) => u.weatherMap.sample(p).level(float(0)).rg;
      const drift = weather(vec2(a.mul(2 / tau).sub(t.mul(0.009)), t.mul(0.016).add(0.56))).sub(0.5);
      // A diffuse, nearly horizontal green arch with a warmer lower edge.
      const foot = float(0.25)
        .add(sin(a.mul(2).add(t.mul(0.26))).mul(0.061))
        .add(sin(a.mul(5).sub(t.mul(0.37))).mul(0.042))
        .add(drift.x.mul(0.048));
      const h = y.sub(foot);
      const air = float(0.57)
        .add(sin(a.mul(3).add(t.mul(0.68))).mul(0.29))
        .add(drift.y.mul(0.23));
      const sweep = smoothstep(-0.27, 1, sin(a.mul(7).sub(t.mul(2.7)).add(drift.x)));
      const pulse = float(0.57).add(u.aurora.y.mul(0.56)).add(sweep.mul(0.41));
      const arch = falloff(h, drift.x.mul(0.035).add(0.066)).mul(air).mul(pulse);
      const col = vec3(0.159, 0.266, 0.056).mul(arch).toVar();
      col.addAssign(vec3(0.013, 0.034, 0.04).mul(falloff(h, 0.198)).mul(air));
      // As the eye rises, one broad fold can separate into several shafts with dark sky between. All angular noise
      // repeats across north.
      const lift = smoothstep(-0.1, 0.69, h);
      const lean = sin(a.mul(2).add(t.mul(0.28)))
        .mul(0.16)
        .add(cos(h.mul(7).sub(t.mul(0.57))).mul(0.1))
        .mul(lift);
      const x = a.add(lean).add(drift.x.mul(0.037));
      const cloud = weather(vec2(x.mul(3 / tau).add(t.mul(0.009)), y.mul(0.06).add(0.24).add(t.mul(0.022))));
      const band = cos(
        x
          .mul(4)
          .sub(2.44)
          .sub(t.mul(0.29))
          .add(sin(x.mul(3).add(t.mul(0.46))).mul(0.57)),
      );
      const fold = smoothstep(-0.36, 0.83, band.add(cloud.r.sub(0.5).mul(0.49)));
      const edge = cos(x.mul(16).sub(t.mul(0.86)).add(cloud.r.mul(2.7)));
      const strands = smoothstep(
        0.26,
        0.91,
        cloud.g.mul(0.42).add(cloud.r.mul(0.31)).add(edge.mul(0.5).add(0.5).mul(0.27)),
      );
      const bottom = h.sub(sin(x.mul(6).add(t.mul(0.61))).mul(0.057)).sub(drift.x.mul(0.037));
      const rise = smoothstep(-0.106, 0.029, bottom).mul(smoothstep(0.28, 1.04, bottom).oneMinus());
      const plume = fold.mul(rise).mul(strands.mul(0.95).add(0.18));
      // Quick local pulses within the curtain, with a longer, softer afterglow.
      const burst = smoothstep(
        0.2,
        1,
        cos(
          x
            .mul(9)
            .add(t.mul(3.21))
            .add(sin(t.mul(0.66).add(x.mul(6))).mul(1.4)),
        ),
      );
      const bright = float(0.51)
        .add(u.aurora.y.mul(0.77))
        .add(burst.mul(cloud.g.mul(0.84).add(0.54)));
      const top = smoothstep(0.04, 0.57, bottom.add(drift.y.mul(0.07)));
      const violet = smoothstep(
        0.42,
        0.91,
        sin(a.mul(2).add(t.mul(0.68)))
          .mul(0.5)
          .add(0.5),
      ).mul(u.aurora.z.mul(0.25).add(0.83));
      const glow = mix(
        mix(vec3(0.145, 0.35, 0.172), vec3(0.056, 0.238, 0.173), top),
        vec3(0.095, 0.05, 0.212),
        violet.mul(top),
      );
      col.addAssign(glow.mul(plume).mul(bright));
      // On active folds a few brighter rays reach down just past the green belt.
      const rays = smoothstep(0.36, 0.78, cloud.g).mul(fold);
      col.addAssign(vec3(0.11, 0.175, 0.053).mul(rays).mul(falloff(bottom, 0.139)).mul(burst.add(0.18)));
      col.addAssign(
        vec3(0.018, 0.017, 0.057)
          .mul(falloff(h.sub(0.15), 0.44))
          .mul(cloud.r.mul(0.48).add(0.39)),
      );
      out.assign(col.mul(smoothstep(0.022, 0.15, dir.y)).mul(smoothstep(0.86, 0.992, dir.y).oneMinus()));
    });
    return out;
  })() as unknown as V3;
}
