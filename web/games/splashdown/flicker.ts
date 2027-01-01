// Finds what flickers for scripts/splashdown-flicker.ts. Nothing in the game imports it.
// The same frame is drawn with the eye's nearest distance a hair different, and the eye itself a hundredth of a
// millimetre to one side, which moves nothing in the picture and only rounds depths otherwise. So whatever changes is
// two surfaces in one place.
import { Euler, Matrix4, type PerspectiveCamera, Ray, Vector3 } from 'three';
import type { Box, World } from '../../engine/world.ts';
import type { View } from './picture.ts';

type Shown = {
  f: {
    cam: PerspectiveCamera;
    render(dt: number, hands: boolean, w: number, h: number): void;
    gl: { getContext(): WebGL2RenderingContext };
  };
  w: World;
};
declare global {
  interface Window {
    drawView(v: View): Promise<void>;
    shown(): Shown;
    flicker(v: View): Promise<{ share: number; spots: Spot[]; png: string }>;
  }
}
export type Spot = { n: number; x: number; y: number; at?: [number, number, number]; far?: number; hits: string[] };

const nears = [1, 0.9783, 0.9361];
const CELL = 40;
const told = (b: Box) =>
  [
    b.part?.piece ?? '-',
    b.c,
    ...(b.deco ? ['deco'] : []),
    ...(b.rx || b.ry || b.rz ? ['turned'] : []),
    `[${[b.x0, b.y0, b.z0, b.x1, b.y1, b.z1].map(n => +n.toFixed(3)).join(' ')}]`,
  ].join(' ');
/** How far along the ray it goes into a box, or Infinity. */
function into(ray: Ray, b: Box) {
  if (b.rx || b.ry || b.rz) {
    const c = new Vector3((b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, (b.z0 + b.z1) / 2);
    const q = new Matrix4()
      .makeRotationFromEuler(new Euler(b.rx ?? 0, b.ry ?? 0, b.rz ?? 0, b.xFirst ? 'ZYX' : 'XYZ'))
      .setPosition(c)
      .invert();
    ray = ray.clone().applyMatrix4(q);
    ray.origin.add(c);
  }
  let t0 = 0;
  let t1 = Infinity;
  for (const [o, d, a, z] of [
    [ray.origin.x, ray.direction.x, b.x0, b.x1],
    [ray.origin.y, ray.direction.y, b.y0, b.y1],
    [ray.origin.z, ray.direction.z, b.z0, b.z1],
  ]) {
    const p = (a - o) / d;
    const q = (z - o) / d;
    t0 = Math.max(t0, Math.min(p, q));
    t1 = Math.min(t1, Math.max(p, q));
  }
  return t0 <= t1 && t0 > 0 ? t0 : Infinity;
}
/** Draws the frame with the eye's nearest distance that many times what it is, the `i`th place a hair to one side. */
function grabber({ f }: Shown) {
  const { cam } = f;
  const gl = f.gl.getContext();
  const wide = gl.drawingBufferWidth;
  const high = gl.drawingBufferHeight;
  const eye = cam.position.clone();
  const first = cam.near;
  return {
    wide,
    high,
    grab(near: number, i = 0) {
      cam.near = first * near;
      cam.position.copy(eye).addScalar((i % 2 ? 1 : -1) * i * 1e-5);
      cam.updateMatrixWorld();
      cam.updateProjectionMatrix();
      f.render(0, false, innerWidth, innerHeight);
      const p = new Uint8Array(wide * high * 4);
      gl.readPixels(0, 0, wide, high, gl.RGBA, gl.UNSIGNED_BYTE, p);
      return p;
    },
    done() {
      cam.near = first;
      cam.updateProjectionMatrix();
    },
  };
}
/** How much the `i`th pixel differs between frames of each place, or 0 if it changes by itself, by `again`. */
function changes(i: number, all: Uint8Array[][], again: Uint8Array) {
  let most = 0;
  for (let c = 0; c < 3; c++) {
    if (Math.abs(all[0][0][i * 4 + c] - again[i * 4 + c]) > 3) return 0;
    for (const of of all) {
      for (const p of of) most = Math.max(most, Math.abs(p[i * 4 + c] - of[0][i * 4 + c]));
    }
  }
  return most;
}
/** Those of `rough` with others round them, as a lone one is only the edge of something. */
function patches(rough: Uint8Array, W: number, H: number) {
  const bad = new Uint8Array(W * H);
  const cells = new Map<number, number[]>();
  let n = 0;
  for (let i = W + 1; i < W * H - W - 1; i++) {
    if (!rough[i]) continue;
    let near = 0;
    for (const o of [-W - 1, -W, -W + 1, -1, 1, W - 1, W, W + 1]) near += rough[i + o];
    if (near <= 2) continue;
    bad[i] = 1;
    n++;
    const k = Math.floor((H - 1 - Math.floor(i / W)) / CELL) * 1000 + Math.floor((i % W) / CELL);
    (cells.get(k) ?? cells.set(k, []).get(k)!).push(i);
  }
  return { bad, cells, n };
}
/** How far along a ray it meets the land, up to `most`, or Infinity. Each place it looks is put in `to`. */
function landAlong(ray: Ray, to: Vector3, w: World, most: number) {
  for (let t = 0.5; t < most; t += Math.max(0.05, t * 0.0005)) {
    const p = ray.at(t, to);
    const a = Math.floor(p.x + w.w / 2);
    const k = Math.floor(p.z + w.d / 2);
    if (a >= 0 && k >= 0 && a < w.w && k < w.d && w.terrain.h[k * w.w + a] >= p.y) return t;
  }
  return Infinity;
}
/** What is there on the island at one pixel, the nearest first. */
function spotAt(cam: PerspectiveCamera, w: World, x: number, y: number): Pick<Spot, 'at' | 'far' | 'hits'> {
  const to = new Vector3(x, y, 0.5).unproject(cam);
  // landAlong reuses "to" at every step. It mustn't overwrite the ray's direction.
  const ray = new Ray(cam.position.clone(), to.clone().sub(cam.position).normalize());
  const hit = w.boxes
    .filter(b => !b.hide)
    .map(b => [into(ray, b), b] as const)
    .filter(([t]) => t < Infinity)
    .sort((a, b) => a[0] - b[0]);
  const first = hit[0]?.[0] ?? Infinity;
  const land = landAlong(ray, to, w, Math.min(first + 2, 1500));
  const t = Math.min(first, land);
  const hits = hit
    .filter(([d]) => d < t + 0.4 + t * 0.002)
    .slice(0, 5)
    .map(([d, b]) => `${d.toFixed(3)} ${told(b)}`);
  if (land < t + 0.6) hits.push(`${land.toFixed(2)} land`);
  if (t === Infinity) return { hits };
  const at = ray.at(t, to).toArray();
  return { at: at.map(q => +q.toFixed(2)) as [number, number, number], far: +t.toFixed(1), hits };
}
/** The picture in grey, with what flickers in red, as a PNG in base 64. */
async function pictured(frame: Uint8Array, bad: Uint8Array, W: number, H: number) {
  const c = new OffscreenCanvas(W, H);
  const g = c.getContext('2d')!;
  const img = g.createImageData(W, H);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = (H - 1 - y) * W + x;
      const o = (y * W + x) * 4;
      const m = bad[i];
      for (let q = 0; q < 3; q++) img.data[o + q] = m ? (q ? 0 : 255) : frame[i * 4 + q] * 0.6 + 60;
      img.data[o + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  const b = new Uint8Array(await (await c.convertToBlob()).arrayBuffer());
  let png = '';
  for (const q of b) png += String.fromCharCode(q);
  return btoa(png);
}
window.flicker = async v => {
  await window.drawView(v);
  const shown = window.shown();
  const { wide: W, high: H, grab, done } = grabber(shown);
  grab(nears[0]);
  // From a few places a hair apart, each only held up against itself, as crossing a line where something is drawn
  // another way is not a flicker.
  const all = [0, 1, 2].map(i => nears.map(n => grab(n, i)));
  const again = grab(nears[0]);
  done();
  const rough = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++) if (changes(i, all, again) > 12) rough[i] = 1;
  const { bad, cells, n } = patches(rough, W, H);
  const spots = [...cells.values()]
    .filter(l => l.length > 5)
    .sort((a, b) => b.length - a.length)
    .slice(0, 14)
    .map((l): Spot => {
      const i = l[l.length >> 1];
      const x = i % W;
      const y = Math.floor(i / W);
      const there = spotAt(shown.f.cam, shown.w, ((x + 0.5) / W) * 2 - 1, ((y + 0.5) / H) * 2 - 1);
      return { n: l.length, x, y: H - 1 - y, ...there };
    });
  return { share: n / W / H, spots, png: await pictured(all[0][0], bad, W, H) };
};
