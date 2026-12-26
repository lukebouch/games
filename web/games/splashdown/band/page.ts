// A bare page that draws the band for scripts/splashdown-band-looks.ts, to be judged: every instrument as it was left
// and as it is played, and every way there is to sit. Lit much as on the island.
import { Boxes } from '../../../kit/three/boxes.ts';
import {
  Mesh,
  BoxGeometry,
  MeshLambertMaterial,
  AmbientLight,
  Color,
  DirectionalLight,
  HemisphereLight,
  PCFSoftShadowMap,
  PerspectiveCamera,
  Scene,
  WebGLRenderer,
} from 'three';
import { Kit } from '../../../engine/kit.ts';
import { POSE, fighter } from '../screen/models.ts';
import { pieceOf } from '../pieces/index.ts';
import { POSES, type PoseName } from './company.ts';
import { KINDS, type Kind } from './kinds.ts';
import { left, rocker, seesaw, stands, throne, type Drawn } from './models.ts';
import { OVER, held, newPosed, planted, playing, rest, rocked, sitting } from './poses.ts';

const W = innerWidth;
const H = innerHeight;
const gl = new WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
const scene = new Scene();
const sun = new DirectionalLight('#fff3da', 2.6);
const boxes = new Boxes(9000, new MeshLambertMaterial());
const cam = new PerspectiveCamera(34, 1, 0.1, 300);
const r = boxes.rig;
gl.setSize(W, H);
gl.shadowMap.enabled = true;
gl.shadowMap.type = PCFSoftShadowMap;
document.body.append(gl.domElement);
scene.background = new Color('#8fd6f4');
boxes.mesh.castShadow = boxes.mesh.receiveShadow = true;
const land = new Mesh(new BoxGeometry(200, 1, 200), new MeshLambertMaterial({ color: '#8fcb57' }));
land.receiveShadow = true;
land.position.y = -0.5;
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.bias = -0.0005;
sun.shadow.normalBias = 0.02;
sun.position.set(6, 12, -8);
{
  const c = sun.shadow.camera;
  c.left = c.bottom = -5;
  c.right = c.top = 5;
  c.far = 60;
  c.updateProjectionMatrix();
}
scene.add(
  boxes.mesh,
  land,
  sun,
  sun.target,
  new HemisphereLight('#cfeaff', '#8fae6a', 1.5),
  new AmbientLight('#fff', 0.35),
);

const p = newPosed();
const at = { x: 0, y: 0, z: 0 };
const COATS = ['#f0503c', '#2f7de0', '#ffcf3f', '#4fbf4a', '#8f5be8'];
/** Exactly as the arena stands them (paintThings). */
function body(n: number, x: number, y: number, z: number, yaw: number, wear?: () => void) {
  rest(p, at, x, y, z, yaw);
  const stand = () =>
    r
      .reset()
      .move(at.x, at.y + p.up, at.z)
      .ry(p.yaw)
      .rx(p.pitch)
      .rz(-p.roll)
      .move(0, -1.25, 0);
  fighter(stand(), { ...POSE, team: -1, c: COATS[n % 5], hands: p.hands, legs: p.legs, nod: p.nod, turn: p.turn });
  stand();
  wear?.();
}
/** The alphorn that is part of the island, as whoever plays it has it before them (places.ts deal). */
function own() {
  const k = new Kit({ name: OWN, w: 20, d: 20 });
  pieceOf('alphorn').build(k, {});
  r.reset()
    .ry(Math.PI / 2)
    .move(2.15, 0, 0);
  for (const b of k.boxes)
    r.push()
      .move((b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, (b.z0 + b.z1) / 2)
      .ry(b.ry ?? 0)
      .rx(b.rx ?? 0)
      .rz(b.rz ?? 0)
      .box(b.x1 - b.x0, b.y1 - b.y0, b.z1 - b.z0, b.c)
      .pop();
}
const OWN = 'own-alphorn';
/** An instrument left lying, or as somebody plays it. */
function instrument(what: string, kind: Kind, how: number, far: boolean) {
  const o: Drawn = {
    look: what === OWN ? -1 : how & 3,
    beat: [0, 4.02, 9.6, 14.3][how & 3],
    busy: [0, 1, 2, 1][how & 3],
    flash: (how & 3) === 3 ? 0.8 : 0,
    far,
  };
  r.reset();
  if (what === OWN) own();
  else stands(r, kind, o);
  if (!how) {
    if (what !== OWN) left(r, kind, o);
    return;
  }
  playing(p, kind, o, 1);
  planted(r.reset(), kind, o);
  body(how, 0, 0, 0, 0, () => held(r, kind, o, p));
}
const WOOD = '#b98352';
const block = (w: number, h: number, d: number, x = 0, z = 0) => r.reset().up(w, h, d, WOOD, x, 0, z);
/** Somebody in the `how`th way of sitting, at `t` seconds, whose hips are `high` up on what is drawn already. */
function sat(pose: PoseName, how: number, t: number, high: number) {
  sitting(p, pose, t, how, [0, 0, 0.9, -0.5][how] ?? 0);
  body(how, 0, high, 0, 0);
}
/** Each seat, and whoever is in it. */
const SEATS: Record<PoseName, (how: number, t: number, far: boolean) => void> = {
  seesaw(how, t, far) {
    const tilt = [0.22, 0.1, -0.22, 0][how & 3];
    seesaw(r.reset(), tilt, how, far);
    for (const s of how === 3 ? [-1] : [-1, 1]) {
      const down = (-s * tilt) / 0.22;
      sitting(p, 'seesaw', t, how, 0, -s * tilt, down);
      body(how + s + 1, 0, 0.62 + 0.07 - Math.sin(tilt) * -s * 1.55, s * 1.55 * Math.cos(tilt), s < 0 ? Math.PI : 0);
    }
  },
  rocker(how, t, far) {
    const tilt = [-0.12, 0, 0.12, 0.05][how & 3];
    const [ahead, up] = rocked(tilt, 0.46 + OVER);
    rocker(r.reset(), tilt, how, far);
    sitting(p, 'rocker', t, how, 0, tilt);
    body(how, 0, 0.46 + up, -ahead, 0);
  },
  throne(how, t, far) {
    throne(r.reset(), far);
    sitting(p, 'throne', t, how, 0);
    body(how, 0, 0.62, 0, 0);
  },
  swing(how, t) {
    const a = [-0.22, 0, 0.22, 0.1][how & 3];
    r.reset().move(0, 4.6, 0).rx(-a);
    for (const s of [-1, 1]) r.box(0.05, 4.1, 0.05, '#d9c08a', s * 0.35, -2.05, 0);
    r.box(1, 0.1, 0.4, WOOD, 0, -4.15, 0);
    sitting(p, 'swing', t, how, 0, -a);
    body(how, 0, 4.6 - 4.1 * Math.cos(a), 4.1 * Math.sin(a), 0);
  },
  lounge(how) {
    block(1.35, 0.48, 3.4, 0, -0.35);
    r.up(1.35, 0.5, 0.84, '#e0637c', 0, 0.48, 0.93);
    sitting(p, 'lounge', how * 9 + 1, 0, 0);
    body(how, 0, 0.48, 0, 0);
  },
  edge(how, t) {
    block(2.4, 1.1, 3, 0, 1.2);
    sat('edge', how, t, 1.1);
  },
  log(how, t) {
    r.reset();
    trunk(0.8);
    sat('log', how, t, 0.8);
  },
  table(how, t) {
    block(2.4, 0.5, 0.4);
    r.up(2.4, 0.14, 1.1, WOOD, 0, 0.86, -1.05);
    sat('table', how, t, 0.5);
  },
  bench: (how, t) => bench('bench', how, t),
  pew: (how, t) => bench('pew', how, t),
};
function bench(pose: PoseName, how: number, t: number) {
  block(2, 0.5, 0.6, 0, 0.06);
  r.up(2, 0.6, 0.14, '#8a5f3f', 0, 0.5, 0.29);
  sat(pose, how, t, 0.5);
}
/** What is drawn in each cell: an instrument left and played, or somebody sitting. */
function cell(what: string, how: number, far: boolean): void {
  const kind = what === OWN ? 'alphorn' : KINDS.find(k => k === what);
  if (kind) instrument(what, kind, how, far);
  else SEATS[what as PoseName](how, how * 1.7, far);
}
const trunk = (h: number) => {
  r.up(2.4, h, 0.6, '#6f4d35').up(2.4, h * 0.7, 0.85, '#7d5a3e', 0, h * 0.12, 0);
};
function sheet(what: string[], across: number, { turn = 0.5, near = 4.4, far = false, ways = 4 } = {}) {
  const cells = what.flatMap(w => Array.from({ length: ways }, (_, i) => [w, i] as const));
  const w = Math.floor(W / across);
  const h = Math.floor(H / Math.ceil(cells.length / across));
  const n: Record<string, number> = {};
  cells.forEach(([name, how], i) => {
    boxes.begin();
    cell(name, how, far);
    if (how < 2) n[`${name}${how ? ' played' : ''}`] = boxes.count;
    boxes.end();
    cam.aspect = w / h;
    cam.updateProjectionMatrix();
    const x = (i % across) * w;
    const y = H - (Math.floor(i / across) + 1) * h;
    const d = near * (name === 'alphorn' || name === OWN || name === 'organ' || name === 'seesaw' ? 1.35 : 1);
    cam.position.set(Math.sin(turn) * d, 1.5 + d * 0.16, -Math.cos(turn) * d);
    cam.lookAt(0, name === 'organ' ? 1 : 0.8, name === 'alphorn' || name === OWN ? -0.9 : -0.1);
    gl.setViewport(x, y, w - 3, h - 3);
    gl.setScissor(x, y, w - 3, h - 3);
    gl.setScissorTest(true);
    gl.render(scene, cam);
  });
  return n;
}
declare global {
  interface Window {
    band?: { sheet: typeof sheet; kinds: string[]; poses: string[] };
  }
}
window.band = { sheet, kinds: [...KINDS], poses: [...POSES] };
