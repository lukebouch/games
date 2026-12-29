// A map drawn whole by day for its picture in the settings, from a page of its own that scripts/paintball-pictures.ts
// opens. Nothing in the game imports it.
// Path traced where there is a graphics card: sunlight and sky followed through a few bounces, with real reflections on
// water. Without one, drawn as the game draws it.
import {
  BufferAttribute,
  BufferGeometry,
  Color,
  Euler,
  Matrix4,
  Mesh,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  PerspectiveCamera,
  Scene,
  ShaderMaterial,
  type Texture,
  WebGLRenderer,
  type Fog,
} from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { GradientEquirectTexture, PhysicalCamera, ShapedAreaLight, WebGLPathTracer } from 'three-gpu-pathtracer';
import { bake, type Baked } from '../../../engine/bake.ts';
import { HIGHLIGHTS } from '../../../engine/exposure.ts';
import { byDay } from '../../../engine/lamps.ts';
import { daylightUrl } from './daylight.ts';
import { Field } from '../../../engine/scene.ts';
import { pool } from '../../../engine/water.ts';
import { indexWorld, type World } from '../../../engine/world.ts';
import { Rig } from '../../../kit/three/rig.ts';
import { landmarkOf } from '../capture-scene.ts';
import { worldOf } from './index.ts';
import { HAND_BOXES } from '../guns.ts';
import { TEAM_COLORS } from '../rules.ts';

const FOV = 50;
/** Samples of each pixel. Fewer is grainy, more is slow. */
const SAMPLES = 256;
/**
 * Turned `yaw` from the south (as the game turns), `el` above level, and `near` times as far as keeps the whole map in
 * sight. `cut` leaves out everything above that height, to see into a building.
 */
export type Eye = { yaw: number; el: number; near: number; focus?: [number, number, number]; cut?: number };
/** The map with nothing above `y`, and what reaches above it cut off there. */
const cutAt = (w: World, y: number): World =>
  indexWorld({
    ...w,
    boxes: w.boxes.filter(b => b.y0 < y).map(b => ({ ...b, y1: Math.min(b.y1, y) })),
    lamps: w.lamps.filter(l => l.y < y),
  });

/** Where the camera goes for a map seen from `eye`, filling a picture `W` by `H`. */
function aim(cam: PerspectiveCamera, w: World, eye: Eye, W: number, H: number) {
  const slope = Math.tan((FOV * Math.PI) / 360);
  const above = 0.85;
  // Far enough to see it all from the south at `above` over level, then turned and brought nearer.
  const across = w.w / 2 / ((slope * W) / H);
  const deep = ((w.d / 2) * Math.sin(above) + 6 * Math.cos(above)) / slope;
  const dist = eye.near * (1.04 * Math.max(across, deep) + (w.d / 4) * Math.cos(above));
  const level = Math.cos(eye.el);
  cam.far = 2400;
  cam.fov = FOV;
  cam.aspect = W / H;
  cam.rotation.order = 'YXZ';
  const [x, y, z] = eye.focus ?? [0, 0, 0];
  cam.position.set(
    x + Math.sin(eye.yaw) * level * dist,
    y + Math.sin(eye.el) * dist,
    z + Math.cos(eye.yaw) * level * dist,
  );
  cam.rotation.set(-eye.el, eye.yaw, 0);
  cam.updateProjectionMatrix();
  cam.updateMatrixWorld();
  return dist;
}

const shown = (c: HTMLCanvasElement | null) => {
  for (const x of document.querySelectorAll('canvas')) x.style.display = x === c ? 'block' : 'none';
};
const sheet = () => {
  const c = document.body.appendChild(document.createElement('canvas'));
  c.style.cssText = 'display:none;width:100vw;height:100vh';
  return c;
};

// ---- As the game draws it

let field: { f: Field; canvas: HTMLCanvasElement } | null = null;
async function drawn(w: World, day: World, b: Bake, eye: Eye) {
  if (!field) {
    const canvas = sheet();
    field = {
      f: new Field(canvas, { name: 'paintball', hands: HAND_BOXES, sides: TEAM_COLORS, daylight: daylightUrl }),
      canvas,
    };
  }
  const { f, canvas } = field;
  shown(canvas);
  f.setWorld(day, b);
  // Ultra draws on a canvas of its own (ultra/view.ts). High is the most this page draws without a path tracer.
  f.lighting = b.ground ? 'High' : 'Auto';
  if (b.ground) await f.prepareDaylight();
  const fog = f.stage.fog as Fog | null;
  if (fog && !b.ground) [fog.near, fog.far] = w.backdrop.land ? [700, 2300] : [600, 1800];
  aim(f.cam, w, eye, innerWidth, innerHeight);
  f.updateFrustum(innerWidth, innerHeight);
  f.things.begin();
  landmarkOf(w.name)?.(f.things.rig, 0);
  f.render(1 / 60, false, innerWidth, innerHeight);
  await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
  // The first frame activates the chosen quality and resets the fog to its in-game range.
  if (fog && b.ground) [fog.near, fog.far] = [700, 2300];
  f.render(1 / 60, false, innerWidth, innerHeight);
}

// ---- Path traced

/** Lamps and glowing signs were baked with no daylight and bright lamplight (bake.ts). */
const glowing = (b: Baked, v: number) => b.light[v * 4 + 3] === 0 && b.light[v * 4] > 150;
/**
 * Triangles of the bake with only the corners they use: the path tracer merges them all into one, and the whole bake
 * once per glowing colour is more than the graphics card holds (all black but the glow).
 */
function geometryOf(b: Baked, idx: number[]) {
  const at = new Int32Array(b.pos.length / 3).fill(-1);
  const used: number[] = [];
  const index = new Uint32Array(idx.length);
  for (let i = 0; i < idx.length; i++) {
    const v = idx[i];
    if (at[v] < 0) {
      at[v] = used.length;
      used.push(v);
    }
    index[i] = at[v];
  }
  // Colours in fours, as the path tracer gives what has none: it loses them when it merges threes with fours.
  const n = used.length;
  const pos = new Float32Array(n * 3);
  const nor = new Float32Array(n * 3);
  const col = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    const v = used[i];
    for (let k = 0; k < 3; k++) {
      pos[i * 3 + k] = b.pos[v * 3 + k];
      nor[i * 3 + k] = b.nor[v * 4 + k] / 127;
      col[i * 4 + k] = b.col[v * 4 + k] / 65535;
    }
    col[i * 4 + 3] = 1;
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(pos, 3));
  g.setAttribute('normal', new BufferAttribute(nor, 3));
  g.setAttribute('color', new BufferAttribute(col, 4));
  g.setIndex(new BufferAttribute(index, 1));
  return g;
}
/** What was baked, as plain triangles: the rest of it, and what glows, by its colour. */
function split(b: Baked) {
  const rest: number[] = [];
  const glow = new Map<string, number[]>();
  for (let i = 0; i < b.idx.length; i += 3) {
    const v = b.idx[i];
    let list = rest;
    if (glowing(b, v)) {
      const key = `${b.col[v * 4]},${b.col[v * 4 + 1]},${b.col[v * 4 + 2]}`;
      list = glow.get(key) ?? [];
      glow.set(key, list);
    }
    list.push(b.idx[i], b.idx[i + 1], b.idx[i + 2]);
  }
  return {
    rest: geometryOf(b, rest),
    glow: [...glow].map(([key, idx]) => ({
      colour: new Color(...key.split(',').map(x => +x / 65535)),
      geometry: geometryOf(b, idx),
    })),
  };
}
const WATER = new MeshPhysicalMaterial({ vertexColors: true, roughness: 0.135, metalness: 0, ior: 1.33 });
function pools(w: World, b: Bake) {
  const out: BufferGeometry[] = [];
  if (w.water.length) out.push(pool(w, true));
  if (b.vista.water) {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(b.vista.water.pos, 3));
    g.setIndex(new BufferAttribute(b.vista.water.idx, 1));
    g.computeVertexNormals();
    out.push(g);
  }
  // The same trace of turquoise in open water as the playable lagoon.
  const shallow = new Color(w.palette.shallow);
  const deep = new Color(w.palette.deep).lerp(shallow, 0.14);
  const c = new Color();
  for (const g of out) {
    const shore = g.getAttribute('shallows');
    const col = new Float32Array(g.getAttribute('position').count * 4).fill(1);
    for (let i = 0; i < col.length / 4; i++)
      c.copy(deep)
        .lerp(shallow, shore?.getX(i) ?? 0)
        .toArray(col, i * 4);
    g.setAttribute('color', new BufferAttribute(col, 4));
  }
  return out;
}

type Bake = ReturnType<typeof baked>;
let tracer: { gl: WebGLRenderer; pt: WebGLPathTracer; canvas: HTMLCanvasElement } | null = null;
/** Whether this browser draws on a graphics card, rather than slowly on the processor. */
function onCard() {
  const c = document.createElement('canvas').getContext('webgl2');
  const x = c?.getExtension('WEBGL_debug_renderer_info');
  const name = c ? String(c.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : c.RENDERER)) : '';
  return !!c && !/swiftshader|llvmpipe|software/i.test(name);
}
/** The path tracer, made the first time it is asked for. */
function tracerOf() {
  if (tracer) return tracer;
  const canvas = sheet();
  const gl = new WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true });
  const pt = new WebGLPathTracer(gl);
  gl.setPixelRatio(1);
  pt.renderToCanvas = false;
  pt.renderDelay = 0;
  pt.fadeDuration = 0;
  pt.minSamples = 1;
  pt.dynamicLowRes = false;
  pt.rasterizeScene = false;
  pt.bounces = 4;
  pt.filterGlossyFactor = 0.5;
  pt.tiles.set(2, 2);
  tracer = { gl, pt, canvas };
  return tracer;
}
/** Everything that was baked, and the water. */
function addMap(scene: Scene, w: World, b: Bake, land: MeshStandardMaterial) {
  for (const part of [b, ...b.wheels, ...b.vista.parts, ...b.vista.moving]) {
    const { rest, glow } = split(part);
    scene.add(new Mesh(rest, land));
    for (const { geometry, colour } of glow)
      scene.add(
        new Mesh(geometry, new MeshStandardMaterial({ color: colour, emissive: colour, emissiveIntensity: 2 })),
      );
  }
  for (const g of pools(w, b)) scene.add(new Mesh(g, WATER));
}
/**
 * A distant disc, the angular size of the painted sun. Its radiance is scaled by its solid angle so wider sunsets
 * soften shadows without overexposure.
 */
function sunOf({ sun: direction, palette }: World) {
  const distance = 4800;
  const angle = 0.041 * (palette.disc ?? 1);
  const diameter = distance * angle * 2;
  const sun = new ShapedAreaLight(palette.sun, 3.7 / (Math.PI * angle * angle), diameter, diameter);
  sun.isCircular = true;
  sun.position.set(...direction).multiplyScalar(distance);
  sun.lookAt(0, 0, 0);
  return sun;
}
/** A sky that fades from one colour overhead to another below. */
function skyOf(top: string, bottom: string, exponent: number) {
  const sky = new GradientEquirectTexture();
  sky.topColor.set(top);
  sky.bottomColor.set(bottom);
  sky.exponent = exponent;
  sky.update();
  return sky;
}
/** Draws the finished HDR frame on the canvas, only once, with the game's highlight curve. */
function develop(gl: WebGLRenderer, frame: Texture) {
  const paper = new ShaderMaterial({
    uniforms: { frame: { value: frame } },
    vertexShader: `varying vec2 coord;
void main() { coord = uv; gl_Position = vec4(position.xy, 0., 1.); }`,
    fragmentShader: `varying vec2 coord;
uniform sampler2D frame;
${HIGHLIGHTS}
void main() {
  vec2 d = coord - .5;
  vec3 colour = texture2D(frame, coord).rgb;
  gl_FragColor = vec4(highlights(colour * (1.13 - .47 * dot(d, d))), 1.);
  #include <colorspace_fragment>
}`,
  });
  const quad = new FullScreenQuad(paper);
  quad.render(gl);
  quad.dispose();
  paper.dispose();
}
async function traced(w: World, b: Bake, eye: Eye) {
  const { gl, pt, canvas } = tracerOf();
  const { palette } = w;
  const scene = new Scene();
  const land = new MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 });
  addMap(scene, w, b, land);
  scene.add(sunOf(w));
  const light = skyOf(palette.hemiSky, palette.hemiGround, 1.5);
  const backdrop = skyOf(palette.sky, palette.fog, 3);
  scene.environment = light;
  scene.environmentIntensity = 1.95 / Math.PI;
  scene.background = backdrop;
  const cam = new PhysicalCamera();
  cam.focusDistance = aim(cam, w, eye, innerWidth, innerHeight);
  // The tracer measures aperture in millimetres. Keep the same scale illusion on the big valleys as on the tightly
  // framed islands.
  cam.bokehSize = cam.focusDistance * 21;
  gl.setSize(innerWidth, innerHeight, false);
  shown(canvas);
  pt.setScene(scene, cam);
  while (pt.samples < SAMPLES) {
    pt.renderSample();
    // Let the page breathe, and the graphics card finish, now and then. While its shaders compile no samples are taken,
    // so this waits every time.
    if (Math.floor(pt.samples) % 8 === 0) await new Promise(requestAnimationFrame);
  }
  develop(gl, pt.target.texture);
  for (const o of scene.children) {
    if (o instanceof Mesh) {
      o.geometry.dispose();
      if (o.material !== land && o.material !== WATER) o.material.dispose();
    }
  }
  land.dispose();
  light.dispose();
  backdrop.dispose();
}

function baked(day: World, textured = false) {
  const steps = bake(day, textured);
  let step = steps.next();
  while (!step.done) step = steps.next();
  return step.value;
}

// Bake moving landmarks in their opening pose for the path tracer.
function withLandmark(w: World): World {
  const draw = landmarkOf(w.name);
  if (!draw) return w;
  const boxes = [...w.boxes];
  const frame = new Matrix4();
  const angle = new Euler();
  const rig = new Rig((m, width, h, d, c) => {
    frame.set(m[0], m[3], m[6], 0, m[1], m[4], m[7], 0, m[2], m[5], m[8], 0, 0, 0, 0, 1);
    const { x: rx, y: ry, z: rz } = angle.setFromRotationMatrix(frame);
    const x = m[9],
      y = m[10],
      z = m[11];
    boxes.push({
      x0: x - width / 2,
      x1: x + width / 2,
      y0: y - h / 2,
      y1: y + h / 2,
      z0: z - d / 2,
      z1: z + d / 2,
      c,
      rx,
      ry,
      rz,
      deco: true,
    });
  });
  draw(rig, 0);
  return indexWorld({ ...w, boxes });
}

/** Draws map `id` as seen from `eye`. Done once it resolves. */
async function draw(id: number, eye: Eye) {
  const w = worldOf(id);
  const day = eye.cut === undefined ? byDay(w) : cutAt(byDay(w), eye.cut);
  if (onCard()) return traced(day, baked(withLandmark(day)), eye);
  return drawn(w, day, baked(day, eye.cut === undefined && !!daylightUrl(day)), eye);
}
Object.assign(globalThis, { drawMap: draw });
