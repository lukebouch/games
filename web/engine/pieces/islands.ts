// Low coral islands, the palms that grow on them and a stranded ship.
import { C, type Kit } from '../kit.ts';
import { GOLD } from './parts.ts';
import { num, piece } from './piece.ts';

piece('Nature and rock', 'ground', 'Coconut palm', { h: num(6, 4, 10) }, (k, { h }) => {
  k.footing(0.68, h, 0.68, '#975332');
  for (let y = 0.1; y < h; y += 0.85) k.deco(0.74, 0.18, 0.74, '#bd7842', 0, y, 0);
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    const c = ['#21915c', '#59ba48', '#308b47', '#80c742'][i % 4];
    // Pitch each length of the frond before turning it around the trunk, so
    // all eight arch out from the crown and the diagonal leaves don't flicker.
    const scale = i % 2 ? 0.8 : 1;
    let radius = 0;
    let height = 0;
    for (const [r, y, w] of [
      [1.45, 0.62, 1],
      [2.9, 0.38, 1.3],
      [4.1, -0.44, 0.82],
    ]) {
      const run = (r - radius) * scale;
      const rise = y - height;
      const mid = ((r + radius) * scale) / 2;
      k.deco(
        Math.hypot(run, rise) + 0.2,
        0.36,
        w,
        c,
        Math.sin(a) * mid,
        h + (y + height) / 2 - 0.18,
        Math.cos(a) * mid,
        { ry: a - Math.PI / 2, rz: Math.atan2(rise, run), breeze: (r + radius) / 8 },
      );
      radius = r;
      height = y;
    }
    if (i % 2) k.deco(0.47, 0.52, 0.47, '#723c28', Math.sin(a) * 0.55, h - 0.65, Math.cos(a) * 0.55);
  }
});

export const timber = '#703834';
export const oak = '#a45730';
const pitch = '#332336';
export const ivory = '#fff0bc';
const red = '#e44236';
piece('Cover and props', 'ground', 'Treasure chest', {}, k => {
  k.off(1.7, 0.85, 1, oak, 0, 0, 0);
  k.deco(1.78, 0.14, 1.06, pitch, 0, 0.72, 0);
  k.deco(1.76, 0.92, 0.2, timber, 0, 0.8, -0.44, { rx: -0.24 });
  for (const s of [-1, 1]) {
    k.deco(0.15, 0.86, 1.04, GOLD, s * 0.58, 0, 0);
    k.deco(0.15, 0.96, 0.24, GOLD, s * 0.58, 0.78, -0.44, { rx: -0.24 });
  }
  k.deco(0.3, 0.3, 0.08, GOLD, 0, 0.53, 0.56);
  for (let i = 0; i < 20; i++) {
    const base = i % 3 ? 0.85 : 0.83;
    k.deco(
      0.29,
      k.rnd(0.95, 1.2) - base,
      0.24,
      i % 3 ? '#ffc322' : '#fff179',
      k.rnd(-0.67, 0.67),
      base,
      k.rnd(-0.18, 0.31),
      { ry: i },
    );
  }
});

/** A limestone arch. Its teeth frame a passage through the rock. */
piece('Landmarks', 'ground', 'Skull rock', {}, k => {
  const bone = '#f4daa1';
  const shade = '#c09065';
  for (const s of [-1, 1]) {
    k.off(4.5, 4.5, 6, shade, s * 4.25, 0, 0);
    k.off(2.5, 4, 6.6, bone, s * 3.25, 0, 0);
    // Leave the full width of the bridge approaches clear beside the cheeks.
    k.off(3.5, 4, 4.6, '#a47758', s * 7, 0, -0.8);
    k.off(3, 0.6, 4.2, '#59a845', s * 7, 4, -0.8);
  }
  const roost = k.boxes.length;
  k.off(11, 5.8, 7, bone, 0, 3.8, 0, { roost });
  k.off(9, 1.3, 6, bone, 0, 9.6, 0, { roost });
  k.off(8, 0.65, 5.5, '#67b548', 0, 10.9, 0, { emit: 'macaws', roost });
  for (const s of [-1, 1]) {
    k.deco(3, 2.4, 0.18, pitch, s * 2.7, 5.6, 3.55);
    k.deco(2.3, 3.1, 0.16, pitch, s * 2.7, 5.25, 3.55);
    k.deco(3.6, 0.6, 0.65, shade, s * 2.7, 8.34, 3.72, { rz: s * 0.16 });
    k.bracket(s * 2.8, 2.4, 3.3, 's');
  }
  k.deco(1.25, 1, 0.2, pitch, 0, 4.6, 3.55);
  for (const x of [-1.5, -0.5, 0.5, 1.5]) k.off(0.83, 1, 0.7, ivory, x, 3.05, 3.15, { roost });
  k.lamp(0, 3.6, 0, 6);
});

/** The pennant flies above a little gilded lookout. Two stays and the
 * lashing over the yard are silhouetted against the sky from the gangway. */
function lookout(k: Kit, z: number) {
  k.deco(0.45, 2.26, 0.45, timber, 0, 17, z);
  k.deco(0.68, 0.34, 0.68, GOLD, 0, 19.18, z);
  k.deco(0.43, 0.23, 0.43, ivory, 0, 19.52, z);
  for (const s of [-1, 1]) {
    k.deco(7.37, 0.105, 0.105, ivory, s * 3.55, 16.04, z + 0.29, { rz: -0.252 * s });
    k.deco(0.56, 0.55, 0.55, GOLD, s * 7.2, 14.9, z + 0.4);
    for (const x of [1.55, 3.68, 5.86]) k.deco(0.2, 0.61, 0.68, '#ffd58a', s * x, 14.78, z + 0.49);
  }
  k.deco(1.55, 0.49, 1.55, oak, 0, 15.37, z);
  k.deco(2.55, 0.29, 2.55, GOLD, 0, 15.8, z);
  k.deco(2.92, 0.81, 2.92, timber, 0, 16.09, z);
  k.deco(3.2, 0.23, 3.2, GOLD, 0, 16.9, z);
  for (const s of [-1, 1]) {
    for (const x of [-1, 0, 1]) {
      k.deco(0.2, 0.82, 0.12, oak, x * 1.05, 16.08, z + s * 1.46);
      k.deco(0.12, 0.82, 0.2, oak, s * 1.46, 16.08, z + x * 1.05);
    }
  }
  // A stepped swallowtail. Each strip takes a little more wind than the one before.
  for (let i = 0; i < 6; i++) {
    const y = 17.34 + 0.19 * Math.sin(i * 1.33);
    const x = 0.62 + i * 0.86;
    const cloth = { breeze: 0.15 + 0.13 * i };
    if (i < 4) {
      k.deco(0.87, 1.44, 0.18 + i * 0.006, i === 1 ? '#ffc536' : red, x, y, z, cloth);
    } else {
      for (const s of [-1, 1]) {
        const h = i === 4 ? 0.54 : 0.3;
        k.deco(0.87, h, 0.18 + i * 0.006, red, x, y + (s > 0 ? 1.44 - h : 0), z, cloth);
      }
    }
  }
}

/** The skull is picked out on both sides of the main sail. */
function mainsail(k: Kit, z: number) {
  k.deco(15, 0.34, 0.34, timber, 0, 15, z + 0.4);
  const cloth = '#28263e';
  const welt = '#4c435e';
  k.deco(14, 8, 0.24, cloth, 0, 7, z + 0.55);
  for (const s of [-1, 1]) {
    k.deco(1.86, 7.98, 0.26, '#302d49', s * 6.04, 7.01, z + 0.55);
    k.deco(0.12, 7.97, 0.29, welt, s * 6.77, 7.02, z + 0.55);
    for (let j = 0; j < 4; j++) k.deco(0.16, 0.52, 0.31, '#cf9261', s * 6.5, 8 + 1.72 * j, z + 0.55, { rz: s * 0.4 });
  }
  for (let i = 0; i < 14; i++) {
    // Even the longest tatters clear a standing player on the way up to the stern.
    const drop = [0.45, 0.7, 0.2, 0.9, 0.65, 0.5, 0.3][i % 7];
    k.deco(1, drop + 0.08, 0.2, cloth, i - 6.5, 7 - drop, z + 0.55, { breeze: 0.4 });
  }
  for (const side of [-1, 1]) {
    const at = z + 0.55 + side * 0.14;
    for (const s of [-1, 1]) {
      k.deco(0.46, 8.9, 0.06, ivory, 0, 6.55, at, { rz: s * 1.02 });
      for (const j of [-1, 1]) k.deco(0.84, 0.84, 0.08, ivory, s * 3.8, 10.58 + j * 2.32, at);
    }
    k.deco(4.6, 3.5, 0.1, ivory, 0, 10, at);
    k.deco(3.3, 0.6, 0.1, ivory, 0, 13.5, at);
    for (const x of [-1, 0, 1]) k.deco(0.76, 1, 0.1, x === side ? GOLD : ivory, x, 9.1, at);
    for (const s of [-1, 1]) k.deco(1.12, 1.2, 0.09, pitch, s * 1.14, 11.1, at + side * 0.07);
    k.deco(0.55, 0.6, 0.09, pitch, 0, 10.3, at + side * 0.07);
    // The captain's red kerchief, with a knot and two tails.
    k.deco(4.98, 0.73, 0.14, red, 0, 12.73, at + side * 0.093);
    k.deco(3.94, 0.69, 0.14, '#db323d', 0, 13.46, at + side * 0.096);
    k.deco(2.68, 0.32, 0.14, red, 0, 14.15, at + side * 0.093);
    k.deco(1, 0.98, 0.2, '#ff6142', 2.47, 12.65, at + side * 0.15);
    for (const s of [-1, 1]) k.deco(1.67, 0.52, 0.15, red, 3.46, 12.85 + s * 0.45, at + side * 0.125, { rz: s * 0.43 });
    for (const x of [-1.39, 0, 1.39]) k.deco(0.22, 0.22, 0.06, ivory, x, 12.978, at + side * 0.184);
  }
  lookout(k, z);
}

/** A carved macaw on the prow. The feathers turn round the steps of the bow,
 * below deck, leaving the ropes, the broken rail and the way aboard clear. */
function figurehead(k: Kit) {
  const blue = '#137888';
  const mint = '#45cabb';
  // Start each layer on the hull and keep even the beak within the depth
  // that a splat can follow, so a shot across the water paints its face.
  const carve = (w: number, h: number, d: number, c: string, x: number, y: number) =>
    k.deco(w, h, d + 0.012, c, x, y, 16 + (d - 0.012) / 2);
  carve(1.18, 1.9, 0.058, GOLD, 0, 1.13);
  carve(0.78, 1.86, 0.091, '#ea7933', 0, 1.33);
  carve(1.54, 1.33, 0.116, red, 0, 2.69);
  carve(1.08, 0.35, 0.094, '#ff6139', 0, 4.02);
  for (const s of [-1, 1]) {
    carve(0.53, 0.69, 0.136, ivory, s * 0.43, 3.02);
    carve(0.23, 0.29, 0.155, pitch, s * 0.432, 3.26);
    carve(0.086, 0.093, 0.173, ivory, s * 0.432 - 0.037, 3.42);
    for (let i = 0; i < 3; i++) {
      const x = s * (0.75 + i * 0.406);
      const y = 1.48 + i * 0.344;
      carve(0.406, 1.04, 0.076, blue, x, y);
      carve(0.406, 0.52, 0.106, mint, x, y + 0.52);
      carve(0.406, 0.19, 0.11, GOLD, x, y + 0.24);
    }
    for (const [x, z] of [
      [2, 15],
      [3.5, 13],
      [5, 11],
    ]) {
      k.deco(0.1, 0.67, 1.94, blue, s * x, 2.14, z);
      k.deco(0.12, 0.19, 1.97, mint, s * x, 2.52, z);
      k.deco(0.14, 0.12, 1.94, GOLD, s * x, 2.07, z);
      const width = x === 5 ? 1 : 1.5;
      k.deco(width, 0.67, 0.1, blue, s * (x + width / 2), 2.14, z - 1);
      k.deco(width, 0.19, 0.12, mint, s * (x + width / 2), 2.52, z - 1);
    }
  }
  carve(0.68, 0.5, 0.188, GOLD, 0, 2.848);
  carve(0.49, 0.34, 0.166, pitch, 0, 2.55);
  carve(0.26, 0.18, 0.128, pitch, 0, 2.37);
}

/** The captain's cabin is a shallow relief on the solid stern. */
function stern(k: Kit) {
  k.deco(11.96, 1.65, 0.11, '#17586a', 0, 3.67, -13);
  for (const y of [3.66, 5.27, 6.08]) k.deco(12.1, 0.18, 0.17, GOLD, 0, y, -13.054);
  for (let i = -3; i <= 3; i++) {
    const x = 1.56 * i;
    k.deco(1.22, 1.18, 0.124, pitch, x, 3.959, -13.074);
    k.deco(0.945, 0.92, 0.12, '#ffb547', x, 4.09, -13.102, { glow: true });
    k.deco(0.102, 1, 0.1, timber, x, 4.04, -13.141);
    k.deco(1.06, 0.105, 0.09, timber, x, 4.572, -13.15);
    k.deco(0.29, 0.29, 0.1, GOLD, x, 5.619, -13.047, { rz: Math.PI / 4 });
  }
  for (const s of [-1, 1]) {
    k.deco(0.38, 2.4, 0.2, oak, s * 5.6, 3.75, -13.017);
    for (let i = 0; i < 3; i++) {
      k.deco(1.68, 0.18, 0.12, GOLD, s * (2.06 + 1.28 * i), 2.32 - 0.18 * i, -13.041, { rz: -0.15 * s });
    }
  }
  k.deco(0.84, 0.84, 0.14, GOLD, 0, 1.74, -13.081, { rz: Math.PI / 4 });
  k.deco(0.51, 0.51, 0.12, '#2cb69a', 0, 1.9, -13.136, { rz: Math.PI / 4 });
}

/** The hull from stern to bow: how wide and how long each length of it is, and its middle. */
const HULL = [
  [12, 23, -1.5],
  [10, 2, 11],
  [7, 2, 13],
  [4, 2, 15],
];
/** Stands on the seabed, deck 3.8 m above it. Broken rails leave ways aboard on both sides. */
piece('Landmarks', 'ground', 'Pirate wreck', {}, k => {
  hull(k);
  for (const s of [-1, 1]) broadside(k, s);
  k.off(0.82, 13.45, 0.82, timber, 0, 3.8, -5.5);
  mainsail(k, -5.5);
  foremast(k);
  bow(k);
  k.box(12, 1.5, 4, oak, 0, 3.8, -11);
  // The two paths round the mainmast lead straight up to the quarterdeck.
  for (const s of [-1, 1]) k.stairs(s * 1.9, 3.8, -7.5, 2.2, 3, 'n', C.wood);
  k.off(12, 1, 0.35, timber, 0, 5.3, -12.82);
  for (const s of [-1, 1]) k.post(s * 5.5, -12.8, 'n', 6.3);
  figurehead(k);
  stern(k);
});
function hull(k: Kit) {
  for (const [w, d, z] of HULL) {
    k.box(w, 3.5, d, timber, 0, 0, z);
    k.box(w, 0.3, d, '#ce8c4d', 0, 3.5, z);
    for (const [y, c] of [
      [1, oak],
      [2.9, GOLD],
      [3.35, pitch],
    ] as const)
      k.deco(w + 0.08, 0.2, d + 0.04, c, 0, y, z);
  }
  for (let z = -12; z < 16; z++) {
    const [width] = HULL.find(([, d, middle]) => z < middle + d / 2)!;
    k.deco(width, 0.02, 0.05, oak, 0, 3.79, z);
  }
}
/** One side of the ship: its ladders, rail, lanterns, guns and shrouds. */
function broadside(k: Kit, s: number) {
  for (const z of [-8, 8]) k.ladder(s * 6, z, 0, 3.8, s < 0 ? 'w' : 'e');
  for (const z of [-4.6, 4.6]) {
    k.off(0.38, 1.1, 4.6, timber, s * 5.81, 3.8, z);
    k.deco(0.45, 0.13, 4.7, GOLD, s * 5.81, 4.8, z);
    k.post(s * 5.8, z, s < 0 ? 'w' : 'e', 4.9);
  }
  for (const z of [-11, -5, -2.5, 2.5, 5]) {
    // Brass gun ports, kept close to the hull between the two ladders.
    k.deco(0.104, 1.13, 1.29, '#ce7937', s * 6, 1.55, z);
    k.deco(0.11, 0.94, 1.1, pitch, s * 6.034, 1.65, z);
    k.deco(0.115, 0.58, 0.58, '#667080', s * 6.077, 1.836, z);
    k.deco(0.096, 0.4, 0.4, '#26243a', s * 6.109, 1.928, z);
    k.deco(0.15, 0.156, 1.36, GOLD, s * 6.059, 2.625, z);
  }
  k.crate(s < 0 ? -4 : 3.5, s * 5, 1.35, 3.8);
  k.deco(0.12, 10.9, 0.12, C.cream, s * 2.9, 3.99, -5.5, { rz: s * 0.566 });
}
/** Splintered, with a few strips of the striped sail left on its spar. */
function foremast(k: Kit) {
  k.off(0.68, 6.6, 0.68, timber, 0, 3.8, 8.5);
  k.deco(9, 0.3, 0.3, oak, 0, 9.7, 8.5, { rz: -0.12 });
  for (let i = -4; i <= 4; i++) {
    const h = [2, 1.4, 0.5, 1.3, 2.1, 1.4, 0.9, 1.6, 2.3][i + 4];
    k.deco(1, h, 0.2, i % 2 ? red : ivory, i, 9.75 - i * 0.12 - h, 8.6, { breeze: 0.35 });
  }
}
/** A broken railing, and the capstan. */
function bow(k: Kit) {
  for (const s of [-1, 1]) {
    for (const [x, z] of [
      [4.8, 11],
      [3.3, 13],
      [1.8, 15],
    ]) {
      k.off(0.34, 0.75, 2, timber, s * x, 3.8, z);
      k.deco(0.4, 0.13, 2, GOLD, s * x, 4.54, z);
    }
    k.deco(0.14, 0.14, 8.3, ivory, s * 0.9, 6.93, 11.75, { rx: 0.636, ry: s * 0.219 });
  }
  k.off(1.2, 1.1, 1.2, timber, 0, 3.8, 12.5);
  for (let i = 0; i < 4; i++) k.deco(1.28, 0.12, 1.28, '#edae67', 0, 4 + i * 0.15, 12.5);
  k.deco(1.55, 0.2, 1.55, pitch, 0, 4.85, 12.5);
  k.deco(2.8, 0.17, 0.23, oak, 0, 4.64, 12.5);
}
