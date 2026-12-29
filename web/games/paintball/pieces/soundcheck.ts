// The concert faces east. Pink marks the wing by the bridge and turquoise
// the opposite wing by the trailers.
import type { Kit } from '../../../engine/kit.ts';
import { beam, both, glow, TAU, word } from '../../../engine/pieces/parts.ts';
import { choice, colour, num, yes } from '../../../engine/pieces/piece.ts';
import { piece } from './piece.ts';

const ink = '#202039';
const deep = '#100e25';
const steel = '#66738c';
const trim = '#b7c6d2';
const pink = '#e43076';
const pool = '#0bb9ae';
const gold = '#ffb61d';
const white = '#fff5dc';
const mint = '#4dffee';
const rose = '#ff4589';
const violet = '#6841ba';

function light(k: Kit, x: number, y: number, z: number, c: string) {
  k.deco(0.46, 0.22, 0.46, c, x, y, z, glow);
  k.lamps.push({ x, y: y - 0.16, z, i: 8, night: true });
}

// A bright bolt on the sides of the flight cases and the tour bus.
function bolt(k: Kit, x: number, y: number, z: number, s: number, c: string, lit = false) {
  k.deco(0.29 * s, 0.62 * s, 0.05, c, x + 0.06 * s, y - 0.04 * s, z, { rz: -0.54, glow: lit });
  k.deco(0.7 * s, 0.21 * s, 0.06, c, x, y - 0.08 * s, z, { glow: lit });
  k.deco(0.22 * s, 0.64 * s, 0.05, c, x + 0.03 * s, y - 0.54 * s, z, { rz: -0.61, glow: lit });
}

// A sun in shades. The two banks of LED bars beside it move with the show.
function backdrop(k: Kit) {
  k.deco(0.22, 9.7, 23, deep, -8.92, 5.7, 0);
  for (const s of both) {
    k.deco(0.16, 0.13, 23, s < 0 ? mint : rose, -8.74, 10.46 + 4.73 * s, 0, glow);
    k.deco(0.16, 9.48, 0.14, s < 0 ? mint : rose, -8.74, 5.79, 11.42 * s, glow);
    // Towers of unlit pixels behind the level meters.
    for (let i = 0; i < 8; i++) {
      k.deco(0.12, 6.65, 0.51, '#342857', -8.76, 6.55, s * (5.35 + 0.73 * i));
    }
  }
  const y = 10.5;
  for (let i = 0; i < 20; i++) {
    const a = (i * TAU) / 20;
    k.deco(0.16, 0.76, 0.27, i % 2 ? rose : gold, -8.59, y + Math.cos(a) * 4.03 - 0.38, Math.sin(a) * 4.03, {
      rx: a,
      ...glow,
    });
  }
  // Build the stepped outline in flat bands so the smile still reads at a distance.
  for (let i = -6; i <= 6; i++) {
    const w = [6.7, 6.7, 6.5, 6.1, 5.5, 4.5, 2.7][Math.abs(i)];
    k.deco(0.21, 0.51, w, i < -3 ? '#ff761b' : gold, -8.64, y + 0.51 * i - 0.255, 0, glow);
  }
  k.deco(0.16, 0.45, 6.18, deep, -8.46, y + 0.6, 0);
  for (const s of both) {
    k.deco(0.2, 1.12, 2.31, deep, -8.44, y - 0.21, 1.36 * s);
    k.deco(0.2, 0.33, 1.67, deep, -8.44, y - 0.54, 1.36 * s);
    k.deco(0.09, 0.72, 0.27, mint, -8.3, y - 0.03, 1.36 * s + 0.23, { rx: -0.61, ...glow });
    k.deco(0.09, 0.42, 0.14, white, -8.3, y + 0.18, 1.36 * s - 0.31, { rx: -0.61, ...glow });
    k.deco(0.15, 0.52, 0.42, deep, -8.45, y - 1.57, 1.23 * s);
  }
  k.deco(0.15, 0.38, 2.09, deep, -8.45, y - 1.91, 0);
}

// The two giant guitars grow out of the front towers. Build the strings,
// tuning pegs and frets in the same leaning frame as the body.
function guitar(k: Kit, s: number) {
  const angle = s * 0.37;
  const put = (x: number, y: number, z: number, w: number, h: number, d: number, c: string, lit = false) =>
    k.deco(
      w,
      h,
      d,
      c,
      9.1 + x,
      9.3 + y * Math.cos(angle) - z * Math.sin(angle) - h / 2,
      s * 13.46 + y * Math.sin(angle) + z * Math.cos(angle),
      { rx: angle, glow: lit },
    );
  const c = s > 0 ? rose : mint;
  const edge = s > 0 ? '#8e164f' : '#096674';
  for (const [y, h, d] of [
    [-2, 0.53, 2.8],
    [-1.65, 0.6, 4.12],
    [-1, 0.9, 4.9],
    [-0.26, 0.6, 4.25],
    [0.3, 0.6, 3.4],
    [1, 0.95, 4.12],
    [1.65, 0.45, 3.7],
  ]) {
    put(0, y, 0, 1.04, h, d, edge);
    put(0.56, y, 0, 0.18, h, d - 0.26, c, true);
  }
  put(0.64, 2.1, s * 1.35, 0.21, 0.75, 0.68, c, true);
  put(0.7, -0.37, 0, 0.13, 2.75, 2.4, white);
  put(0.7, 0.5, 1.16 * s, 0.13, 1.9, 0.82, white);
  put(0.42, 4.8, 0, 0.68, 7.1, 1.16, gold);
  put(0.78, 4.4, 0, 0.16, 7.5, 0.94, deep);
  put(0.43, 8.98, 0, 0.8, 1.85, 1.27, c, true);
  for (let i = 0; i < 10; i++) put(0.877, 1.25 + 0.68 * i, 0, 0.05, 0.082, 0.92, trim);
  for (const y of [-1.05, -0.2, 0.32]) put(0.84, y, 0, 0.14, 0.31, 1.45, ink);
  for (const j of both) {
    put(0.94, 3.84, j * 0.21, 0.052, 9.92, 0.055, white, true);
    for (let i = 0; i < 3; i++) put(0.45, 8.42 + i * 0.51, j * 0.84, 0.33, 0.23, 0.47, trim);
    put(0.77, -1.05 + j * 0.29, s * 1.65, 0.18, 0.26, 0.26, gold);
  }
}

function truss(k: Kit, x: number, y: number, z: number, length: number) {
  for (const s of both) k.deco(0.22, 0.19, length, trim, x, y + s * 0.51, z);
  const n = Math.round(length / 1.2);
  const d = length / n;
  for (let i = 0; i < n; i++) {
    const line = Math.hypot(d, 1.02);
    k.deco(0.15, 0.13, line, steel, x, y + 0.03, z - length / 2 + (i + 0.5) * d, {
      rx: (i % 2 ? -1 : 1) * Math.atan2(1.02, d),
    });
  }
}

function canopy(k: Kit) {
  // Cut back the shoulders of the roof, leaving the truss line against the skyline.
  k.off(20, 0.56, 10, ink, -0.5, 16.3, 0);
  for (const s of both) {
    const c = s > 0 ? rose : mint;
    k.off(20, 0.56, 5, ink, -0.5, 15.25, s * 7.5);
    k.off(20, 0.56, 5, ink, -0.5, 14.2, s * 12.5);
    for (let i = 0; i < 3; i++) {
      const y = 16.3 - 1.05 * i;
      const z = s * (2.5 + 5 * i);
      k.deco(20.17, 0.22, 5, c, -0.5, y + 0.12, z, glow);
      k.deco(19, 0.05, 1.18, s > 0 ? pink : pool, -0.5, y + 0.56, z);
      for (const a of both) {
        const x = a * (i === 2 ? 6.45 : 8.22);
        k.deco(0.45, y - 13, 0.45, steel, x, 13, z);
        k.deco(0.54, 1, 0.56, ink, x, 12.4, z);
        light(k, x, 12.23, z, i % 2 ? white : c);
      }
    }
    for (const x of [-9.3, 7.9]) {
      k.off(1.4, 12.7, 1.4, ink, x, 1.5, s * 12.9);
      for (const a of both)
        for (const b of both) k.deco(0.16, 12.7, 0.16, trim, x + a * 0.67, 1.5, s * 12.9 + b * 0.67);
      for (let i = 0; i < 9; i++) {
        const lean = (i % 2 ? 1 : -1) * 0.78;
        k.deco(1.87, 0.16, 1.48, steel, x, 2.1 + 1.4 * i, s * 12.9, { rz: lean });
        k.deco(1.47, 0.16, 1.87, steel, x, 2.1 + 1.4 * i, s * 12.9, { rx: lean });
      }
    }
    guitar(k, s);
    // PA arrays hanging either side of the screen.
    k.off(1.4, 7, 1.9, deep, 6.7, 6.3, s * 10.53);
    k.deco(0.19, 1.3, 0.19, steel, 6.7, 13.3, s * 10.53);
    for (let i = 0; i < 7; i++) {
      k.deco(0.16, 0.86, 1.81, ink, 7.47, 6.37 + i, s * 10.53);
      k.deco(0.11, 0.38, 1.2, '#383955', 7.59, 6.62 + i, s * 10.53);
      k.deco(0.11, 0.13, 0.17, c, 7.69, 6.48 + i, s * 10.53, glow);
    }
    k.deco(15.8, 1.35, 0.31, s > 0 ? pink : pool, -0.65, 12.77, s * 12.89);
    word(k, 'LIVE', -0.65, 13.45, s * 13.06, 0.21, white, s, glow);
  }
  truss(k, 8.35, 14, 0, 26);
}

// Covered amplifier cabinets double as barricades. Each face has an inset
// grille with a thin strip of knobs just above it.
function amplifier(k: Kit, x: number, z: number, h: number, w: number, d: number, c: string) {
  k.off(w, h, d, deep, x, 1.5, z);
  const side = w < d;
  const n = Math.ceil(Math.max(w, d) / 1.8);
  const length = Math.max(w, d) / n;
  for (const s of both) {
    const face = (l: number, rise: number, u: number, y: number, colour: string, lit = false) => {
      const inset = 0.023;
      const a = side ? s * (w / 2 + inset) : u;
      const b = side ? u : s * (d / 2 + inset);
      k.deco(side ? 0.05 : l, rise, side ? l : 0.05, colour, x + a, 1.5 + y, z + b, { glow: lit });
    };
    for (let i = 0; i < n; i++) {
      const centre = length * (i - (n - 1) / 2);
      face(length - 0.16, h - 0.52, centre, 0.1, '#393450');
      face(length - 0.16, 0.07, centre, h - 0.35, c, true);
      for (const a of [-0.2, 0, 0.2]) face(0.12, 0.1, centre + a, h - 0.2, trim);
    }
  }
  k.deco(w + 0.06, 0.08, d + 0.06, steel, x, 1.55, z);
  k.deco(w + 0.06, 0.08, d + 0.06, c, x, 1.5 + h - 0.082, z);
}

function drums(k: Kit) {
  // A riser at the back of the point carries a kick drum, toms and cymbals.
  k.off(2.8, 1.2, 5, ink, -7, 1.5, 0);
  k.deco(2.91, 0.12, 5.1, pool, -7, 2.58, 0, glow);
  k.off(1.15, 1.62, 1.62, pink, -6.74, 2.7, 0);
  k.deco(0.09, 1.42, 1.42, white, -6.13, 2.8, 0);
  k.deco(0.08, 0.98, 0.98, ink, -6.06, 3.02, 0, { rx: Math.PI / 4 });
  for (const s of both) {
    k.off(1, 0.81, 0.98, pool, -7, 3.91, s * 1.07);
    k.deco(1.09, 0.11, 1.07, white, -7, 4.72, s * 1.07);
    k.deco(0.1, 2.78, 0.1, trim, -7, 2.7, s * 1.92);
    k.deco(1.32, 0.1, 1.12, gold, -7, 5.28, s * 1.92, { rx: -0.18 * s });
    k.deco(0.29, 0.17, 0.29, gold, -7, 5.35, s * 1.92);
    k.deco(0.13, 1.6, 0.13, steel, -7, 2.7, s * 1.07);
  }
}

piece('Landmarks', 'ground', 'Main stage', {}, k => {
  k.span(-10, 0, -14, 9, 1.5, 14, '#464562');
  // The front and both wing entrances are offset from the square on the deck.
  for (const s of both) {
    k.stairs(-11.75, 0, s * 7, 4, 3, 'e', steel, 0.5, 0.7);
    k.stairs(10.75, 0, s * 6, 4, 3, 'w', steel, 0.5, 0.7);
    k.stairs(s * 5, 0, -15.75, 4, 3, 's', steel, 0.5, 0.7);
    k.off(1, 4.5, 4.5, ink, -9.5, 1.5, s * 11.75);
    const c = s > 0 ? rose : mint;
    k.deco(1.08, 0.18, 6, c, -9.5, 5.14, s * 7, glow);
    k.deco(19.05, 0.18, 0.06, c, -0.5, 1.28, s * 14, glow);
    k.deco(0.12, 0.18, 28, c, s > 0 ? 9 : -10, 1.28, 0, glow);
    k.deco(0.81, 0.44, 0.74, ink, -8.99, 5.48, s * 7);
    light(k, -8.94, 5.29, s * 7, c);
    k.deco(0.66, 0.56, 0.66, ink, 6.7, 5.76, s * 10.53);
    light(k, 6.7, 5.57, s * 10.53, c);
    // Two short booms on the amp stacks keep the flag lit under the roof.
    k.deco(0.11, 1.74, 0.11, steel, 0, 3.59, s * 6.52);
    k.deco(0.11, 0.11, 2.88, steel, 0, 5.23, s * 5.09);
    k.deco(0.54, 0.46, 0.55, ink, 0, 4.84, s * 3.7);
    k.lamp(0, 4.64, s * 3.7, 14);
    for (let i = 0; i < 3; i++) {
      const y = 0.43 + 0.5 * i;
      for (const j of both) {
        k.deco(0.19, 0.08, 0.63, c, -12.03 + 0.7 * i, y, s * 7 + j * 1.6, glow);
        k.deco(0.19, 0.08, 0.63, c, 11.03 - 0.7 * i, y, s * 6 + j * 1.6, glow);
        k.deco(0.63, 0.08, 0.19, c, s * 5 + j * 1.6, y, -16.03 + 0.7 * i, glow);
      }
    }
    // Aisle lamps along the edge and a strip of tape around the apron.
    for (let i = 0; i < 7; i++) {
      const z = s * (i + 0.5) * 1.65;
      k.deco(0.51, 0.042, 0.52, ink, 8.61, 1.5, z);
      k.deco(0.36, 0.048, 0.23, i % 2 ? white : c, 8.61, 1.52, z, glow);
    }
    k.deco(16.8, 0.027, 0.1, trim, -0.5, 1.5, 11.67 * s);
    k.deco(0.12, 0.027, 23.34, trim, 7.9 * s, 1.5, 0);
  }
  k.off(1, 4.5, 9, ink, -9.5, 1.5, 0);
  k.off(1, 8.2, 28, ink, -9.5, 6, 0);
  k.off(1, 1.1, 20, ink, -9.5, 14.2, 0);
  canopy(k);
  backdrop(k);
  drums(k);
  // The cabinets break the line of sight to the flag from all three approaches.
  amplifier(k, 0.3, 6.6, 3.55, 4.5, 1.4, rose);
  amplifier(k, -0.5, -6.5, 2.1, 3, 1.4, mint);
  for (const s of both) amplifier(k, -5.4, s * 4.35, 2.25, 1.3, 3.1, gold);
  amplifier(k, 5.3, -1.55, 2.4, 1.4, 4.8, mint);
  amplifier(k, 5.3, 2.85, 1.32, 1.4, 4, rose);
});

function desk(k: Kit, x: number, c: string) {
  k.off(1.6, 1, 1, deep, x, 5, 22.74);
  k.deco(1.65, 0.08, 1, ink, x, 5.99, 22.74);
  for (let i = -3; i <= 3; i++) {
    const at = x + i * 0.21;
    k.deco(0.05, 0.01, 0.52, trim, at, 6.07, 22.91);
    k.deco(0.16, 0.08, 0.088, i % 2 ? gold : white, at, 6.08, 22.91 + 0.19 * Math.sin(i * 2.34));
    for (const z of [22.35, 22.51]) k.deco(0.11, 0.09, 0.11, i % 3 ? c : white, at, 6.07, z, glow);
  }
}

// Catwalk from the mixing desk to the side of the stage. The skirt stops
// crossfire underneath the desk but leaves the path under the bridge open.
piece('Getting about', 'ground', 'Lighting bridge', {}, k => {
  k.box(8, 5, 7, ink, 0, 0, 25.5);
  k.stairs(0, 0, 34.7, 4, 10, 'n', steel);
  k.box(4.4, 0.46, 22, steel, 0, 4.54, 11);
  k.stairs(0, 1.5, -3.9, 4, 7, 's', steel);
  for (let i = 0; i < 10; i++) {
    k.deco(4, 0.1, 0.18, i % 3 ? white : gold, 0, 0.41 + 0.5 * i, 34.92 - 0.6 * i);
    if (i < 7) k.deco(4, 0.1, 0.18, i % 3 ? white : gold, 0, 1.91 + 0.5 * i, -4.12 + 0.6 * i);
  }
  for (const s of both) {
    const c = s < 0 ? rose : mint;
    const z = 11 + s * 4;
    k.off(0.24, 1.2, 22, ink, s * 2.08, 5, 11);
    truss(k, 2.23 * s, 5.53, 11, 22);
    k.off(0.24, 1.5, 6, s < 0 ? pink : pool, s * 2.08, 6.2, z);
    k.deco(0.29, 0.1, 6, c, s * 2.08, 7.6, z, glow);
    k.deco(0.37, 0.1, 22, c, s * 2.08, 6.12, 11, glow);
    k.deco(0.11, 0.02, 22, gold, s * 1.75, 5, 11);
    k.off(0.7, 4.54, 0.7, ink, s * 1.8, 0, 8);
    for (let i = 0; i < 4; i++) {
      k.deco(0.76, 0.15, 0.76, trim, s * 1.8, i + 0.4, 8);
      beam(k, [0, 5.02, 2 + i * 6], [s * 0.73, 5.02, 2.53 + i * 6], 0.027, white, glow, 0.23);
    }
    for (let i = 0; i < 10; i++) {
      k.deco(0.47, 0.1, 0.21, c, s * 1.69, 0.42 + 0.5 * i, 34.92 - 0.6 * i, glow);
      if (i < 7) k.deco(0.47, 0.1, 0.21, c, s * 1.69, 1.92 + 0.5 * i, -4.12 + 0.6 * i, glow);
    }
    for (const at of [3, 11, 19]) {
      k.deco(0.7, 0.3, 0.7, deep, s * 1.8, 4.24, at);
      light(k, s * 1.8, 4.04, at, c);
    }
    k.off(0.24, 1.2, 7, ink, s * 3.88, 5, 25.5);
    k.off(2, 1.2, 0.24, ink, s * 3, 5, 28.88);
    k.off(1.8, 1.2, 0.24, ink, s * 3.1, 5, 22.12);
    k.deco(2, 0.15, 0.33, c, s * 3, 6.06, 28.88, glow);
    k.deco(0.36, 0.15, 7, c, s * 3.88, 6.06, 25.5, glow);
    k.deco(1.74, 5.1, 0.07, s < 0 ? pink : pool, s * 3, 0.54, 29);
    for (let i = 0; i < 3; i++)
      for (const a of both) {
        beam(k, [s * 3 + a * 0.65, 1.56 + i, 29.08], [s * 3, 2.11 + i, 29.08], 0.17, white, glow);
      }
    k.deco(0.68, 0.4, 0.74, deep, 3 * s, 5.2, 29.3);
    light(k, 3 * s, 4.98, 29.3, c);
    truss(k, 4.05 * s, 4.39, 25.5, 7);
    desk(k, s * 2.93, c);
  }
});

// A maintenance passage for the crew. Follow the cable bundle under the
// stage and surface behind it, between the doors either side of the drums.
piece('Underground', 'underground', 'Cable tunnel', {}, k => {
  k.path(
    [
      [0, 19],
      [0, -14],
      [-16, -14],
    ],
    { w: 4, beams: false, depth: 3.5, c: '#6e7190', lining: '#464562' },
  );
  // Cable trays run overhead and turn the corner above the service door.
  for (const s of both) {
    const c = s < 0 ? rose : mint;
    for (let i = 0; i < 3; i++) {
      const x = s * (1.17 + 0.23 * i);
      const z = -14 - x;
      const sheath = i === 0 ? c : i === 1 ? gold : deep;
      k.deco(0.17, 0.17, 12.98 - z, sheath, x, -0.66, (12.98 + z) / 2, { glow: !i });
      k.deco(x + 9.98, 0.17, 0.17, sheath, (x - 9.98) / 2, -0.66, z, { glow: !i });
    }
    for (let i = 0; i <= 6; i++) k.deco(0.92, 0.38, 0.15, steel, s * 1.42, -0.72, 11.8 - 4 * i);
    for (const x of [-3, -8]) k.deco(0.15, 0.38, 0.92, steel, x, -0.72, -14 + s * 1.42);
    k.deco(0.15, 0.03, 6.1, gold, s * 2.1, 0, 16, glow);
    k.deco(6.1, 0.03, 0.15, gold, -13, 0, -14 + s * 2.1, glow);
  }
  k.deco(5.3, 0.6, 0.55, ink, 0, 0.54, 12);
  k.deco(0.55, 0.6, 5.3, ink, -9, 0.54, -14);
  for (let i = -6; i <= 6; i++) {
    k.deco(0.19, 0.41, 0.57, gold, i * 0.38, 0.62, 12, { rz: 0.44, ...glow });
    k.deco(0.57, 0.41, 0.19, gold, -9, 0.62, -14 + i * 0.38, { rx: 0.44, ...glow });
  }
  for (let i = -1; i <= 1; i++)
    for (const s of both) {
      beam(k, [i * 0.71 - 0.28, -2, -15.92], [i * 0.71 + 0.24, -2 + s * 0.47, -15.92], 0.15, gold, glow);
    }
});

piece(
  'Cover and props',
  'ground',
  'Road case',
  { w: num(3.4, 1.5, 8), c: colour(pool), stack: yes(false) },
  (k, { w, c, stack }) => {
    const h = stack ? 2.6 : 1.3;
    k.off(w, h, 1.4, c, 0, 0, 0);
    for (const s of both) k.deco(0.1, h, 1.46, trim, s * (w / 2 - 0.03), 0, 0);
    for (let y = 0; y < h; y += 1.3) {
      k.deco(w + 0.06, 0.09, 1.46, trim, 0, y, 0);
      k.deco(w + 0.06, 0.09, 1.46, trim, 0, y + 1.21, 0);
      k.deco(w + 0.06, 0.05, 1.46, steel, 0, y + 0.91, 0);
      for (const s of both) {
        bolt(k, 0, y + 0.57, s * 0.72, 0.74, white);
        for (const t of both) {
          const x = t * w * 0.32;
          k.deco(0.39, 0.24, 0.08, ink, x, y + 0.37, s * 0.71);
          k.deco(0.31, 0.058, 0.06, trim, x, y + 0.48, s * 0.76);
          k.deco(0.16, 0.22, 0.085, trim, x, y + 0.84, s * 0.71);
        }
      }
    }
  },
);

// Recessed cones with a dust cap in the centre. The tall stacks have a
// second bank of woofers and a light bar for the back rows on the lawn.
piece('Cover and props', 'ground', 'Speaker stack', { c: colour(pool), tall: yes(false) }, (k, { c, tall }) => {
  const h = tall ? 6 : 3;
  k.off(3.6, h, 1.6, deep, 0, 0, 0);
  for (let y = 0; y < h; y += 3) {
    k.deco(3.69, 0.1, 1.7, steel, 0, y, 0);
    k.deco(3.7, 0.1, 1.7, c, 0, y + 2.89, 0);
    for (const s of both) {
      const x = s * 0.88;
      k.deco(1.71, 2.68, 0.08, ink, x, y + 0.15, 0.83);
      k.deco(1.34, 0.27, 0.1, deep, x, y + 2.31, 0.88);
      k.deco(0.8, 0.1, 0.06, c, x, y + 2.39, 0.94, glow);
      for (const [w, d] of [
        [1.52, 0.91],
        [1.22, 1.3],
        [0.76, 1.52],
      ])
        k.deco(w, d, 0.1, steel, x, y + 1.21 - d / 2, 0.9);
      k.deco(1.26, 0.84, 0.06, deep, x, y + 0.79, 0.97);
      k.deco(0.84, 1.26, 0.06, deep, x, y + 0.58, 0.97);
      k.deco(0.49, 0.49, 0.09, c, x, y + 0.965, 1.03, { rz: Math.PI / 4 });
      k.deco(0.34, 0.34, 0.09, ink, x, y + 1.04, 1.09, { rz: Math.PI / 4 });
      k.deco(1.58, 2.56, 0.09, ink, x, y + 0.21, -0.84);
      for (let i = 0; i < 4; i++) k.deco(1.12, 0.08, 0.08, deep, x, y + 2.04 + 0.14 * i, -0.92);
      k.deco(0.86, 0.72, 0.08, deep, x, y + 0.67, -0.92);
      for (const t of both) k.deco(0.17, 0.17, 0.08, t > 0 ? c : trim, x + t * 0.16, y + 0.96, -0.97);
    }
  }
  if (tall) {
    for (const x of [-1.35, 1.35]) k.deco(0.18, 0.81, 0.18, trim, x, 6, 0);
    k.off(3.58, 0.38, 0.49, ink, 0, 6.79, 0);
    for (let i = -2; i <= 2; i++) k.deco(0.41, 0.3, 0.56, i % 2 ? white : c, i * 0.68, 6.83, 0, glow);
  }
  k.deco(0.56, 0.29, 0.55, ink, 0, h - 0.27, 1.05);
  light(k, 0, h - 0.46, 1.15, c);
});

piece('Buildings', 'ground', 'Tour trailer', { c: colour(pink) }, (k, { c }) => {
  k.off(12, 4.2, 3.6, c, 0, 0, 0);
  k.deco(12.2, 0.69, 3.64, deep, 0, 0, 0);
  k.deco(12.1, 0.24, 3.72, white, 0, 3.99, 0);
  k.deco(12.1, 0.12, 3.72, gold, 0, 1.53, 0);
  for (const s of both) {
    for (const x of [-4.36, -2.93, 4.2]) {
      k.deco(1.17, 1.17, 0.4, ink, x, 0, s * 1.84);
      k.deco(0.71, 0.71, 0.1, trim, x, 0.23, s * 2.06);
      k.deco(0.29, 0.29, 0.07, deep, x, 0.44, s * 2.14);
    }
    k.deco(1.44, 2.81, 0.15, white, 1.7, 0.6, s * 1.86);
    k.deco(1.18, 0.89, 0.08, ink, 1.7, 2.3, s * 1.97);
    k.deco(0.16, 0.38, 0.08, steel, 2.22, 1.52, s * 1.97);
    k.deco(1.78, 0.13, 0.4, steel, 1.7, 0.54, s * 1.95);
    for (const x of [-4.57, -2.59, 4.2]) {
      k.deco(1.84, 1.29, 0.09, white, x, 2.07, s * 1.83);
      k.deco(1.66, 1.11, 0.09, ink, x, 2.16, s * 1.9);
      k.deco(1.43, 0.18, 0.04, '#8786ac', x, 2.99, s * 1.98);
    }
    bolt(k, -0.44, 2.52, s * 1.83, 1.46, white);
    k.deco(1.44, 0.29, 1.61, steel, s * 2.6, 4.23, 0);
    for (let i = -2; i <= 2; i++) k.deco(0.12, 0.06, 1.39, ink, s * 2.6 + i * 0.26, 4.52, 0);
    k.deco(0.77, 0.25, 0.78, ink, s * 4, 3.81, 2.1);
    light(k, s * 4, 3.59, 2.1, gold);
  }
});

piece(
  'Buildings',
  'ground',
  'Festival kiosk',
  { c: colour(pink), sign: choice('TICKETS', 'TICKETS', 'MERCH', 'SNACKS', 'VIP', 'CREW', 'PASSES') },
  (k, { c, sign }) => {
    k.off(7, 3.4, 2.8, c, 0, 0, 0);
    k.deco(7.1, 0.16, 2.9, ink, 0, 0, 0);
    k.deco(7.1, 0.26, 2.91, white, 0, 0.47, 0);
    k.deco(6.35, 1.17, 0.09, deep, 0, 1.16, 1.43);
    k.deco(6.68, 0.15, 0.51, trim, 0, 1.08, 1.59);
    k.deco(7.21, 0.15, 3.66, ink, 0, 2.31, 0.33);
    k.deco(7.26, 0.1, 3.73, white, 0, 2.45, 0.33);
    k.deco(7.15, 0.1, 2.94, white, 0, 3.37, 0);
    word(k, sign, 0, 2.95, 1.44, 0.14, white, 1, glow);
    // A menu board, a till and either a pair of folded shirts or cans of soda.
    k.deco(0.16, 1.1, 0.23, ink, 0, 1.21, 1.51);
    for (const s of both) {
      k.deco(0.54, 0.31, 0.38, steel, s * 1.98, 1.23, 1.53);
      k.deco(0.45, 0.14, 0.15, mint, s * 1.98, 1.35, 1.67, glow);
      if (sign === 'SNACKS' || sign === 'MERCH') {
        for (let i = 0; i < 3; i++) {
          const folded = sign === 'MERCH';
          k.deco(
            folded ? 0.79 : 0.19,
            folded ? 0.1 : 0.35,
            0.21,
            [gold, rose, mint][i],
            s * (folded ? 0.88 : 0.62 + 0.23 * i),
            1.23 + (folded ? i * 0.1 : 0),
            1.59,
          );
        }
      } else {
        k.deco(0.69, 0.8, 0.09, violet, s * 0.93, 1.37, 1.52);
        for (let i = 0; i < 4; i++) k.deco(0.52, 0.06, 0.07, i ? trim : gold, s * 0.93, 2 - i * 0.15, 1.59);
      }
      bolt(k, s * 2.32, 2.95, 1.44, 0.63, gold);
      light(k, s * 2.25, 2.11, 1.9, gold);
      k.deco(0.62, 2.25, 0.08, ink, s * 2.69, 0.56, -1.46);
      bolt(k, s * 2.69, 1.76, -1.52, 0.72, white);
    }
  },
);

piece('Landmarks', 'ground', 'Sunshade', { c: colour(pool) }, (k, { c }) => {
  for (const s of both) {
    for (const x of [-3.8, 3.8]) {
      k.off(0.24, 3.8, 0.24, steel, x, 0, s * 2.8);
      k.deco(0.34, 0.34, 0.34, white, x, 3.61, s * 2.8);
      beam(k, [x, 3.8, s * 2.9], [x, 5.05, 0], 0.14, trim);
    }
    k.deco(8.53, 0.25, 3.52, c, 0, 4.24, s * 1.54, { rx: s * 0.41 });
    k.deco(8.54, 0.25, 0.18, white, 0, 3.56, s * 3.14);
    for (let j = -3; j <= 3; j++) {
      const y = 2.98 + 0.37 * (j / 3) ** 2;
      k.deco(0.045, 3.65 - y, 0.045, deep, j, y, s * 3.1);
      k.deco(0.22, 0.22, 0.22, j % 2 ? gold : white, j, y, s * 3.1, glow);
    }
  }
  k.off(8.5, 0.24, 0.3, ink, 0, 4.82, 0);
  k.deco(0.08, 0.8, 0.08, steel, 0, 4.08, 0);
  light(k, 0, 3.9, 0, white);
});

// Banners at the ends of the lawn and the vehicle entrance, lit from below.
piece('Landmarks', 'ground', 'Festival banner', { c: colour(pink) }, (k, { c }) => {
  k.off(1.5, 0.73, 1.5, ink, 0, 0, 0);
  k.off(0.3, 7.9, 0.3, steel, 0, 0.73, 0);
  k.off(2.62, 4.55, 0.34, c, 0, 3.8, 0);
  k.deco(2.88, 0.19, 0.45, trim, 0, 8.35, 0);
  k.deco(2.68, 0.25, 0.36, gold, 0, 3.88, 0);
  k.deco(2.68, 0.1, 0.36, white, 0, 4.26, 0);
  for (const s of both) {
    bolt(k, 0, 6.23, s * 0.19, 2.42, white, true);
    k.deco(0.58, 0.36, 0.53, ink, 0, 3.5, s * 0.34);
    light(k, 0, 3.31, s * 0.34, c);
  }
});

// Rubber trackway for the vans, with painted loading bays. A gravel path
// follows the curve of the lawn from the ticket desks to the side of the pit.
piece('Terrain and water', 'ground', 'Festival grounds', {}, k => {
  const mats = '#777585';
  const gravel = '#ead3a5';
  k.tint(-35, 26, 33, 38, gravel);
  k.tint(-37, -41, -8, 18, mats);
  k.tint(-32, -41, 14, -28, mats);
  k.tint(-15, 18, -8, 26, mats);
  k.tint(-9, 0, -1, 29, '#caa58a');
  k.tint(3, -25, 9, -3, '#caaf8a');
  for (let z = -35; z < 27; z++) {
    const x = Math.round(26 - 0.014 * (z + 6) ** 2);
    k.tint(x - 2, z, x + 3, z + 1, gravel);
  }
  for (const x of [-35, -31, -27, -23, -19, -15]) {
    k.deco(0.13, 0.02, 5, white, x, 0, 19.5);
    k.deco(0.13, 0.02, 7, white, x, 0, -37);
  }
  k.tint(-37, 17, -11, 26, mats);
  for (let z = -29; z <= 23; z += 4) k.deco(0.18, 0.02, 2.3, gold, -28, 0, z);
  for (let i = 0; i < 10; i++) k.deco(1.17, 0.02, 0.19, white, -28, 0, 26.25 + 0.5 * i);
  for (const s of both) k.deco(0.13, 0.02, 12, s < 0 ? pink : pool, -5 + 2.36 * s, 0, 32);
});
