// What Ultra does to the drawn field before it reaches the screen: contact shading, the air, anti-aliasing, glow,
// the lens of the arrival shot, the blur of quick turns and the grade. It follows ContactShading's Ultra branch
// (contact-shading.ts) and TurnBlur (motion-blur.ts).
import {
  Fn,
  If,
  float,
  getViewPosition,
  mix,
  perspectiveDepthToViewZ,
  reference,
  screenUV,
  smoothstep,
  uniform,
  vec2,
  vec3,
  vec4,
} from 'three/tsl';
import { Vector2, type Node, type PerspectiveCamera, type TextureNode, type VarNode } from 'three/webgpu';
import { ao } from 'three/addons/tsl/display/GTAONode.js';
import { traa } from 'three/addons/tsl/display/TRAANode.js';
import { turning } from '../motion-blur.ts';
import { airStage } from './air.ts';
import { highlights, lowFog } from './common.ts';
import type { Ctx, Frame } from './context.ts';
import { dimsOf, reduced, Stage } from './stage.ts';
import { u } from './uniforms.ts';
import { veilFor } from './veil.ts';
import { FINE, type Veil } from '../veil.ts';

type F = Node<'float'>;
type V2 = Node<'vec2'>;
type V3 = Node<'vec3'>;
type V4 = Node<'vec4'>;

/** The field's pass, as drawn. */
export type Drawn = {
  beauty: TextureNode;
  depth: TextureNode;
  motion: TextureNode;
  eye: PerspectiveCamera;
  ctx: Ctx;
  /** Added after anti-aliasing (`Place.overlays`). */
  overlay: TextureNode;
};

/** Values the chain reads, set each frame by `update`. */
const night = uniform(0);
const glowing = uniform(0.29);
const threshold = uniform(1.05);
const focus = uniform(0);
const turn = uniform(new Vector2());
/**
 * Ultra's anti-aliasing already softens the frame, so its turn blur reaches further than High's (motion-blur.ts
 * `TurnBlur`), over more taps each way to stay smooth.
 */
const REACH = 2.5;
const TAPS = 6;
/** Taps the arrival shot's lens takes round each pixel. */
const LENS_TAPS = 10;
const frameNo = uniform(0);
/** Whether there is a veil to be seen (../veil.ts). */
const veiled = uniform(0);

const CORNERS = [
  [1, 1],
  [-1, -1],
  [-1, 1],
  [1, -1],
];

/** How far off what was drawn is, at a spot on the screen. */
function depthsOf(d: Drawn) {
  const near = reference('near', 'float', d.eye);
  const far = reference('far', 'float', d.eye);
  const metres = (uv: V2) => perspectiveDepthToViewZ(d.depth.sample(uv).r, near, far).negate() as F;
  return {
    metres,
    /** Reciprocal depth, so near rails don't throw a halo onto distant hills. */
    code: (uv: V2) => float(1).div(metres(uv).max(0).mul(0.12).add(1)),
  };
}
type Depths = ReturnType<typeof depthsOf>;

/** A tap counts for less the further its surface is from the one it is for, `delta` of `code` away. */
const alike = (delta: F) => float(1).div(delta.mul(delta).add(1));

/** A cloud of the game's own, if there is one. Until then its stage is a single pixel. */
function veilStage(d: Drawn) {
  let hung: Veil | undefined;
  return new Stage(
    () => {
      hung = d.ctx.place?.veil;
      return hung ? veilFor(hung, d.depth, d.eye, frameNo) : null;
    },
    w => (veiled.value ? Math.min(0.5, FINE.Ultra.wide / w) : 1 / w),
    () => d.ctx.place?.veil !== hung,
  );
}

/** The veil over `col`, from the taps that lie on the same surface as `centre`. */
function hangVeil(col: V3, veil: TextureNode, code: Depths['code'], centre: F) {
  const sum = vec4(0).toVar();
  const all = float(0.0001).toVar();
  const texels = dimsOf(veil);
  for (const [x, y] of CORNERS) {
    const uv = screenUV.add(vec2(x, y).mul(0.7).div(texels));
    const delta = code(uv.mul(texels).floor().add(0.5).div(texels) as V2)
      .sub(centre)
      .mul(60);
    const w = alike(delta);
    sum.addAssign(veil.sample(uv).mul(w));
    all.addAssign(w);
  }
  const v = sum.div(all);
  return col.mul(v.a.oneMinus()).add(v.rgb);
}

/** The field with its contact shading, air, low fog and veil. */
function shadedField(d: Drawn, depths: Depths, contacts: TextureNode, air: TextureNode, veil: TextureNode) {
  const { metres, code } = depths;
  const toView = uniform(d.eye.projectionMatrixInverse);
  const toWorld = uniform(d.eye.matrixWorld);
  const stands = uniform(d.eye.position);
  // Bilateral taps at reduced resolution keep contact and haze on the surface they belong to.
  return Fn(() => {
    const centre = code(screenUV);
    const airSum = vec4(0).toVar();
    const occ = float(0).toVar();
    const weight = float(0.01).toVar();
    const pixel = vec2(1).div(dimsOf(air)).mul(0.68);
    for (const [x, y] of [...CORNERS, [0, 0]]) {
      const uv = screenUV.add(pixel.mul(vec2(x, y)));
      const w = alike(code(uv).sub(centre).mul(52));
      airSum.addAssign(air.sample(uv).mul(w));
      occ.addAssign(contacts.sample(uv).r.mul(w));
      weight.addAssign(w);
    }
    const a = airSum.div(weight);
    // Contact fades out with distance, as the old shading did, so far hills never darken.
    const far = smoothstep(38, 85, metres(screenUV));
    const contact = mix(float(1), occ.add(0.01).div(weight), far.oneMinus().mul(0.6));
    const col = d.beauty.rgb
      .mul(contact)
      .mul(a.a.oneMinus())
      .mul(mix(float(1.055), float(1), night))
      .add(a.rgb)
      .toVar();
    If(u.bank.y.greaterThan(0), () => {
      const p = getViewPosition(screenUV, d.depth.sample(screenUV).r, toView) as V3;
      col.assign(lowFog(col, stands, toWorld.mul(vec4(p, 1)).xyz));
    });
    If(veiled.greaterThan(0), () => {
      col.assign(hangVeil(col, veil, code, centre));
    });
    return vec4(col, 1);
  })();
}

/** What of the frame is brighter than the threshold, at about 448 pixels across: the tight core of the glow. */
function glowCore(frame: TextureNode) {
  const tap = (uv: V2) => {
    const c = frame.sample(uv).rgb;
    const peak = c.r.max(c.g).max(c.b);
    return c
      .mul(0.25)
      .min(vec3(1))
      .mul(smoothstep(threshold.mul(0.65), threshold.mul(1.35), peak));
  };
  return new Stage(() => {
    const dims = dimsOf(frame);
    const t = vec2(1)
      .div(dims.mul(float(448).div(dims.x).min(0.5)))
      .mul(0.6);
    return vec4(
      tap(screenUV.add(t))
        .add(tap(screenUV.sub(t)))
        .add(tap(screenUV.add(vec2(t.x, t.y.negate()))))
        .add(tap(screenUV.add(vec2(t.x.negate(), t.y))))
        .mul(0.25),
      1,
    );
  }, reduced);
}

/** The core spread out: the wider halo of the glow. */
function glowHalo(core: TextureNode) {
  return new Stage(
    () => {
      const texel = vec2(1).div(dimsOf(core));
      const at = (o: V2) => core.sample(screenUV.add(o)).rgb;
      const diagonals = (o: V2) =>
        at(o)
          .add(at(o.negate()))
          .add(at(vec2(o.x, o.y.negate())))
          .add(at(vec2(o.x.negate(), o.y)));
      const across = texel.mul(5);
      const straights = at(vec2(across.x, 0))
        .add(at(vec2(across.x.negate(), 0)))
        .add(at(vec2(0, across.y)))
        .add(at(vec2(0, across.y.negate())));
      const c = at(vec2(0))
        .mul(0.16)
        .add(diagonals(texel.mul(2)).mul(0.1))
        .add(straights.mul(0.065))
        .add(diagonals(texel.mul(9)).mul(0.045));
      return vec4(c, 1);
    },
    w => reduced(w) / 4,
  );
}

/** A quick turn: blur along it, keeping the sight line clear (motion-blur.ts `TurnBlur`). */
function blurTurn(col: VarNode<'vec3', V3>, frame: TextureNode, uv: V2) {
  const step = turn.mul(smoothstep(0.12, 0.53, uv.sub(0.5).length())).div(TAPS);
  const sum = col.mul(TAPS + 1).toVar();
  for (let i = 1; i <= TAPS; i++)
    sum.addAssign(
      frame
        .sample(uv.add(step.mul(i)))
        .rgb.add(frame.sample(uv.sub(step.mul(i))).rgb)
        .mul(TAPS + 1 - i),
    );
  col.assign(sum.div((TAPS + 1) ** 2));
}

/** A shallow miniature lens, only for the establishing shot. */
function blurDepth(col: VarNode<'vec3', V3>, frame: TextureNode, uv: V2, metres: Depths['metres']) {
  const z = metres(uv);
  const blur = smoothstep(0.19, 1, focus.div(z.max(0.01)).oneMinus().abs());
  If(blur.greaterThanEqual(0.015), () => {
    const dims = dimsOf(frame);
    const radius = vec2(dims.y.div(dims.x), 1).mul(blur.mul(0.0039));
    const sum = col.toVar();
    let dir = [0, 1];
    for (let i = 0; i < LENS_TAPS; i++) {
      // Each tap turns by the golden angle.
      dir = [-0.73737 * dir[0] - 0.67549 * dir[1], 0.67549 * dir[0] - 0.73737 * dir[1]];
      sum.addAssign(frame.sample(uv.add(radius.mul(vec2(dir[0], dir[1])).mul(Math.sqrt((i + 1) * 0.1)))).rgb);
    }
    col.assign(mix(col, sum.div(LENS_TAPS + 1), smoothstep(0, 0.28, blur)));
  });
}

/** Builds the chain from the drawn field to the screen, once per scene. */
export function chain(d: Drawn): V4 {
  const depths = depthsOf(d);

  // Contact shading from depth alone, at half resolution.
  const occlusion = ao(d.depth, null as unknown as TextureNode, d.eye);
  occlusion.resolutionScale = 0.5;
  occlusion.radius.value = 0.55;
  const contacts = occlusion.getTextureNode();

  const air = airStage({ depth: d.depth, eye: d.eye, ctx: d.ctx, frameNo });
  const veil = veilStage(d);
  const shaded = shadedField(d, depths, contacts, air.texture, veil.texture);
  const smooth = traa(shaded, d.depth, d.motion, d.eye);
  const frame = (smooth as unknown as { getTextureNode(): TextureNode }).getTextureNode();
  const core = glowCore(frame).texture;
  const halo = glowHalo(core).texture;

  return Fn(() => {
    const uv = screenUV;
    const col = frame.sample(uv).rgb.add(d.overlay.sample(uv).rgb).toVar();
    If(turn.length().greaterThan(0.0002), () => {
      blurTurn(col, frame, uv);
    }).ElseIf(focus.greaterThan(0), () => {
      blurDepth(col, frame, uv, depths.metres);
    });
    const glow = core.sample(uv).rgb.mul(0.38).add(halo.sample(uv).rgb.mul(0.62));
    col.addAssign(glow.mul(glowing));
    // The shoulder lives here so the glow still sees the original lamp intensities.
    col.assign(highlights(col));
    const edge = uv.sub(0.5);
    col.mulAssign(edge.dot(edge).mul(-0.42).add(1));
    return vec4(col, 1);
  })() as V4;
}

/** Before each frame. */
export function update(f: Frame, veil?: Veil) {
  veiled.value = veil?.on ? 1 : 0;
  night.value = f.night ? 1 : 0;
  glowing.value = f.night ? 0.72 : 0.29;
  threshold.value = f.night ? 0.52 : 1.05;
  focus.value = f.focus;
  frameNo.value = f.calm ? 0 : (frameNo.value + 1) % 64;
  const w = f.cam.aspect;
  if (f.calm) turn.value.set(0, 0);
  else turn.value.set(turning.x / w, turning.y).multiplyScalar(REACH);
}
