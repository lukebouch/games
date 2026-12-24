// A bare page that draws the balloons for scripts/splashdown-balloons.ts, to be judged: every design from before and behind, with holes in it and by the light of its flame. Nothing in the game imports it.
import { AmbientLight, Color, DirectionalLight, HemisphereLight, PCFSoftShadowMap, PerspectiveCamera, Scene, WebGLRenderer } from 'three';
import { booth, face, figures, floor } from '../poster/booth.ts';
import { basket, burner, guest, tethers, toy } from './basket.ts';
import { Cloth } from './cloth.ts';
import { DESIGNS, GUESTS, fatOf } from './designs.ts';
import { CLOTHS } from './looks.ts';
import { MIDDLE } from './shape.ts';
import { cellAt } from './told.ts';

booth(+(new URLSearchParams(location.search).get('day') ?? 3));
const W = innerWidth, H = innerHeight, gl = new WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }), scene = new Scene(), sun = new DirectionalLight('#fff3da', 2.6), boxes = figures(6000), cam = new PerspectiveCamera(40, W / H, 0.1, 900), land = floor(600, '#b9bf58');
gl.setSize(W, H); gl.shadowMap.enabled = true; gl.shadowMap.type = PCFSoftShadowMap; document.body.append(gl.domElement);
scene.background = new Color('#dfe6c4'); boxes.mesh.castShadow = boxes.mesh.receiveShadow = true; sun.castShadow = true; sun.position.set(-40, 60, -50); sun.shadow.mapSize.set(2048, 2048); { const c = sun.shadow.camera; c.left = c.bottom = -40; c.right = c.top = 40; c.far = 220; c.updateProjectionMatrix(); }
scene.add(boxes.mesh, land, sun, sun.target, new HemisphereLight('#cfeaff', '#8fae6a', 1.5), new AmbientLight('#fff', 0.35));
const cloths = DESIGNS.map((d, i) => new Cloth(d, fatOf(i), scene));
/** One about its basket's floor. */
function one(i: number, x: number, y: number, z: number, yaw: number, lit: number, holes: number, far: boolean) {
  const c = cloths[i], bag = far ? c.far : c.near, at = () => boxes.rig.reset().move(x, y, z).ry(yaw);
  c.paint(Array.from({ length: holes }, (_, h) => [cellAt(h * 1.7 + 2.6, Math.sin(h * 2) * 0.6), h % 2]).flat(), () => '#26597c'); c.shine(lit); bag.at.makeRotationY(yaw).setPosition(x, y + MIDDLE, z); bag.moved(); bag.mesh.visible = true;
  basket(at(), far ? 1 : 0, 0.6, CLOTHS[DESIGNS[i]][0]); burner(at(), far ? 1 : 0, lit > 0.5 ? 1 : 0, true, 1.3, on => { boxes.light = on ? [1.1, 1, 0.9, 0] : [0, 0, 0, 1]; }); tethers(at(), true, 1, CLOTHS[DESIGNS[i]][1], () => -y);
  if (i % 5) guest(at(), GUESTS[i % 5 + (i > 9 ? 1 : 0) || 1] as Exclude<(typeof GUESTS)[number], ''>, 1.2 + i, i, 0); toy(at().move(2.2, 4 + i % 3, 0), CLOTHS[DESIGNS[i]][0], i);
}
type At = [number, number, number];
function show(from: number, n: number, { yaw = 0.4, lit = 0, holes = 0, far = false, eye = [0, 9, -44] as At, to = [0, 8.6, 0] as At, fov = 40, gap = 13 } = {}) {
  for (const c of cloths) c.near.mesh.visible = c.far.mesh.visible = false;
  cam.fov = fov; cam.updateProjectionMatrix(); cam.position.set(...eye); cam.lookAt(...to); face(scene, cam.position, sun); boxes.begin();
  for (let i = 0; i < n; i++) one((from + i) % DESIGNS.length, ((n - 1) / 2 - i) * gap, 0.6, 0, yaw, lit, holes, far);
  boxes.end(); gl.render(scene, cam); return cloths.slice(from, from + n).map(c => (far ? c.far : c.near).mesh.geometry.getAttribute('position').count / 3);
}
declare global { interface Window { balloons?: { show: typeof show; designs: readonly string[] } } }
window.balloons = { show, designs: DESIGNS };
