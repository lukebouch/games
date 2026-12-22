// A bare page that draws the models for scripts/splashdown-models.ts, lit much as on the field.
import { AmbientLight, BoxGeometry, Color, DirectionalLight, HemisphereLight, Mesh, MeshLambertMaterial, PCFSoftShadowMap, PerspectiveCamera, Scene, WebGLRenderer } from 'three';
import { Boxes } from '../../kit/three/boxes.ts';
import { POSE, fighter } from '../paintball/models.ts';
import { COLORS } from '../../shared/protocol.ts';
import { kit } from '../../shared/client/tutorial.ts';
import { STANDS } from './flight.ts';
import { balloon, find, smock } from './models.ts';
import { defaults } from './rules.ts';
import { tutorial } from './tutorial.ts';
import type { Kind } from './gear.ts';

const KINDS: Kind[] = ['rifle', 'sniper', 'machine', 'rpg', 'grenades', 'smock', 'sentry'];
type Shot = { eye: [number, number, number]; to: [number, number, number]; fov?: number; size?: number; ground?: number; grass?: boolean; draw: (b: Boxes) => void };
const crowd = (b: Boxes) => STANDS.forEach(([x, z, yaw], i) => { b.rig.reset().move(x, 0, z).ry(yaw); fighter(b.rig, { ...POSE, c: COLORS[i % COLORS.length], team: -1, outfit: i % 3, wings: true }); });
const ride = (burn: number, full = true) => (b: Boxes) => { balloon(b.rig.reset(), 1.3, burn); if (full) crowd(b); };
const loot = (gap: number) => (b: Boxes) => KINDS.forEach((k, i) => find(b.rig.reset().move((3 - i) * gap, 0, 0), k, i === 5 ? 0.35 : 2.2 + i * 0.35));
/** Everything there is a picture of. */
const SHOTS: Record<string, Shot> = {
  balloon: { eye: [30, 7, -37], to: [0, 16, 0], fov: 44, size: 40, ground: -60, draw: ride(0.7) },
  far: { eye: [170, -90, -230], to: [0, 14, 0], fov: 60, size: 40, ground: -105, draw: ride(1) },
  below: { eye: [24, -38, -28], to: [0, 12, 0], fov: 38, size: 40, ground: -60, draw: ride(1) },
  basket: { eye: [8.5, 4.2, -11], to: [0, 1.7, 0], fov: 45, size: 14, ground: -105, draw: ride(1) },
  inside: { eye: [0.4, 1.75, 4.2], to: [-0.4, 2.1, -5], fov: 80, size: 14, ground: -105, draw: ride(1) },
  // As whoever stands first sees it: straight out, then up.
  out: { eye: [2.5, 1.65, -0.55], to: [12, 1.9, -5], fov: 75, size: 14, ground: -105, draw: ride(1, false) },
  up: { eye: [1.8, 1.65, 3.5], to: [-0.4, 6.2, -1.2], fov: 80, size: 40, ground: -105, draw: ride(1, false) },
  loot: { eye: [0, 2.4, -9], to: [0, 0.8, 0], fov: 46, size: 8, ground: 0, draw: loot(1.75) },
  'loot-25m': { eye: [0, 1.65, -25], to: [0, 0.8, 0], fov: 40, size: 14, ground: 0, grass: true, draw: loot(3) },
  smock: { eye: [1.1, 1.8, -5.4], to: [0, 0.95, 0], fov: 38, size: 5, ground: 0, draw: b => [[-1.95, 0.3, 0], [-0.65, 0.1, 1], [0.65, -0.1, 2], [1.95, 2.6, 1]].forEach(([x, yaw, outfit], i) => { b.rig.reset().move(x, 0, 0).ry(yaw); fighter(b.rig, { ...POSE, outfit, c: COLORS[i], team: i & 1, wings: i === 3 }); smock(b.rig.reset().move(x, 0, 0).ry(yaw)); }) },
  glide: { eye: [4, 5.4, -6], to: [0.2, 5.2, 4], fov: 62, size: 40, ground: -60, draw: b => {
    b.rig.reset().move(-4, 9, 34); balloon(b.rig, 1, 1);
    [[0, 4, 0, 0.35], [4.6, 2.3, 4, 0.2], [-4.4, 5.8, 7, 0.55]].forEach(([x, y, z, yaw], i) => { b.rig.reset().move(x, y, z).ry(yaw).rx(-0.95); fighter(b.rig, { ...POSE, c: COLORS[i + 1], outfit: i, team: -1, air: true, wings: true, pitch: 0.7 }); });
  } },
};
const W = innerWidth, H = innerHeight, gl = new WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }), scene = new Scene(), sun = new DirectionalLight('#fff3da', 2.6), boxes = new Boxes(5000, new MeshLambertMaterial());
gl.setSize(W, H); gl.shadowMap.enabled = true; gl.shadowMap.type = PCFSoftShadowMap; document.body.append(gl.domElement);
scene.background = new Color('#7fd0f2'); boxes.mesh.castShadow = boxes.mesh.receiveShadow = true;
const land = new Mesh(new BoxGeometry(400, 1, 400), new MeshLambertMaterial({ color: '#78bd4e' })); land.receiveShadow = true;
const sea = new Mesh(new BoxGeometry(9000, 1, 9000), new MeshLambertMaterial({ color: '#3aa3dc' }));
sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03;
scene.add(boxes.mesh, land, sea, sun, sun.target, new HemisphereLight('#cfeaff', '#8fae6a', 1.5), new AmbientLight('#fff', 0.35));

function show(name: string) {
  const s = SHOTS[name], cam = new PerspectiveCamera(s.fov ?? 45, W / H, 0.1, 6000), k = s.size ?? 20, c = sun.shadow.camera;
  cam.position.set(...s.eye); cam.lookAt(...s.to);
  sun.target.position.set(0, k > 20 ? 14 : 0, 0); sun.position.set(k, k * 1.7, -k * 1.2);
  c.left = c.bottom = -k; c.right = c.top = k; c.near = 0.1; c.far = k * 5; c.updateProjectionMatrix();
  land.position.y = (s.ground ?? 0) - 0.5; sea.position.y = land.position.y - 0.6;
  boxes.begin(); s.draw(boxes);
  if (s.grass) for (let i = 0; i < 900; i++) { const x = Math.sin(i * 12.9898) * 9, z = Math.cos(i * 78.233) * 12 - 9; boxes.rig.reset().up(0.05, 0.28, 0.05, i & 1 ? '#5da23c' : '#8fd05f', x, 0, z); }
  boxes.end(); gl.render(scene, cam);
}
/** How many boxes each model takes. */
function counts() {
  const of = (draw: () => void) => { boxes.begin(); boxes.rig.reset(); draw(); return boxes.count; };
  return { balloon: of(() => balloon(boxes.rig, 1, 1)), worn: of(() => smock(boxes.rig)), ...Object.fromEntries(KINDS.map(k => [k, of(() => find(boxes.rig, k, 1))])) };
}
/** One of how to play's pictures, by itself over everything, at a moment or at its still one. */
function card(n: number, at?: number, party = 0) {
  const { picture } = tutorial({ ...defaults(), party }).chapters[0].steps[n], cv = document.createElement('canvas'), g = cv.getContext('2d')!;
  cv.width = W; cv.height = W * 9 / 16; cv.style.cssText = 'position:fixed;inset:0'; document.body.append(cv);
  g.scale(W / picture.view[2], W / picture.view[2]);
  picture.draw(kit(g, picture.view), at ?? picture.still);
}
declare global { interface Window { models?: { names: string[]; show: typeof show; counts: typeof counts; card: typeof card } } }
window.models = { names: Object.keys(SHOTS), show, counts, card };
