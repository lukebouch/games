// A bare page that draws every pal for scripts/splashdown-pals.ts, in each of its coats, at everything it does, going
// along and over steps, side by side and to scale, to be judged. Lit much as on the island.
import {
  AmbientLight,
  BoxGeometry,
  Color,
  DirectionalLight,
  HemisphereLight,
  Mesh,
  MeshLambertMaterial,
  PCFSoftShadowMap,
  PerspectiveCamera,
  Scene,
  WebGLRenderer,
} from 'three';
import { Boxes } from '../../../kit/three/boxes.ts';
import { COLORS } from '../../../shared/protocol.ts';
import { POSE, fighter } from '../screen/models.ts';
import { BEG, DIG, GREET, KINDS, LIE, LOOK, ROLL, SCRATCH, SIT, SLEEP, SNIFF, STRETCH, lookOf } from './kinds.ts';
import { GLADLY, GOING, MOPES, POINTS, SHAKES, newPal, put, type Pal } from './pal.ts';
import { newLook } from './body.ts';
import { drawPal, newDrawn, settlePal, type Drawn } from './drawn.ts';
import type { About } from './moves.ts';
import { scene as set } from './scenes.ts';

const W = innerWidth;
const H = innerHeight;
const gl = new WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
const stage = new Scene();
const sun = new DirectionalLight('#fff3da', 2.6);
const boxes = new Boxes(16000, new MeshLambertMaterial());
gl.setSize(W, H);
gl.shadowMap.enabled = true;
gl.shadowMap.type = PCFSoftShadowMap;
document.body.append(gl.domElement);
stage.background = new Color('#7fd0f2');
boxes.mesh.castShadow = boxes.mesh.receiveShadow = true;
const land = new Mesh(new BoxGeometry(900, 1, 900), new MeshLambertMaterial({ color: '#8fcb57' }));
land.receiveShadow = true;
land.position.y = -0.5;
sun.castShadow = true;
sun.shadow.mapSize.set(4096, 4096);
sun.shadow.bias = -0.0006;
sun.shadow.normalBias = 0.02;
stage.add(
  boxes.mesh,
  land,
  sun,
  sun.target,
  new HemisphereLight('#cfeaff', '#8fae6a', 1.5),
  new AmbientLight('#fff', 0.35),
);

/** Flat, or steps going up to the north, a fifth of a metre each. */
let stairs = 0;
const floor = (_: number, z: number) => (stairs ? Math.max(0, Math.ceil(-z / 0.32) * stairs) : 0);
const about: About = { t: 0, look: null, joy: 1, floor, far: false };
/** What one is up to, and for how many seconds it has been. */
type Do = {
  doing: number;
  at: number;
  speed?: number;
  turns?: number;
  look?: { x: number; y: number; z: number };
  damp?: number;
  /** How far through a leap it is, 0 to 1. */
  leap?: number;
};

/** Which one: `n` is how it was dealt, and `detail` how far off it's drawn for, 0 to 2. */
type Who = { kind: number; coat: number; n: number; detail?: number };
const looks = ({ kind, coat, n }: Who) => lookOf(kind, coat, n % 6, 0);
/** Plays one through whatever that is, up to `at` seconds, and leaves it as it is then. */
function play(who: Who, what: Do): [Pal, Drawn] {
  const p = newPal(KINDS[who.kind], who.n);
  const d = newDrawn();
  const { long } = p.kind;
  put(p, 0, 0, 0, 0);
  p.act = [2, 0];
  p.doing = what.doing;
  p.damp = what.damp ?? 0;
  for (let s = 0; s < what.at; s += 1 / 60) {
    p.since = what.speed ? 0 : s;
    p.speed = what.speed ?? 0;
    p.still = what.speed ? 0 : s;
    about.t = 20 + who.n * 3.1 + s;
    about.look = what.look ?? null;
    if (what.speed) {
      p.yaw += (what.turns ?? 0) / 60;
      p.x -= (Math.sin(p.yaw) * p.speed) / 60;
      p.z -= (Math.cos(p.yaw) * p.speed) / 60;
      const dx = p.hx - p.x;
      const dz = p.hz - p.z;
      const l = Math.hypot(dx, dz);
      p.hx = p.x + (dx / l) * long;
      p.hz = p.z + (dz / l) * long;
      p.y = floor(p.x, p.z);
      p.hy = floor(p.hx, p.hz);
    }
    if (what.leap !== undefined) {
      p.leap = { t: 0.5 * what.leap, long: 0.5, up: 0.3, x: 0, y: 0, z: 0, tx: 0, ty: 0, tz: -2, to: 0 };
      p.y = p.hy = 4 * 0.4 * what.leap * (1 - what.leap);
      p.speed = 4;
    }
    settlePal(d, p, about, 1 / 60, looks(who));
  }
  return [p, d];
}

function one(who: Who, what: Do, x: number, z: number, yaw: number) {
  const [p, d] = play(who, what);
  const from = boxes.count;
  boxes.rig
    .reset()
    .move(x, 0, z)
    .ry(yaw - (what.speed ? p.yaw : 0));
  if (stairs) {
    for (let i = Math.floor(-p.z / 0.32) - 4; i < Math.floor(-p.z / 0.32) + 5; i++) {
      if (i > 0) boxes.rig.up(0.7, i * stairs, 0.32, i & 1 ? '#c9b392' : '#d8c4a2', 0, 0, -i * 0.32 + 0.16 - p.z);
    }
  }
  boxes.rig.move(0, p.y, 0);
  drawPal(boxes.rig, d, p, about, looks(who), { ...newLook(), far: who.detail ?? 0 });
  return boxes.count - from;
}

function look(eye: readonly number[], to: readonly number[], fov: number, size: number) {
  const cam = new PerspectiveCamera(fov, W / H, 0.05, 2000);
  const c = sun.shadow.camera;
  cam.position.set(eye[0], eye[1], eye[2]);
  cam.lookAt(to[0], to[1], to[2]);
  sun.target.position.set(to[0], 0, to[2]);
  sun.position.set(to[0] + size, size * 1.7, to[2] - size * 0.6);
  c.left = c.bottom = -size * 1.5;
  c.right = c.top = size * 1.5;
  c.near = 0.1;
  c.far = size * 6;
  c.updateProjectionMatrix();
  boxes.end();
  gl.render(stage, cam);
}

const man = (x: number, z: number, yaw: number) => {
  boxes.rig.reset().move(x, 0, z).ry(yaw);
  fighter(boxes.rig, { ...POSE, c: COLORS[0], team: -1 });
};

const AT_YOU = { x: 1.2, y: 1.6, z: -2 };
/** Every coat of one, standing and looking at you, and sitting or lying behind. */
function coats(kind: number) {
  boxes.begin();
  stairs = 0;
  const n = KINDS[kind].coats;
  for (let i = 0; i < n; i++) {
    const x = ((n - 1) / 2 - i) * 1.15;
    one({ kind, coat: i, n: i }, { doing: LOOK, at: 1.2, look: AT_YOU }, x, 0, 0.7);
    one(
      { kind, coat: i, n: i },
      { doing: i & 1 ? LIE : SIT, at: 2, look: { x: 0, y: 1.4, z: -2 } },
      x + 0.3,
      -1.5 + 2.9,
      0.4,
    );
  }
  look([0, 1.9, -5.2], [0, 0.35, 0.3], 44 * Math.max(0.6, n / 7.4), 6);
}

/** Everything it does, in two rows. */
const DOES: Do[] = [
  { doing: GOING, at: 1.6, speed: 1.4 },
  { doing: GOING, at: 1.63, speed: 3.4 },
  { doing: GOING, at: 1.5, speed: 8 },
  { doing: GOING, at: 1.57, speed: 8 },
  { doing: GOING, at: 1.6, speed: 2, turns: 3.4 },
  { doing: LOOK, at: 1.4, look: { x: 2, y: 1.6, z: 1.2 } },
  { doing: SIT, at: 1.6, look: AT_YOU },
  { doing: LIE, at: 2, look: AT_YOU },
  { doing: SLEEP, at: 4 },
  { doing: GOING, at: 0.5, leap: 0.3 },
  { doing: SCRATCH, at: 1.9 },
  { doing: ROLL, at: 2.6 },
  { doing: STRETCH, at: 1.7 },
  { doing: BEG, at: 1.8, look: AT_YOU },
  { doing: SNIFF, at: 0.9 },
  { doing: DIG, at: 1.7 },
  { doing: POINTS, at: 1.5, look: { x: 0, y: 0.4, z: -4 } },
  { doing: MOPES, at: 6 },
  { doing: GLADLY, at: 0.8, look: AT_YOU },
  { doing: GREET, at: 2.6, look: { x: 0, y: 0.4, z: -0.8 } },
  { doing: SHAKES, at: 0.62, damp: 1 },
  { doing: GOING, at: 0.5, leap: 0.8 },
];

function acts(kind: number, coat = 0, detail = 0) {
  boxes.begin();
  stairs = 0;
  const half = Math.ceil(DOES.length / 2);
  DOES.forEach((what, i) => {
    const row = i < half ? 0 : 1;
    one({ kind, coat, n: i, detail }, what, ((half - 1) / 2 - (row ? i - half : i)) * 1.3, row ? -1.7 : 0, 1.05);
  });
  look([0, 3, -8.4], [0, 0.25, -0.8], 42, 8);
}

/** One stride at each pace, from left to right, seen from the side, and then up a flight of steps. */
function gaits(kind: number, speed: number, turns = 0, up = 0) {
  boxes.begin();
  stairs = up;
  for (let i = 0; i < 8; i++)
    one({ kind, coat: 0, n: 1 }, { doing: GOING, at: 1.2 + i * 0.07, speed, turns }, (3.5 - i) * 1.5, 0, Math.PI / 2);
  look([0, up ? 2.5 : 1.4, up ? -8 : -7.4], [0, up ? 1.4 : 0.35, 0], 46, 8);
  stairs = 0;
}

/** All of them together, to scale, with somebody to measure them by. */
function parade() {
  boxes.begin();
  stairs = 0;
  KINDS.forEach((_, i) => {
    one({ kind: i, coat: 1, n: i }, { doing: GOING, at: 1.5 + i * 0.11, speed: 1.1 }, (3.5 - i) * 1.25, 0, 0.95);
    one({ kind: i, coat: KINDS[i].coats - 1, n: i }, { doing: SIT, at: 2, look: AT_YOU }, (3.5 - i) * 1.25, 1.7, 0.5);
  });
  man(-5.6, 0.8, Math.PI * 0.9);
  look([0, 2.3, -7.6], [0, 0.45, 0.6], 46, 9);
}

/** Their faces, near to: from straight ahead, and from a little to the side. */
function faces(coat: number) {
  boxes.begin();
  stairs = 0;
  KINDS.forEach((k, i) => {
    const c = Math.min(coat, k.coats - 1);
    const x = (3.5 - i) * 0.62;
    one({ kind: i, coat: c, n: 2 + i }, { doing: LOOK, at: 1.2 }, x, 0, 0);
    one({ kind: i, coat: c, n: 2 + i }, { doing: SIT, at: 2 }, x, 1.9, 0.7);
  });
  look([0, 1.15, -3.1], [0, 0.42, 0.6], 40, 4);
}

/** The scenes they wait in, `was` before anybody has come and after. */
function scenes(which: readonly number[], done: number) {
  boxes.begin();
  stairs = 0;
  which.forEach((kind, i) => {
    const x = ((which.length - 1) / 2 - i) * 6;
    boxes.rig
      .reset()
      .move(x, 0, 0)
      .ry(0.35 + Math.PI);
    set(boxes.rig, kind, 7 + kind, done, 0, 12.3);
  });
  man(which.length * 3 + 0.4, 0.5, Math.PI);
  look([0, 3.4, -11], [0, 0.8, 0], 46, 13);
}

/** How many boxes each takes, near by, a way off and far away. */
const counts = () =>
  KINDS.map((k, i) => {
    boxes.begin();
    stairs = 0;
    return [
      k.name,
      ...[0, 1, 2].map(f => one({ kind: i, coat: 0, n: 1, detail: f }, { doing: GOING, at: 1, speed: 1.2 }, 0, 0, 0)),
    ].join(' ');
  });
declare global {
  interface Window {
    pals?: {
      coats: typeof coats;
      acts: typeof acts;
      gaits: typeof gaits;
      parade: typeof parade;
      scenes: typeof scenes;
      faces: typeof faces;
      counts: typeof counts;
    };
  }
}

window.pals = { coats, acts, gaits, parade, scenes, faces, counts };
