// Ultra's water: the swell, ripples, foam, glints and caustics of water.ts, lit as shading.ts `water()` lights it,
// with a mirror of the field drawn by Ultra's own renderer (reflection.ts draws the WebGL one).
import {
  attribute,
  Break,
  cameraPosition,
  cameraViewMatrix,
  clamp,
  dFdx,
  dFdy,
  float,
  floor,
  Fn,
  fwidth,
  If,
  int,
  Loop,
  mix,
  mrt,
  nodeObject,
  output,
  normalize,
  positionLocal,
  positionWorld,
  reference,
  reflect,
  select,
  smoothstep,
  step,
  texture,
  uniform,
  uniformArray,
  varying,
  vec2,
  vec3,
  vec4,
} from 'three/tsl';
import {
  Frustum,
  HalfFloatType,
  Matrix4,
  MeshBasicNodeMaterial,
  Node,
  NodeUpdateType,
  PerspectiveCamera,
  Plane,
  RenderTarget,
  Vector2,
  Vector3,
  Vector4,
  WebGPUCoordinateSystem,
  type Color,
  type InstancedMesh,
  type Material,
  type Mesh,
  type NodeFrame,
  type Object3D,
  type Renderer,
  type Scene,
} from 'three/webgpu';
import { visibleWater, type Reflection } from '../reflection.ts';
import { LIFETIME, MAX_FISH, MAX_RINGS, waves, type Ripples } from '../water.ts';
import { kept, type Ctx, type Frame, type Maker, type Place } from './context.ts';
import { cloudLight } from './common.ts';
import { behind, intoSky } from './far.ts';
import { litFog, shadeLit } from './field.ts';
import { lit, skyLight, spotAt, SPOTS } from './light.ts';
import { state, u } from './uniforms.ts';

type F = Node<'float'>;
type V2 = Node<'vec2'>;
type V3 = Node<'vec3'>;

/**
 * Water that a game moves itself: where each spot of its mesh is, what stands in for what the still water's mesh says
 * there, and what lies over its colours, which gives how much of the mirror shows there, and how much it hides of what
 * is under it.
 */
export type Moved = {
  at: V3;
  shallows: F;
  channel: Node<'vec4'>;
  cover(diffuse: V3, foam: F, up: V3, at: V3): { mirrors: F; hides: F };
};
type Recipe = {
  kind: string;
  fast: boolean;
  /** The sea, whose bed shows in the shallows. */ clear?: boolean;
  /** The rest of it, out to islands kilometres off (far/look.ts `farSea`). */ far?: boolean;
  reflection?: Reflection;
  time: { value: number };
  ripples: Ripples;
  sky: Color;
  moved?: (place?: Place) => Moved;
  /** The level it is mirrored at, for that. */ y?: number;
};

/** Keep the pixels on the world grid as the camera and the water move. */
const pixel = (p: V2) => floor(p.mul(6)).add(0.5).div(6);
const bands = (x: F, steps: number) => floor(x.mul(steps).add(0.5)).div(steps);
/** GLSL's mod, which floors. */
const fmod = (x: V2, y: V2) => x.sub(y.mul(floor(x.div(y))));
const isDay = () => u.day.greaterThan(0.5);

/** The sum of crossing waves (water.ts SWELL). */
function swell(p0: V2, t: F) {
  const p = p0.add(
    p0.yx
      .mul(vec2(0.52, 0.43))
      .add(p0.mul(vec2(0.17, -0.21)))
      .sin()
      .mul(0.67),
  );
  let sum: F = float(0);
  for (const [h, x, z, speed] of waves) sum = sum.add(p.dot(vec2(x, z)).sub(t.mul(speed)).sin().mul(h));
  return sum;
}

/** A trace of the turquoise shallows across open water (water.ts `lagoon`). */
function lagoon(shore: F, tone: F, grazing: F, sky: V3) {
  const base = mix(u.deep, u.shallow, select(isDay(), shore.mul(0.86).add(0.14), shore)).mul(tone);
  const skyTint = mix(sky, vec3(0.78, 0.93, 1), 0.55);
  return mix(base, skyTint, bands(grazing, 9).mul(0.55).add(0.045));
}

/** The painted body of the water under the mirror (water.ts `mirrorWater`). */
function mirrorWater(base: V3, reflected: V3, grazing: F, shore: F) {
  const fresnel = select(isDay(), grazing.mul(0.58).add(0.13), grazing.mul(0.67).add(0.24)).mul(shore.mul(-0.8).add(1));
  const tint = select(isDay(), vec3(0.55, 0.82, 0.88), vec3(0.28, 0.52, 0.61));
  return mix(base.mul(tint), reflected.mul(vec3(0.85, 0.97, 1)), fresnel);
}

/** The water's own surface: unlit by three, its colour worked out here. */
function base() {
  return new MeshBasicNodeMaterial({ fog: false });
}

/** Distant vista water, without swell, ripples or mirror (water.ts WATER_LIGHT_FAST). Its mesh takes no shadows. */
function fastWater(r: Recipe, night: boolean, moon: boolean) {
  const m = base();
  const time = reference('value', 'float', r.time);
  const sky = reference('sky', 'color', r) as unknown as V3;
  const shallows = varying(attribute('shallows', 'float'));
  const light = varying(attribute('light', 'vec4'));
  m.outputNode = Fn(() => {
    const at = positionWorld;
    const p = pixel(at.xz);
    const shore = bands(smoothstep(0, 0.92, shallows), 5);
    const band = p.dot(vec2(0.29, -0.17)).sub(time.mul(0.4)).sin();
    const tone = bands(band.mul(0.08).add(0.92), 10);
    const eye = normalize(cameraPosition.sub(at));
    const g1 = clamp(eye.y, 0, 1).oneMinus();
    const g2 = g1.mul(g1);
    const diffuse = lagoon(shore, tone, g2.mul(g2), sky);
    // Three's Lambert light facing straight up, as in shading.ts `lit`, without shadows.
    const up = vec3(0, 1, 0);
    // Three divides the sky's light by π, not the lamps added after it.
    const indirect = skyLight(up)
      .mul(light.a)
      .mul(u.weather.z)
      .div(Math.PI)
      .add(light.rgb.mul(mix(float(1), u.lamps, step(0.02, light.a)).mul(2)));
    const sun = lit.sun
      .mul(u.sun.y.max(0))
      .mul(u.weather.y)
      .mul(select(isDay(), cloudLight(at, u.sun), float(1)));
    const direct = sun.mul(light.a.mul(1.15).min(1).mul(0.2).add(0.8)).toVar();
    If(u.mainView.and(lit.spots), () => {
      for (let i = 0; i < SPOTS; i++) direct.addAssign(spotAt(i, at, up));
    });
    const col = litFog(diffuse.mul(indirect.add(direct.div(Math.PI))), at);
    return vec4(r.far ? intoSky(col, at, sky, night, moon) : col, 1);
  })();
  return m;
}

const flag = () => uniform(0);

/** One waterline's mirror, drawn by Ultra's renderer at a third of the screen. */
type Mirror = {
  material: Material;
  reflection?: Reflection;
  /** A game moves this water, so it can't be told from its mesh where it is, and it is mirrored whenever it is there. */ moved: boolean;
  y: number;
  meshes: Mesh[];
  searched: boolean;
  /** Mirrored this frame: at most two waterlines are. */
  wanted: boolean;
  enabled: ReturnType<typeof flag>;
  projection: Matrix4;
  target: RenderTarget;
  camera: PerspectiveCamera;
};
type Mirrors = { list: Mirror[]; water: Mesh[]; skip: Object3D[]; place: Place };

const colourOnly = mrt({ output });
/** MRT finds its outputs by the target's texture names. */
function mirrorTarget() {
  const t = new RenderTarget(1, 1, { type: HalfFloatType });
  t.texture.name = 'output';
  return t;
}
const _frustum = new Frustum();
const _m = new Matrix4();
const _size = new Vector2();
const _forward = new Vector3();
const _plane = new Plane();
const _clip = new Vector4();
const _q = new Vector4();
const _eye = new Vector3();

/** The map's mirrors: which waterlines show, and what the mirror leaves out. */
function mirrorsOf(place: Place) {
  return kept(place, 'water', () => {
    const all: Mirrors = { list: [], water: [], skip: [], place };
    place.frame.push(f => choose(all, f));
    place.dispose.push(() => {
      for (const m of all.list) m.target.dispose();
      all.list.length = 0;
    });
    return all;
  });
}

/** Before Ultra dresses the field: find the water, and pick the two waterlines in view, as scene.ts does. */
function choose(all: Mirrors, f: Frame) {
  if (all.list.some(m => !m.searched)) {
    for (const m of all.list) {
      m.searched = true;
      m.meshes.length = 0;
    }
    all.water.length = 0;
    f.scene.traverse(o => {
      const mesh = o as Mesh;
      const m = all.list.find(m => m.material === mesh.material);
      // Water without a mirror of its own is left out of the others' all the same, if it could stand in the way.
      if (!m) {
        if ((mesh.material as Material | undefined)?.userData?.ultra?.moved) all.water.push(mesh);
        return;
      }
      m.meshes.push(mesh);
      all.water.push(mesh);
      const p = mesh.geometry.getAttribute('position');
      if (p?.count && !m.moved) m.y = p.getY(0);
    });
  }
  // The field gives the mirror what it leaves out (reflection.ts `skip`). Until it does, leave out what moves.
  const given = all.list.find(m => m.reflection?.skip.length)?.reflection?.skip;
  all.skip =
    given ??
    f.scene.children.filter(
      o =>
        (o as InstancedMesh).isInstancedMesh ||
        ((o as Mesh).material && ((o as Mesh).material as Material).userData?.ultra?.kind === 'paint'),
    );
  f.cam.updateMatrixWorld();
  _frustum.setFromProjectionMatrix(
    _m.multiplyMatrices(f.cam.projectionMatrix, f.cam.matrixWorldInverse),
    f.cam.coordinateSystem,
  );
  let shown = 0;
  for (const m of all.list) {
    m.wanted =
      shown < 2 &&
      m.meshes.length > 0 &&
      m.meshes[0].layers.test(f.cam.layers) &&
      (m.moved
        ? m.meshes.some(q => q.visible) && f.cam.position.y > m.y + 0.05
        : visibleWater(all.place.w, f.cam, _frustum, m));
    if (m.wanted) shown++;
    else m.enabled.value = 0;
  }
}

/**
 * Has `compile` get ready what the map's mirrors show, once they have been looked for: the first water to come into
 * view would stop the game otherwise. All of them draw alike, so one will do for the rest.
 */
export function warmMirror(place: Place, renderer: Renderer, compile: (cam: PerspectiveCamera) => Promise<unknown>) {
  const all = place.keep.get('water') as Mirrors | undefined;
  const m = all?.list.find(m => m.meshes.length);
  if (!all || !m) return undefined;
  for (const group of [all.water, all.skip, place.objects]) {
    for (const o of group) o.visible = false;
  }
  renderer.setMRT(colourOnly);
  renderer.setRenderTarget(m.target);
  return compile(m.camera);
}

/**
 * Draws a waterline's mirror the first time its water is drawn in a frame, with the field already dressed in Ultra's
 * materials.
 */
class MirrorNode extends Node {
  private mirror: Mirror;
  private all: Mirrors;
  constructor(mirror: Mirror, all: Mirrors) {
    super('float');
    this.mirror = mirror;
    this.all = all;
    this.updateBeforeType = NodeUpdateType.FRAME;
  }
  override setup() {
    return this.mirror.enabled;
  }
  override updateBefore(frame: NodeFrame): undefined {
    const m = this.mirror;
    const renderer = frame.renderer as Renderer | null;
    const scene = frame.scene as Scene | null;
    const eye = frame.camera as PerspectiveCamera | null;
    if (!renderer || !scene || !eye) return undefined;
    m.enabled.value = 0;
    if (!m.wanted || eye.position.y <= m.y + 0.05) return undefined;
    const cam = m.camera;
    cam.coordinateSystem = eye.coordinateSystem;
    cam.position.copy(eye.position);
    cam.position.y = 2 * m.y - eye.position.y;
    eye.getWorldDirection(_forward);
    _forward.y *= -1;
    cam.up.set(0, 1, 0).applyQuaternion(eye.quaternion);
    cam.up.y *= -1;
    cam.lookAt(_forward.add(cam.position));
    cam.near = eye.near;
    cam.far = eye.far;
    cam.updateMatrixWorld();
    const p = cam.projectionMatrix.copy(eye.projectionMatrix);
    const e = p.elements;
    // Reflecting both the look and up vectors reverses camera-right, so mirror the lens shift too.
    e[8] = -e[8];
    // Oblique near plane on the water, so the bed stays out (Lengyel, as three's ReflectorNode).
    _plane.normal.set(0, 1, 0);
    _plane.constant = -m.y;
    _plane.applyMatrix4(cam.matrixWorldInverse);
    const c = _clip.set(_plane.normal.x, _plane.normal.y, _plane.normal.z, _plane.constant);
    _q.set((Math.sign(c.x) + e[8]) / e[0], (Math.sign(c.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]);
    c.multiplyScalar(1 / c.dot(_q));
    e[2] = c.x;
    e[6] = c.y;
    e[10] = renderer.coordinateSystem === WebGPUCoordinateSystem ? c.z : c.z + 1;
    e[14] = c.w;
    cam.projectionMatrixInverse.copy(p).invert();
    m.projection.multiplyMatrices(p, cam.matrixWorldInverse);
    renderer.getDrawingBufferSize(_size);
    const scale = Math.min(0.35, 512 / Math.max(1, _size.x));
    m.target.setSize(Math.max(1, Math.round(_size.x * scale)), Math.max(1, Math.round(_size.y * scale)));
    const hidden: Object3D[] = [];
    for (const group of [this.all.water, this.all.skip, this.all.place.objects]) {
      for (const o of group) {
        if (o.visible) {
          o.visible = false;
          hidden.push(o);
        }
      }
    }
    const mirroring = state.mirroring;
    const target = renderer.getRenderTarget();
    const mrt = renderer.getMRT();
    const autoClear = renderer.autoClear;
    // The lit materials find the eye from here (field.ts `shadeLit`).
    _eye.copy(state.eye);
    state.eye.copy(cam.position);
    try {
      // Only colour: one target, and nothing for TRAA's motion.
      renderer.setMRT(colourOnly);
      renderer.setRenderTarget(m.target);
      renderer.autoClear = true;
      state.mirroring = 1;
      renderer.render(scene, cam);
      m.enabled.value = 1;
    } finally {
      state.mirroring = mirroring;
      state.eye.copy(_eye);
      renderer.setMRT(mrt);
      renderer.setRenderTarget(target);
      renderer.autoClear = autoClear;
      for (const o of hidden) o.visible = true;
    }
    return undefined;
  }
}

/** Water in play: the swell, ripples, rings, foam, mirror and sunlight (water.ts WATER_LIGHT and WATER_FINISH). */
function fullWater(r: Recipe, material: Material, ctx: Ctx) {
  const m = base();
  const open = r.clear || r.far;
  const time = reference('value', 'float', r.time);
  const sky = reference('sky', 'color', r) as unknown as V3;
  const ripples = r.ripples;
  const ringData = Array.from({ length: MAX_RINGS }, () => new Vector4());
  const rings = uniformArray(ringData, 'vec4').onRenderUpdate(() => {
    ringData.forEach((v, i) => v.fromArray(ripples.rings.value, i * 4));
  });
  const fishData = Array.from({ length: MAX_FISH }, () => new Vector4());
  const fishes = uniformArray(fishData, 'vec4').onRenderUpdate(() => {
    fishData.forEach((v, i) => v.fromArray(ripples.fishShadows.value, i * 4));
  });
  const ringCount = reference('value', 'int', ripples.count);
  const night = !!ctx.place?.night;
  const moon = moonlit(ctx);
  const moved = r.moved?.(ctx.place);
  const channel = moved?.channel ?? (r.far ? vec4(0) : attribute('channel', 'vec4'));
  const from = moved?.at ?? positionLocal;
  if (moved)
    m.positionNode = Fn(() => {
      const p = vec3(from).toVar();
      p.y.addAssign(swell(p.xz, time).mul(channel.w));
      return p;
    })();
  else if (!r.far) m.positionNode = positionLocal.add(vec3(0, swell(positionLocal.xz, time).mul(channel.w), 0));
  const shallows = moved?.shallows ?? varying(attribute('shallows', 'float'));
  const vChannel = moved ? vec3(0) : varying(channel.xyz);
  const light = moved ? vec4(0, 0, 0, 1) : varying(attribute('light', 'vec4'));
  let mirror: Mirror | undefined, mirrorNode: MirrorNode | undefined;
  if (r.reflection && ctx.place) {
    const all = mirrorsOf(ctx.place);
    mirror = {
      material,
      reflection: r.reflection,
      moved: !!r.moved,
      y: r.y ?? 0,
      meshes: [],
      searched: false,
      wanted: false,
      enabled: flag(),
      projection: new Matrix4(),
      target: mirrorTarget(),
      camera: new PerspectiveCamera(),
    };
    all.list.push(mirror);
    const gone = mirror;
    material.addEventListener('dispose', () => {
      gone.target.dispose();
      all.list = all.list.filter(m => m !== gone);
    });
    mirrorNode = new MirrorNode(mirror, all);
  }
  m.outputNode = Fn(() => {
    const at = positionWorld;
    const fine = smoothstep(0.055, 0.3, fwidth(at.xz).length()).oneMinus();
    const p = pixel(at.xz);
    const river = vChannel.z;
    // Turquoise goes on out over the sand banks of the sea, where a pond is as blue as it gets.
    const depth = shallows.oneMinus().mul(0.7).max(0);
    const edge = smoothstep(0, 0.92, shallows);
    const shore = bands(r.clear ? edge.max(depth.mul(-0.34).exp().mul(0.8)) : edge, 5);
    const stream = pixel(vChannel.xy).sub(vec2(time.mul(1.65), 0));
    // On the sea the crests bend this way and that, and come in gusts (shading.ts `water`).
    const roam = p.yx
      .mul(vec2(0.171, 0.137))
      .add(vec2(0.4, 2.1))
      .sin()
      .mul(2.3)
      .add(p.yx.mul(vec2(-0.43, 0.39)).add(p.mul(0.11)).sin().mul(0.9));
    const gust = open
      ? smoothstep(
          -0.5,
          1.3,
          p
            .dot(vec2(0.13, 0.05))
            .add(p.y.mul(0.09).sin().mul(2))
            .add(time.mul(0.11))
            .sin()
            .add(p.dot(vec2(-0.06, 0.17)).add(p.x.mul(0.07).sin().mul(2)).sin().mul(0.8)),
        )
      : float(1);
    const q = open ? p.add(roam) : p;
    const wind = q.sub(vec2(0.78, 0.19).mul(time));
    const uv = mix(wind, stream, river);
    const bend = uv.dot(vec2(1.7, 3.8)).add(time.mul(0.8)).sin().toVar();
    const wave = uv
      .dot(vec2(5.8, 1.3))
      .add(bend)
      .sin()
      .add(uv.dot(vec2(8.6, -4.3)).sub(bend.mul(1.6)).sin().mul(0.63))
      .toVar();
    const lane = stream.y.mul(7.3).add(stream.x.mul(1.5).add(time.mul(0.85)).sin());
    const streak = lane.sin().add(stream.x.mul(3.7).add(lane.mul(0.7)).add(bend.mul(0.4)).sin());
    const foam = select(
      river.greaterThan(0),
      river.mul(smoothstep(1.42, 1.89, streak.add(wave.mul(0.24)))).mul(shore.mul(0.38).add(0.49)),
      // A few bright, broken crests on the open lake.
      smoothstep(1.65, 1.94, wave.add(wind.dot(vec2(-1.4, 5.7)).sin().mul(0.45)))
        .mul(0.48)
        .mul(gust),
    ).toVar();
    // A broken leading edge and a fainter trailing wave, clipped by the water mesh.
    Loop(MAX_RINGS, ({ i }) => {
      If(int(i).greaterThanEqual(ringCount), () => {
        Break();
      });
      const ring = rings.element(i) as unknown as Node<'vec4'>;
      const radius = ring.z.mul(ring.w.mul(1.13).add(0.75)).add(0.13);
      const delta = p.sub(ring.xy);
      If(delta.dot(delta).lessThanEqual(radius.add(0.35).mul(radius.add(0.35))), () => {
        const d = delta.length().sub(radius).add(wave.mul(0.035));
        const fade = ring.w.mul(smoothstep(0.08, LIFETIME, ring.z).oneMinus());
        const edge = smoothstep(0.04, 0.16, d.abs()).oneMinus();
        const wake = smoothstep(0.02, 0.12, d.add(0.36).abs()).oneMinus();
        foam.addAssign(fade.mul(edge.add(wake.mul(0.54))).mul(wave.mul(0.27).add(0.9)));
      });
    });
    // Flat-lit triangles on the swell, with smaller facets for wind ripples.
    const flat = normalize(dFdx(at).cross(dFdy(at))).toVar();
    If(flat.y.lessThan(0), () => {
      flat.assign(flat.negate());
    });
    const up = normalize(flat.add(vec3(wave, 0, bend).mul(fine.mul(0.073)))).toVar();
    const eye = normalize(cameraPosition.sub(at));
    const g1 = clamp(eye.dot(up), 0, 1).oneMinus();
    const g2 = g1.mul(g1);
    const grazing = g2.mul(g2);
    const band = p.dot(vec2(0.29, -0.17)).sub(time.mul(0.4)).add(p.y.mul(0.48).sin()).sin();
    const tone = bands(band.mul(0.08).add(0.92).add(wave.mul(0.065).mul(fine)), 10);
    const diffuse = mix(
      lagoon(shore, tone, grazing, sky),
      vec3(0.78, 0.96, 1),
      bands(clamp(foam, 0, 1), 5).mul(fine),
    ).toVar();
    foam.mulAssign(fine);
    const { mirrors, hides } = moved?.cover(diffuse, foam, up, at) ?? {};
    // One cloud's shadow is hardly there on the open sea, but a sky full of them is another matter.
    const s = shadeLit(
      ctx.lights,
      diffuse,
      up,
      light,
      null,
      open ? mix(float(0.25), float(1), smoothstep(0, 0.2, u.weather.x)) : undefined,
    );
    const directDiffuse = diffuse.mul(s.direct);
    const out = diffuse.mul(s.indirect).add(directDiffuse).toVar();
    if (mirror && mirrorNode) {
      const mp = reference('projection', 'mat4', mirror);
      If((nodeObject(mirrorNode) as unknown as F).greaterThan(0.5), () => {
        const projected = mp.mul(vec4(at, 1));
        const ndc = projected.xy.div(projected.w);
        const ripple = cameraViewMatrix.mul(vec4(up.x, 0, up.z, 0)).xy;
        const shift = vec2(ripple.x, wave.mul(0.1).add(ripple.y))
          .mul(vec2(0.027, 0.058))
          .mul(shore.oneMinus())
          .mul(fine.mul(0.7).add(0.3));
        // Render targets are read top down.
        const screen = ndc.mul(0.5).add(0.5).add(shift);
        const reflected = texture(mirror.target.texture, clamp(vec2(screen.x, screen.y.oneMinus()), 0.001, 0.999)).rgb;
        const shown = mirrorWater(out, reflected, g2, shore);
        out.assign(mirrors ? mix(out, shown, mirrors) : shown);
        out.addAssign(vec3(0.35, 0.46, 0.5).mul(foam));
      });
    }
    // No mirror is drawn for the far sea, only what would mostly be in it.
    if (r.far) {
      const mirrored = mirrorWater(out, behind(reflect(eye.negate(), up), sky, night, moon), g2, shore);
      out.assign(hides ? mix(mirrored, out, hides) : mirrored);
    }
    // Light on the water after the mirror. The direct term already knows about roofs, bridges and passing clouds.
    If(isDay().and(directDiffuse.g.greaterThan(0.001)), () => {
      const sunlit = directDiffuse.g.div(diffuse.g.max(0.04)).min(1);
      const glint = smoothstep(0.977, 0.999, reflect(eye.negate(), up).dot(u.sun));
      const crest = smoothstep(0.65, 1.48, wave).mul(fine);
      out.addAssign(vec3(1, 0.96, 0.78).mul(sunlit.mul(glint).mul(crest.mul(1.28).add(0.12))));
      If(fine.greaterThan(0).and(band.greaterThan(-0.69)), () => {
        // Two staggered grids make broad, six-sided pools of light. Just a few of their edges catch the sun.
        const tile = q.mul(vec2(0.72, 0.59)).add(
          p.yx
            .mul(2.1)
            .add(time.mul(vec2(0.8, -0.64)))
            .sin()
            .mul(0.17),
        );
        const span = vec2(1, 1.73205);
        const a = fmod(tile, span).sub(span.mul(0.5));
        const b = fmod(tile.add(span.mul(0.5)), span).sub(span.mul(0.5));
        const cell = select(a.dot(a).lessThan(b.dot(b)), a, b).abs();
        const lip = cell.x.max(cell.dot(vec2(0.5, 0.866025)));
        const caustic = smoothstep(0.37, 0.49, lip).mul(smoothstep(-0.45, 0.85, band.add(bend.mul(0.24))));
        out.addAssign(vec3(0.38, 0.96, 1).mul(sunlit.mul(fine).mul(caustic).mul(shore.mul(0.24).add(0.15)).mul(gust)));
      });
    });
    // A soft pool directly under each airborne fish, broader and lighter towards the top of the arc.
    Loop(MAX_FISH, ({ i }) => {
      const fish = fishes.element(i) as unknown as Node<'vec4'>;
      If(fish.z.equal(0), () => {
        Break();
      });
      const offset = at.xz.sub(fish.xy).add(u.sun.xz.mul(fish.w.mul(0.18)));
      const radius = vec2(0.45, 0.19).add(fish.w.mul(0.15)).mul(fish.z.abs());
      const local = select(fish.z.lessThan(0), offset.yx, offset).div(radius);
      const shade = smoothstep(0, 1, local.dot(local)).oneMinus().mul(fish.w.mul(-0.18).add(0.42));
      out.mulAssign(vec3(1).sub(vec3(1, 0.85, 0.68).mul(shade)));
    });
    const hazy = litFog(out, s.world);
    if (r.far) return vec4(intoSky(hazy, s.world, sky, night, moon), 1);
    if (!r.clear) return vec4(hazy, 1);
    // Clear at the edge, and its own colour within a few metres down or out across it, for Ultra has no light in the
    // water to draw its bed by.
    const level = eye.y.max(0);
    const run = depth.div(level.mul(level).oneMinus().mul(-0.5625).add(1).sqrt());
    const seen = run.mul(-0.62).exp().mul(0.9).mul(g2.mul(1.25).min(1).oneMinus());
    const solid = seen.oneMinus().max(clamp(foam.mul(1.2).add(out.sub(diffuse.mul(1.5)).dot(vec3(0.5))), 0, 1));
    return vec4(hazy, hides ? solid.max(hides) : solid);
  })();
  return m;
}

const moonlit = ({ place }: Ctx) => !!(place?.night || place?.w.heavens?.moon);

export const makers: Record<string, Maker> = {
  water: (material, r, ctx) => {
    const recipe = r as unknown as Recipe;
    return recipe.fast ? fastWater(recipe, ctx.place?.night ?? false, moonlit(ctx)) : fullWater(recipe, material, ctx);
  },
};
