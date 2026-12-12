import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Bake the fittings into one coloured mesh so a full fleet stays inexpensive.
function builder() {
  const parts: T.BufferGeometry[] = [];
  function add(shape: T.BufferGeometry, color: number, x: number, y: number, z: number) {
    const piece = shape.index ? shape.toNonIndexed() : shape;
    piece.deleteAttribute('uv');
    piece.translate(x, y, z);
    const c = new T.Color(color),
      rgb = new Float32Array(piece.attributes.position.count * 3);
    for (let i = 0; i < rgb.length; i += 3) c.toArray(rgb, i);
    piece.setAttribute('color', new T.BufferAttribute(rgb, 3));
    parts.push(piece);
  }
  function box(c: number, x: number, y: number, z: number, w: number, h: number, l: number) {
    add(new T.BoxGeometry(w, h, l), c, x, y, z);
  }
  function post(c: number, x: number, y: number, z: number, r: number, h: number) {
    add(new T.CylinderGeometry(r, r, h, 12), c, x, y, z);
  }
  function finish() {
    return new T.Mesh(mergeGeometries(parts), new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.78 }));
  }
  return { add, box, post, finish };
}

export function cruiser() {
  const { add, box, post, finish } = builder();
  const steel = 0x798893,
    pale = 0xabb6bc,
    dark = 0x344352,
    glass = 0x172f3d,
    deck = 0x655e52;
  const outline = [
    [0, -15],
    [1.7, -11],
    [2.45, -6],
    [2.55, 7],
    [2.1, 12],
    [1.6, 13],
    [-1.6, 13],
    [-2.1, 12],
    [-2.55, 7],
    [-2.45, -6],
    [-1.7, -11],
  ];
  function layer(y: number, h: number, c: number, scale: number) {
    const shape = new T.Shape(outline.map(([x, z]) => new T.Vector2(x * scale, -z * scale)));
    add(
      new T.ExtrudeGeometry(shape, { depth: h, bevelThickness: 0.07, bevelSize: 0.06, bevelSegments: 1 }).rotateX(-Math.PI / 2),
      c,
      0,
      y,
      0,
    );
  }
  layer(-1.6, 1.9, 0x822f26, 0.98);
  layer(0.25, 1.5, 0x485763, 1);
  layer(1.76, 0.13, pale, 1);
  layer(1.9, 0.05, deck, 0.97);
  box(steel, 0, 2.5, 0.3, 3.55, 1.1, 11);
  box(pale, 0, 3.07, 0.3, 3.7, 0.12, 11.2);
  for (const side of [-1, 1]) {
    for (let i = -6; i < 9; i++) {
      post(pale, side * 2.38, 2.21, i, 0.025, 0.55);
      box(glass, side * 1.79, 2.64, i * 0.62, 0.04, 0.2, 0.32);
    }
    for (const h of [2.2, 2.47]) box(pale, side * 2.38, h, 1, 0.035, 0.035, 14);
    for (const z of [-9, 9, 11]) post(dark, side * 1.42, 2.1, z, 0.16, 0.3);
    for (const z of [-0.4, 4.5]) {
      box(dark, side * 1.85, 3.22, z, 0.55, 0.24, 1.9);
      for (let j = -2; j <= 2; j++) post(0xc6b99e, side * 1.86, 3.54, z + j * 0.35, 0.15, 0.5);
    }
  }
  const mounts = [-8, -4, 5, 8.6].map(z => {
    const y = Math.abs(z) > 6 ? 2 : 3.15;
    post(dark, 0, y + 0.17, z, 1.22, 0.35);
    return [y + 0.35, z];
  });
  for (const [y, w, h, c] of [
    [3.8, 2.6, 1.35, steel],
    [4.55, 3.8, 0.18, pale],
    [4.94, 3.25, 0.61, glass],
    [5.32, 3.55, 0.16, pale],
    [5.65, 2, 0.55, steel],
    [6, 2.2, 0.13, pale],
  ]) {
    box(c, 0, y, -1.98, w, h, 1.94);
  }
  for (let i = -3; i <= 3; i++) box(steel, i * 0.48, 4.95, -1.98, 0.055, 0.62, 2);
  for (const z of [0.65, 2.87]) {
    post(steel, 0, 4.26, z, 0.79, 2.3);
    post(dark, 0, 5.48, z, 0.83, 0.52);
    post(0x17212a, 0, 5.76, z, 0.66, 0.05);
    for (const y of [3.65, 4.55, 5.1]) post(pale, 0, y, z, 0.82, 0.08);
  }
  post(dark, 0, 7.2, -1.9, 0.083, 3.7);
  for (const y of [6.45, 7.65, 8.48]) box(dark, 0, y, -1.9, 9 - y, 0.08, 0.12);
  box(0xaf3323, 0.48, 8.48, -1.89, 0.95, 0.54, 0.04);
  box(0xfff6db, 0.48, 8.5, -1.86, 0.95, 0.12, 0.04);
  post(steel, 0, 2.9, 12.55, 0.05, 1.95);
  for (let i = -4; i <= 4; i++) box(0xa48a69, i * 0.3, 1.96, 11.5, 0.025, 0.01, 2.6);
  const hull = finish(),
    gun = turret(steel, pale, dark);
  for (const [y, z] of mounts) {
    const t = gun.clone();
    t.position.set(0, y, z);
    // The aft guns sit facing the stern until they are turned.
    t.userData.aft = z > 0;
    hull.add(t);
  }
  return hull;
}

/** Three guns in a house, facing the bow, which turns on its own. */
function turret(steel: number, pale: number, dark: number) {
  const { add, box, finish } = builder();
  add(new T.CylinderGeometry(1.03, 1.3, 0.93, 8), steel, 0, 0.41, 0);
  box(pale, 0, 0.89, 0, 1.54, 0.07, 1.46);
  for (const x of [-0.48, 0, 0.48]) {
    add(new T.CylinderGeometry(0.1, 0.13, 3.35, 10).rotateX(Math.PI / 2 + 0.1), dark, x, 0.54, -2.06);
    add(new T.CylinderGeometry(0.13, 0.13, 0.23, 10).rotateX(Math.PI / 2), 0x202629, x, 0.7, -3.7);
  }
  return finish();
}

export function island(x: number, z: number, r: number, software: boolean) {
  const { add, finish } = builder();
  let seed = Math.abs(x * 781 + z);
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const segments = software ? 24 : 68;
  const geometry = new T.PlaneGeometry(2 * r, 2 * r, segments, segments).rotateX(-Math.PI / 2);
  const pos = geometry.attributes.position;
  function height(u: number, v: number) {
    const d = Math.hypot(u, v) / r;
    return r * (1 - d) * (0.52 + 0.18 * Math.sin(0.16 * u) + 0.12 * Math.cos(0.23 * v) + 0.055 * Math.sin(0.92 * u + 0.47 * v)) - 0.6;
  }
  for (let i = 0; i < pos.count; i++) pos.setY(i, height(pos.getX(i), pos.getZ(i)) + random() * 0.64);
  geometry.computeVertexNormals();
  const ground = geometry.toNonIndexed(),
    p = ground.attributes.position;
  const colors = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const h = p.getY(i),
      slope = ground.attributes.normal.getY(i);
    const c = new T.Color(h < 1.15 ? 0xc5b28b : slope < 0.78 ? 0x746f63 : 0x506333);
    c.multiplyScalar(0.7 + random() * 0.45).toArray(colors, i * 3);
  }
  ground.setAttribute('color', new T.BufferAttribute(colors, 3));
  for (let i = 0; i < (software ? 120 : 450); i++) {
    const u = (random() * 2 - 1) * r,
      v = (random() * 2 - 1) * r,
      h = height(u, v);
    if (h < 1.1 || h > r * 0.52) continue;
    const size = 1.4 + random() * 3.8;
    add(new T.ConeGeometry(size * 0.26, size, 6), [0x173c2a, 0x294a2b, 0x39552b, 0x203b29][i % 4], u, h + size * 0.36, v);
  }
  const trees = finish();
  trees.add(new T.Mesh(ground, trees.material));
  trees.position.set(x, 0, z);
  return trees;
}
