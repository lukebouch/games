// A bare page that draws every pal for scripts/splashdown-pals.ts, in each of its coats, at everything it does, going along and over steps, side by side and to scale, to be judged. Lit much as on the island, in the inks of whichever day the address asks for.
import { AmbientLight, BoxGeometry, BufferAttribute, Color, DirectionalLight, HemisphereLight, Mesh, MeshLambertMaterial, PCFSoftShadowMap, PerspectiveCamera, Scene, WebGLRenderer } from 'three';
import { booth, face, figures } from '../poster/booth.ts';
import { sheetsOf } from '../poster/today.ts';
import { lit } from '../../../engine/shading.ts';
import { COLORS } from '../../../shared/protocol.ts';
import { POSE } from '../screen/models.ts';
import { fighter } from '../poster/body.ts';
import { BEG, DIG, GREET, KINDS, LIE, LOOK, ROLL, SCRATCH, SIT, SLEEP, SNIFF, STRETCH, lookOf } from './kinds.ts';
import { GLADLY, GOING, MOPES, POINTS, SHAKES, newPal, put, type Pal } from './go.ts';
import { drawPal, newDrawn, settlePal, type Drawn } from './drawn.ts';
import type { About } from './moves.ts';
import { EDGE } from '../wildlife/bones.ts';
import { scene as set } from './scenes.ts';

const DAY = +(new URLSearchParams(location.search).get('day') ?? 3);
booth(DAY);
const W = innerWidth, H = innerHeight, gl = new WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }), stage = new Scene(), sun = new DirectionalLight('#fff3da', 2.6), boxes = figures(16000), cam = new PerspectiveCamera();
gl.setSize(W, H); gl.shadowMap.enabled = true; gl.shadowMap.type = PCFSoftShadowMap; document.body.append(gl.domElement);
stage.background = new Color(sheetsOf(DAY).from.sky[1]); boxes.mesh.castShadow = boxes.mesh.receiveShadow = true;
const land = new Mesh(new BoxGeometry(900, 1, 900), new MeshLambertMaterial({ color: sheetsOf(DAY).from.snow ? '#fffaf0' : '#b9bf58' })); lit(land.material as MeshLambertMaterial); land.geometry.setAttribute('light', new BufferAttribute(new Float32Array(24 * 4).fill(1), 4)); land.receiveShadow = true; land.position.y = -0.5;
sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.02;
stage.add(boxes.mesh, land, sun, sun.target, new HemisphereLight('#cfeaff', '#8fae6a', 1.5), new AmbientLight('#fff', 0.35));

/** Flat, or steps going up to the north, a fifth of a metre each. */
let stairs = 0;
const floor = (_: number, z: number) => stairs ? Math.max(0, Math.ceil(-z / 0.32) * stairs) : 0;
const about: About = { t: 0, look: null, joy: 1, floor, far: false };
type Do = { d: number; at: number; v?: number; turns?: number; look?: { x: number; y: number; z: number }; damp?: number; leap?: number };
/** Plays one through whatever that is, up to `at` seconds, and leaves it as it is then. */
function play(kind: number, coat: number, q: Do, n: number): [Pal, Drawn] {
  const p = newPal(KINDS[kind], n), d = newDrawn(), { long } = p.kind;
  put(p, 0, 0, 0, 0); p.act = [2, 0]; p.doing = q.d; p.damp = q.damp ?? 0;
  for (let s = 0; s < q.at; s += 1 / 60) {
    p.since = q.v ? 0 : s; p.v = q.v ?? 0; p.still = q.v ? 0 : s; about.t = 20 + n * 3.1 + s; about.look = q.look ?? null;
    if (q.v) { p.yaw += (q.turns ?? 0) / 60; p.x -= Math.sin(p.yaw) * p.v / 60; p.z -= Math.cos(p.yaw) * p.v / 60; const dx = p.hx - p.x, dz = p.hz - p.z, l = Math.hypot(dx, dz); p.hx = p.x + dx / l * long; p.hz = p.z + dz / l * long; p.y = floor(p.x, p.z); p.hy = floor(p.hx, p.hz); }
    if (q.leap !== undefined) { p.leap = { t: 0.5 * q.leap, long: 0.5, up: 0.3, x: 0, y: 0, z: 0, tx: 0, ty: 0, tz: -2, to: 0 }; p.y = p.hy = 4 * 0.4 * q.leap * (1 - q.leap); p.v = 4; }
    settlePal(d, p, about, 1 / 60, lookOf(kind, coat, n % 6, 0));
  }
  return [p, d];
}
function one(kind: number, coat: number, q: Do, n: number, x: number, z: number, yaw: number, detail = 0) {
  const [p, d] = play(kind, coat, q, n), from = boxes.count;
  boxes.rig.reset().move(x, 0, z).ry(yaw - (q.v ? p.yaw : 0));
  if (stairs) { boxes.rig.move(0, 0, 0); for (let i = Math.floor(-p.z / 0.32) - 4; i < Math.floor(-p.z / 0.32) + 5; i++) if (i > 0) boxes.rig.up(0.7, i * stairs, 0.32, i & 1 ? '#c9b392' : '#d8c4a2', 0, 0, -i * 0.32 + 0.16 - p.z); }
  boxes.rig.move(0, p.y, 0);
  drawPal(boxes.rig, d, p, about, lookOf(kind, coat, n % 6, 0), detail, about.t, null, null);
  return boxes.count - from;
}
function look(eye: readonly number[], to: readonly number[], fov: number, size: number) {
  const c = sun.shadow.camera;
  cam.fov = fov; cam.aspect = W / H; cam.near = 0.05; cam.far = 2000; cam.updateProjectionMatrix();
  cam.position.set(eye[0], eye[1], eye[2]); cam.lookAt(to[0], to[1], to[2]);
  sun.target.position.set(to[0], 0, to[2]); sun.position.set(to[0] + size, size * 1.7, to[2] - size * 1.1);
  c.left = c.bottom = -size * 1.5; c.right = c.top = size * 1.5; c.near = 0.1; c.far = size * 6; c.updateProjectionMatrix();
  face(stage, cam.position, sun); boxes.end(); gl.render(stage, cam);
}
const man = (x: number, z: number, yaw: number) => { boxes.rig.reset().move(x, 0, z).ry(yaw); fighter(boxes.rig, { ...POSE, c: COLORS[0], team: -1 }); };
const AT_YOU = { x: 1.2, y: 1.6, z: -2 };
/** Every coat of one, standing and looking at you, and sitting or lying behind. */
function coats(kind: number) {
  boxes.begin(); stairs = 0; const n = KINDS[kind].coats;
  for (let i = 0; i < n; i++) { const x = ((n - 1) / 2 - i) * 1.15; one(kind, i, { d: LOOK, at: 1.2, look: AT_YOU }, i, x, 0, 0.7); one(kind, i, { d: i & 1 ? LIE : SIT, at: 2, look: { x: 0, y: 1.4, z: -2 } }, i, x + 0.3, -1.5 + 2.9, 0.4); }
  look([0, 1.9, -5.2], [0, 0.35, 0.3], 44 * Math.max(0.6, n / 7.4), 6);
}
/** Everything it does, in two rows. */
const DOES: Do[] = [
  { d: GOING, at: 1.6, v: 1.4 }, { d: GOING, at: 1.63, v: 3.4 }, { d: GOING, at: 1.5, v: 8 }, { d: GOING, at: 1.57, v: 8 }, { d: GOING, at: 1.6, v: 2, turns: 3.4 }, { d: LOOK, at: 1.4, look: { x: 2, y: 1.6, z: 1.2 } }, { d: SIT, at: 1.6, look: AT_YOU }, { d: LIE, at: 2, look: AT_YOU }, { d: SLEEP, at: 4 }, { d: GOING, at: 0.5, leap: 0.3 },
  { d: SCRATCH, at: 1.9 }, { d: ROLL, at: 2.6 }, { d: STRETCH, at: 1.7 }, { d: BEG, at: 1.8, look: AT_YOU }, { d: SNIFF, at: 0.9 }, { d: DIG, at: 1.7 }, { d: POINTS, at: 1.5, look: { x: 0, y: 0.4, z: -4 } }, { d: MOPES, at: 6 }, { d: GLADLY, at: 0.8, look: AT_YOU }, { d: GREET, at: 2.6, look: { x: 0, y: 0.4, z: -0.8 } }, { d: SHAKES, at: 0.62, damp: 1 }, { d: GOING, at: 0.5, leap: 0.8 },
];
function acts(kind: number, coat = 0, detail = 0) {
  boxes.begin(); stairs = 0; const half = Math.ceil(DOES.length / 2);
  DOES.forEach((q, i) => { const row = i < half ? 0 : 1; one(kind, coat, q, i, ((half - 1) / 2 - (row ? i - half : i)) * 1.3, row ? -1.7 : 0, 1.05, detail); });
  look([0, 3, -8.4], [0, 0.25, -0.8], 42, 8);
}
/** One stride at each pace, from left to right, seen from the side, and then up a flight of steps. */
function gaits(kind: number, v: number, turns = 0, up = 0) {
  boxes.begin(); stairs = up;
  for (let i = 0; i < 8; i++) one(kind, 0, { d: GOING, at: 1.2 + i * 0.07, v, turns }, 1, (3.5 - i) * 1.5, 0, Math.PI / 2 * (up ? 1 : 1));
  look([0, up ? 2.5 : 1.4, up ? -8 : -7.4], [0, up ? 1.4 : 0.35, 0], 46, 8); stairs = 0;
}
/** All of them together, to scale, with somebody to measure them by. */
function parade() {
  boxes.begin(); stairs = 0;
  KINDS.forEach((_, i) => { one(i, 1, { d: GOING, at: 1.5 + i * 0.11, v: 1.1 }, i, (3.5 - i) * 1.25, 0, 0.95); one(i, KINDS[i].coats - 1, { d: SIT, at: 2, look: AT_YOU }, i, (3.5 - i) * 1.25, 1.7, 0.5); });
  man(-5.6, 0.8, Math.PI * 0.9); look([0, 2.3, -7.6], [0, 0.45, 0.6], 46, 9);
}
/** Their faces, near to: from straight ahead, and from a little to the side. */
function faces(coat: number) {
  boxes.begin(); stairs = 0;
  KINDS.forEach((k, i) => { const c = Math.min(coat, k.coats - 1), x = (3.5 - i) * 0.62; one(i, c, { d: LOOK, at: 1.2 }, 2 + i, x, 0, 0); one(i, c, { d: SIT, at: 2 }, 2 + i, x, 1.9, 0.7); });
  look([0, 1.15, -3.1], [0, 0.42, 0.6], 40, 4);
}
/** The scenes they wait in, `was` before anybody has come and after. */
function scenes(which: readonly number[], done: number) {
  boxes.begin(); stairs = 0;
  which.forEach((kind, i) => { const x = ((which.length - 1) / 2 - i) * 6; boxes.rig.reset().move(x, 0, 0).ry(0.35 + Math.PI); set(boxes.rig, kind, 7 + kind, done, 0, 12.3); if (!done) { const at = newDrawn(), [p] = play(kind, 0, { d: SIT, at: 0.1 }, kind); void at; void p; } });
  man(which.length * 3 + 0.4, 0.5, Math.PI); look([0, 3.4, -11], [0, 0.8, 0], 46, 13);
}
/** How many boxes each takes, near by, a way off and far away. */
const counts = () => KINDS.map((k, i) => { boxes.begin(); stairs = 0; return [k.name, ...[0, 1, 2].map(f => one(i, 0, { d: GOING, at: 1, v: 1.2 }, 1, 0, 0, 0, f))].join(' '); });
declare global { interface Window { pals?: { coats: typeof coats; acts: typeof acts; gaits: typeof gaits; parade: typeof parade; scenes: typeof scenes; faces: typeof faces; counts: typeof counts } } }
/** Twice over, as how finely each is drawn goes by where it was last looked at from. */
const twice = <A extends unknown[], T>(draw: (...a: A) => T) => (...a: A) => { draw(...a); return draw(...a); };
boxes.edge = EDGE;
window.pals = { coats: twice(coats), acts: twice(acts), gaits: twice(gaits), parade: twice(parade), scenes: twice(scenes), faces: twice(faces), counts };
