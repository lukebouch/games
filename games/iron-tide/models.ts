import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Bake the fittings into one coloured mesh so a full fleet stays inexpensive.
function builder(map: T.Texture, rock = false) {
  const parts: T.BufferGeometry[] = [];
  function add(shape: T.BufferGeometry, color: number, x: number, y: number, z: number) {
    const piece = shape.index ? shape.toNonIndexed() : shape;
    piece.translate(x, y, z);
    const { position, normal, uv } = piece.attributes;
    // Project each face along its dominant axis so seams stay aligned across fittings.
    const scale = rock ? 12 : 4;
    for (let i = 0; i < position.count; i += 3) {
      const side = Math.abs(normal.getX(i)) > Math.abs(normal.getZ(i));
      const top = Math.abs(normal.getY(i)) > 0.65;
      for (let j = i; j < i + 3; j++) {
        uv.setXY(j, (side && !top ? position.getZ(j) : position.getX(j)) / scale, (top ? position.getZ(j) : position.getY(j)) / scale);
      }
    }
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
    const mesh = new T.Mesh(
      mergeGeometries(parts),
      new T.MeshStandardMaterial({
        vertexColors: true,
        map,
        bumpMap: map,
        bumpScale: rock ? 0.32 : 0.025,
        roughness: rock ? 0.93 : 0.55,
        metalness: rock ? 0 : 0.24,
      }),
    );
    mesh.castShadow = mesh.receiveShadow = true;
    return mesh;
  }
  return { add, box, post, finish };
}

export function cruiser(paint: T.Texture, timber: T.Texture) {
  const { add, box, post, finish } = builder(paint);
  function cable(a: number[], b: number[], radius = 0.018, color = 0x293037) {
    const start = new T.Vector3(...a),
      end = new T.Vector3(...b);
    const mid = start.clone().lerp(end, 0.5);
    const line = new T.CylinderGeometry(radius, radius, start.distanceTo(end), 5);
    line.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), end.sub(start).normalize()));
    add(line, color, mid.x, mid.y, mid.z);
  }
  const steel = 0x798893,
    pale = 0xabb6bc,
    dark = 0x344352,
    glass = 0x172f3d;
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
  // Flared bow, a pinched keel and a narrow boot stripe at the waterline.
  const rings = [
    [-2.2, 0.46, 0.86],
    [-0.42, 0.9, 0.96],
    [0.12, 0.96, 0.98],
    [0.31, 0.97, 0.99],
    [1.85, 1, 1],
    [1.98, 1, 1],
  ];
  const plating = [0x84362e, 0x813b30, 0x232b2d, 0x617482, 0xaebbc0];
  for (let i = 0; i < outline.length; i++) {
    const next = (i + 1) % outline.length;
    const point = (j: number, k: number) => {
      const [y, w, l] = rings[k],
        [x, z] = outline[j];
      return new T.Vector3(x * w, y, z * l);
    };
    for (let k = 0; k < plating.length; k++) {
      const a = point(i, k),
        b = point(next, k),
        c = point(next, k + 1),
        d = point(i, k + 1);
      const panel = new T.BufferGeometry().setFromPoints([a, d, b, b, d, c]);
      panel.computeVertexNormals();
      panel.setAttribute('uv', new T.BufferAttribute(new Float32Array(12), 2));
      add(panel, plating[k], 0, 0, 0);
    }
    const a = point(i, 5),
      b = point(next, 5);
    for (const y of [2.18, 2.39]) cable([a.x, y, a.z], [b.x, y, b.z], 0.019, pale);
    const steps = Math.ceil(a.distanceTo(b) / 1.15);
    for (let j = 0; j < steps; j++) {
      const v = a.clone().lerp(b, j / steps);
      post(pale, v.x, 2.18, v.z, 0.024, 0.43);
    }
  }
  // The camera can see the underside as the ship rolls underwater.
  const [bottom, width, length] = rings[0];
  const keel = new T.Shape(outline.map(([x, z]) => new T.Vector2(x * width, z * length)));
  add(new T.ShapeGeometry(keel).rotateX(Math.PI / 2), plating[0], 0, bottom, 0);
  const deck = builder(timber);
  const shape = new T.Shape(outline.map(([x, z]) => new T.Vector2(x, -z)));
  deck.add(new T.ShapeGeometry(shape).rotateX(-Math.PI / 2), 0xe8ded1, 0, 1.98, 0);
  box(steel, 0, 2.5, 0.3, 3.55, 1.1, 11);
  box(pale, 0, 3.07, 0.3, 3.7, 0.12, 11.2);
  for (const side of [-1, 1]) {
    for (let i = -6; i < 9; i++) {
      add(new T.CylinderGeometry(0.082, 0.082, 0.11, 10).rotateZ(Math.PI / 2), glass, side * (2.44 + (i + 6) * 0.007), 1.38, i * 0.86);
      box(glass, side * 1.79, 2.64, i * 0.62, 0.04, 0.2, 0.32);
    }
    cable([side * 1.55, 3.14, -0.65], [0, 8.6, -1.9], 0.042, steel);
    cable([side * 1.55, 3.14, 3.85], [0, 7.3, 3.75], 0.04, steel);
    cable([side * 1.18, 7.65, -1.9], [side * 0.9, 6.91, 3.75]);
    cable([side * 0.9, 6.91, 3.75], [side * 1.55, 2.4, 12.8]);
    cable([side * 1.18, 7.65, -1.9], [side * 0.7, 2.42, -13.2]);
    for (const z of [1.1, 3.05]) {
      const boat = new T.SphereGeometry(0.45, 12, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2).scale(1, 1, 2);
      add(boat, 0xc19e74, side * 1.5, 3.68, z);
      for (const offset of [-0.55, 0, 0.55]) box(pale, side * 1.5, 3.67, z + offset, 0.74, 0.055, 0.12);
    }
    for (const z of [10.5, 11.6]) {
      box(dark, side * 1.18, 2.05, z, 0.65, 0.13, 0.71);
      box(steel, side * 1.18, 2.16, z, 0.56, 0.13, 0.62);
    }
    for (let i = 0; i < 8; i++) box(pale, side * 0.84, 3.54 + i * 0.26, 2.87, 0.053, 0.038, 0.44);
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
  post(dark, 0, 5.42, 3.75, 0.069, 4.6);
  box(steel, 0, 6.91, 3.75, 2.16, 0.075, 0.12);
  for (let i = -5; i <= 5; i++) box(dark, i * 0.12, 7.55, 3.75, 0.028, 0.56, 0.05);
  for (const y of [7.28, 7.55, 7.82]) box(dark, 0, y, 3.75, 1.27, 0.03, 0.05);
  for (const z of [11.4, 12.1]) post(steel, 0, 2.17, z, 0.23, 0.39);
  const hull = finish(),
    gun = turret(steel, pale, dark, paint);
  hull.add(deck.finish());
  for (const [y, z] of mounts) {
    const t = gun.clone();
    t.position.set(0, y, z);
    // The aft guns sit facing the stern until they are turned.
    t.userData.aft = z > 0;
    hull.add(t);
  }
  return hull;
}

/** Three guns in a house, facing the bow, which turns on its own. Its first child is the barrels, which rise together. */
function turret(steel: number, pale: number, dark: number, paint: T.Texture) {
  const house = builder(paint),
    guns = builder(paint);
  house.add(new T.CylinderGeometry(1.03, 1.3, 0.93, 8), steel, 0, 0.41, 0);
  house.box(pale, 0, 0.89, 0, 1.54, 0.07, 1.46);
  for (const x of [-0.48, 0, 0.48]) {
    guns.add(new T.CylinderGeometry(0.1, 0.13, 3.35, 10).rotateX(Math.PI / 2), dark, x, 0, -1.66);
    guns.add(new T.CylinderGeometry(0.13, 0.13, 0.23, 10).rotateX(Math.PI / 2), 0x202629, x, 0, -3.3);
  }
  const mesh = house.finish(),
    barrels = guns.finish();
  // They pivot where they leave the house.
  barrels.position.set(0, 0.54, -0.4);
  mesh.add(barrels);
  return mesh;
}

export function island(x: number, z: number, r: number, software: boolean, rock: T.Texture) {
  const { add, finish } = builder(rock, true);
  let seed = Math.abs(x * 781 + z);
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const segments = software ? 32 : 96;
  const geometry = new T.PlaneGeometry(2 * r, 2 * r, segments, segments).rotateX(-Math.PI / 2);
  const pos = geometry.attributes.position;
  function height(u: number, v: number) {
    const d = Math.hypot(u, v) / r;
    return (
      r *
        (1 - d) *
        (0.52 +
          0.18 * Math.sin(0.16 * u) +
          0.12 * Math.cos(0.23 * v) +
          0.045 * Math.sin(0.92 * u + 0.47 * v) +
          0.032 * Math.cos(1.47 * v - u)) -
      0.6
    );
  }
  for (let i = 0; i < pos.count; i++) pos.setY(i, height(pos.getX(i), pos.getZ(i)) + random() * 0.64);
  geometry.computeVertexNormals();
  const ground = geometry.toNonIndexed(),
    p = ground.attributes.position;
  const colors = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const h = p.getY(i),
      slope = ground.attributes.normal.getY(i);
    ground.attributes.uv.setXY(i, (p.getX(i) + p.getZ(i) * 0.42) / 12, (p.getZ(i) * 0.6 + h) / 12);
    const c = new T.Color(h < 1.15 ? 0xe0cda9 : slope < 0.78 ? 0x989387 : 0x72804c);
    c.multiplyScalar(0.7 + random() * 0.45).toArray(colors, i * 3);
  }
  ground.setAttribute('color', new T.BufferAttribute(colors, 3));
  for (let i = 0; i < 90; i++) {
    const a = random() * Math.PI * 2,
      d = r * (0.77 + 0.21 * random());
    const u = Math.sin(a) * d,
      v = Math.cos(a) * d,
      size = 0.5 + random() * 2.4;
    add(
      new T.DodecahedronGeometry(size)
        .scale(1, 0.5 + random(), 0.8)
        .rotateY(a)
        .rotateZ(random()),
      0x938f86,
      u,
      height(u, v),
      v,
    );
  }
  for (let i = 0; i < (software ? 160 : 740); i++) {
    const u = (random() * 2 - 1) * r,
      v = (random() * 2 - 1) * r,
      h = height(u, v);
    if (h < 1.1 || h > r * 0.52) continue;
    const size = 1.4 + random() * 3.8;
    const shade = [0x214738, 0x35573e, 0x4d663c, 0x294934][i % 4];
    // Stagger the whorls and droop the branch tips to break up the skyline.
    const tiers = software ? 4 : 6;
    for (let j = 0; j < tiers; j++) {
      const f = j / tiers;
      const crown = new T.ConeGeometry(size * (0.24 - 0.16 * f), size * (0.52 - 0.23 * f), software ? 7 : 11, 1, true);
      const tips = crown.attributes.position;
      const start = tips.count / 2;
      for (let k = start; k < tips.count - 1; k++) {
        const length = 0.6 + random() * 0.65;
        tips.setXYZ(k, tips.getX(k) * length, tips.getY(k) - size * 0.12 * random(), tips.getZ(k) * length);
      }
      tips.setXYZ(tips.count - 1, tips.getX(start), tips.getY(start), tips.getZ(start));
      crown.computeVertexNormals();
      add(crown.rotateY(random() * 6), shade, u, h + size * (0.26 + f * 0.81), v);
    }
  }
  const trees = finish();
  const hillside = new T.Mesh(ground, trees.material);
  hillside.castShadow = hillside.receiveShadow = true;
  trees.add(hillside);
  trees.position.set(x, 0, z);
  return trees;
}
