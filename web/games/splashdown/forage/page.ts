// A bare page that draws every plant for scripts/splashdown-forage.ts, unripe, ripe and picked, to scale beside
// somebody, to be judged. Lit much as on the island.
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
import { POSE, fighter } from '../screen/models.ts';
import { GREEN, PICKED, RIPE, plant, type State } from './models.ts';
import { PLANTS } from './plants.ts';

const W = innerWidth;
const H = innerHeight;
const gl = new WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
const scene = new Scene();
const sun = new DirectionalLight('#fff3da', 2.6);
const paint = new MeshLambertMaterial();
const boxes = new Boxes(9000, paint);
const cam = new PerspectiveCamera(32, 1, 0.1, 300);
// What shines in the game shines here.
paint.onBeforeCompile = m => {
  m.vertexShader = m.vertexShader
    .replace('#include <common>', '#include <common>\nattribute vec4 light; varying float vShine;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvShine = light.x;');
  m.fragmentShader = m.fragmentShader
    .replace('#include <common>', '#include <common>\nvarying float vShine;')
    .replace(
      '#include <emissivemap_fragment>',
      '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vColor.rgb * vShine;',
    );
};
gl.setSize(W, H);
gl.shadowMap.enabled = true;
gl.shadowMap.type = PCFSoftShadowMap;
document.body.append(gl.domElement);
scene.background = new Color('#8fd6f4');
boxes.mesh.castShadow = boxes.mesh.receiveShadow = true;
const ground = new MeshLambertMaterial({ color: '#8fcb57' });
const land = new Mesh(new BoxGeometry(200, 1, 200), ground);
land.receiveShadow = true;
land.position.y = -0.5;
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.bias = -0.0005;
sun.shadow.normalBias = 0.02;
sun.position.set(6, 12, 8);
{
  const c = sun.shadow.camera;
  c.left = c.bottom = -7;
  c.right = c.top = 7;
  c.far = 60;
  c.updateProjectionMatrix();
}
const sky = new HemisphereLight('#cfeaff', '#8fae6a', 1.5);
const fill = new AmbientLight('#fff', 0.35);
scene.add(boxes.mesh, land, sun, sun.target, sky, fill);

/** What each stands on. */
const ON: Record<string, string> = {
  desert: '#e2a86a',
  cave: '#6a7a5a',
  meadow: '#8fcb57',
  wood: '#628f48',
  trunk: '#628f48',
  seabed: '#cdbb8a',
  glade: '#74b54c',
  pines: '#8f6b45',
  snow: '#f4f8fc',
  pond: '#3aa3dc',
  hedge: '#84c050',
  dune: '#f0d9a0',
  nowhere: '#97b565',
};
const shine = (on: boolean) => {
  boxes.light = on ? [0.85, 0.85, 0.85, 0] : [0, 0, 0, 1];
};
type View = { when: number; far: boolean; close: boolean };
type Part = { x: number; y: number; w: number; h: number };
/**
 * Draws one kind into a part of the screen: unripe, ripe and picked from left to right, and a patch's worth of ripe
 * ones behind, `far` as they are from a way off.
 */
function one(kind: number, { x, y, w, h }: Part, { when, far, close }: View) {
  const p = PLANTS[kind];
  const white = when === 3;
  ground.color.set(white && p.haunt !== 'seabed' && p.haunt !== 'cave' && p.haunt !== 'pond' ? '#eef4fa' : ON[p.haunt]);
  boxes.begin();
  shine(false);
  const put = (px: number, pz: number, n: number, state: State, yaw = 0) =>
    plant(boxes.rig.reset().move(px, 0, pz).ry(yaw), kind, { n, state, far, when, white, shine });
  if (p.haunt === 'trunk')
    boxes.rig
      .reset()
      .up(1.2, 6, 1.2, '#6d4a34', -1.6, 0, -0.6)
      .up(1.2, 6, 1.2, '#6d4a34', 0, 0, -0.6)
      .up(1.2, 6, 1.2, '#6d4a34', 1.6, 0, -0.6);
  put(-1.6, 0, 1, GREEN, 0);
  put(0, 0, 16, RIPE, 0);
  put(1.6, 0, 3, PICKED, 0);
  if (!close) {
    if (p.haunt !== 'trunk') {
      for (let i = 0; i < 5; i++) put((i - 2) * 1.3, -2.2 - (i % 2) * 0.8, 4 + i, i === 1 ? GREEN : RIPE, i);
    }
    fighter(boxes.rig.reset().move(3.1, 0, -0.6).ry(2.6), { ...POSE, team: -1 });
  }
  boxes.end();
  const tall = Math.max(0.5, p.tall);
  const d = close ? 1.5 + tall * 1.6 : 7.4;
  cam.aspect = w / h;
  cam.updateProjectionMatrix();
  cam.position.set(d * 0.28, tall * 0.55 + d * 0.36, d);
  cam.lookAt(close ? 0 : 0.4, p.haunt === 'trunk' ? 1.4 : tall * 0.45, 0);
  gl.setViewport(x, y, w - 3, h - 3);
  gl.setScissor(x, y, w - 3, h - 3);
  gl.setScissorTest(true);
  gl.render(scene, cam);
}
function sheet(kinds: number[], across: number, when = 1, { far = false, close = false, night = false } = {}) {
  sun.intensity = night ? 0.25 : 2.6;
  sky.intensity = night ? 0.25 : 1.5;
  fill.intensity = night ? 0.06 : 0.35;
  scene.background = new Color(night ? '#16213c' : '#8fd6f4');
  const w = Math.floor(W / across);
  const rows = Math.ceil(kinds.length / across);
  const h = Math.floor(H / rows);
  const n: Record<string, number> = {};
  kinds.forEach((k, i) => {
    one(k, { x: (i % across) * w, y: H - (Math.floor(i / across) + 1) * h, w, h }, { when, far, close });
    boxes.begin();
    plant(boxes.rig.reset(), k, { n: 5, state: RIPE, far, when, white: false, shine });
    n[PLANTS[k].id] = boxes.count;
  });
  return n;
}
declare global {
  interface Window {
    forage?: { sheet: typeof sheet; names: string[] };
  }
}
window.forage = { sheet, names: PLANTS.map(p => p.id) };
