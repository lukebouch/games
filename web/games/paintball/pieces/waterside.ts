import { C, type Kit, door, win } from '../../../engine/kit.ts';
import { both } from '../../../engine/pieces/parts.ts';
import { num } from '../../../engine/pieces/piece.ts';
import { piece } from './piece.ts';

const IVORY = '#fff3d5';
const INK = '#143955';
const ORANGE = '#f65a2a';
const GOLD = '#ffbf36';
const JADE = '#15716e';
export const FLOUR_WHEEL = { paddle: GOLD, rim: ORANGE, spoke: IVORY, hub: INK };

// A painted handrail with spaced white collars. Leave the deck and both approaches clear.
export function bridgeTrim(k: Kit, l: number, w: number, finish: 'mill' | 'regatta') {
  const spans = Math.max(1, Math.round(l / 5));
  for (const side of both) {
    const z = side * (w / 2 - 0.08);
    k.deco(l, 0.23, 0.2, finish === 'mill' ? '#396787' : JADE, 0, 0.48, z);
    for (let i = 0; i <= spans; i++) {
      const x = (l - 0.56) * (i / spans - 0.5);
      k.deco(0.56, 0.71, 0.23, IVORY, x, 0.01, z);
      k.deco(0.28, 0.72, 0.26, finish === 'mill' ? GOLD : ORANGE, x, 0.01, z);
    }
  }
}

// Raised painted beading around the outside of the two ten-metre buildings.
function band(k: Kit, depth: number, y: number, h: number, c: string) {
  for (const s of both) {
    k.deco(10.22, h, 0.12, c, 0, y, s * (depth / 2 + 0.05));
    k.deco(0.12, h, depth - 0.02, c, s * 5.05, y, 0);
  }
}

/** A red awning over the door. Its hem clears the original lintel. */
function doorAwning(k: Kit) {
  k.deco(2.49, 0.19, 0.55, ORANGE, -1, 2.44, 4.69, { rx: 0.19 });
  for (let i = -1; i <= 1; i++) k.deco(0.35, 0.2, 0.57, IVORY, -1 + i * 0.71, 2.44, 4.69, { rx: 0.19 });
}

/** Hand-painted grain on both approaches. The south sign fits between the upstairs windows. */
function grainSigns(k: Kit) {
  for (const west of [false, true]) {
    const paint = (w: number, h: number, c: string, u: number, y: number, depth: number, angle = 0) => {
      if (west) k.deco(0.06, h, w, c, -5 - depth, y - h / 2, u - 0.5, { rx: -angle });
      else k.deco(w, h, 0.06, c, u, y - h / 2, 4.5 + depth, { rz: angle });
    };
    paint(2.68, 2.48, GOLD, 0, 4.24, 0.03);
    paint(2.47, 2.3, INK, 0, 4.24, 0.07);
    paint(0.16, 1.94, IVORY, 0, 4.13, 0.11);
    for (let j = 0; j < 3; j++) {
      for (const s of both) {
        paint(0.87 - j * 0.07, 0.32, GOLD, s * (0.43 - j * 0.03), 3.72 + j * 0.5, 0.13, s * 0.54);
      }
    }
    paint(0.38, 0.38, IVORY, 0, 5.05, 0.14, Math.PI / 4);
  }
}

export function flourTrim(k: Kit) {
  band(k, 9, 2.67, 0.33, IVORY);
  band(k, 9, 5.48, 0.22, GOLD);
  band(k, 9, 5.7, 0.3, IVORY);
  // Gilt caps along the two unbroken parapets. The other two have paths onto the roof.
  k.deco(10.18, 0.14, 0.52, IVORY, 0, 6.66, 4.33);
  k.deco(0.52, 0.14, 8.66, IVORY, 4.83, 6.66, -0.26);
  for (const s of both) {
    for (const t of both) {
      const x = s * 4.84;
      const z = t * 4.34;
      k.deco(0.6, 5.48, 0.6, IVORY, x, 0, z);
      for (const y of [0.12, 2.48, 5.28]) k.deco(0.66, 0.2, 0.66, GOLD, x, y, z);
      k.deco(0.64, 0.44, 0.64, INK, x, 0.32, z);
    }
  }
  doorAwning(k);
  for (const x of [-2.6, 2.6]) {
    for (const s of both) {
      k.deco(0.32, 1.24, 0.15, ORANGE, x + s * 1.04, 4.03, 4.56);
      for (const y of [4.16, 5.02]) k.deco(0.33, 0.095, 0.18, GOLD, x + s * 1.04, y, 4.58);
    }
    k.deco(1.83, 0.22, 0.32, INK, x, 3.82, 4.61);
    k.deco(1.9, 0.09, 0.37, GOLD, x, 3.96, 4.62);
  }
  grainSigns(k);
  // A stationary bearing on the end of the axle.
  k.deco(0.13, 0.69, 0.69, INK, 6.44, 1.255, 1, { rx: Math.PI / 4 });
  k.deco(0.15, 0.35, 0.35, GOLD, 6.56, 1.425, 1);
  millSign(k);
  sunflowerPulley(k);
}

// Raised enamel lettering on the broad wall facing the mill race.
function millSign(k: Kit) {
  const z = 0.3;
  const y = 4.69;
  for (const s of both) k.deco(0.24, 0.45, 0.13, INK, 5.13, 5.1, z + 1.23 * s);
  k.deco(0.26, 1.45, 3.58, GOLD, 5.12, y - 0.725, z);
  k.deco(0.17, 1.26, 3.38, INK, 5.2, y - 0.63, z);
  const stroke = (u: number, v: number, w: number, h: number, rx = 0) =>
    k.deco(0.38, h, w, IVORY, 5.14, y + v - h / 2, z - u, { rx, glow: true });
  for (const s of both) {
    stroke(-1.03 + s * 0.35, 0, 0.17, 0.84);
    stroke(-1.03 + s * 0.16, 0.17, 0.16, 0.49, -s * 0.61);
    stroke(-0.22, s * 0.34, 0.39, 0.16);
  }
  stroke(-0.22, 0, 0.18, 0.52);
  for (const u of [0.21, 0.92]) {
    stroke(u, 0.08, 0.18, 0.68);
    stroke(u + 0.19, -0.34, 0.56, 0.16);
  }
}

// The belt runs between equal drums, so the flower keeps pace with the water wheel.
function sunflowerPulley(k: Kit) {
  const y = 4.23;
  const z = -2.7;
  const dy = y - 1.6;
  const dz = z - 1;
  const l = Math.hypot(dy, dz);
  for (const s of both) {
    const off = (0.43 * s) / l;
    k.deco(0.16, 0.15, l, INK, 5.17, (y + 1.6) / 2 + dz * off - 0.075, (z + 1) / 2 - dy * off, {
      rx: Math.atan2(-dy, dz),
    });
  }
  for (const [v, u] of [
    [y, z],
    [1.6, 1],
  ])
    k.deco(0.27, 0.86, 0.86, INK, 5.13, v - 0.43, u);
  k.moving({ kind: 'wheel', x: 5.36, y, z, yaw: 0, r: 1.06 }, () => {
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      k.deco(0.21, 0.64, 0.46, i % 2 ? GOLD : '#ffe456', 5.34, y + 0.71 * Math.cos(a) - 0.32, z + 0.71 * Math.sin(a), {
        rx: a,
      });
    }
    k.deco(0.23, 0.91, 0.91, ORANGE, 5.4, y - 0.455, z);
    k.deco(0.25, 0.91, 0.91, ORANGE, 5.4, y - 0.455, z, { rx: Math.PI / 4 });
    k.deco(0.15, 0.57, 0.57, INK, 5.48, y - 0.285, z, { rx: Math.PI / 4 });
    k.deco(0.18, 0.32, 0.32, GOLD, 5.53, y - 0.16, z);
  });
}

/** A low timber apron where the water comes out of the hillside. */
piece('Landmarks', 'ground', 'Mill sluice', {}, k => {
  k.deco(2.4, 0.68, 0.26, INK, 0, -0.48, -0.06);
  k.deco(2.53, 0.17, 0.34, '#b87545', 0, 0.17, -0.04);
  for (const x of [-1.09, 0, 1.09]) {
    k.deco(0.18, 0.84, 0.39, '#815033', x, -0.4, -0.01);
    k.deco(0.23, 0.11, 0.42, IVORY, x, 0.33, -0.01);
  }
  for (const s of both) {
    const x = s * 0.545;
    k.deco(0.87, 0.14, 0.73, '#67d5dd', x, -0.22, 0.29, { rx: 0.82 });
    k.deco(0.14, 0.035, 0.46, '#aaf2ef', x + 0.18 * s, -0.09, 0.34, { rx: 0.82 });
    k.deco(0.54, 0.09, 0.26, '#bcf6eb', x, -0.38, 0.63);
    k.deco(0.24, 0.07, 0.16, '#dcfffa', x + 0.25 * s, -0.38, 0.79);
  }
});

/** A few flowers at a time, each rooted on its own step of the riverbank. */
piece('Nature and rock', 'ground', 'Sunflowers', { scale: num(1, 0.6, 1) }, (k, { scale }) => {
  for (const [u, v, h, turn] of [
    [-0.68, 0.24, 0.81, 0.26],
    [0.08, -0.17, 1, -0.13],
    [0.69, 0.14, 0.67, -0.34],
  ]) {
    const x = u * scale;
    const z = v * scale;
    const size = h * scale;
    const floor = k.surface(x, z, 'point');
    const y = floor + 0.76 * size;
    const lean = u * size * 0.17;
    const stem = Math.hypot(lean, y - floor);
    k.deco(0.08, stem, 0.08, '#376b36', x + lean / 2, (floor + y - stem) / 2, z, {
      rz: -Math.atan2(lean, y - floor),
      breeze: [0, 0.27],
    });
    for (const s of both)
      k.deco(
        0.37 * size,
        0.13,
        0.21,
        s < 0 ? '#4b8f37' : '#75b43b',
        x + lean / 2 + s * 0.13 * size,
        floor + (0.28 + s * 0.07) * size,
        z,
        { rz: s * 0.6, breeze: 0.12 },
      );
    for (let i = 0; i < 4; i++) {
      const length = (0.64 - i * 0.012) * size;
      k.deco(0.165 * size, length, (0.13 + i * 0.012) * size, i % 2 ? GOLD : '#ffdf32', x + lean, y - length / 2, z, {
        rz: (i * Math.PI) / 4,
        ry: turn,
        breeze: 0.27,
      });
    }
    k.deco(0.28 * size, 0.28 * size, 0.19 * size, '#7c3c21', x + lean, y - 0.14 * size, z, { ry: turn, breeze: 0.27 });
  }
});

/** Canoe paddles, mounted in pairs either side of the wide door. */
function crossedPaddles(k: Kit, x: number) {
  for (const i of both) {
    const a = i * 0.76;
    const z = 4.07 + i * 0.035;
    const part = (w: number, h: number, t: number, c: string) =>
      k.deco(w, h, 0.07, c, x - t * Math.sin(a), 1.33 + t * Math.cos(a) - h / 2, z, { rz: a });
    part(0.32, 0.14, -1.11, GOLD);
    part(0.13, 1.53, -0.275, IVORY);
    part(0.46, 0.61, 0.795, GOLD);
    part(0.46, 0.14, 1.17, ORANGE);
  }
}

/** A life ring faces each camp across the lake. */
function lakeLifeRing(k: Kit, x: number) {
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    k.deco(0.18, 0.53, 0.29, i % 2 ? IVORY : ORANGE, x, 1.08 + Math.sin(a) * 0.62, -2.35 + Math.cos(a) * 0.62, {
      rx: -a,
    });
  }
}

/** A tiny trail map inside. The cabins across the water are painted in their team colours. */
function trailMap(k: Kit) {
  k.deco(2.3, 1.6, 0.08, INK, -3, 0.73, 3.56);
  k.deco(2.1, 1.4, 0.03, '#bad86e', -3, 0.83, 3.505);
  k.deco(0.65, 1.16, 0.03, '#3eaed2', -3, 0.95, 3.475);
  k.deco(1.6, 0.08, 0.03, IVORY, -3, 1.49, 3.445);
  k.deco(0.23, 0.37, 0.04, '#85b757', -3, 1.345, 3.41);
  for (const s of both) k.deco(0.23, 0.22, 0.04, s < 0 ? C.red : C.blue, -3 + s * 0.8, 1.42, 3.41);
}

export function regattaLodge(k: Kit) {
  k.house(0, 0, 10, 8, {
    r: 'flat',
    c: JADE,
    s: [door(0, 2.6)],
    n: [win(-2.5), win(2.5)],
    e: [door()],
    w: [door()],
    stair: 'n',
    inner: false,
  });
  k.lamp(0, 2.5, 0, 5);
  band(k, 8, 2.48, 0.22, IVORY);
  band(k, 8, 2.7, 0.3, ORANGE);
  band(k, 8, 3.56, 0.24, IVORY);
  for (const s of both) {
    crossedPaddles(k, s * 3.15);
    lakeLifeRing(k, s * 5.08);
  }
  trailMap(k);
  windsock(k);
}

// The fish flies broadside to both teams. Its mast is clamped outside the back
// parapet so the roof hatch and the length of the deck are still usable.
function windsock(k: Kit) {
  const y = 9.2;
  const z = -4.09;
  k.deco(0.46, 0.6, 0.42, INK, 0, 3.15, z);
  k.deco(0.21, 5.96, 0.21, IVORY, 0, 3.65, z);
  k.deco(0.4, 0.39, 0.4, GOLD, 0, 9.6, z);
  k.moving({ kind: 'rock', axis: 'up', x: 0, y, z, yaw: 0, swing: 0.26, rate: 0.86 }, () => {
    for (const s of both) {
      const dy = s * 0.8;
      const dz = -3.06 - z;
      k.deco(0.065, 0.065, Math.hypot(dy, dz), IVORY, 0, y + dy / 2 - 0.0325, z + dz / 2, { rx: -Math.atan2(dy, dz) });
    }
    // Hooped mouth, tapering bands of canvas and a forked tail.
    k.deco(1.6, 1.97, 0.18, GOLD, 0, y - 0.985, -3.06);
    k.deco(1.14, 1.48, 0.08, INK, 0, y - 0.74, -3.13);
    k.deco(1.46, 1.84, 1.5, ORANGE, 0, y - 0.92, -2.22);
    k.deco(1.4, 1.78, 0.54, IVORY, 0, y - 0.89, -1.2);
    k.deco(1.32, 1.65, 1.3, ORANGE, 0, y - 0.825, -0.28);
    k.deco(1.16, 1.4, 0.5, IVORY, 0, y - 0.7, 0.62);
    k.deco(0.94, 1.1, 1.18, ORANGE, 0, y - 0.55, 1.46);
    k.deco(0.28, 0.65, 0.93, GOLD, 0, y + 0.69, -0.15, { rx: -0.25 });
    for (const s of both) {
      k.deco(0.1, 0.67, 0.67, IVORY, s * 0.75, y - 0.08, -2.27);
      k.deco(0.1, 0.35, 0.35, INK, s * 0.82, y + 0.12, -2.34);
      k.deco(0.04, 0.12, 0.12, IVORY, s * 0.88, y + 0.29, -2.41);
      k.deco(0.21, 0.43, 0.93, GOLD, s * 0.68, y - 0.48, -0.32, { rx: 0.37 });
      k.deco(0.45, 0.6, 1.45, ORANGE, 0, y + s * 0.48 - 0.3, 2.52, { rx: -s * 0.55 });
    }
  });
}
