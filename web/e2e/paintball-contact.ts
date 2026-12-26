// A narrow post in front of a wall. Only the contact pass can shade the wall.
import {
  DirectionalLight,
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  WebGLRenderer,
} from 'three';
import { ContactShading } from '../engine/contact-shading.ts';

const gl = new WebGLRenderer();
gl.setSize(512, 256);
gl.shadowMap.enabled = true;
const scene = new Scene();
const sun = new DirectionalLight();
const camera = new PerspectiveCamera(90, 2, 0.05, 50);
sun.castShadow = true;
const wall = new Mesh(new PlaneGeometry(16, 8), new MeshBasicMaterial({ color: '#bbbbbb' }));
const post = new Mesh(new PlaneGeometry(0.5, 4), new MeshBasicMaterial({ color: '#222222' }));
post.position.z = -2;
scene.add(sun, wall, post);
const shading = new ContactShading(false);

function brightness(z: number, visible: boolean) {
  post.visible = visible;
  wall.position.z = z;
  shading.draw(gl, scene, camera, sun);
  // The post projects 16 pixels either side of centre. Sample just beyond it.
  const ctx = gl.getContext();
  const pixels = new Uint8Array(4 * 5 * 128);
  ctx.readPixels(256 + 16 + 2, 64, 5, 128, ctx.RGBA, ctx.UNSIGNED_BYTE, pixels);
  if (ctx.getError()) throw new Error('Could not read the shaded wall');
  let sum = 0;
  for (let i = 0; i < pixels.length; i += 4) sum += pixels[i];
  return (sum * 4) / pixels.length;
}

const darkening = (z: number) => brightness(z, false) - brightness(z, true);
Object.assign(window, { shading: { contact: darkening(-2.06), halo: darkening(-2.8) } });
