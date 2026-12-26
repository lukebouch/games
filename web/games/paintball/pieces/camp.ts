// What only Paintball's maps have, besides what engine/pieces/camp.ts has for any.
import type { Kit } from '../../../engine/kit.ts';
import { CREAM, GOLD, HONEY, INK, LAKE, OAK, POPPY, SEA } from '../../../engine/pieces/camp.ts';
import { both, word } from '../../../engine/pieces/parts.ts';
import { choice, colour, yes } from '../../../engine/pieces/piece.ts';
import { PIECES, piece } from './piece.ts';

/**
 * Cleats and collars wrap the four existing posts. No verticals along either approach, including the ladders on the
 * little swimming floats.
 */
piece('Getting about', 'ground', 'Regatta dock', { raft: yes(false), c: colour(POPPY) }, (k, { raft, c }) => {
  const w = raft ? 3 : 10;
  const d = raft ? 3 : 2.6;
  PIECES.of('platform').build(k, { w, d, h: 1.6, c: raft ? '#f4ecd6' : '#c98d4d' });
  for (const s of both) {
    const z = (s * d) / 2;
    k.deco(w, 0.34, 0.14, INK, 0, 1.265, z);
    k.deco(w, 0.18, 0.17, c, 0, 1.34, z);
    k.deco(w, 0.084, 0.25, CREAM, 0, 1.533, z - s * 0.049);
    k.deco(0.14, 0.27, d, c, (s * w) / 2, 1.324, 0);
    k.deco(0.21, 0.085, d - 0.32, CREAM, s * (w / 2 - 0.037), 1.53, 0);
    for (const t of both) {
      const x = t * (w / 2 - 0.2);
      const at = s * (d / 2 - 0.2);
      k.deco(0.36, 1.07, 0.36, INK, x, 0.83, at);
      k.deco(0.398, 0.22, 0.398, CREAM, x, 1.024, at);
      k.deco(0.386, 0.29, 0.386, c, x, 1.6, at);
      k.deco(0.397, 0.087, 0.397, CREAM, x, 1.728, at);
      k.deco(0.423, 0.085, 0.423, INK, x, 1.888, at);
      k.deco(0.302, 0.048, 0.302, GOLD, x, 1.971, at);
    }
    if (!raft) {
      // A pair of chunky fenders dangle from the outside of each gunwale.
      for (const x of [-2.84, 2.84]) {
        k.deco(0.1, 0.28, 0.14, INK, x, 1.32, z + s * 0.115);
        k.deco(0.38, 0.59, 0.247, CREAM, x, 0.833, z + s * 0.144);
        k.deco(0.39, 0.19, 0.256, POPPY, x, 1.077, z + s * 0.148);
      }
    }
  }
  if (raft) {
    // A painted ring on the boards, just visible above the far bank.
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      k.deco(0.713, i % 2 ? 0.035 : 0.026, 0.3, i % 2 ? c : INK, 0.75 * Math.sin(a), 1.592, 0.75 * Math.cos(a), {
        ry: a,
      });
    }
    k.deco(0.39, 0.023, 0.39, GOLD, 0, 1.592, 0, { ry: Math.PI / 4 });
  } else {
    for (let i = -7; i <= 7; i++) k.deco(0.043, 0.021, d - 0.26, OAK, i * 0.62, 1.59, 0);
    for (const s of both) k.deco(0.18, 0.024, d - 0.36, c, s * 4.15, 1.594, 0);
  }
});

/** The teams launch two abreast. A spare paddle lies on the seats, and the
 * upturned boats have a raised keel and a pair of canvas straps. */
piece('Cover and props', 'ground', 'Racing canoe', { c: colour(POPPY), upturned: yes(false) }, (k, v) => {
  PIECES.of('canoe').build(k, v);
  const accent = v.c === '#ffcf3f' ? POPPY : GOLD;
  for (const side of both) {
    k.deco(3.4, 0.093, 0.06, CREAM, 0, 0.314, side * 0.45);
    k.deco(3.54, 0.075, 0.107, INK, 0, 0.451, side * 0.44);
    k.deco(0.58, 0.133, 0.52, v.c, 1.91 * side, 0.42, 0, { rz: 0.18 * side });
    k.deco(0.25, 0.15, 0.53, CREAM, 2.077 * side, 0.473, 0, { rz: 0.18 * side });
    k.deco(0.27, 0.42, 0.97, accent, side * 1.394, 0.055, 0);
    if (v.upturned) k.deco(0.13, 0.53, 0.989, INK, side * 1.39, 0.047, 0);
  }
  if (v.upturned) {
    k.deco(3.27, 0.084, 0.62, v.c, 0, 0.483, 0);
    k.deco(3.65, 0.055, 0.11, HONEY, 0, 0.551, 0);
  } else {
    k.deco(2.13, 0.077, 0.09, HONEY, 0.12, 0.562, 0, { ry: 0.203 });
    k.deco(0.56, 0.087, 0.26, accent, -0.994, 0.578, 0.232, { ry: 0.203 });
    k.deco(0.11, 0.085, 0.28, CREAM, 1.127, 0.562, -0.213, { ry: 0.203 });
  }
});

/** A split-tailed signal flag, with a hoist stripe and a gilt finial. */
function flag(k: Kit, x: number, y: number, z: number, c: string, size: number) {
  k.deco(0.103, 1.93 * size, 0.103, INK, x, y, z);
  k.deco(0.225, 0.206, 0.225, GOLD, x, y + 1.91 * size, z);
  const top = y + 1.78 * size;
  const f = { breeze: 0.62 };
  k.deco(1.09 * size, 0.78 * size, 0.067, c, x + 0.55 * size, top - 0.78 * size, z, f);
  k.deco(0.172 * size, 0.8 * size, 0.087, CREAM, x + 0.22 * size, top - 0.79 * size, z, f);
  for (const s of both) {
    k.deco(0.64 * size, 0.39 * size, 0.068, c, x + 1.31 * size, top - (0.585 + 0.243 * s) * size, z, {
      rz: -0.235 * s,
      ...f,
    });
  }
}

piece('Buildings', 'ground', 'Camp lookout', { roof: colour('#2f7de0') }, (k, { roof }) => {
  PIECES.of('lookout-tower').build(k, { h: 6, roof });
  for (const s of both) {
    k.deco(4.27, 0.163, 0.106, CREAM, 0, 8.49, s * 2.094);
    k.deco(0.102, 0.163, 4.11, CREAM, s * 2.094, 8.49, 0);
    k.deco(3.66, 0.19, 0.17, roof, 0, 6.105, s * 1.78);
    k.deco(0.17, 0.19, 3.57, roof, s * 1.78, 6.105, 0);
    k.deco(0.11, 0.61, 3.28, CREAM, s * 1.81, 6.343, 0);
    for (const i of [-1, 0, 1]) k.deco(0.13, 0.636, 0.51, roof, s * 1.823, 6.333, i * 1.13, { rx: -0.245 });
    // The middle of the front rail and the ladder below it stay open.
    k.deco(0.84, 0.62, 0.114, CREAM, s * 1.13, 6.36, 1.812);
    k.deco(0.51, 0.63, 0.144, POPPY, s * 1.13, 6.355, 1.824, { rz: 0.23 });
    for (const t of both) {
      const x = s * 1.66;
      const z = t * 1.66;
      k.deco(0.384, 0.83, 0.384, roof, x, 0, z);
      for (const y of [0.56, 5.52, 8.06]) k.deco(0.391, 0.18, 0.391, CREAM, x, y, z);
    }
  }
  k.deco(3.26, 0.62, 0.13, roof, 0, 6.36, -1.822);
  flag(k, 0, 9.17, 0, GOLD, 1.33);
});

/** Broad rescue floats lashed to the outside of a solid rail. */
function ring(k: Kit, x: number, y: number, z: number, r: number, c: string) {
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    k.deco(
      0.43 * r,
      0.89 * r,
      i % 2 ? 0.171 : 0.198,
      i % 2 ? CREAM : c,
      x + r * Math.cos(a),
      y + r * Math.sin(a) - 0.445 * r,
      z,
      { rz: a },
    );
  }
}

piece('Getting about', 'ground', 'Regatta bridge', {}, k => {
  PIECES.of('bridge').build(k, { l: 30, w: 3, finish: 'regatta' });
  for (const s of both) {
    k.deco(30, 0.19, 0.105, LAKE, 0, -0.28, s * 1.51);
    k.deco(30, 0.084, 0.108, CREAM, 0, -0.092, s * 1.515);
    for (const x of [-9.81, 0, 9.81]) ring(k, x, 0.238, s * 1.621, 0.378, POPPY);
    k.deco(29.91, 0.021, 0.12, CREAM, 0, -0.01, s * 1.19);
    for (const t of both) k.deco(0.34, 0.098, 0.29, GOLD, 14.723 * t, 0.692, s * 1.42);
  }
  for (let x = -14.4; x < 14.41; x += 0.9) k.deco(0.036, 0.021, 2.26, OAK, x, -0.011, 0);
});

/** A miniature sunset over a pine, like a sewn camp badge. Faces left and right. */
function patch(k: Kit, x: number, y: number, z: number, size: number, c: string) {
  const side = Math.sign(x);
  const mark = (w: number, h: number, colour: string, u: number, v: number, out: number) =>
    k.deco(0.05, h * size, w * size, colour, x + side * out, y + v * size, z + u * size);
  mark(1.64, 1.57, CREAM, 0, -0.69, 0.03);
  mark(1.19, 0.22, CREAM, 0, -0.87, 0.031);
  mark(1.47, 1.42, c, 0, -0.615, 0.071);
  mark(1.04, 0.207, c, 0, -0.797, 0.072);
  mark(0.38, 0.38, GOLD, -0.36, 0.251, 0.108);
  mark(0.106, 0.337, CREAM, 0.101, -0.512, 0.115);
  for (let i = 0; i < 4; i++) mark(0.93 - i * 0.224, 0.218, CREAM, 0.101, -0.26 + i * 0.206, 0.128 + 0.003 * i);
  mark(1.14, 0.109, SEA, 0, -0.492, 0.14);
}

/** Run rigging clear above players on the roof. Tapered flags hang from
 * the sagging cord between the windsock mast and the front corner posts. */
function bunting(k: Kit, side: number) {
  const x = 4.982 * side;
  const run = 8.08;
  const z = -4.09;
  const length = Math.hypot(x, run);
  const ry = Math.atan2(-run, x);
  const high = (u: number) => 7.75 - 1.93 * u - 1.7 * u * (1 - u);
  k.deco(0.14, 2.27, 0.14, CREAM, x, 3.7, z + run);
  k.deco(0.236, 0.227, 0.236, GOLD, x, 5.92, z + run);
  const cloth = [GOLD, CREAM, POPPY, SEA, GOLD, POPPY, CREAM, SEA];
  for (let i = 0; i < 10; i++) {
    const u = (i + 0.5) / 10;
    const y = (high(i / 10) + high((i + 1) / 10)) / 2;
    const dy = high((i + 1) / 10) - high(i / 10);
    const rz = Math.atan2(dy, length / 10);
    k.deco(Math.hypot(length / 10, dy) + 0.024, 0.052, 0.049, INK, u * x, y - 0.026, z + run * u, { ry, rz });
    if (i === 0 || i === 9) continue;
    for (let j = 0; j < 3; j++) {
      const drop = 0.095 + j * 0.19;
      const t = u + (Math.sin(rz) * drop) / length;
      k.deco(0.66 - 0.2 * j, 0.195, 0.041, cloth[i - 1], x * t, y - 0.097 - drop * Math.cos(rz), z + run * t, {
        ry,
        rz,
        breeze: [0.285 * (j + 1), 0.285 * j],
      });
    }
  }
}

piece('Building parts', 'ground', 'Regatta colours', {}, k => {
  // Painted compass rose on the flat deck, clear of the north stair hatch.
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    const dx = Math.sin(a);
    const dz = Math.cos(a);
    k.deco(1.59, i % 2 ? 0.025 : 0.021, 0.183, i % 2 ? CREAM : INK, 1.89 * dx, 2.99, 0.51 + 1.89 * dz, { ry: a });
    if (i % 2) {
      k.deco(0.256, 0.023, 0.256, GOLD, 1.21 * dx, 2.991, 0.51 + 1.21 * dz, { ry: a });
    } else {
      for (let j = 0; j < 4; j++) {
        const r = 0.486 + j * 0.42;
        k.deco(0.79 - 0.2 * j, 0.026, 0.43, i === 4 ? POPPY : CREAM, dx * r, 2.992, 0.51 + dz * r, { ry: a });
      }
    }
  }
  k.deco(0.887, 0.035, 0.887, INK, 0, 2.991, 0.51, { ry: Math.PI / 4 });
  k.deco(0.494, 0.04, 0.494, GOLD, 0, 2.995, 0.51, { ry: Math.PI / 4 });
  for (const s of both) {
    bunting(k, s);
    patch(k, s * 5, 1.29, 2.62, 1.12, INK);
    for (const t of both) {
      k.deco(0.423, 1.33, 0.128, POPPY, 2.5 * s + 1.2 * t, 0.993, -4.074);
      k.deco(0.46, 0.153, 0.149, CREAM, 2.5 * s + 1.2 * t, 1.153, -4.08);
    }
    k.deco(3.04, 0.149, 0.22, CREAM, 2.5 * s, 0.824, -4.067);
  }
  ring(k, 0, 1.44, -4.113, 0.66, POPPY);
  k.deco(4.25, 1.02, 0.14, CREAM, 0, 2.59, 4.143);
  k.deco(4.085, 0.879, 0.105, INK, 0, 2.662, 4.229);
  // Give the M a wide notch that still reads across the lake.
  word(k, 'CA', -0.695, 3.091, 4.292, 0.139, CREAM);
  word(k, 'P', 0.973, 3.091, 4.292, 0.139, CREAM);
  for (const s of both) {
    k.deco(0.139, 0.695, 0.061, CREAM, 0.278 + 0.278 * s, 2.744, 4.292);
    k.deco(0.141, 0.438, 0.064, CREAM, 0.278 + 0.122 * s, 3.022, 4.293, { rz: -0.66 * s });
  }
  for (const s of both) k.deco(0.283, 0.283, 0.079, GOLD, 1.587 * s, 2.95, 4.289, { rz: Math.PI / 4 });
});

/** Oars hung on the logs. Keep the crossed shafts at separate depths. */
function oars(k: Kit, x: number, z: number, c: string, gable = false) {
  for (const s of both) {
    const a = s * 0.74;
    const out = 0.083 + 0.038 * s;
    const part = (w: number, h: number, t: number, paint: string) => {
      const u = t * Math.sin(a);
      const y = 1.43 + t * Math.cos(a) - h / 2;
      if (gable) k.deco(0.079, h, w, paint, x + Math.sign(x) * out, y, z + u, { rx: a });
      else k.deco(w, h, 0.079, paint, x - u, y, z + out, { rz: a });
    };
    part(0.14, 1.74, -0.253, CREAM);
    part(0.35, 0.163, -1.14, GOLD);
    part(0.462, 0.524, 0.866, c);
    part(0.476, 0.13, 1.193, GOLD);
  }
}

/** The buildings the insignia go on: half their width and depth, their height, and the middles of their side windows. */
const INSIGNIA = {
  cabin: { x: 3.5, z: 3, h: 3, windows: [] },
  boathouse: { x: 4, z: 3.5, h: 3, windows: [0] },
  hall: { x: 7, z: 5, h: 6, windows: [-2.5, 2.5] },
};

piece(
  'Building parts',
  'ground',
  'Camp insignia',
  {
    look: choice('cabin', 'cabin', 'boathouse', 'hall'),
    c: colour(LAKE),
  },
  (k, { look, c }) => {
    const hall = look === 'hall';
    const { x, z, h, windows } = INSIGNIA[look];
    for (const s of both) {
      patch(k, s * (x + 0.46), h + 0.98, 0, hall ? 1.07 : 0.91, c);
      k.deco(0.147, 0.17, 2 * z + 0.127, CREAM, s * (x + 0.044), h - 0.31, 0);
      k.deco(2 * x + 0.104, 0.17, 0.16, CREAM, 0, h - 0.31, s * (z + 0.044));
      if (hall) {
        k.deco(0.14, 0.24, 2 * z + 0.16, c, s * (x + 0.048), 2.89, 0);
        k.deco(2 * x + 0.146, 0.24, 0.13, c, 0, 2.89, s * (z + 0.048));
        for (const t of both) oars(k, s * 7.054, t * 3.27, c, true);
      }
      for (const centre of windows) {
        for (const t of both) {
          const at = centre + t * 1.193;
          k.deco(0.17, 1.387, 0.436, c, s * (x + 0.062), h - 2.043, at);
          k.deco(0.186, 0.119, 0.464, CREAM, s * (x + 0.067), h - 1.866, at);
        }
      }
      if (look === 'cabin') k.deco(0.45, 1.332, 0.121, c, s * 1.18, 0.988, -3.102);
    }
    if (!hall) oars(k, look === 'boathouse' ? -1.85 : -2.05, z + 0.052, c);
  },
);

/** The starting line by each bridge. The hoist sits on an existing lamp. */
piece('Building parts', 'ground', 'Regatta signal', { c: colour(LAKE) }, (k, { c }) => {
  k.deco(0.215, 1.13, 0.215, c, 0, 0, 0);
  k.deco(0.224, 0.21, 0.224, CREAM, 0, 0.76, 0);
  k.deco(0.232, 0.182, 0.232, GOLD, 0, 2.632, 0);
  flag(k, 0, 2.731, 0, c, 0.88);
});

/** Painted racing shells on the long screens at the edge of camp. */
piece('Building parts', 'ground', 'Canoe mural', { c: colour(POPPY) }, (k, { c }) => {
  for (const s of both) {
    const paint = (w: number, h: number, ink: string, x: number, y: number, out: number) =>
      k.deco(w, h, 0.053, ink, x, y, s * out);
    paint(13, 0.274, c, 0, 3.22, 0.301);
    paint(13, 0.126, CREAM, 0, 3.09, 0.304);
    paint(13, 0.34, c, 0, 0.017, 0.301);
    // Sun, canoe and a few glints on the lake.
    paint(1.77, 1.039, GOLD, 0, 1.691, 0.319);
    paint(1.256, 0.268, GOLD, 0, 2.714, 0.32);
    paint(6.86, 0.33, c, 0, 1.332, 0.362);
    paint(5.74, 0.3, c, 0, 1.04, 0.364);
    paint(7.66, 0.154, CREAM, 0, 1.65, 0.385);
    paint(3.42, 0.133, SEA, 0, 0.745, 0.341);
    for (const t of both) {
      paint(1.65, 0.115, CREAM, t * 3.03, 0.81, 0.345);
      paint(1.012, 0.411, c, t * 3.874, 1.461, 0.363);
      paint(0.82, 0.173, CREAM, t * 4.087, 1.793, 0.389);
      paint(0.339, 1.978, c, t * 5.645, 0.764, 0.339);
      paint(0.151, 1.54, CREAM, t * 5.253, 0.974, 0.339);
    }
  }
});

/** A line of scalloped fabric beneath the lakeside stage. */
piece('Building parts', 'ground', 'Camp festival', {}, k => {
  k.deco(12, 0.217, 0.133, LAKE, 0, 0.902, -3.01);
  k.deco(12, 0.09, 0.154, CREAM, 0, 1.119, -3.018);
  const colours = [GOLD, POPPY, CREAM, SEA];
  for (let i = 0; i < 15; i++) {
    const c = colours[i % colours.length];
    const x = (i - 7) * 0.765;
    k.deco(0.727, 0.229, 0.099, c, x, 0.709, -3);
    k.deco(0.46, 0.195, 0.107, c, x, 0.532, -3);
  }
});
