// What Ultra does to the drawn field before it reaches the screen: contact shading, the air, anti-aliasing, glow,
// the lens of the arrival shot, the blur of quick turns and the grade. It follows ContactShading's Ultra branch
// (contact-shading.ts) and TurnBlur (motion-blur.ts).
import {
  Fn,
  If,
  Loop,
  clamp,
  float,
  ivec2,
  getViewPosition,
  int,
  interleavedGradientNoise,
  lightShadowMatrix,
  mix,
  passTexture,
  perspectiveDepthToViewZ,
  reference,
  screenCoordinate,
  screenUV,
  smoothstep,
  texture,
  textureLoad,
  uniform,
  vec2,
  vec3,
  vec4,
} from 'three/tsl';
import {
  HalfFloatType,
  Node,
  NodeMaterial,
  NodeUpdateType,
  QuadMesh,
  RenderTarget,
  RendererUtils,
  Vector2,
  type DataTexture,
  type DepthTexture,
  type NodeFrame,
  type PerspectiveCamera,
  type TextureNode,
  type Renderer,
} from 'three/webgpu';
import { ao } from 'three/addons/tsl/display/GTAONode.js';
import { traa } from 'three/addons/tsl/display/TRAANode.js';
import { turning } from '../motion-blur.ts';
import { cloudCover, highlights, lampsAt, lowFog } from './common.ts';
import type { Ctx, Frame, Place } from './context.ts';
import { groundOf } from './outdoors.ts';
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
const frameNo = uniform(0);
/** Whether there is a veil to be seen (../veil.ts). */
const veiled = uniform(0);

/** The old composite's reduced resolution: at most half, and about 448 pixels across. */
const reduced = (width: number) => Math.min(0.5, 448 / width);

const quad = new QuadMesh(new NodeMaterial());
/** A texture's size in texels. */
const dimsOf = (t: TextureNode) => vec2(t.size(int(0)) as never) as V2;
const size = new Vector2();
let state: ReturnType<typeof RendererUtils.resetRendererState> | undefined;

/**
 * A pass drawn into a smaller target before the chain samples it. Its material is made when `make` can make it, and
 * again
 * when `stale` says what it reads has changed (a new map, a new shadow map); until then it is clear.
 */
class Stage extends Node {
  private target = new RenderTarget(1, 1, { depthBuffer: false, type: HalfFloatType });
  private material?: NodeMaterial;
  readonly texture: TextureNode;
  private make: () => V4 | null;
  private scale: (width: number) => number;
  private stale: () => boolean;
  constructor(make: () => V4 | null, scale: (width: number) => number, stale: () => boolean = () => false) {
    super('vec4');
    this.make = make;
    this.scale = scale;
    this.stale = stale;
    this.updateBeforeType = NodeUpdateType.FRAME;
    this.texture = passTexture(this as never, this.target.texture) as unknown as TextureNode;
  }
  setup() {
    return this.texture;
  }
  override updateBefore(frame: NodeFrame): undefined {
    const renderer = frame.renderer as Renderer;
    renderer.getDrawingBufferSize(size);
    const k = this.scale(size.width);
    this.target.setSize(Math.max(1, Math.round(size.width * k)), Math.max(1, Math.round(size.height * k)));
    if (!this.material || this.stale()) {
      this.material?.dispose();
      this.material = undefined;
      const node = this.make();
      if (node) {
        this.material = new NodeMaterial();
        this.material.fragmentNode = node;
      }
    }
    state = RendererUtils.resetRendererState(renderer, state as never);
    renderer.setRenderTarget(this.target);
    if (this.material) {
      quad.material = this.material;
      quad.render(renderer);
    } else {
      renderer.setClearColor(0, 0);
      renderer.clear();
    }
    RendererUtils.restoreRendererState(renderer, state);
  }
  dispose() {
    this.target.dispose();
    this.material?.dispose();
    super.dispose();
  }
}

/**
 * The air in front of the first surface (ContactShading's Ultra branch): rolling valley mist, sun shafts through the
 * sun's shadow map by day, warm lamp haze by night. Rgb is the light the air adds, alpha how much of the surface it
 * hides.
 */
function airFor(place: Place, d: Drawn, shadowMap: TextureNode | null, ground: DataTexture) {
  const eye = d.eye;
  const projectionInverse = uniform(eye.projectionMatrixInverse);
  const eyeToWorld = uniform(eye.matrixWorld);
  const origin = uniform(eye.position);
  const lightDir = vec3(...place.w.sun);
  const mapSize = vec2(ground.image.width, ground.image.height);
  // The banks roll more slowly than the clouds. Their tops break up into wisps.
  // Measure from the local surface so deep tunnels never fill with valley mist.
  const mistAt = (p: V3) => {
    const cell = p.xz.add(mapSize.div(2)).floor();
    const inside = cell.x
      .greaterThanEqual(0)
      .and(cell.y.greaterThanEqual(0))
      .and(cell.x.lessThan(mapSize.x))
      .and(cell.y.lessThan(mapSize.y));
    const land = textureLoad(ground, ivec2(clamp(cell, vec2(0), mapSize.sub(1)))).rg;
    const h = p.y.sub(land.x);
    const density = float(0).toVar();
    If(inside.and(h.greaterThanEqual(0)).and(h.lessThanEqual(4)).and(land.y.greaterThan(0)), () => {
      const flow = p.xz.sub(u.drift.mul(vec2(0.84, 0.3))).div(155);
      const shape = u.weatherMap.sample(flow.add(vec2(0.02, -0.035).mul(h))).level(float(0)).rg;
      const bank = smoothstep(0.4, 0.7, shape.dot(vec2(0.72, 0.28)));
      const top = land.y.mul(1.45).add(0.5).add(bank.mul(1.95));
      density.assign(land.y.mul(bank).mul(smoothstep(top.mul(0.24), top, h).oneMinus()));
    });
    return density;
  };
  const sunAt = (p: V3) => {
    if (!shadowMap) return float(1);
    const c = lightShadowMatrix(d.ctx.lights.sun).mul(vec4(p, 1)).xyz;
    const sc = vec3(c.x, c.y.oneMinus(), c.z);
    const inside = sc.x
      .greaterThanEqual(0)
      .and(sc.x.lessThanEqual(1))
      .and(sc.y.greaterThanEqual(0))
      .and(sc.y.lessThanEqual(1))
      .and(sc.z.lessThanEqual(1));
    return inside.select(shadowMap.sample(sc.xy).compare(sc.z).r, float(1));
  };
  const lamps = place.lamps;
  const dark = place.night;
  return Fn(() => {
    const depth = d.depth.sample(screenUV).r;
    const p = getViewPosition(screenUV, depth, projectionInverse) as V3;
    const lenP = p.length();
    const steps = 10;
    const reach = lenP.min(dark ? 36 : 72);
    const direction = p.div(lenP.max(0.0001));
    const ray = eyeToWorld.mul(vec4(direction, 0)).xyz.normalize();
    // A new phase each frame: the temporal anti-aliasing averages the steps into a smooth integral.
    const phase = interleavedGradientNoise(
      screenCoordinate.add(vec2(frameNo.mul(5.588238), frameNo.mul(3.17))),
    ).fract();
    const illumination = vec3(0).toVar();
    const fog = float(0).toVar();
    const forward = ray.dot(u.sun).max(0);
    const f2 = forward.mul(forward);
    const scatter = f2.mul(f2).mul(forward).mul(0.006).add(0.00055);
    Loop(steps, ({ i }) => {
      const t = reach.mul(float(i).add(phase).div(steps));
      const at = origin.add(ray.mul(t));
      const density = mistAt(at).mul(smoothstep(3, 10, t));
      fog.addAssign(density);
      if (dark) {
        if (lamps)
          illumination.addAssign(
            vec3(1, 0.75, 0.42).mul(
              lampsAt(lamps, at)
                .a.mul(t.mul(-0.65 / 36).add(1))
                .mul(density.mul(0.012).add(0.00735)),
            ),
          );
      } else {
        const lit = sunAt(at).mul(cloudCover(at, lightDir).mul(-0.88).add(1));
        illumination.addAssign(
          (place.w.heavens ? u.shaft : vec3(1, 0.81, 0.51)).mul(lit.mul(scatter.add(density.mul(0.009)))),
        );
      }
    });
    const stride = reach.div(steps);
    const opacity = fog.mul(stride).mul(-0.105).exp().oneMinus().mul(0.24);
    const haze = dark ? vec3(0.045, 0.072, 0.135) : vec3(0.64, 0.78, 0.9);
    const air = haze.mul(opacity).add(illumination.mul(stride).min(vec3(0.18)));
    // By night the old composite added only .21/.23 of the air.
    return vec4(air.mul(dark ? 0.21 / 0.23 : 1), opacity);
  })() as V4;
}

/** Builds the chain from the drawn field to the screen, once per scene. */
export function chain(d: Drawn): V4 {
  const eye = d.eye;
  const near = reference('near', 'float', eye);
  const far = reference('far', 'float', eye);
  const viewZ = (uv: V2) => perspectiveDepthToViewZ(d.depth.sample(uv).r, near, far).negate() as F;
  /** Reciprocal depth, so near rails don't throw a halo onto distant hills. */
  const code = (uv: V2) => float(1).div(viewZ(uv).max(0).mul(0.12).add(1));

  // Contact shading from depth alone, at half resolution.
  const occlusion = ao(d.depth, null as unknown as TextureNode, eye);
  occlusion.resolutionScale = 0.5;
  occlusion.radius.value = 0.55;
  const aoTex = occlusion.getTextureNode();

  // The air, at the old composite's reduced resolution. Made again for each map and each new sun shadow map.
  let place: Place | undefined, depthMap: DepthTexture | null | undefined;
  const shadowNode = { tex: null as TextureNode | null };
  const air = new Stage(
    () => {
      const p = d.ctx.place;
      if (!p) return null;
      const map = p.night ? null : (d.ctx.lights.sun.shadow.map?.depthTexture as DepthTexture | undefined);
      if (!p.night && !map) return null;
      place = p;
      depthMap = map ?? null;
      shadowNode.tex = map ? (texture(map) as unknown as TextureNode) : null;
      return airFor(p, d, shadowNode.tex, groundOf(p));
    },
    reduced,
    () => {
      const p = d.ctx.place;
      if (p !== place) return true;
      const map = p && !p.night ? d.ctx.lights.sun.shadow.map?.depthTexture : null;
      if (map && map !== depthMap) {
        depthMap = map as DepthTexture;
        if (shadowNode.tex) shadowNode.tex.value = map;
      }
      return false;
    },
  );

  // A cloud of the game's own, if there is one. Until then its stage is a single pixel.
  let hung: Veil | undefined;
  const veil = new Stage(
    () => {
      hung = d.ctx.place?.veil;
      return hung ? veilFor(hung, d.depth, eye, frameNo) : null;
    },
    w => (veiled.value ? Math.min(0.5, FINE.Ultra.wide / w) : 1 / w),
    () => d.ctx.place?.veil !== hung,
  );

  const toView = uniform(eye.projectionMatrixInverse);
  const toWorld = uniform(eye.matrixWorld);
  const stands = uniform(eye.position);
  // Bilateral taps at reduced resolution keep contact and haze on the surface they belong to.
  const shaded = Fn(() => {
    const centre = code(screenUV);
    const airSum = vec4(0).toVar();
    const occ = float(0).toVar();
    const weight = float(0.01).toVar();
    const pixel = vec2(1).div(dimsOf(air.texture)).mul(0.68);
    for (const [x, y] of [
      [1, 1],
      [-1, -1],
      [-1, 1],
      [1, -1],
      [0, 0],
    ]) {
      const uv = screenUV.add(pixel.mul(vec2(x, y)));
      const delta = code(uv).sub(centre).mul(52);
      const w = float(1).div(delta.mul(delta).add(1));
      airSum.addAssign(air.texture.sample(uv).mul(w));
      occ.addAssign(aoTex.sample(uv).r.mul(w));
      weight.addAssign(w);
    }
    const a = airSum.div(weight);
    // Contact fades out with distance, as the old shading did, so far hills never darken.
    const far = smoothstep(38, 85, viewZ(screenUV));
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
      const sum = vec4(0).toVar();
      const all = float(0.0001).toVar();
      const texels = dimsOf(veil.texture);
      for (const [x, y] of [
        [1, 1],
        [-1, -1],
        [-1, 1],
        [1, -1],
      ]) {
        const uv = screenUV.add(vec2(x, y).mul(0.7).div(texels));
        const delta = code(uv.mul(texels).floor().add(0.5).div(texels) as V2)
          .sub(centre)
          .mul(60);
        const w = float(1).div(delta.mul(delta).add(1));
        sum.addAssign(veil.texture.sample(uv).mul(w));
        all.addAssign(w);
      }
      const v = sum.div(all);
      col.assign(col.mul(v.a.oneMinus()).add(v.rgb));
    });
    return vec4(col, 1);
  })();
  const smooth = traa(shaded, d.depth, d.motion, eye);
  const frame = (smooth as unknown as { getTextureNode(): TextureNode }).getTextureNode();

  // Glow from what is brighter than the threshold: a tight core and a wider halo (contact-shading.ts `Bloom`).
  const tap = (uv: V2) => {
    const c = frame.sample(uv).rgb;
    const peak = c.r.max(c.g).max(c.b);
    return c
      .mul(0.25)
      .min(vec3(1))
      .mul(smoothstep(threshold.mul(0.65), threshold.mul(1.35), peak));
  };
  const core = new Stage(() => {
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
  const coreTex = core.texture;
  const wide = new Stage(
    () => {
      const texel = vec2(1).div(dimsOf(coreTex));
      const at = (o: V2) => coreTex.sample(screenUV.add(o)).rgb;
      const d1 = texel.mul(2);
      const d2 = texel.mul(5);
      const d3 = texel.mul(9);
      const c = at(vec2(0))
        .mul(0.16)
        .add(
          at(d1)
            .add(at(d1.negate()))
            .add(at(vec2(d1.x, d1.y.negate())))
            .add(at(vec2(d1.x.negate(), d1.y)))
            .mul(0.1),
        )
        .add(
          at(vec2(d2.x, 0))
            .add(at(vec2(d2.x.negate(), 0)))
            .add(at(vec2(0, d2.y)))
            .add(at(vec2(0, d2.y.negate())))
            .mul(0.065),
        )
        .add(
          at(d3)
            .add(at(d3.negate()))
            .add(at(vec2(d3.x, d3.y.negate())))
            .add(at(vec2(d3.x.negate(), d3.y)))
            .mul(0.045),
        );
      return vec4(c, 1);
    },
    w => reduced(w) / 4,
  );

  return Fn(() => {
    const uv = screenUV;
    const col = frame.sample(uv).rgb.add(d.overlay.sample(uv).rgb).toVar();
    If(turn.length().greaterThan(0.0002), () => {
      // A quick turn: blur along it, keeping the sight line clear (motion-blur.ts `TurnBlur`).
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
    }).ElseIf(focus.greaterThan(0), () => {
      // A shallow miniature lens only for the establishing shot.
      const z = viewZ(uv);
      const blur = smoothstep(0.19, 1, focus.div(z.max(0.01)).oneMinus().abs());
      If(blur.greaterThanEqual(0.015), () => {
        const dims = dimsOf(frame);
        const radius = vec2(dims.y.div(dims.x), 1).mul(blur.mul(0.0039));
        const sum = col.toVar();
        let dir = [0, 1];
        for (let i = 0; i < 10; i++) {
          dir = [-0.73737 * dir[0] - 0.67549 * dir[1], 0.67549 * dir[0] - 0.73737 * dir[1]];
          sum.addAssign(frame.sample(uv.add(radius.mul(vec2(dir[0], dir[1])).mul(Math.sqrt((i + 1) * 0.1)))).rgb);
        }
        col.assign(mix(col, sum.div(11), smoothstep(0, 0.28, blur)));
      });
    });
    const glow = coreTex.sample(uv).rgb.mul(0.38).add(wide.texture.sample(uv).rgb.mul(0.62));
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
