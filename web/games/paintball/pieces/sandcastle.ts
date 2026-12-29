// A fort pressed out of wet sand, with the moulds still on the towers.
import { C, type Kit } from '../../../engine/kit.ts';
import { both, TAU } from '../../../engine/pieces/parts.ts';
import { colour, num } from '../../../engine/pieces/piece.ts';
import { piece } from './piece.ts';

const sand = '#efb964';
const crust = '#ffdc8c';
const damp = '#cf8a47';
const ivory = '#fff7d5';
const gold = '#ffbf17';
const aqua = '#00b6bc';
const coral = '#fa4044';
const blue = '#167ac8';
const colours = [coral, gold, aqua, ivory];

// Each light is a single coloured bulb on a string, also visible along the battlements by day.
function bulb(k: Kit, x: number, y: number, z: number, c: string) {
  k.deco(0.27, 0.35, 0.27, c, x, y - 0.17, z, { glow: true });
  k.lamps.push({ x, y, z, i: 5, night: true });
}

function starfish(k: Kit, x: number, y: number, z: number, r: number, c: string) {
  for (let i = 0; i < 5; i++) {
    const a = (i * TAU) / 5 + 0.2;
    k.deco(0.34 * r, r, 0.14 * r, c, x - Math.sin(a) * r * 0.45, y + (Math.cos(a) * 0.45 - 0.5) * r, z, { rz: a });
  }
  k.deco(0.35 * r, 0.35 * r, 0.12 * r, ivory, x, y - 0.18 * r, z + 0.07 * r, { rz: 0.2 });
}

// Thick scoops of sand. Deeper, darker bands down low, pale crumbs along the top.
piece('Cover and props', 'ground', 'Sandworks', { w: num(5, 2, 16), h: num(2.1, 0.8, 5) }, (k, { w, h }) => {
  k.footing(w + 0.6, h * 0.28, 2.4, damp);
  k.off(w, h * 0.72, 1.8, sand, 0, h * 0.28, 0);
  k.deco(w + 0.06, 0.17, 1.85, crust, 0, h - 0.16, 0);
  for (let i = 0; i < Math.floor(w); i++) {
    const x = i - (Math.floor(w) - 1) / 2;
    k.deco(k.rnd(0.24, 0.7), k.rnd(0.08, 0.22), 0.26, i % 2 ? damp : crust, x, k.rnd(0.35, 0.62) * h, 0.82);
  }
  for (const s of both) {
    k.off(0.92, 0.32, 1.6, crust, s * (w / 2 - 0.48), h, 0);
    k.deco(0.62, 0.22, 0.5, sand, s * (w / 2 + 0.46), 0, 0.92);
  }
  if (h >= 2) starfish(k, -w * 0.22, h * 0.58, 0.95, 0.44, coral);
});

// A promenade you can stand on. Turn the outside face towards the sea.
// A zero-width arch leaves the whole length solid.
const walk = 5.5;
piece('Walls and forts', 'ground', 'Sand curtain', { w: num(20, 6, 42), gate: num(0, 0, 6) }, (k, { w, gate }) => {
  const gap = gate / 2;
  k.box(w, 1.3, 4, sand, 0, walk - 1.3, 0);
  for (const s of both) {
    const x = (s * (w + gate)) / 4;
    const l = (w - gate) / 2;
    if (l > 0) {
      k.box(l, 4.2, 4, sand, x, 0, 0);
      k.deco(l, 0.67, 0.16, damp, x, 0, 2.04);
      k.deco(l, 0.21, 0.12, crust, x, 0.67, 2.04);
      for (let i = 1; i < l; i += 2.3) {
        const xx = s * (gap + i);
        k.deco(0.64, 0.2, 0.09, damp, xx, 1.25 + 1.8 * k.rnd(), 2.01);
        k.deco(0.38, 0.17, 0.09, crust, xx - 0.37, 1 + 2.5 * k.rnd(), 2.01);
      }
    }
    if (gate) {
      for (let i = 0; i < 3; i++) {
        const a = s * (gap - 0.24 * i);
        k.off(0.48, 0.38, 4, crust, a, 3.06 + i * 0.38, 0);
        k.deco(0.65, 0.38, 0.26, ivory, a, 3.06 + i * 0.38, 2.11);
      }
      k.bracket(s * (gap + 0.6), 2.65, 2, 's');
      k.bracket(s * (gap + 0.6), 2.65, -2, 'n');
    }
  }
  k.deco(w, 0.24, 0.3, damp, 0, 4.81, 2.09);
  k.deco(w, 0.46, 0.5, crust, 0, 5.05, 2.1);
  k.off(w, 0.76, 0.7, sand, 0, walk, 1.65);
  const n = Math.round(w / 3);
  for (let i = 0; i < n; i++) {
    const x = w * ((i + 0.5) / n - 0.5);
    k.off(1.45, 1.07, 0.86, crust, x, walk + 0.76, 1.65);
    k.deco(1.55, 0.16, 1, ivory, x, walk + 1.7, 1.65);
    if (i % 2 === 0) k.bracket(x, walk + 1.16, 1.22, 'n');
  }
});

// Round off the corners in metre-wide bites. Keep a flat spine for the ladder, all the way to the rim.
piece('Walls and forts', 'ground', 'Pail tower', { c: colour(aqua), h: num(9, 8, 14, 1) }, (k, { c, h }) => {
  const layers = [4.45, 4.1, 3.85, 3.6, 3.35];
  const heights = [0, 0.72, h * 0.32, h * 0.56, h * 0.78, h];
  for (const [i, r] of layers.entries()) {
    const y = heights[i],
      rise = heights[i + 1] - y;
    const shade = i === 0 ? ivory : c;
    const flags = { off: i < 4 };
    k.box(2 * r - 2, rise, 2 * r, shade, 0, y, 0, flags);
    for (const side of both) k.box(1, rise, 2 * r - 2, shade, side * (r - 0.5), y, 0, flags);
    if (i < 4) k.deco(2 * r - 1.96, 0.16, 0.1, i === 0 ? gold : ivory, 0, heights[i + 1] - 0.18, r);
  }
  k.box(1.8, h, 1.1, c, 0, 0, -3.9);
  k.ladder(0, -4.45, 0, h, 'n', ivory);
  // The bail drops around the front, held by two white studs.
  for (const s of both) {
    k.deco(0.64, 0.64, 0.71, ivory, s * 3.7, h * 0.32, 3.12);
    k.deco(0.4, 0.42, 1.46, gold, s * 3.7, h * 0.32 + 0.1, 3.93);
    k.deco(0.42, 1.65, 0.44, gold, s * 3.33, h * 0.32 - 1.33, 4.58, { rz: -s * 0.52 });
    k.deco(0.42, 1.72, 0.44, gold, s * 2.28, h * 0.32 - 2.35, 4.58, { rz: -s * 1.13 });
    k.off(0.58, 0.95, 4.7, ivory, s * 3.05, h, 0);
    k.off(1.32, 1.02, 0.66, ivory, s * 1.65, h, 2.98);
    k.off(1.24, 0.94, 0.62, ivory, s * 1.65, h, -2.98);
    k.off(0.8, 0.88, 1.14, c, s * 3.05, h + 0.95, 0);
    bulb(k, s * 3.05, h + 2.02, 0, gold);
  }
  k.deco(3.23, 0.42, 0.44, gold, 0, h * 0.32 - 2.19, 4.58);
  starfish(k, 0, h * 0.67, 3.69, 1.32, ivory);
  k.off(1.64, 1.84, 0.72, c, 0, h, 2.95);
  // Little swallowtails, all blowing the same way.
  k.deco(0.14, 4.2, 0.14, ivory, 1.7, h + 0.94, -3);
  k.deco(0.25, 0.27, 0.25, gold, 1.7, h + 5.1, -3, { glow: true });
  for (let j = 0; j < 5; j++) {
    k.deco(
      0.76,
      1.62 - j * 0.27,
      0.16,
      j === 1 ? ivory : c,
      2.1 + 0.72 * j,
      h + 3.27 + 0.13 * j + 0.18 * Math.sin(j * 1.5),
      -3,
    );
  }
});

piece('Walls and forts', 'ground', 'Crown gate', {}, k => {
  for (const s of both) {
    k.stairs(s * 5.35, 0, -8.3, 2.5, 11, 's', sand);
    k.off(1.6, 3.35, 0.85, crust, s * 4.8, 0, 2.42);
    k.off(1.25, 1.2, 0.76, crust, s * 4.8, 3.35, 2.38);
    k.deco(1.3, 2.8, 0.1, aqua, s * 4.8, 1.45, 2.9);
    starfish(k, s * 4.8, 3.16, 3, 0.58, gold);
  }
  // A gold three-point crown over the arch repeats on the throne.
  crown(k, 0, 4.46, 2.55, 1.2);
});

function crown(k: Kit, x: number, y: number, z: number, s: number) {
  k.deco(3 * s, 0.82 * s, 0.35 * s, gold, x, y, z);
  for (const a of [-1, 0, 1]) {
    k.deco(0.7 * s, (a ? 0.55 : 0.94) * s, 0.35 * s, gold, x + a * 1.15 * s, y + 0.82 * s, z);
    k.deco(0.36 * s, 0.36 * s, 0.38 * s, a ? coral : aqua, x + a * 1.15 * s, y + (a ? 1.27 : 1.66) * s, z, {
      rz: Math.PI / 4,
      glow: true,
    });
  }
  k.deco(3.2 * s, 0.18 * s, 0.47 * s, ivory, x, y, z);
  k.deco(0.45 * s, 0.45 * s, 0.12 * s, aqua, x, y + 0.29 * s, z + 0.2 * s, { rz: Math.PI / 4 });
}

piece('Landmarks', 'ground', 'Sand throne', {}, k => {
  k.off(3.8, 3.45, 1.15, sand, 0, 0, 0);
  k.off(2.8, 0.85, 1.62, crust, 0, 0, 1.38);
  k.deco(2.38, 0.2, 1.47, coral, 0, 0.85, 1.3);
  k.deco(2.38, 2.13, 0.18, coral, 0, 1, 0.61);
  for (const s of both) {
    k.off(0.74, 1.48, 2.52, sand, s * 1.55, 0, 0.96);
    k.off(0.78, 0.22, 2.55, ivory, s * 1.55, 1.48, 0.96);
    k.off(0.72, 2.32, 0.84, crust, s * 1.55, 1.7, 0);
    k.lantern(s * 1.55, 4.25, 0);
  }
  crown(k, 0, 3.23, 0.51, 0.9);
  // One tall, striped parasol on a single mast behind the seat. Stepped concentric courses
  // of overlapping wedges so that the underside reads from the courtyard too.
  k.off(0.64, 16, 0.64, ivory, 0, 0, -0.48);
  for (let j = 0; j < 9; j++) k.deco(0.69, 0.4, 0.69, coral, 0, 4.2 + j * 1.24, -0.48);
  for (let i = 0; i < 16; i++) {
    const a = (TAU * i) / 16;
    const c = i % 2 ? ivory : coral;
    const dx = Math.sin(a),
      dz = Math.cos(a);
    for (let j = 0; j < 8; j++) {
      const r = 0.62 + j * 1.22;
      const y = 16.34 - 0.18 * r - 0.021 * r * r;
      k.deco(
        0.398 * r + (i % 2 ? 0.04 : 0.42),
        i % 2 ? 0.57 : 0.51,
        1.46,
        c,
        r * dx,
        y - (i % 2 ? 0.03 : 0),
        r * dz - 0.48,
        { ry: a },
      );
      if (j === 7) {
        k.deco(3.82, 0.82, 0.32, c, 9.75 * dx, y - 0.75, 9.75 * dz - 0.48, { ry: a });
        k.deco(3.87, 0.2, 0.39, gold, 9.75 * dx, y - 0.84, 9.75 * dz - 0.48, { ry: a });
        bulb(k, 9.75 * dx, y - 1.08, 9.75 * dz - 0.48, i % 2 ? gold : ivory);
      }
    }
  }
  k.deco(1.72, 0.75, 1.72, gold, 0, 16.65, -0.48);
  k.deco(1, 0.61, 1, ivory, 0, 17.4, -0.48);
  crown(k, 0, 17.98, -0.48, 1.56);
});

// The handle spans the deep part. Both the grip and the scoop sit on sand,
// so a player wading across the moat can come up on either side.
piece('Getting about', 'ground', 'Shovel bridge', { c: colour(coral) }, (k, { c }) => {
  k.box(3.2, 0.38, 12, gold, 0, -0.3, 0);
  k.deco(1.86, 0.024, 8.2, '#ffda47', 0, 0.08, 0);
  k.box(6.8, 0.38, 4, c, 0, -0.26, -4.4);
  k.box(5.6, 0.38, 1, c, 0, -0.26, -6.9);
  k.box(4.6, 0.38, 1, c, 0, -0.26, -2);
  for (const s of both) {
    k.off(0.39, 0.69, 4, ivory, s * 3.22, 0.12, -4.4);
    k.deco(0.26, 0.08, 3.2, ivory, s * 1.64, 0.12, -4.38);
    k.box(1.24, 0.41, 3.5, c, s * 2.1, -0.24, 5.36);
  }
  k.box(4.8, 0.42, 0.94, c, 0, -0.24, 4);
  k.box(5.45, 0.42, 1.12, c, 0, -0.24, 7);
  k.deco(2.87, 0.05, 1.14, ivory, 0, 0.18, 7);
});

piece('Terrain and water', 'ground', 'Tideline', { w: num(80, 20, 160, 2) }, (k, { w }) => {
  for (let x = -w / 2; x < w / 2; x++) {
    const shore = Math.round(Math.cos(x * 0.33) + 0.6 * Math.sin(x * 0.51));
    k.tint(x, shore - 2, x + 1, shore, '#eeb977');
    k.dig(x, shore, x + 1, 8, (_, z) => -Math.min(1.3, 0.45 * (1 + z - shore)), '#e2b277');
    k.water(x, shore, x + 1, 8, -0.6);
    if (k.rnd() < 0.7) k.deco(1, 0.04, 0.32, ivory, x + 0.5, -0.61, shore + 1.25);
  }
});

piece('Cover and props', 'ground', 'Landing dinghy', { c: colour(coral) }, (k, { c }) => {
  k.box(4, 1.14, 8, blue, 0, -1.3, 0);
  k.box(3.8, 0.22, 7.7, ivory, 0, -0.16, 0);
  for (const s of both) {
    const x = s * 2.08;
    k.off(1.25, 1.58, 7.8, c, x, -0.8, 0);
    k.off(0.91, 0.19, 7.6, c, x, 0.78, 0);
    for (const z of [-2.66, 2.66]) {
      k.deco(1.28, 1.33, 0.55, ivory, x, -0.53, z);
      k.deco(0.95, 0.19, 0.55, ivory, x, 0.8, z);
      k.deco(0.25, 0.28, 0.32, C.ink, x, 0.96, z);
    }
    k.deco(0.11, 0.12, 5.5, ivory, x, 1, 0);
    k.off(4.14, 1.52, 1.22, c, 0, -0.8, s * 4.03);
    k.off(3.4, 0.2, 0.9, c, 0, 0.72, s * 4.03);
    k.off(2.94, 0.42, 0.73, ivory, 0, 0.06, s * 1.57);
    k.deco(0.18, 0.16, 5.5, gold, x * 1.12, 1.07, 0.29);
    k.deco(0.59, 0.19, 1.54, blue, x * 1.12, 1.05, 2.88);
  }
  k.off(1.25, 1.6, 1.14, C.ink, 0, -0.47, 4.58);
  k.deco(1.32, 0.28, 1.24, ivory, 0, 1.1, 4.58);
  k.deco(1.33, 0.14, 1.25, coral, 0, 1.14, 4.58);
  k.lantern(0, 1.62, 4.58);
});

// The big ducks float in the moat, a smaller clockwork one guards the hoard.
piece('Cover and props', 'ground', 'Rubber duck', {}, k => {
  k.off(1.5, 0.92, 2.05, gold, 0, -0.18, 0, { voice: 'quack' });
  k.off(1.04, 1, 1.06, '#ffdc2d', 0, 0.74, 0.49, { voice: 'quack' });
  k.deco(0.88, 0.25, 0.62, '#ff7818', 0, 0.94, 1.28);
  k.deco(0.88, 0.47, 0.53, gold, 0, 0.57, -0.83, { rx: 0.31 });
  for (const s of both) {
    k.deco(0.17, 0.18, 0.12, C.ink, s * 0.3, 1.36, 1.02);
    k.deco(0.07, 0.07, 0.06, ivory, s * 0.3 - 0.03, 1.45, 1.08);
    k.deco(0.35, 0.51, 1.23, '#ffe358', s * 0.74, 0.21, -0.14);
  }
});

// Strings between the poles make the breach and tunnel mouth readable in the dark.
piece('Cover and props', 'ground', 'Beach bunting', { w: num(8, 4, 20) }, (k, { w }) => {
  for (const s of both) {
    k.off(0.25, 4.3, 0.25, ivory, (s * w) / 2, 0, 0);
    for (let i = 0; i < 4; i++) k.deco(0.29, 0.42, 0.29, coral, (s * w) / 2, 0.12 + i, 0);
    bulb(k, (s * w) / 2, 4.51, 0, gold);
  }
  const n = Math.round(w);
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n,
      x = w * (u - 0.5);
    const h = 4.17 - Math.sin(Math.PI * u) * 0.7;
    k.deco(w / n + 0.08, 0.065, 0.065, C.ink, x, h, 0, { rz: (-Math.cos(Math.PI * u) * 2.2) / w });
    k.deco(0.69, 0.42, 0.09, colours[i % 4], x, h - 0.41, 0);
    k.deco(0.36, 0.22, 0.09, colours[i % 4], x, h - 0.63, 0);
  }
});

// Drip castles flank the giant buckets, with their lanterns facing the beach.
piece('Walls and forts', 'ground', 'Drip castle', { c: colour(aqua) }, (k, { c }) => {
  for (let i = 0; i < 5; i++) {
    const width = 5.15 - 0.32 * i;
    const y = i * 1.26;
    k.off(width, 1.26, width, i === 0 ? damp : sand, 0, y, 0);
    k.deco(width + 0.12, 0.21, width + 0.12, crust, 0, y + 1.05, 0);
    for (const s of both) k.deco(0.25, 0.48, 0.21, crust, s * width * 0.34, y + 0.76, width / 2);
  }
  k.deco(0.84, 1.8, 0.21, '#a56035', 0, 2.47, 2.25);
  k.deco(0.52, 0.29, 0.24, '#a56035', 0, 4.27, 2.24);
  k.deco(1.25, 0.24, 0.63, ivory, 0, 2.36, 2.28);
  k.lantern(0, 2.82, 2.48);
  for (let i = -1; i <= 1; i++) {
    for (const s of both) k.off(0.83, 0.95, 0.88, crust, 1.46 * i, 6.3, s * 1.48);
  }
  for (const s of both) k.off(0.88, 0.95, 0.83, crust, 1.48 * s, 6.3, 0);
  for (let i = 0; i < 6; i++) {
    const width = 2.9 - 0.44 * i;
    k.off(width, 0.56, width, i % 2 === 0 ? sand : crust, 0, 6.3 + 0.56 * i, 0);
  }
  k.deco(0.13, 2.5, 0.13, ivory, 0, 9.65, 0);
  k.deco(1.4, 1, 0.16, c, 0.7, 11.02, 0);
  k.deco(0.75, 0.52, 0.16, c, 1.77, 11.26, 0);
  bulb(k, 0, 12.25, 0, gold);
});

piece('Cover and props', 'ground', 'Shore crab', {}, k => k.mark('crab', 0, 0, 0));

// Coins lead to the bend in the buried passage. X marks the spot.
piece('Mine and sewer dressing', 'underground', 'Treasure trail', {}, k => {
  for (let i = 0; i < 26; i++) {
    const z = 31 - i * 1.35;
    const x = z > 0 ? Math.sin(z * 0.54) * 0.74 : -z * 0.78;
    k.deco(0.24, 0.05, 0.2, i % 3 ? gold : ivory, x, 0, z, { ry: i * 0.91 });
    k.deco(0.16, 0.05, 0.17, gold, x + 0.27, 0, z - 0.19, { ry: i });
  }
  for (const s of both) {
    k.deco(0.31, 1.72, 0.11, coral, 2.5, 1.26, -3.94, { rz: s * 0.72 });
    for (let z = 30; z >= 4; z -= 4) {
      for (let j = 0; j < 3; j++) {
        k.deco(0.23, 0.46 + 0.19 * j, 0.24, j % 2 ? aqua : ivory, s * (1.86 - 0.17 * j), 0, z + 0.22 * j, {
          rz: s * 0.2,
          glow: true,
        });
      }
    }
  }
});

// Painted changing huts break up the long view along the landing beach.
piece('Cover and props', 'ground', 'Beach hut', { c: colour(coral) }, (k, { c }) => {
  k.footing(5.4, 0.35, 4.4, damp);
  k.off(5, 3.12, 4, c, 0, 0.35, 0);
  for (const s of both) {
    for (let i = -2; i <= 2; i++) k.deco(0.44, 3.1, 0.09, ivory, i, 0.36, s * 2);
    for (let i = -1; i <= 1; i++) k.deco(0.09, 3.1, 0.44, ivory, s * 2.5, 0.36, i);
    k.deco(0.14, 3.11, 4.2, ivory, s * 2.47, 0.36, 0);
  }
  k.deco(1.92, 2.76, 0.16, ivory, 0, 0.35, 2.11);
  k.deco(1.62, 2.6, 0.16, blue, 0, 0.35, 2.21);
  k.deco(0.18, 0.18, 0.18, gold, 0.54, 1.5, 2.34);
  for (let i = 0; i < 5; i++) {
    k.off(5.64 - i, 0.32, 4.7, i === 0 ? ivory : c, 0, 3.47 + i * 0.32, 0);
  }
  starfish(k, 0, 4.12, 2.39, 0.53, gold);
  k.lantern(-1.65, 2.26, 2.27);
});
