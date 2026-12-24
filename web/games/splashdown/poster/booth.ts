// The poster look for the bare pages that draw models by themselves, for the preview scripts. Nothing in the game imports it.
import { BoxGeometry, BufferAttribute, type DirectionalLight, Mesh, MeshLambertMaterial, type Scene } from 'three';
import { Boxes } from '../../../kit/three/boxes.ts';
import { shapes } from '../../../kit/three/shapes-on.ts';
import { lit, seen } from '../../paintball/shading.ts';
import { style } from '../../paintball/style.ts';
import { inkUp } from './press.ts';
import { POSTER } from './style.ts';
import { sheetsOf } from './today.ts';

/** Turns the look on for the page, in the inks of a day. Call it before anything is made. */
export function booth(day = 3) { style.now = POSTER; shapes.on = true; inkUp(sheetsOf(day).from, sheetsOf(day).to, 0, 0, String(day)); }
/** Boxes as the field has them, with a line round what is added with an `edge`. */
export function figures(max: number) { const b = new Boxes(max, lit(new MeshLambertMaterial())); b.outline(POSTER.line(false)); return b; }
/** Flat ground of one colour, its top at y 0. */
export function floor(wide: number, color: string) {
  const m = new Mesh(new BoxGeometry(wide, 1, wide), lit(new MeshLambertMaterial({ color }))); m.geometry.setAttribute('light', new BufferAttribute(new Float32Array(24 * 4).fill(1), 4));
  m.receiveShadow = true; m.position.y = -0.5; return m;
}
/** Before each picture: where it is seen from and where its light comes from. */
export function face(scene: Scene, eye: { x: number; y: number; z: number }, sun: DirectionalLight) { shapes.eye = eye; seen.eye.value.set(eye.x, eye.y, eye.z); seen.sun.value.copy(sun.position).sub(sun.target.position).normalize(); void scene; }
