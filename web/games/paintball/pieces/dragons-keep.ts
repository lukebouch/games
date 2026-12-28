// The keep grows out of the same blue rock as the mountain. Its royal colours are peacock and pomegranate.
import { door, type Kit } from '../../../engine/kit.ts';
import { both, glow } from '../../../engine/pieces/parts.ts';
import { num } from '../../../engine/pieces/piece.ts';
import { piece } from './piece.ts';

const granite = '#758198';
const shadow = '#46546f';
const ashlar = '#acb5c2';
const chalk = '#ede4cf';
const gold = '#ffbb37';
const light = '#ffdc7c';
const iron = '#302740';
const tile = '#117584';
const deep = '#13455e';
const silk = '#c52048';
const wine = '#7f173b';
const jade = '#47ffde';

// A golden eye set into a swallowtail, suspended from a crossbar.
function standard(k: Kit, x: number, y: number, z: number) {
  k.deco(3.9, 0.16, 0.18, gold, x, y, z);
  k.deco(3, 5, 0.12, silk, x, y - 5, z, { breeze: [0.67, 0] });
  for (const s of both) {
    k.deco(0.15, 5, 0.14, gold, x + s * 1.35, y - 5, z, { breeze: [0.67, 0] });
    k.deco(1, 0.78, 0.12, silk, x + s, y - 5.78, z, { breeze: [0.8, 0.67] });
    k.deco(0.48, 0.6, 0.12, silk, x + s * 1.26, y - 6.37, z, { breeze: [0.9, 0.8] });
  }
  for (const [w, h, c, d] of [
    [1.9, 0.47, gold, 0.15],
    [1.28, 1.05, gold, 0.17],
    [0.55, 1.58, light, 0.18],
    [0.24, 0.87, wine, 0.2],
  ] as const)
    k.deco(w, h, d, c, x, y - 2.7 - h / 2, z, { breeze: [0.45, 0.29] });
}

// Both square sections of the lantern are bevelled at the corners. Recessed windows glow even at noon.
function turret(k: Kit, x: number, y: number, z: number, w: number, h: number) {
  const section = (wide: number, bottom: number, height: number, c: string) => {
    k.off(wide, height, wide * 0.72, c, x, bottom, z);
    k.off(wide * 0.72, height, wide, c, x, bottom, z);
  };
  section(w, y, h, granite);
  for (const a of [0.12, 0.65, 0.9]) {
    section(w + 0.28, y + a * h, 0.46, ashlar);
    section(w + 0.35, y + a * h - 0.18, 0.2, shadow);
  }
  for (const s of both) {
    for (const i of both) {
      k.deco(w * 0.15, h, 0.32, ashlar, x + w * 0.28 * i, y, z + s * w * 0.5);
      k.deco(0.32, h, w * 0.15, ashlar, x + w * 0.5 * s, y, z + w * 0.28 * i);
    }
    for (const a of [0.33, 0.78]) {
      const b = y + h * a;
      for (const i of [-1, 0, 1]) {
        const tx = i * w * 0.131;
        const tall = i === 0 ? 2.7 : 1.9;
        k.deco(w * 0.115, tall + 0.44, 0.18, shadow, x + tx, b - 1.1, z + s * w * 0.5);
        k.deco(w * 0.069, tall, 0.21, light, x + tx, b - 0.91, z + s * w * 0.5, glow);
        k.deco(0.18, tall + 0.44, w * 0.115, shadow, x + s * w * 0.5, b - 1.1, z + tx);
        k.deco(0.21, tall, w * 0.069, light, x + s * w * 0.5, b - 0.91, z + tx, glow);
      }
    }
  }
  section(w + 0.8, y + h - 0.2, 0.63, ashlar);
  section(w + 1, y + h + 0.42, 0.23, gold);
  const rise = w * 0.143;
  for (let i = 0; i < 8; i++) {
    const wide = (w + 1.32) * (1 - i * 0.116);
    section(wide, y + h + 0.65 + i * rise, rise + 0.01, i % 3 ? tile : deep);
  }
  const top = y + h + 0.65 + 8 * rise;
  k.deco(0.48, 2.72, 0.48, gold, x, top, z);
  k.deco(0.82, 0.82, 0.82, light, x, top + 1, z, { rz: Math.PI / 4, ...glow });
  for (let i = 0; i < 5; i++)
    k.deco(0.78, 1.15 - i * 0.16, 0.17, silk, x + 0.5 + i * 0.75, top + 1.66 + i * 0.12, z + 0.19 * Math.sin(i * 1.6), {
      breeze: 0.2 + i * 0.19,
    });
}

piece('Landmarks', 'ground', 'Spire of the keep', { w: num(8, 5, 11), h: num(20, 13, 29) }, (k, { w, h }) =>
  turret(k, 0, 0, 0, w, h),
);

// Granite guardians sit astride the gate piers. Each has a stepped wing, folded paws and a lit pair of eyes.
function guardian(k: Kit, x: number, s: number) {
  const stone = (w: number, h: number, d: number, c: string, u: number, y: number, z: number, rx = 0) =>
    k.deco(w, h, d, c, x + u * s, y, z, { rx });
  stone(3.6, 4.1, 3.9, shadow, 0, 1.3, 0.6);
  stone(2.5, 4.8, 2.5, granite, -0.28, 3.5, 1.07, 0.32);
  stone(1.57, 3.8, 0.41, ashlar, -0.28, 3.6, 2.38, 0.32);
  for (let i = 0; i < 5; i++) {
    stone(1.18, 6.7 - i * 0.44, 1.45, i % 2 ? shadow : granite, 1.55 + i * 0.79, 3.5 + i * 0.89, 1.94, -0.23);
    stone(1.23, 0.54, 1.6, ashlar, 1.55 + i * 0.79, 9.93 + i * 0.45, 1.22, -0.23);
  }
  stone(3.2, 2.35, 2.8, ashlar, -0.47, 7.1, 2);
  stone(2.35, 1.13, 2.48, granite, -0.47, 7.27, 3.8);
  stone(2.1, 0.54, 2.3, shadow, -0.47, 6.48, 3.69, 0.09);
  for (const i of both) {
    stone(0.56, 2.4, 0.58, chalk, -0.47 + i * 1.15, 8.83, 1.19, -0.61);
    stone(0.43, 1.44, 0.44, gold, -0.47 + i * 1.15, 10.43, 0.2, -0.43);
    stone(0.54, 0.47, 0.24, iron, -0.47 + i * 1.13, 8.22, 3.42);
    k.deco(0.41, 0.3, 0.28, jade, x + s * (-0.47 + i * 1.13), 8.31, 3.44, glow);
    stone(0.33, 0.21, 0.37, shadow, -0.47 + 0.72 * i, 8.36, 4.62);
    stone(0.26, 0.52, 0.28, chalk, -0.47 + i * 0.89, 6.88, 4.61);
    stone(1.24, 1.44, 2.11, granite, i * 1.22, 1.26, 2.12);
    for (let j = -1; j <= 1; j++) stone(0.31, 0.51, 0.92, chalk, i * 1.22 + j * 0.4, 1.33, 3.21);
  }
  k.lamps.push({ x, y: 7.27, z: 4.29, i: 10, night: true, halo: jade });
}

piece('Walls and forts', 'ground', 'Wyrm gate', {}, k => {
  // Six metres of wall walk. A cross-passage under it lets the sentries fall back on either stair.
  k.wall('x', 0, -0.65, 44, 7.4, [door(0, 7, 5.75)], granite, 0, 1.3, ashlar);
  k.slab([-22, -6, 22, 0], 8, ashlar, [], 0.6);
  k.rail('x', 0, 8, -0.36, 44, [[-16, 4.6]], 0.78, granite, 0.7);
  k.merlons('x', 0, -0.36, 44, 8.78, ashlar, [[-16, 4.6]], 0.7, 1.45, 2.5, 1.15);
  for (const s of both) {
    k.stairs(16 * s, 0, -13.75, 3.5, 16, 's', ashlar, 0.5, 0.5);
    k.deco(17.9, 0.62, 0.26, shadow, s * 13, 6.66, 0);
    k.deco(17.9, 0.28, 0.26, chalk, s * 13, 7.23, 0);
    for (let i = 0; i < 8; i++) k.deco(0.56, 0.86, 0.66, ashlar, s * (5 + 2.24 * i), 6.12, 0);
    for (const x of [4.8, 12, 18.5]) {
      k.off(1.28, 7.4, 1, shadow, s * x, 0, -1.8);
      k.bracket(s * x, 2.8, -2.3, 'n');
    }
    k.off(2.8, 7.4, 2.6, granite, s * 6.6, 0, -2.4);
    k.off(1, 2, 3, granite, s * 6.6, 8, -2.5);
    k.bracket(6.6 * s, 9.66, -4, 'n');
    k.deco(1.2, 5.6, 1.23, chalk, s * 4.1, 0, 0.02);
    k.deco(1.6, 0.4, 1.56, gold, s * 4.1, 4.46, 0.02);
    for (let i = 0; i < 4; i++) k.deco(1.21, 0.58, 1.16, chalk, s * (3.45 - i * 0.86), 4.77 + i * 0.54, 0);
    k.off(5, 11.3, 4, shadow, s * 7.96, -10, 2);
    k.deco(5.3, 0.44, 4.4, ashlar, 7.96 * s, 0.88, 2);
    guardian(k, 7.96 * s, s);
    standard(k, s * 18.9, 7.34, 0.28);
    k.lantern(s * 4.14, 3.36, 0.88, 9);
    k.bracket(s * 12, 4.5, -16, 's');
    k.off(1.35, 7.4, 1.35, granite, s * 3.9, 0, -5.32);
    k.off(1.4, 2.3, 1.4, shadow, s * 6.8, 0, -9.1);
    k.deco(1.7, 0.25, 1.7, chalk, s * 6.8, 2.16, -9.1);
    k.lantern(s * 6.8, 2.62, -9.1);
  }
  // The portcullis is up. The empty space below it is the full width of the drawbridge lane.
  for (let i = -4; i <= 4; i++) k.deco(0.23, 2, 0.27, iron, 0.73 * i, 4.27, -0.44);
  k.deco(6.83, 0.22, 0.32, iron, 0, 4.94, -0.44);
  k.deco(1.02, 1.02, 0.41, gold, 0, 6.08, 0.63, { rz: Math.PI / 4 });
  k.deco(0.6, 0.6, 0.42, jade, 0, 6.29, 0.67, { rz: Math.PI / 4, ...glow });
  k.hang(0, 7.4, -3, 2.1);
  // A broken line of cover stops the front door seeing all the way to the egg.
  k.cover(0, -10, 4, 1.35, granite, 2.22);
  k.deco(2.05, 1.84, 0.1, silk, 0, 0.31, -9.3);
  k.deco(0.79, 0.79, 0.12, gold, 0, 0.98, -9.21, { rz: Math.PI / 4 });
});

piece('Buildings', 'ground', 'Dragon throne', {}, k => {
  // Front, rear and side entrances to the royal chamber. A skylight opens right above the nest.
  k.wall('x', 0, 9.5, 25, 13, [door(-8, 3.5, 4.2), door(0, 5, 6.5), door(8, 3.5, 4.2)], ashlar, 0, 1, chalk);
  k.wall('x', 0, -9.5, 25, 13, [door(-7.5, 3.6, 4.5), door(7.5, 3.6, 4.5)], granite, 0, 1, chalk);
  k.slab([-12.5, -10, 12.5, 10], 13.8, shadow, [[-3.5, -3.5, 3.5, 3.5]], 0.8, { off: true });
  k.deco(24, 0.018, 18, shadow, 0, 0, 0);
  k.deco(7.6, 0.026, 18.98, wine, 0, 0, 0);
  k.deco(6.9, 0.04, 18.98, silk, 0, 0, 0);
  for (const s of both) {
    k.wall('z', 12 * s, 0, 18, 13, [door(-2, 4, 4)], granite, 0, 1, chalk);
    k.deco(0.12, 0.044, 18.9, gold, s * 3.26, 0, 0);
    k.deco(24.8, 0.8, 1, deep, 0, 13.8, s * 9.6);
    k.deco(1, 0.8, 19, deep, s * 12, 13.8, 0);
    k.deco(8, 0.36, 0.4, gold, 0, 12.85, s * 3.69);
    k.deco(0.4, 0.36, 7, gold, s * 3.69, 12.85, 0);
    for (const t of both) {
      // Ribbed vaults spring from four piers. The inner toes give cover just inside the capture lines.
      const x = s * 4.5,
        z = t * 3.5;
      k.off(1.34, 13, 1.34, granite, x, 0, z);
      k.off(1.86, 2.18, 1.86, shadow, x, 0, z);
      k.deco(2, 0.27, 2, chalk, x, 2.1, z);
      for (const y of [0.22, 2.39, 8.5, 11.7]) k.deco(1.6, 0.22, 1.6, gold, x, y, z);
      for (let i = 0; i < 4; i++) {
        k.deco(1.6, 1.2 + i * 0.62, 1.2, ashlar, x - s * i, 10 + i * 0.62, z + t * 0.6);
        k.deco(1.2, 1.2 + i * 0.62, 1.6, ashlar, x + s * 0.6, 10 + i * 0.62, z - t * i);
      }
      k.bracket(x, 4, z - t * 0.67, t === 1 ? 'n' : 's');
      k.lamp(x * 2, 5.4, t * 6.3, 12);
      k.deco(0.09, 7.6, 0.09, gold, x * 2, 5.46, t * 6.3);
      k.deco(0.6, 0.66, 0.6, light, x * 2, 5.23, t * 6.3, glow);
      // Backlit narrow panes down the sides.
      for (let j = -2; j <= 2; j++) {
        k.deco(0.14, 4.4 - Math.abs(j) * 0.58, 0.59, j % 2 ? jade : light, 11.45 * s, 5.2, t * 4.44 + 0.8 * j, glow);
      }
    }
    standard(k, s * 3.8, 12.6, 10.98);
    standard(k, s * 4.4, 10, -8.83);
    k.off(1.3, 13, 1.5, granite, s * 5, 0, 10.38);
    k.deco(1.52, 0.48, 1.78, gold, s * 5, 5.8, 10.38);
    // The outer gallery makes two turns between each door and the reinforcement room.
    k.cover(s * 7.5, -12.5, 6.8, 1.1, shadow, 3.3);
    k.cover(s * 14.5, -14.5, 1.1, 8.9, granite, 3.3);
    k.cover(s * 17.35, -8, 3, 1.3, granite, 2.5);
    k.bracket(s * 14.5, 2.4, -10.05, 's');
    k.bracket(s * 7.5, 2.6, -13.05, 'n');
    // A second set of colours and a vaulted lintel at the inner face guide returning guards.
    standard(k, s * 3.3, 9.8, -10.18);
    k.deco(4.4, 0.35, 0.36, chalk, s * 7.5, 4.53, -10.18);
    for (const t of both) {
      k.deco(0.5, 4.63, 0.38, ashlar, s * 7.5 + t * 2.1, 0, -10.18);
      k.deco(0.5, 0.45, 0.38, gold, s * 7.5 + t * 2.1, 4, -10.24);
    }
    k.bracket(s * 12.5, 2.6, 2, s === 1 ? 'e' : 'w');
  }
  // Sun window over the royal doors.
  for (let i = -4; i <= 4; i++) {
    const h = 4.7 - 0.7 * Math.abs(i);
    k.deco(0.54, h, 0.2, shadow, i * 0.54, 9.54 - h / 2, 10.08);
    k.deco(0.38, h - 0.5, 0.23, i % 2 ? jade : light, i * 0.54, 9.79 - h / 2, 10.11, glow);
  }
  k.deco(1.55, 1.55, 0.23, gold, 0, 8.8, 10.34, { rz: Math.PI / 4 });
  k.deco(0.84, 0.84, 0.28, jade, 0, 9.15, 10.37, { rz: Math.PI / 4, ...glow });
  // Crown-backed throne and its two armrests.
  k.off(5.2, 0.46, 2.9, ashlar, 0, 0, -7.5);
  k.off(3.6, 0.75, 2, wine, 0, 0.46, -7.6);
  k.off(3.8, 4.1, 0.67, iron, 0, 1.2, -8.36);
  k.deco(3.34, 3.82, 0.28, silk, 0, 1.16, -7.98);
  for (let i = -2; i <= 2; i++) {
    const h = 1.6 - Math.abs(i) * 0.36;
    k.deco(0.79, h, 0.74, gold, i * 0.79, 5.08, -8.37);
    k.deco(0.53, 0.53, 0.54, jade, i * 0.79, 5.01 + h, -8.37, { rz: Math.PI / 4, ...glow });
  }
  for (const s of both) {
    k.off(0.44, 1.68, 2, gold, s * 1.72, 0.46, -7.6);
    k.deco(0.44, 4.32, 0.5, gold, s * 1.72, 1.1, -8.08);
  }
  // Flush inlaid sunburst. Keep the middle clear for standing players and navigation.
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6;
    k.deco(0.82, 0.025, 0.18, gold, 2.16 * Math.sin(a), 0.041, 2.16 * Math.cos(a), { ry: a });
    k.deco(0.48, 0.025, 0.42, jade, 1.5 * Math.sin(a), 0.041, 1.5 * Math.cos(a), { ry: a, ...glow });
  }
  k.lamps.push({ x: 0, y: 2.65, z: 0, i: 16, halo: jade });
});
