// A page with every toy side by side, working, to judge them by. scripts/splashdown-toys.ts serves it, and takes
// pictures of it. It runs the match's own part and the browser's own show of them, with a flat field in place of the
// island.
// Click to splat, drag to look round, scroll to go nearer and use the arrows or WASD to go along the rows.
import {
  AmbientLight,
  Color,
  DirectionalLight,
  HemisphereLight,
  MeshLambertMaterial,
  PCFSoftShadowMap,
  PerspectiveCamera,
  Raycaster,
  Scene,
  Vector2,
  WebGLRenderer,
} from 'three';
import { Boxes } from '../../../kit/three/boxes.ts';
import { spatialAudio } from '../../../kit/three/sound.ts';
import { effect } from '../../../shared/client/audio.ts';
import { TICK } from '../../../shared/protocol.ts';
import { buildLevel } from '../level.ts';
import { type Level } from '../../../engine/level.ts';
import { streakMaterial } from '../../../engine/motion-blur.ts';
import { POSE, fighter } from '../screen/models.ts';
import type { Player } from '../fight/players.ts';
import type { Sound } from '../../../engine/sounds.ts';
import type { Kind as Find } from '../gear.ts';
import { find } from '../models.ts';
import type { Host, Stage } from '../parts.ts';
import type { View } from '../protocol.ts';
import { showToys } from './show.ts';
import { KINDS } from './table.ts';
import { newToy, type Kind, type Toy } from './toy.ts';
import { toys } from './toys.ts';

/** Metres across the rows, and the colours of the two people about. */
const WIDE = 56;
const COLOURS = ['#f4ecd6', '#f0503c', '#2f7de0'];
/** Those that are nothing by themselves. */
const MANY: Record<string, number> = { totem: 5, 'phone box': 2, 'buried treasure': 3 };
const roomOf = (k: Kind) => Math.max(k.where[0].on ? 13 : 4.6, (k.size ?? 1.5) * 2 + 1.8);
// Each in a place of its own, a row at a time, on whatever piece of the island it belongs to.
const spots: { k: Kind; x: number; z: number }[] = [];
const pieces: Level['pieces'] = [];
let along = 0;
let back = 0;
let deep = 0;
for (const k of KINDS.flatMap(k => Array<Kind>(MANY[k.name] ?? 1).fill(k))) {
  const w = roomOf(k);
  if (along + w > WIDE) {
    along = 0;
    back += deep;
    deep = 0;
  }
  spots.push({ k, x: Math.round(along + w / 2 - WIDE / 2), z: -Math.round(back) });
  along += w;
  deep = Math.max(deep, Math.min(w, k.where[0].on ? 13 : 7));
}
for (const q of spots) {
  q.z += Math.round(back / 2);
  const on = q.k.where[0].on;
  if (on) pieces.push({ piece: on, x: q.x, z: q.z });
}
// Every map has a hill, and this one's is out of the way.
pieces.push({ piece: 'hill-zone', x: 0, z: Math.round(back / 2) + 14 });
const world = buildLevel({
  name: '',
  w: WIDE + 24,
  d: Math.ceil(back / 2) * 2 + 40,
  ground: ['#8fcb57', '#74b54c'],
  pieces,
});
const only: Toy[] = spots.map(({ k, x, z }, i) => {
  const [ox, oy, oz] = k.where[0].off ?? [0, 0, 0];
  return newToy(i, k, { x: x + ox, y: (k.where[0].hung ?? 0) + oy, z: z + oz }, 0, k.where[0].hung ? 16 : 0);
});

const W = innerWidth;
const H = innerHeight;
const gl = new WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
const scene = new Scene();
const sun = new DirectionalLight('#fff3da', 2.5);
const paint = new MeshLambertMaterial();
// What shines in the game shines here.
paint.onBeforeCompile = m => {
  m.vertexShader = m.vertexShader
    .replace('#include <common>', '#include <common>\nattribute vec4 light; varying float vShine;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvShine = light.x;');
  m.fragmentShader = m.fragmentShader
    .replace('#include <common>', '#include <common>\nvarying float vShine;')
    .replace(
      '#include <emissivemap_fragment>',
      '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vColor.rgb * vShine * 1.7;',
    );
};
const ground = new Boxes(world.boxes.length + 200, new MeshLambertMaterial());
const things = new Boxes(9000, paint);
const shades = new Boxes(40, new MeshLambertMaterial({ transparent: true, opacity: 0.2 }));
const streaks = new Boxes(220, streakMaterial());
const cam = new PerspectiveCamera(42, W / H, 0.1, 900);
gl.setSize(W, H);
gl.shadowMap.enabled = true;
gl.shadowMap.type = PCFSoftShadowMap;
document.body.append(gl.domElement);
scene.background = new Color('#8fd6f4');
ground.mesh.castShadow = ground.mesh.receiveShadow = things.mesh.castShadow = things.mesh.receiveShadow = true;
sun.castShadow = true;
sun.shadow.mapSize.set(4096, 4096);
sun.shadow.bias = -0.0005;
sun.shadow.normalBias = 0.03;
sun.position.set(30, 52, 40);
{
  const c = sun.shadow.camera;
  c.left = c.bottom = -48;
  c.right = c.top = 48;
  c.far = 200;
  c.updateProjectionMatrix();
}
scene.add(
  ground.mesh,
  things.mesh,
  shades.mesh,
  streaks.mesh,
  sun,
  sun.target,
  new HemisphereLight('#cfeaff', '#8fae6a', 1.5),
  new AmbientLight('#fff', 0.35),
);
ground.begin();
ground.rig.reset().box(world.w, 1, world.d, '#86c553', 0, -0.5, 0);
for (const b of world.boxes) {
  if (!b.hide)
    ground.rig
      .reset()
      .move((b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, (b.z0 + b.z1) / 2)
      .rz(b.rz ?? 0)
      .ry(b.ry ?? 0)
      .rx(b.rx ?? 0)
      .box(b.x1 - b.x0, b.y1 - b.y0, b.z1 - b.z0, b.c);
}
for (const q of spots) {
  if (q.k.where[0].by === 'cliff')
    ground.rig
      .reset()
      .move(q.x, 0, q.z - 2.9)
      .up(6, 5, 3, '#c8663c')
      .up(6.2, 0.4, 3.2, '#8fcb57', 0, 5, 0);
}
for (const q of spots) {
  if (q.k.where[0].by === 'sea') ground.rig.reset().move(q.x, 0, q.z).box(4.2, 0.03, 4.2, '#3aa3dc');
}
ground.end();

let seed = 7;
const rnd = () => {
  seed = (Math.imul(seed ^ (seed >>> 15), 2246822519) + 0x6d2b79f5) | 0;
  return ((seed ^ (seed >>> 13)) >>> 0) / 4294967296;
};
/** You, who stand where you last splatted something from, and a rival who walks about. */
const people = [1, 2].map(id => ({
  id,
  team: -1,
  alive: true,
  away: false,
  yaw: 0,
  body: { x: id * 3 - 4, y: 0, z: 12, vx: 0, vy: 0, vz: 0 },
})) as unknown as Player[];
const laid: { id: number; kind: Find; at: readonly [number, number, number] }[] = [];
let ticks = 60;
const host = {
  world,
  teams: false,
  players: people,
  rnd,
  find: (id: number) => people.find(p => p.id === id),
  lying: [],
  get ticks() {
    return ticks;
  },
  get played() {
    return ticks * TICK;
  },
  get left() {
    return 200;
  },
  inside: () => true,
  wants: () => false,
  disarm: () => null,
  drown() {},
  did() {},
  lay(kind: Find, at: readonly [number, number, number]) {
    laid.push({ id: laid.length + 1, kind, at });
    return laid.length;
  },
} as unknown as Host;
const part = toys(host, KINDS, only);
const ear = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0 };
const ears = spatialAudio(ear);
const clock = () => performance.now() / 1000;
const field = {
  things,
  shades,
  streaks,
  cam,
  light: (_: number, __: number, ___: number, o: Float32Array) => {
    o.set([0, 0, 0, 1]);
  },
  inView: () => true,
};
const motes: { x: number; y: number; z: number; vx: number; vy: number; vz: number; c: string; t: number }[] = [];
const throwUp = (x: number, y: number, z: number, c: string, n: number, wide: number) => {
  for (let i = 0; i < n; i++)
    motes.push({ x, y, z, vx: (rnd() - 0.5) * 4 * wide, vy: 1.5 + rnd() * 3, vz: (rnd() - 0.5) * 4 * wide, c, t: 0 });
};
const stage = {
  field,
  myId: 1,
  world: () => world,
  view: () => null,
  me: () => null,
  colour: (id: number) => COLOURS[id] ?? COLOURS[0],
  now: () => ticks * TICK,
  left: () => 200,
  heave: () => 0,
  say() {},
  news() {},
  tell: (s: Sound, side = 0, loud = 1) => effect(s, clock(), ears.local(side, loud)),
  sound: (s: Sound, x: number, y: number, z: number, loud = 1, motion?: Parameters<typeof ears.source>[3]) => {
    const at = ears.source(() => true, { x, y, z }, loud, motion);
    if (at) effect(s, clock(), at);
  },
  splash: (x: number, y: number, z: number, k: number) => throwUp(x, y, z, '#bfeaf8', Math.ceil(k * 2), 0.5),
  burst: (at: number[], _: number[], c: string, n: number, wide = 1) => throwUp(at[0], at[1], at[2], c, n, wide),
} as unknown as Stage;
const show = showToys(stage);

/** One tick of the match and of the browser. */
function tick() {
  ticks++;
  const q = people[1].body;
  const a = ticks * TICK * 0.22;
  q.x = Math.cos(a) * WIDE * 0.4;
  q.z = Math.sin(a) * back * 0.4 + 3.4;
  people[1].yaw = Math.atan2(-Math.sin(a), Math.cos(a));
  part.tick!();
  show.view!({ tick: ticks, ...part.view() } as View, {} as never);
  for (const m of motes) {
    m.t += TICK;
    m.vy -= 12 * TICK;
    m.x += m.vx * TICK;
    m.y = Math.max(0.03, m.y + m.vy * TICK);
    m.z += m.vz * TICK;
    if (m.y <= 0.03) m.vx = m.vz = 0;
  }
  if (motes.length && motes[0].t > 1.6)
    motes.splice(0, motes.findIndex(m => m.t <= 1.6) < 0 ? motes.length : motes.findIndex(m => m.t <= 1.6));
  show.frame!(TICK, ticks, 0);
}
function draw() {
  things.begin();
  shades.begin();
  streaks.begin();
  show.draw!(ticks * TICK, [0, 0, 0, 1], id => people.find(p => p.id === id)?.body);
  things.light = [0, 0, 0, 1];
  for (const p of people)
    fighter(things.rig.reset().move(p.body.x, p.body.y, p.body.z).ry(p.yaw), { ...POSE, c: COLOURS[p.id], team: -1 });
  for (const l of laid) find(things.rig.reset().move(...l.at), l.kind, ticks * TICK);
  for (const m of motes) {
    const k = 0.09 * (1 - m.t / 1.6);
    if (k > 0) things.rig.reset().box(k, k, k, m.c, m.x, m.y, m.z);
  }
  things.end();
  shades.end();
  streaks.end();
}
/** Splats whatever a line meets first, a few metres at a time, as a ball does. */
function shoot(o: { x: number; y: number; z: number }, d: { x: number; y: number; z: number }) {
  for (let i = 0; i < 60; i++) {
    const x = o.x + d.x * i * 3;
    const y = o.y + d.y * i * 3;
    const z = o.z + d.z * i * 3;
    if (part.blocks!(x, y, z, d.x * 3, d.y * 3, d.z * 3) !== null) {
      people[0].body.x = x + d.x * 3;
      people[0].body.z = Math.min(z + d.z * 3 + 3, z + 5);
      people[0].body.y = 0;
      people[0].yaw = Math.atan2(-d.x, -d.z);
      part.hit!(people[0], [x, y, z]);
      return true;
    }
  }
  return false;
}

// ---- By hand
const names = document.createElement('div');
names.style.cssText =
  'position:fixed;inset:0;pointer-events:none;font:600 12px system-ui;color:#22304a;text-shadow:0 1px 0 #fff8';
document.body.append(names);
const tags = only.map(t => {
  const e = document.createElement('div');
  e.textContent = t.k.name;
  e.style.cssText = 'position:absolute;transform:translate(-50%,0);white-space:nowrap';
  names.append(e);
  return e;
});
const at = { x: 0, z: 0, yaw: 0.25, pitch: 0.42, far: 34 };
const held = new Set<string>();
let still = false;
function follow() {
  cam.position.set(
    at.x + Math.sin(at.yaw) * Math.cos(at.pitch) * at.far,
    1 + Math.sin(at.pitch) * at.far,
    at.z + Math.cos(at.yaw) * Math.cos(at.pitch) * at.far,
  );
  cam.lookAt(at.x, 1, at.z);
  cam.updateMatrixWorld();
  Object.assign(ear, { x: cam.position.x, y: cam.position.y, z: cam.position.z, yaw: at.yaw, pitch: -at.pitch });
  ears.follow();
}
function label() {
  only.forEach((t, i) => {
    const p = cam.position
      .clone()
      .set(t.x, -0.25, t.z + 1.4)
      .project(cam);
    const e = tags[i];
    e.style.display = p.z < 1 ? '' : 'none';
    e.style.left = `${((p.x + 1) / 2) * W}px`;
    e.style.top = `${((1 - p.y) / 2) * H}px`;
  });
}
let was = performance.now();
let owed = 0;
function loop() {
  requestAnimationFrame(loop);
  if (still) return;
  const now = performance.now();
  const dt = Math.min(0.1, (now - was) / 1000);
  was = now;
  owed += dt;
  const go = 14 * dt;
  const f = +(held.has('KeyW') || held.has('ArrowUp')) - +(held.has('KeyS') || held.has('ArrowDown'));
  const s = +(held.has('KeyD') || held.has('ArrowRight')) - +(held.has('KeyA') || held.has('ArrowLeft'));
  at.x += (-Math.sin(at.yaw) * f + Math.cos(at.yaw) * s) * go;
  at.z += (-Math.cos(at.yaw) * f - Math.sin(at.yaw) * s) * go;
  for (; owed > TICK; owed -= TICK) tick();
  follow();
  draw();
  label();
  gl.setViewport(0, 0, W, H);
  gl.setScissorTest(false);
  gl.render(scene, cam);
}
let press: { x: number; y: number; far: number } | null = null;
gl.domElement.addEventListener('pointerdown', e => {
  press = { x: e.clientX, y: e.clientY, far: 0 };
});
addEventListener('pointermove', e => {
  if (!press) return;
  press.far += Math.hypot(e.movementX, e.movementY);
  if (press.far > 4) {
    at.yaw -= e.movementX * 0.006;
    at.pitch = Math.min(1.5, Math.max(0.03, at.pitch + e.movementY * 0.005));
  }
});
addEventListener('pointerup', e => {
  if (press && press.far <= 4) {
    const ray = new Raycaster();
    ray.setFromCamera(new Vector2((e.clientX / W) * 2 - 1, 1 - (e.clientY / H) * 2), cam);
    shoot(ray.ray.origin, ray.ray.direction);
  }
  press = null;
});
addEventListener('wheel', e => {
  at.far = Math.min(90, Math.max(3, at.far * (1 + e.deltaY * 0.001)));
});
addEventListener('keydown', e => held.add(e.code));
addEventListener('keyup', e => held.delete(e.code));
requestAnimationFrame(loop);

// ---- For pictures
type Row = {
  name: string;
  on?: number;
  /** How often it has been splatted before the one the picture is of. */
  hits?: number;
  high?: number;
};
/** Each of these at rest and then at these seconds after a splat, one row apiece, `across` rows side by side. */
function sheet(rows: Row[], ages: number[], across = 1) {
  still = true;
  names.style.display = 'none';
  const cols = ages.length * across;
  const deepRows = Math.ceil(rows.length / across);
  const w = Math.floor(W / cols);
  const h = Math.floor(H / deepRows);
  const all = rows.map(q => ({ q, t: only.find(t => t.k.name === q.name)! }));
  gl.setScissorTest(true);
  gl.setClearColor('#8fd6f4');
  const wait = (n: number) => {
    for (let i = 0; i < n; i++) tick();
  };
  const splat = (o: (typeof all)[number]) => {
    const holds = typeof o.t.k.holds === 'function' ? o.t.k.holds(o.t, ticks * TICK) : o.t.k.holds;
    const p = holds[o.q.on ?? 0] ?? holds[0];
    if (p) shoot({ x: o.t.x + p[0], y: o.t.y + p[1], z: o.t.z + p[2] + p[5] / 2 + 0.6 }, { x: 0, y: 0, z: -1 });
  };
  const picture = (col: number) => {
    draw();
    all.forEach(({ t, q }, i) => {
      const size = t.k.size ?? 1.5;
      const tall = q.high ?? Math.max(t.k.where[0].tall || 3.4, 1.2);
      const far = Math.max(size * 2.6, tall * 1.7) * Math.max(1, (0.62 * h) / w) + 1.4;
      const mid = t.k.where[0].hung ? t.y - 0.4 : t.k.name === 'billboard' ? 4.5 : tall * 0.46;
      const x = ((i % across) * ages.length + col) * w;
      const y = H - (Math.floor(i / across) + 1) * h;
      cam.aspect = w / h;
      cam.fov = 34;
      cam.updateProjectionMatrix();
      cam.position.set(t.x + Math.sin(0.5) * far, mid + far * 0.3, t.z + Math.cos(0.5) * far);
      cam.lookAt(t.x, mid, t.z);
      gl.setViewport(x, y, w - 2, h - 2);
      gl.setScissor(x, y, w - 2, h - 2);
      gl.render(scene, cam);
    });
  };
  for (let i = 0; i < Math.max(...rows.map(q => q.hits ?? 0)); i++) {
    for (const o of all) {
      if (i < (o.q.hits ?? 0)) splat(o);
    }
    wait(660);
  }
  let gone = 0;
  ages.forEach((age, col) => {
    if (age < 0) {
      picture(col);
      return;
    }
    if (!gone) {
      for (const o of all) splat(o);
      gone = 1e-6;
    }
    const n = Math.round((age - gone) / TICK);
    wait(Math.max(1, n));
    gone += n * TICK;
    picture(col);
  });
}
/** All of them from up in the air. */
function whole(far = 46, pitch = 0.6, x = 0, z = 0, yaw = 0) {
  still = true;
  Object.assign(at, { x, z, yaw, pitch, far });
  cam.aspect = W / H;
  cam.fov = 42;
  cam.updateProjectionMatrix();
  names.style.display = '';
  tick();
  follow();
  draw();
  label();
  gl.setScissorTest(false);
  gl.setViewport(0, 0, W, H);
  gl.render(scene, cam);
}
/** How many boxes each takes at rest. */
function counts() {
  still = true;
  tick();
  const n: Record<string, number> = {};
  for (const t of only) {
    const keep = KINDS.filter(k => k !== t.k);
    const was = keep.map(k => k.seen);
    keep.forEach(k => {
      k.seen = 0;
    });
    things.begin();
    show.draw!(0, [0, 0, 0, 1], () => undefined);
    n[t.k.name] = things.count;
    keep.forEach((k, i) => {
      k.seen = was[i];
    });
  }
  return n;
}
/** Splats one of a kind on one of its holds, or sets something off beside it. */
function act(name: string, which = 0, on = 0, bang = false) {
  const t = part.toys.filter(t => t.k.name === name)[which];
  const h = typeof t.k.holds === 'function' ? t.k.holds(t, ticks * TICK) : t.k.holds;
  const p = h[on];
  if (bang) part.boom!(people[0], [t.x, t.y + 0.3, t.z + 0.6], 5);
  else if (p) shoot({ x: t.x + p[0], y: t.y + p[1], z: t.z + p[2] + p[5] / 2 + 0.6 }, { x: 0, y: 0, z: -1 });
  return { n: t.n, on: t.on, is: t.is, mind: t.mind };
}
const pass = (seconds: number) => {
  still = true;
  for (let i = 0; i < seconds / TICK; i++) tick();
};
/**
 * One of a kind by itself, from `far` metres off, turned `yaw` and looking down by `pitch`, with its middle `up` metres
 * over its feet.
 */
function look(name: string, which = 0, far = 8, up = 1.2, yaw = 0.45, pitch = 0.25) {
  const t = part.toys.filter(t => t.k.name === name)[which];
  still = true;
  names.style.display = 'none';
  cam.aspect = W / H;
  cam.fov = 40;
  cam.updateProjectionMatrix();
  cam.position.set(
    t.x + Math.sin(yaw) * Math.cos(pitch) * far,
    t.y + up + Math.sin(pitch) * far,
    t.z + Math.cos(yaw) * Math.cos(pitch) * far,
  );
  cam.lookAt(t.x, t.y + up, t.z);
  cam.updateMatrixWorld();
  draw();
  gl.setScissorTest(false);
  gl.setViewport(0, 0, W, H);
  gl.render(scene, cam);
}
declare global {
  interface Window {
    toys?: {
      act: typeof act;
      pass: typeof pass;
      look: typeof look;
      names: string[];
      sheet: typeof sheet;
      whole: typeof whole;
      counts: typeof counts;
    };
  }
}
window.toys = { names: [...new Set(only.map(t => t.k.name))], sheet, whole, counts, act, pass, look };
