// A map drawn whole by day for its picture in the settings, from a page of its own that scripts/paintball-pictures.ts opens. Nothing in the game imports it.
// Path traced where there is a graphics card: sunlight and sky followed through a few bounces, with real reflections on water. Without one, drawn as the game draws it.
import { BufferAttribute, BufferGeometry, Color, DirectionalLight, Mesh, MeshPhysicalMaterial, MeshStandardMaterial, PerspectiveCamera, Scene, WebGLRenderer, type Fog } from 'three';
import { GradientEquirectTexture, WebGLPathTracer } from 'three-gpu-pathtracer';
import { bake, type Baked } from '../bake.ts';
import { byDay } from '../night.ts';
import { Field } from '../scene.ts';
import { indexWorld, type World } from '../world.ts';
import { worldOf } from './index.ts';

const FOV = 50;
/** Samples of each pixel. Fewer is grainy, more is slow. */
const SAMPLES = 256;
/** Turned `yaw` from the south (as the game turns), `el` above level, and `near` times as far as keeps the whole map in sight. `cut` leaves out everything above that height, to see into a building. */
export type Eye = { yaw: number; el: number; near: number; cut?: number };
/** The map with nothing above `y`, and what reaches above it cut off there. */
const cutAt = (w: World, y: number): World => indexWorld({ ...w, boxes: w.boxes.filter(b => b.y0 < y).map(b => ({ ...b, y1: Math.min(b.y1, y) })), lamps: w.lamps.filter(l => l.y < y) });

/** Where the camera goes for a map seen from `eye`, filling a picture `W` by `H`. */
function aim(cam: PerspectiveCamera, w: World, eye: Eye, W: number, H: number) {
  const t = Math.tan(FOV * Math.PI / 360), o = 0.85;
  // Far enough to see it all from the south at `o` above level, then turned and brought nearer.
  const dist = eye.near * (1.04 * Math.max(w.w / 2 / (t * W / H), (w.d / 2 * Math.sin(o) + 6 * Math.cos(o)) / t) + w.d / 4 * Math.cos(o));
  const c = Math.cos(eye.el);
  cam.far = 2400; cam.fov = FOV; cam.aspect = W / H; cam.rotation.order = 'YXZ';
  cam.position.set(Math.sin(eye.yaw) * c * dist, Math.sin(eye.el) * dist, Math.cos(eye.yaw) * c * dist);
  cam.rotation.set(-eye.el, eye.yaw, 0);
  cam.updateProjectionMatrix(); cam.updateMatrixWorld();
}

const shown = (c: HTMLCanvasElement | null) => { for (const x of document.querySelectorAll('canvas')) x.style.display = x === c ? 'block' : 'none'; };
const sheet = () => { const c = document.body.appendChild(document.createElement('canvas')); c.style.cssText = 'display:none;width:100vw;height:100vh'; return c; };

// ---- As the game draws it

let field: { f: Field; canvas: HTMLCanvasElement } | null = null;
async function drawn(w: World, day: World, b: ReturnType<typeof baked>, eye: Eye) {
  if (!field) { const canvas = sheet(); field = { f: new Field(canvas), canvas }; }
  const { f, canvas } = field;
  shown(canvas);
  f.setWorld(day, b);
  const fog = f.stage.fog as Fog | null;
  if (fog) [fog.near, fog.far] = w.backdrop.land ? [700, 2300] : [600, 1800];
  aim(f.cam, w, eye, innerWidth, innerHeight);
  f.render(1 / 60, false, innerWidth, innerHeight);
  await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
  f.render(1 / 60, false, innerWidth, innerHeight);
}

// ---- Path traced

/** Lamps and glowing signs were baked with no daylight and bright lamplight (bake.ts). */
const glowing = (b: Baked, v: number) => b.light[v * 4 + 3] === 0 && b.light[v * 4] > 150;
/** What was baked, as plain triangles: the rest of it, and what glows, by its colour. */
function split(b: Baked) {
  const rest: number[] = [], glow = new Map<string, number[]>();
  for (let i = 0; i < b.idx.length; i += 3) {
    const v = b.idx[i];
    if (!glowing(b, v)) { rest.push(b.idx[i], b.idx[i + 1], b.idx[i + 2]); continue; }
    const key = `${b.col[v * 4]},${b.col[v * 4 + 1]},${b.col[v * 4 + 2]}`;
    let l = glow.get(key);
    if (!l) glow.set(key, l = []);
    l.push(b.idx[i], b.idx[i + 1], b.idx[i + 2]);
  }
  // Colours in fours, as the path tracer gives what has none: it loses them when it merges threes with fours.
  const n = b.pos.length / 3, nor = new Float32Array(n * 3), col = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) { nor[i * 3 + k] = b.nor[i * 4 + k] / 127; col[i * 4 + k] = b.col[i * 4 + k] / 65535; } col[i * 4 + 3] = 1; }
  const geometry = (idx: number[]) => {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(b.pos, 3)); g.setAttribute('normal', new BufferAttribute(nor, 3)); g.setAttribute('color', new BufferAttribute(col, 4));
    g.setIndex(new BufferAttribute(new Uint32Array(idx), 1));
    return g;
  };
  return { rest: geometry(rest), glow: [...glow].map(([key, idx]) => ({ colour: new Color(...key.split(',').map(x => +x / 65535)), geometry: geometry(idx) })) };
}
/** Flat water, as the light from the sky catches it. */
const WATER = new MeshPhysicalMaterial({ roughness: 0.06, metalness: 0, ior: 1.33 });
function pools(w: World, b: ReturnType<typeof baked>) {
  const pos: number[] = [], idx: number[] = [];
  for (const q of w.water) {
    const n = pos.length / 3;
    pos.push(q.x0, q.y, q.z0, q.x0, q.y, q.z1, q.x1, q.y, q.z1, q.x1, q.y, q.z0);
    idx.push(n, n + 1, n + 2, n, n + 2, n + 3);
  }
  const out: BufferGeometry[] = [];
  const add = (p: Float32Array, i: Uint32Array) => {
    if (!i.length) return;
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(p, 3)); g.setAttribute('color', new BufferAttribute(new Float32Array(p.length / 3 * 4).fill(1), 4)); g.setIndex(new BufferAttribute(i, 1)); g.computeVertexNormals();
    out.push(g);
  };
  add(new Float32Array(pos), new Uint32Array(idx));
  if (b.vista.water) add(b.vista.water.pos, b.vista.water.idx);
  return out;
}

let tracer: { gl: WebGLRenderer; pt: WebGLPathTracer; canvas: HTMLCanvasElement } | null = null;
/** Whether this browser draws on a graphics card, rather than slowly on the processor. */
function onCard() {
  const c = document.createElement('canvas').getContext('webgl2'), x = c?.getExtension('WEBGL_debug_renderer_info');
  const name = c ? String(c.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : c.RENDERER)) : '';
  return !!c && !/swiftshader|llvmpipe|software/i.test(name);
}
async function traced(w: World, b: ReturnType<typeof baked>, eye: Eye) {
  if (!tracer) {
    const canvas = sheet(), gl = new WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true }), pt = new WebGLPathTracer(gl);
    gl.setPixelRatio(1);
    pt.renderDelay = 0; pt.fadeDuration = 0; pt.minSamples = 1; pt.dynamicLowRes = false; pt.rasterizeScene = false;
    pt.bounces = 4; pt.filterGlossyFactor = 0.5; pt.tiles.set(2, 2);
    tracer = { gl, pt, canvas };
  }
  const { gl, pt, canvas } = tracer, p = w.palette, scene = new Scene(), land = new MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 });
  for (const part of [b, ...b.wheels, ...b.vista.parts, ...b.vista.moving]) {
    const { rest, glow } = split(part);
    scene.add(new Mesh(rest, land));
    for (const g of glow) scene.add(new Mesh(g.geometry, new MeshStandardMaterial({ color: g.colour, emissive: g.colour, emissiveIntensity: 2 })));
  }
  WATER.color.set(p.deep);
  for (const g of pools(w, b)) scene.add(new Mesh(g, WATER));
  // As bright as the game's sun, and its sky as bright as the game's sky light: 3.7 and 1.95 over pi.
  const sun = new DirectionalLight(p.sun, 3.7);
  sun.position.set(...w.sun); scene.add(sun, sun.target);
  const sky = new GradientEquirectTexture(), heavens = new GradientEquirectTexture();
  sky.topColor.set(p.hemiSky); sky.bottomColor.set(p.hemiGround); sky.exponent = 1.5; sky.update();
  heavens.topColor.set(p.sky); heavens.bottomColor.set(p.fog); heavens.exponent = 3; heavens.update();
  scene.environment = sky; scene.environmentIntensity = 1.95 / Math.PI;
  scene.background = heavens;
  const cam = new PerspectiveCamera();
  aim(cam, w, eye, innerWidth, innerHeight);
  gl.setSize(innerWidth, innerHeight, false);
  shown(canvas);
  pt.setScene(scene, cam);
  while (pt.samples < SAMPLES) {
    pt.renderSample();
    // Let the page breathe, and the graphics card finish, now and then.
    // While its shaders compile no samples are taken, so this waits every time.
    if (Math.floor(pt.samples) % 8 === 0) await new Promise(requestAnimationFrame);
  }
  pt.renderSample();
  for (const o of scene.children) if (o instanceof Mesh) { o.geometry.dispose(); if (o.material !== land && o.material !== WATER) o.material.dispose(); }
  land.dispose(); sky.dispose(); heavens.dispose();
}

function baked(day: World) {
  const it = bake(day);
  let r = it.next();
  while (!r.done) r = it.next();
  return r.value;
}

/** Draws map `id` as seen from `eye`. Done once it resolves. */
async function draw(id: number, eye: Eye) {
  const w = worldOf(id), day = eye.cut === undefined ? byDay(w) : cutAt(byDay(w), eye.cut), b = baked(day);
  return onCard() ? traced(day, b, eye) : drawn(w, day, b, eye);
}
Object.assign(globalThis, { drawMap: draw });
