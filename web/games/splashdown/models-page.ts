// A bare page that draws the models for scripts/splashdown-models.ts, lit much as on the field.
import { AmbientLight, BoxGeometry, Color, DirectionalLight, HemisphereLight, Mesh, MeshLambertMaterial, PCFSoftShadowMap, PerspectiveCamera, Scene, WebGLRenderer } from 'three';
import { Boxes } from '../../kit/three/boxes.ts';
import { BACK, FEET, POSE, fighter } from '../paintball/models.ts';
import { COLORS } from '../../shared/protocol.ts';
import { kit } from '../../shared/client/tutorial.ts';
import { STANDS } from './flight.ts';
import { canopy, heap, hung, lying } from './chute.ts';
import { find, plane, smock } from './models.ts';
import { crate, smoke } from './drops/models.ts';
import { flames, grapnel, wornHook, wornJets, wornKey } from './gadgets/models.ts';
import { worn, wornFin } from './sea/models.ts';
import { FLEET, fleetCounts } from './fleet/shots.ts';
import { defaults } from './rules.ts';
import { tutorial } from './tutorial.ts';
import { KINDS } from './gear.ts';
import type { Shape } from './chute.ts';
import { indexWorld } from '../paintball/world.ts';
import { shots as wardrobe } from './wardrobe/page.ts';

type Shot = { eye: [number, number, number]; to: [number, number, number]; fov?: number; size?: number; ground?: number; grass?: boolean; draw: (b: Boxes) => void };
const crowd = (b: Boxes) => STANDS.forEach(([x, z, yaw], i) => { b.rig.reset().move(x, 0, z).ry(yaw); fighter(b.rig, { ...POSE, c: COLORS[i % COLORS.length], team: -1, outfit: i % 3 }); });
const ride = (down: number, full = true) => (b: Boxes) => { plane(b.rig.reset(), 1.3, down); if (full) crowd(b); };
/** Someone under a canopy, their chest at `x`, `y`, `z`. */
const jumper = (b: Boxes, i: number, x: number, y: number, z: number, a: Partial<Shape>) => {
  const s = { open: 1, head: 0, nose: -0.2, bank: 0, left: 0, right: 0, ...a };
  canopy(hung(b.rig, x, y, z, s), s, COLORS[i], 1);
  const hand = (e: -1 | 1, p: number) => [e * 0.36, 1.12 - 0.72 * p, -0.12] as const;
  fighter(hung(b.rig, x, y, z, s).move(0, -1.25, 0), { ...POSE, c: COLORS[i], outfit: i % 3, team: -1, air: true, hands: [hand(-1, s.left), hand(1, s.right)] });
};
const FLAT = indexWorld({ name: '', w: 64, d: 64, terrain: { h: new Float32Array(64 * 64) }, boxes: [], ladders: [], water: [], lamps: [], flags: [], palette: { azimuth: 0, elevation: 45 } } as never);
/** Eight of them in a row. */
const loot = (gap: number, from = 0) => (b: Boxes) => KINDS.slice(from, from + 8).forEach((k, i) => find(b.rig.reset().move((3.5 - i) * gap, 0, 0), k, k === 'smock' ? 0.35 : 2.2 + i * 0.35));
/** What is worn or carried, on whoever has it. */
const wearing = (b: Boxes, yaw: number) => [0, 1, 2, 3, 4].forEach(i => {
  const r = b.rig, on = (f: () => void) => { r.m.set(BACK); f(); };
  fighter(r.reset().move((2 - i) * 1.7, i === 1 ? 0.5 : 0, 0).ry(yaw + 0.35), { ...POSE, c: COLORS[i], outfit: i % 3, team: -1, air: i === 1 });
  if (i === 0 || i === 2) { on(() => worn(r)); for (const f of FEET) { r.m.set(f); wornFin(r); } }
  if (i === 1 || i === 2) on(() => wornJets(r, i === 2));
  if (i === 1) on(() => flames(r, false, 1, 1));
  if (i === 3) { on(() => wornHook(r, false)); grapnel(r.reset().move(-1.7 - 0.85, 2.1, 0).ry(1)); }
  if (i === 4) on(() => wornKey(r, 0));
});
/** Everything there is a picture of. */
const SHOTS: Record<string, Shot> = {
  ...FLEET,
  plane: { eye: [27, 9, -31], to: [0, 2, 3], fov: 52, size: 40, ground: -60, draw: ride(0) },
  behind: { eye: [16, 6, 42], to: [0, 2, 6], fov: 48, size: 40, ground: -60, draw: ride(1) },
  below: { eye: [30, -44, -34], to: [0, 0, 3], fov: 42, size: 40, ground: -60, draw: ride(1) },
  // From the back row: the ramp shut, on its way and down, and the freight behind them.
  shut: { eye: [0.4, 1.65, -5], to: [-0.2, 1.4, 6], fov: 74, size: 24, ground: -230, draw: ride(0) },
  lowering: { eye: [0.4, 1.65, 3], to: [-0.2, 1.4, 12], fov: 74, size: 24, ground: -230, draw: ride(0.5, false) },
  hold: { eye: [0.4, 1.65, -5], to: [-0.2, 1.4, 6], fov: 74, size: 24, ground: -230, draw: ride(1) },
  lip: { eye: [0.4, 1.65, 11], to: [0, -4, 22], fov: 74, size: 24, ground: -230, draw: ride(1) },
  freight: { eye: [0.4, 1.65, 5], to: [0, 1.2, -9], fov: 74, size: 24, ground: -230, draw: ride(1, false) },
  under: { eye: [0, 5.2, 10.5], to: [0, 4, 0], fov: 74, size: 40, ground: -100, draw: b => jumper(b, 0, 0, 1.25, 0, {}) },
  canopies: { eye: [6, 7, -15], to: [0, 5, 0], fov: 60, size: 40, ground: -60, draw: b => { jumper(b, 0, -6, 2, 0, { bank: 0.8, right: 1, head: -0.4 }); jumper(b, 1, 4, 3, 5, { left: 1, right: 1, nose: 0 }); jumper(b, 3, 12, 1, 12, { open: 0.35, nose: -0.3 }); } },
  heap: { eye: [4, 3.4, 5], to: [0, 0.3, -3.5], fov: 55, size: 10, ground: 0, draw: b => { const q = heap(FLAT, { by: 1, p: [0, 0, 0], yaw: 0 }, null); lying(b.rig, q, COLORS[0], 99); fighter(b.rig.reset().move(1.2, 0, 0.6), { ...POSE, c: COLORS[0], team: -1 }); } },
  settling: { eye: [9, 5, 9], to: [0, 2.5, -2], fov: 60, size: 14, ground: 0, draw: b => { for (const [i, t] of [0.5, 1, 1.5].entries()) lying(b.rig, heap(FLAT, { by: i + 1, p: [(i - 1) * 9, 0, 0], yaw: 0 }, null), COLORS[i], t); } },
  loot: { eye: [0, 2.6, -11], to: [0, 0.9, 0], fov: 46, size: 8, ground: 0, draw: loot(1.75) },
  gear: { eye: [0, 2.6, -11], to: [0, 0.9, 0], fov: 46, size: 8, ground: 0, draw: loot(1.75, 8) },
  gadgets: { eye: [0, 2.4, -8.4], to: [0, 1, 0], fov: 46, size: 7, ground: 0, draw: b => KINDS.slice(16).forEach((k, i) => find(b.rig.reset().move((2 - i) * 1.75, 0, 0), k, 2 + i * 0.4)) },
  // From behind and from in front: a tank and fins, a jetpack, both, a hook, and a key.
  wearing: { eye: [0, 2.2, -8.6], to: [0, 1, 0], fov: 50, size: 7, ground: 0, draw: b => wearing(b, 0) },
  'wearing-behind': { eye: [0, 2.2, -8.6], to: [0, 1, 0], fov: 50, size: 7, ground: 0, draw: b => wearing(b, Math.PI) },
  'loot-25m': { eye: [0, 1.65, -25], to: [0, 0.8, 0], fov: 40, size: 14, ground: 0, grass: true, draw: loot(3, 8) },
  crate: { eye: [7, 5, -11], to: [0, 3.6, 0], fov: 60, size: 14, ground: 0, draw: b => { const a = { open: 1, head: 0.4, nose: 0, bank: 0.1, left: 0, right: 0 }; canopy(hung(b.rig, -4, 3.6, 0, a).scale(1.5), a, '#ff8a1f', 1); crate(hung(b.rig, -4, 3.6, 0, a).move(0, -1.6, 0), false); crate(b.rig.reset().move(3, 0, 0), true); (['goldRifle', 'smock', 'paint', 'boots'] as const).forEach((k, i) => find(b.rig.reset().move(3 + [1.5, 0, -1.5, 0][i], 0, [0, 1.5, 0, -1.5][i]), k, 1)); } },
  smoke: { eye: [10, 2, -75], to: [6, 22, 0], fov: 50, size: 60, ground: 0, draw: b => { smoke(b.rig.reset(), 3); crate(b.rig.reset(), true); } },
  smock: { eye: [1.1, 1.8, -5.4], to: [0, 0.95, 0], fov: 38, size: 5, ground: 0, draw: b => [[-1.95, 0.3, 0], [-0.65, 0.1, 1], [0.65, -0.1, 2], [1.95, 2.6, 1]].forEach(([x, yaw, outfit], i) => { b.rig.reset().move(x, 0, 0).ry(yaw); fighter(b.rig, { ...POSE, outfit, c: COLORS[i], team: i & 1 }); smock(b.rig.reset().move(x, 0, 0).ry(yaw)); }) },
  ...wardrobe(FLAT),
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
  return { ...fleetCounts(boxes), plane: of(() => plane(boxes.rig, 1, 1)), canopy: of(() => canopy(boxes.rig, { open: 1, head: 0, nose: 0, bank: 0, left: 0, right: 0 }, COLORS[0], 1)), worn: of(() => smock(boxes.rig)), ...Object.fromEntries(KINDS.map(k => [k, of(() => find(boxes.rig, k, 1))])) };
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
