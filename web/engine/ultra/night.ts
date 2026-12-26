// Ultra's night: lamplight on the finish, lamp halos, the lighthouse beam, rain on Lantern Express and the northern
// lights
// over Alpine Pass. Each matches what WebGL draws, or drew before Ultra moved here: lamplight.ts, shading.ts `halos`,
// lighthouse.ts, rain.ts and aurora.ts.
import {
  asin,
  atan,
  cameraPosition,
  cameraProjectionMatrix,
  cameraViewMatrix,
  cameraWorldMatrix,
  clamp,
  cos,
  exp2,
  float,
  Fn,
  fwidth,
  If,
  instancedBufferAttribute,
  depth,
  Discard,
  ivec2,
  mix,
  modelWorldMatrix,
  screenUV,
  output,
  positionGeometry,
  sin,
  smoothstep,
  texture,
  textureLoad,
  uniform,
  uv,
  varying,
  vec2,
  vec3,
  vec4,
  vertexIndex,
} from 'three/tsl';
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  DataTexture,
  HalfFloatType,
  InstancedBufferAttribute,
  LinearFilter,
  LineBasicNodeMaterial,
  LineSegments,
  Matrix4,
  MeshBasicNodeMaterial,
  MRTNode,
  Node,
  OutputStructNode,
  PerspectiveCamera,
  PointsNodeMaterial,
  RenderTarget,
  RepeatWrapping,
  RGBAFormat,
  Sprite,
  Vector2,
  Vector3,
  Vector4,
  WebGPUCoordinateSystem,
  type NodeBuilder,
  type NodeFrame,
  type Object3D,
  type Scene,
  type Texture,
  type WebGPURenderer,
} from 'three/webgpu';
import { lamplight } from '../lamplight.ts';
import { canopy } from '../rain.ts';
import { hashCell } from './common.ts';
import type { Ctx, Maker, Place } from './context.ts';
import type { Lights } from './light.ts';
import { state, u } from './uniforms.ts';

type F = Node<'float'>;
type V2 = Node<'vec2'>;
type V3 = Node<'vec3'>;

export const makers: Record<string, Maker> = {
  // Three draws a WebGPU point a pixel wide, so `prepare` draws the halos as sprites and the field's points draw
  // nothing.
  halos: () => {
    const m = new PointsNodeMaterial({ fog: false });
    m.vertexNode = vec4(2, 2, 2, 1);
    return m;
  },
  lighthouse: (_, r) => lighthouse(!!r.night),
};

export function prepare(place: Place, ctx: Ctx) {
  const w = place.w;
  if (w.lamps.length) place.objects.push(halos(place));
  if (!place.night) return;
  if (w.lamps.length) {
    const l = lamplight(w);
    const o = l.lampOrigin.value;
    const s = l.lampScale.value;
    place.lamps = { grid: l.lampGrid.value, origin: vec3(o.x, o.y, o.z), scale: vec3(s.x, s.y, s.z) };
    place.dispose.push(() => l.lampGrid.value.dispose());
  }
  if (w.decor?.rain) rain(place, ctx, place.objects.slice());
  if (w.decor?.aurora) place.aurora = northernLights;
}

/** Has the glow by day go round the lamps there are now. */
export function relight(place: Place) {
  const was = place.objects.findIndex(o => o.name === 'halos');
  if (was >= 0) {
    const [old] = place.objects.splice(was, 1);
    old.removeFromParent();
  }
  if (!place.w.lamps.length) return;
  const next = halos(place);
  const beside = place.objects[0]?.parent;
  place.objects.push(next);
  beside?.add(next);
}

/** One soft spot per lamp, tested against the scene's depth so walls hide the glow too (shading.ts `halos`). */
function halos(place: Place) {
  const pos: number[] = [];
  // Ceiling lamps cast from below the bulb. Lanterns cast from the centre.
  for (const l of place.w.lamps) pos.push(l.x, l.y + (l.night ? 0 : 0.4), l.z);
  const m = new PointsNodeMaterial({
    transparent: true,
    blending: AdditiveBlending,
    depthWrite: false,
    fog: false,
    sizeAttenuation: true,
  });
  const centre = instancedBufferAttribute(new InstancedBufferAttribute(new Float32Array(pos), 3)) as unknown as V3;
  m.positionNode = centre;
  m.sizeNode = u.glow.mul(0.8).add(1).mul(1.55);
  const depth = cameraViewMatrix.mul(vec4(centre, 1)).z.negate();
  const strength = varying(smoothstep(0.3, 1, depth).mul(smoothstep(18, 55, depth).oneMinus()));
  const c = varying(
    instancedBufferAttribute(
      new InstancedBufferAttribute(
        new Float32Array(place.w.lamps.flatMap(l => new Color(l.halo ?? '#ffb04e').toArray())),
        3,
      ),
    ) as unknown as V3,
  );
  const opacity = place.night ? 0.62 : 0.32;
  m.outputNode = Fn(() => {
    const falloff = uv().sub(0.5).length().mul(2).oneMinus().max(0);
    const core = falloff.oneMinus().mul(u.glow.mul(0.8).add(1)).oneMinus().max(0);
    const a = strength.mul(core.mul(core).add(u.glow.mul(0.45).mul(falloff).mul(falloff)));
    return vec4(c, a.mul(opacity));
  })();
  m.mrtNode = keepMotion();
  const sprite = new Sprite(m);
  sprite.name = 'halos';
  sprite.count = pos.length / 3;
  sprite.frustumCulled = false;
  place.dispose.push(() => m.dispose());
  return sprite;
}

/** Air lit by the revolving optic (lighthouse.ts): a beam turning around the mast, and a flare on the lens. */
function lighthouse(night: boolean) {
  const m = new MeshBasicNodeMaterial({ fog: false });
  const lamp = modelWorldMatrix.mul(vec4(0, 0, 0, 1)).xyz;
  const eye = cameraPosition.sub(lamp);
  const distanceToLamp = eye.length();
  const angle = u.drift.mul(0.54);
  const axis = vec3(cos(angle), 0.03, sin(angle));
  const look = eye.div(distanceToLamp.max(0.01));
  const toward = smoothstep(0.8, 0.997, look.dot(axis));
  const fade = smoothstep(3, 12, distanceToLamp).mul(smoothstep(65, 140, distanceToLamp).oneMinus());
  const at = positionGeometry;
  const beam = at.z.lessThan(0.5);
  const t = at.x;
  const side = axis.cross(look);
  const swept = lamp
    .add(axis.mul(t.mul(55)))
    .add(side.div(side.length().max(0.001)).mul(at.y.mul(t.mul(3.7).add(0.7))));
  const offset = cameraWorldMatrix.mul(vec4(at.x, at.y, 0, 0)).xyz;
  const flare = lamp.add(look.mul(1.55)).add(offset.mul(toward.mul(1.45).add(2.3)));
  m.vertexNode = cameraProjectionMatrix.mul(cameraViewMatrix).mul(vec4(beam.select(swept, flare), 1));
  const strength = varying(
    beam
      .select(
        toward
          .mul(0.45)
          .add(1)
          .mul(night ? 0.24 : 0.115),
        toward.mul(0.49).add(night ? 0.38 : 0.18),
      )
      .mul(fade),
  );
  const vAt = varying(at);
  m.outputNode = Fn(() => {
    const across = smoothstep(0, 1, vAt.y.abs()).oneMinus();
    const along = smoothstep(0, 1, vAt.x).oneMinus();
    const halo = vAt.xy.length().oneMinus().max(0);
    const a = vAt.z.lessThan(0.5).select(across.mul(along).mul(along), halo.mul(halo));
    return vec4(1, 0.74, 0.35, a.mul(strength));
  })();
  m.mrtNode = keepMotion();
  return m;
}

const NOISE = 128;
function cellHash(x: number, y: number) {
  let ax = (x * 0.1031) % 1;
  if (ax < 0) ax += 1;
  let ay = (y * 0.103) % 1;
  if (ay < 0) ay += 1;
  let az = (x * 0.0973) % 1;
  if (az < 0) az += 1;
  const d = ax * (ay + 33.33) + ay * (az + 33.33) + az * (ax + 33.33);
  ax += d;
  ay += d;
  az += d;
  const v = ((ax + ay) * az) % 1;
  return v < 0 ? v + 1 : v;
}
let noise: DataTexture | undefined;
/** The same grain as common.ts, which keeps its own to itself. */
function grainTexture() {
  if (noise) return noise;
  const data = new Uint8Array(NOISE * NOISE * 4);
  for (let y = 0; y < NOISE; y++) {
    for (let x = 0; x < NOISE; x++) {
      const i = (y * NOISE + x) * 4;
      data[i] = Math.round(cellHash(x, y) * 255);
      data[i + 3] = 255;
    }
  }
  noise = new DataTexture(data, NOISE, NOISE, RGBAFormat);
  noise.wrapS = noise.wrapT = RepeatWrapping;
  noise.minFilter = noise.magFilter = LinearFilter;
  noise.needsUpdate = true;
  return noise;
}
const grainAt = (p: V2) => texture(grainTexture()).sample(p.add(0.5).mul(1 / NOISE)).r;

/** Glows add light over what lies behind. They leave its motion alone, which TRAA reads from the velocity target.
 * Drawn without the pass's targets (into a mirror, say) they write their colour alone. */
class KeepMotion extends MRTNode {
  constructor() {
    super({ output, velocity: vec4(0) });
  }
  override setup(builder: NodeBuilder) {
    if (builder.renderer.getMRT() !== null) return super.setup(builder);
    this.members = [this.outputNodes.output];
    return OutputStructNode.prototype.setup.call(this, builder);
  }
}
const keepMotion = () => new KeepMotion();

const blank = new DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
blank.needsUpdate = true;

/**
 * The streets of Lantern Express mirrored in the sea-level plane, drawn once a frame by the first wet surface that
 * needs it.
 * Its value is 1 while the mirror holds this frame's image.
 */
class Puddles extends Node {
  private target = new RenderTarget(1, 1, { type: HalfFloatType, depthBuffer: true });
  private cam = new PerspectiveCamera();
  private plane = new Vector4();
  private corner = new Vector4();
  private forward = new Vector3();
  private size = new Vector2();
  private eye = new Vector3();
  private due = false;
  private drawing = false;
  readonly on = uniform(0);
  readonly projection = uniform(new Matrix4());
  readonly image = texture(blank as Texture);
  private lights: Lights;
  private hide: Object3D[];
  constructor(lights: Lights, hide: Object3D[]) {
    super('float');
    // Materials with their own MRT outputs (`mrtNode`) find their colour by this name.
    this.target.texture.name = 'output';
    this.lights = lights;
    this.hide = hide;
    this.updateBeforeType = 'render';
  }
  /** Before each frame: the field's eye, which the mirror follows. */
  next(eye: Vector3) {
    this.eye.copy(eye);
    this.due = true;
  }
  override setup() {
    return this.on;
  }
  override updateBefore(frame: NodeFrame) {
    const camera = frame.camera as PerspectiveCamera | null;
    const renderer = frame.renderer as WebGPURenderer | null;
    const scene = frame.scene as Scene | null;
    if (
      !this.due ||
      this.drawing ||
      !camera?.isPerspectiveCamera ||
      !renderer ||
      !scene ||
      camera.position.distanceToSquared(this.eye) > 1e-4
    )
      return undefined;
    this.due = false;
    this.on.value = 0;
    if (!this.aim(camera)) return undefined;
    renderer.getDrawingBufferSize(this.size);
    const scale = Math.min(0.35, 512 / Math.max(1, this.size.x));
    this.target.setSize(Math.max(1, Math.round(this.size.x * scale)), Math.max(1, Math.round(this.size.y * scale)));
    const mirroring = state.mirroring;
    const target = renderer.getRenderTarget();
    const mrt = renderer.getMRT();
    const autoClear = renderer.autoClear;
    // The shadows were drawn for the field's eye. The mirror reuses them.
    const shadows = [this.lights.sun.shadow].map(s => [s, s.autoUpdate, s.needsUpdate] as const);
    const hidden = this.hide.filter(o => o.visible);
    this.drawing = true;
    try {
      for (const [s] of shadows) {
        s.autoUpdate = false;
        s.needsUpdate = false;
      }
      for (const o of hidden) o.visible = false;
      // Wet streets inside the mirror don't read it: a texture can't be drawn and read at once.
      this.image.value = blank;
      renderer.setMRT(null);
      renderer.setRenderTarget(this.target);
      renderer.autoClear = true;
      state.mirroring = 1;
      renderer.render(scene, this.cam);
      this.image.value = this.target.texture;
      this.on.value = 1;
    } finally {
      state.mirroring = mirroring;
      this.drawing = false;
      for (const [s, auto, needs] of shadows) {
        s.autoUpdate = auto;
        s.needsUpdate = needs;
      }
      for (const o of hidden) o.visible = true;
      renderer.setRenderTarget(target);
      renderer.setMRT(mrt);
      renderer.autoClear = autoClear;
    }
    return undefined;
  }
  /**
   * The eye reflected in y = 0, with an oblique near plane that clips away what lies under the street (reflection.ts).
   */
  private aim(eye: PerspectiveCamera) {
    if (eye.position.y <= 0.05) return false;
    const cam = this.cam;
    cam.coordinateSystem = WebGPUCoordinateSystem;
    cam.position.copy(eye.position);
    cam.position.y = -eye.position.y;
    eye.getWorldDirection(this.forward);
    this.forward.y *= -1;
    cam.up.set(0, 1, 0).applyQuaternion(eye.quaternion);
    cam.up.y *= -1;
    cam.lookAt(this.forward.add(cam.position));
    cam.updateMatrixWorld();
    cam.near = eye.near;
    cam.far = eye.far;
    cam.projectionMatrix.copy(eye.projectionMatrix);
    const e = cam.projectionMatrix.elements;
    e[8] = -e[8];
    const n = new Vector3(0, 1, 0).transformDirection(cam.matrixWorldInverse);
    const c = this.plane.set(n.x, n.y, n.z, -new Vector3().applyMatrix4(cam.matrixWorldInverse).dot(n));
    const q = this.corner.set(-Math.sign(c.x), Math.sign(c.y), 1, 1).applyMatrix4(eye.projectionMatrixInverse);
    q.x = -q.x;
    if (c.dot(q) <= 0.001) return false;
    // Depth runs 0 to 1 here: the street is the near plane, the far corner stays on the far plane.
    c.multiplyScalar(1 / c.dot(q));
    e[2] = c.x;
    e[6] = c.y;
    e[10] = c.z;
    e[14] = c.w;
    cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
    this.projection.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    return true;
  }
  override dispose() {
    this.target.dispose();
    super.dispose();
  }
}

/** Rain over Lantern Express (rain.ts), and its wet streets for the field's finish. */
/** `glows` are kept out of the puddles: a halo's size is in screen pixels, and the mirror's are fewer. */
function rain(place: Place, ctx: Ctx, glows: Object3D[]) {
  const lights = ctx.lights;
  const w = place.w;
  const roof = canopy(w);
  const cells = vec2(w.w * 2, w.d * 2);
  const fieldSize = vec2(w.w, w.d);
  // A roof shields everything below it. Nearest texel, as WebGL reads it.
  const roofAt = (xz: V2) =>
    textureLoad(roof, ivec2(clamp(xz.div(fieldSize).add(0.5).mul(cells).floor(), vec2(0), cells.sub(1)))).r;

  // Drop positions wrap around the eye in world space, so strafing doesn't drag rain along.
  const g = new BufferGeometry();
  const points = new Float32Array(2800 * 6);
  for (let i = 0; i < points.length; i += 6) {
    const x = Math.random() * 36;
    const y = Math.random() * 18;
    const z = Math.random() * 36;
    points.set([x, y, z, x, y + 0.19, z], i);
  }
  g.setAttribute('position', new BufferAttribute(points, 3));
  const m = new LineBasicNodeMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending, fog: false });
  const tip = float(vertexIndex).mod(2);
  const size = vec3(36, 18, 36);
  const fall = positionGeometry.sub(vec3(0, tip.mul(0.19), 0)).add(vec3(1.2, -12, 0.3).mul(u.drift));
  const around = fall.sub(cameraPosition).add(size.mul(0.5));
  const d = around.sub(size.mul(around.div(size).floor())).sub(size.mul(0.5));
  const drop = cameraPosition.add(d);
  const reach = d.length();
  m.vertexNode = cameraProjectionMatrix
    .mul(cameraViewMatrix)
    .mul(vec4(drop.add(vec3(-0.019, 0.19, -0.005).mul(tip)), 1));
  const strength = varying(
    smoothstep(0, 0.15, drop.y.sub(roofAt(drop.xz)))
      .mul(smoothstep(8, 17, reach).oneMinus())
      .mul(smoothstep(0.5, 2, reach)),
  );
  // An overlay, drawn after anti-aliasing (view.ts), so it hides behind the field by hand.
  m.outputNode = Fn(() => {
    Discard(depth.greaterThan(ctx.depth.sample(screenUV).r));
    return vec4(0.49, 0.66, 0.94, strength.mul(0.095));
  })();
  const streaks = new LineSegments(g, m);
  streaks.frustumCulled = false;
  streaks.renderOrder = 2;
  place.overlays.push(streaks);

  const puddles = new Puddles(lights, glows);
  const on = puddles as unknown as F;
  place.frame.push(f => {
    streaks.visible = !f.calm;
    puddles.next(f.cam.position);
  });
  place.dispose.push(() => {
    g.dispose();
    m.dispose();
    roof.dispose();
    puddles.dispose();
  });

  place.rain = (col, p, uv, n, rim, nearField) => {
    const out = vec3(col).toVar();
    If(n.y.greaterThan(0.95).and(p.y.add(0.08).greaterThanEqual(roofAt(p.xz))), () => {
      const footprint = fwidth(uv).max(vec2(0.0001));
      const fine = smoothstep(0.009, 0.065, footprint.x.max(footprint.y)).oneMinus();
      const grit = grainAt(uv.mul(38)).sub(0.5);
      const pool = smoothstep(0.28, 0.73, grainAt(uv.mul(0.81)).add(grit.mul(0.15).mul(fine)));
      out.mulAssign(pool.mul(0.06).add(0.81));
      If(on.greaterThan(0.5).and(p.y.abs().lessThan(0.06)), () => {
        const projected = puddles.projection.mul(vec4(p, 1));
        // Small expanding rings disturb the image of the lanterns.
        const cell = uv.mul(2.4);
        const t = u.drift.mul(1.25).add(hashCell(cell.floor())).fract();
        const delta = cell.fract().sub(0.5);
        const ring = smoothstep(0, 0.06, delta.length().sub(t.mul(0.46)).abs())
          .oneMinus()
          .mul(t.oneMinus());
        const st = projected.xy
          .div(projected.w)
          .mul(0.5)
          .add(0.5)
          .add(delta.mul(ring).mul(0.018))
          .add(vec2(0.001, 0.008).mul(grit));
        // The mirror's texture runs top down.
        const image = puddles.image.sample(vec2(st.x, st.y.oneMinus()).clamp(0.001, 0.999)).rgb;
        const border = st.x.min(st.y).min(st.x.oneMinus().min(st.y.oneMinus()));
        const coat = pool
          .mul(0.34)
          .add(0.07)
          .add(rim.mul(0.35))
          .mul(smoothstep(0, 0.07, border));
        out.assign(mix(out, image, coat.mul(nearField)));
      });
    });
    return out;
  };
}

const falloff = (h: F, width: F | number) => {
  const d = h.div(width);
  return exp2(d.mul(d).negate());
};

/** A low wash over the peaks and a higher curtain (aurora.ts `northernLights`). */
function northernLights(dir: V3): V3 {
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
