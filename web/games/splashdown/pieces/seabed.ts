// The bed of the sea off Splashdown's island, at 0: an arch and a whale's bones to swim through, chimneys where the bed
// smokes and gives off air, and a cave in under the land.
import { type Kit, hash } from '../../../engine/kit.ts';
import { both } from '../../../engine/pieces/parts.ts';
import { data, num } from '../../../engine/pieces/piece.ts';
import { home } from './homes.ts';
import { piece } from './piece.ts';
import {
  LOOKS,
  type Place,
  TAU,
  anemone,
  fan,
  lump,
  pick,
  shell,
  stag,
  starfish,
  stick,
  tubes,
  tuft,
  urchin,
} from './reef.ts';

type Flags = NonNullable<Parameters<Kit['deco']>[7]>;
const BRIGHT = LOOKS.bright;
const DEEP = LOOKS.deep;
const clamp = (n: number, a: number, b: number) => Math.min(b, Math.max(a, n));
/** A bar from one point to another. */
function bone(
  k: Kit,
  a: readonly [number, number, number],
  b: readonly [number, number, number],
  t: number,
  c: string,
  f: Flags = {},
) {
  const x = b[0] - a[0];
  const y = b[1] - a[1];
  const z = b[2] - a[2];
  const l = Math.hypot(x, y, z);
  stick(k, a[0], a[1], a[2], Math.atan2(z, x), Math.acos(clamp(y / l, -1, 1)), l, t, c, f);
}

/**
 * An arch of rock to swim through, `w` wide and `h` high, grown over, with weed hanging from it. Its way through is
 * from north to south.
 */
piece(
  'Nature and rock',
  'ground',
  'Sea arch',
  { w: num(12, 6, 24, 1), h: num(7, 3, 11, 0.5), seed: num(1, 0, 99, 1) },
  (k, { w, h, seed }) => {
    const r = (n: number) => hash(n, seed, 241);
    const ROCK = ['#a59cb0', '#8d86a0', '#b5aab6', '#7f7f98'];
    const leg = clamp(w * 0.22, 1.4, 3.6);
    const d = clamp(w * 0.25, 1.9, 4.2);
    const thick = clamp(h * 0.27, 0.9, 2.2);
    const n = Math.round(clamp((w + h * 2) / 2.4, 9, 15)) | 1;
    const stones: [number, number, number][] = [];
    // Stone after stone round a bow, stout at the feet and thinner over the top. What stops you is upright, and the
    // rough stone laid over it leans with the bow.
    for (let i = 0; i < n; i++) {
      const a = (Math.PI * i) / (n - 1);
      const up = Math.sin(a) ** 0.75;
      const x = Math.cos(a) * (w / 2 - leg / 2) * (1 - 0.06 * up);
      const y = up * (h - thick / 2);
      const side = Math.abs(Math.cos(a));
      const t = thick + (leg - thick) * side;
      const tall = i === 0 || i === n - 1 ? 1.4 : Math.min(2.6, ((Math.PI * h) / n) * (0.55 + 0.6 * side));
      const deep = d * (0.82 + 0.3 * side) * (0.9 + 0.2 * r(i));
      const z = (r(i + 20) - 0.5) * 0.6;
      const step = (w * 1.45) / n;
      const wide = Math.max(t * side, step * 1.15);
      const high = Math.max(thick, tall * side);
      k.off(wide * 0.94, high, deep * 0.94, ROCK[i % 4], x, y - high / 2, z);
      stones.push([x, wide * 0.94, y + high / 2]);
      k.deco(wide * 1.02, high * 1.04, deep * 1.03, ROCK[(i + 1) % 4], x, y - high * 0.52, z, {
        ry: (r(i + 40) - 0.5) * 0.24,
        rz: clamp(Math.cos(a) * -0.5, -0.22, 0.22) * (i % 2 ? 1 : 0.5),
        rx: (r(i + 50) - 0.5) * 0.12,
      });
      if (i % 3 === 1)
        k.deco(
          wide * 0.5,
          high * 0.45,
          0.5,
          ROCK[(i + 2) % 4],
          x + (r(i + 60) - 0.5) * 0.4,
          y - high * 0.3,
          z + deep * 0.5 * (i % 2 ? 1 : -1),
          { ry: 0.3 * (r(i + 70) - 0.5), rz: 0.2 },
        );
      if (i > 1 && i < n - 2)
        k.deco(wide * 0.86, 0.14, deep * 0.84, BRIGHT.crust[i % 3], x, y + high / 2 - 0.02, z + 0.1, {
          ry: (r(i + 80) - 0.5) * 0.5,
          rz: clamp(Math.cos(a) * -0.4, -0.2, 0.2),
        });
      else if (i === 1 || i === n - 2) {
        for (const e of both)
          k.deco(wide * 0.55, high * 0.3, 0.14, BRIGHT.crust[(i + 1) % 3], x, y - high * 0.1, z + e * deep * 0.53);
      }
      // Growth on its faces, both ways through.
      for (const e of both) {
        if (r(i * 2 + e + 90) < 0.7) {
          const c = pick(BRIGHT.coral, r(i + e + 120));
          const X = x + (r(i + e + 100) - 0.5) * wide * 0.5;
          const Y = y + (r(i + e + 110) - 0.6) * high * 0.5;
          for (let j = 0; j < 5; j++) {
            const q = 0.2 + 0.24 * r(i * 5 + j + e + 95);
            const R = j ? 0.3 : 0;
            k.deco(
              q,
              q,
              0.2 + 0.25 * r(j + i),
              c[j % 2],
              X + R * Math.cos(j * 1.57 + i),
              Y + R * Math.sin(j * 1.57 + i),
              z + e * deep * 0.53,
              { rz: j + i },
            );
          }
        }
      }
      // Weed and crust hang over the edge.
      if (side < 0.8) {
        for (const e of both) {
          for (let j = 0; j < 3; j++) {
            const l = high * (0.18 + 0.3 * r(i * 3 + j + e + 130));
            k.deco(
              wide * (0.3 + 0.06 * j),
              l,
              0.1 + 0.03 * j,
              BRIGHT.crust[i % 3],
              x + (j - 1) * wide * 0.3,
              y + high / 2 - l,
              z + e * deep * 0.53,
              { rz: clamp(Math.cos(a) * -0.2, -0.1, 0.1) },
            );
          }
        }
      }
    }
    // Rubble at its feet, and what grows on it.
    for (let i = 0; i < 6; i++) {
      const s = i % 2 ? 1 : -1;
      const x = s * (w / 2 - leg * (0.2 + 0.7 * r(i + 30)));
      const z = ((i % 3) - 1 || 0.6) * (d * 0.62 + 0.5 * r(i + 36));
      const q = 0.8 + 0.8 * r(i + 42);
      lump(
        k,
        q,
        q * 0.7 + 0.4,
        q * 0.9,
        x,
        k.surface(x, z, 'point') - 0.4,
        z,
        ROCK[i % 4],
        i % 3 ? undefined : BRIGHT.crust[i % 3],
      );
    }
    const spot = (x: number, y: number, z: number, s: number, i: number): Place => ({
      x,
      z,
      g: y,
      s,
      c: pick(BRIGHT.coral, r(i + 50)),
      r: m => r(i * 40 + m + 60),
    });
    /** The top of whichever stone is highest at an x. */
    const top = (x: number) =>
      Math.max(...stones.filter(q => Math.abs(q[0] - x) < q[1] / 2 - 0.1).map(q => q[2]), 0) - 0.05;
    const on = (x: number, z: number, s: number, i: number) => spot(x * w, top(x * w), z, s, i);
    fan(k, on(-0.13, 0.1, 1.5, 1), {});
    stag(k, on(0.12, -0.2, 1.2, 2), {}, 6);
    anemone(k, on(0, d * 0.2, 0.8, 3), {});
    tubes(k, on(0.32, 0.2, 1, 4), {}, 5);
    fan(k, on(-0.32, -0.3, 1.1, 5), {});
    stag(k, on(-0.42, 0.2, 0.7, 12), {}, 4);
    anemone(k, on(0.42, 0, 0.7, 13), {});
    for (const s of both) {
      const x = s * (w / 2 + 0.8);
      const z = s * d * 0.3;
      stag(k, spot(x, k.surface(x, z, 'point'), z, 0.9, 6 + s), {}, 5);
      tuft(k, spot(x * 0.96, k.surface(x * 0.96, -z, 'point'), -z * 1.8, 1, 9 + s), BRIGHT.weed);
      starfish(k, x * 1.05, k.surface(x * 1.05, z + 1.4, 'point'), z + 1.4, 0.7, pick(BRIGHT.coral, r(12 + s)), 1);
    }
    for (let i = 0; i < 9; i++) {
      const l = (0.5 + 1.1 * r(i + 70)) * Math.min(1, h / 6);
      k.deco(
        0.18,
        l,
        0.06,
        BRIGHT.weed[i % 2],
        (i - 4) * w * 0.05,
        h - thick * (i > 2 && i < 7 ? 1.15 : 0.98) - l + 0.1,
        (r(i + 80) - 0.5) * d * 0.7,
        { ry: i, breeze: [1, 0] },
      );
    }
    home(k, 'arch', w, h, d);
  },
);

const BONE = ['#f4ecd8', '#e6dabf', '#d3c6a9'];
/**
 * A whale's skeleton lying where it sank: ribs to swim between, and a skull to swim into by its mouth, which is to the
 * east.
 */
piece('Nature and rock', 'ground', 'Whale fall', { l: num(20, 10, 30, 1) }, (k, { l }) => {
  const q = clamp(l / 20, 0.72, 1.35);
  const long = l * 0.27;
  const neck = l / 2 - long;
  const r = (n: number) => hash(n, l, 251);
  const high = 0.16 * l + 0.35;
  const first = -l * 0.24;
  /** How high the spine is, how far out the ribs go, and how big a joint is, all the way along. */
  const at = (x: number) => {
    const u = clamp((x + l / 2) / (neck + l / 2), 0, 1);
    const belly = Math.sin(Math.PI * clamp((x - first + 1.2) / (neck - first + 2.4), 0, 1));
    return {
      y:
        x > first - 2
          ? 0.45 +
            (high - 0.45) * Math.sin((Math.PI / 2) * clamp((x - first + 2) / 3.4, 0, 1)) -
            (x > neck - 2 ? (x - neck + 2) * 0.12 * q : 0)
          : 0.18 + 0.12 * u,
      out: 0.135 * l * (0.55 + 0.45 * belly),
      s: (0.34 + 0.5 * Math.min(1, u * 1.4)) * q,
    };
  };
  const step = 0.95 * q;
  for (let x = -l / 2 + 0.2, i = 0; x < neck; x += step * (0.62 + 0.38 * clamp((x + l / 2) / (l * 0.3), 0, 1)), i++) {
    const { y, s } = at(x);
    const low = x < first - 1;
    const g = low ? k.surface(x, 0, 'point') : 0;
    const off = low ? 0.25 * Math.sin(i * 1.3) : 0;
    const next = at(x + 0.5).y - at(x - 0.5).y;
    if (low) k.deco(s * 0.95, s, s, BONE[i % 2], x, g - 0.1, off, { ry: 0.25 * Math.sin(i * 2) });
    else k.off(s * 0.86, s * 0.9, s, BONE[i % 2], x, y, 0);
    k.deco(s * 0.3, s * 0.85, s * 0.18, BONE[1], x - 0.08, g + y * (low ? 0 : 1) + s * 0.75, off, {
      rz: 0.3 + next * 0.4,
    });
    if (s > 0.4) k.deco(s * 0.35, s * 0.18, s * 2.1, BONE[2], x, g + y * (low ? 0 : 1) + s * 0.35, off);
  }
  // Ribs: out from the spine, down, and in under to the sand. One has come away on each side.
  const pairs = Math.max(4, Math.round((neck - first) / (1.62 * Math.sqrt(q))));
  for (let i = 0; i < pairs; i++) {
    for (const s of both) {
      const x = first + 0.3 + ((i + 0.5) * (neck - first - 0.6)) / pairs;
      const { y, out } = at(x);
      const t = 0.27 * q;
      const g = k.surface(x, s * out, 'point');
      const broken = i === (s > 0 ? 1 : pairs - 2);
      const knee = y * 0.72;
      if (broken) {
        const z = s * (out + 1.3);
        bone(
          k,
          [x - 0.9 * q, k.surface(x, z, 'point') + 0.05, z],
          [x + 0.5 * q, k.surface(x, z, 'point') + 0.12, z + 0.5 * s],
          t,
          BONE[1],
        );
        bone(
          k,
          [x + 0.45 * q, k.surface(x, z, 'point') + 0.1, z + 0.5 * s],
          [x + 1.4 * q, k.surface(x, z, 'point'), z + 0.2 * s],
          t * 0.85,
          BONE[1],
        );
        bone(k, [x, y + 0.2, 0], [x, y * 0.93, s * out * 0.55], t, BONE[0]);
        continue;
      }
      bone(k, [x, y + 0.25 * q, s * 0.15], [x, y * 0.95 + 0.1, s * out * 0.62], t, BONE[0]);
      bone(k, [x, y * 0.95 + 0.1, s * out * 0.62], [x, knee, s * out], t, BONE[0]);
      k.off(t, knee - 0.3 * y, t, BONE[i % 2], x, 0.3 * y, s * out);
      bone(k, [x, 0.33 * y, s * out], [x + 0.1, g - 0.15, s * out * 0.8], t * 0.92, BONE[1]);
      for (let j = 0; j < (i % 2 ? 1 : 3); j++)
        k.deco(
          0.14,
          0.12,
          0.14,
          j % 2 ? '#9fc7b4' : '#6fa893',
          x + (j - 1) * 0.09,
          knee * (0.6 + 0.12 * s) + j * 0.17,
          s * (out + t * 0.5),
          { ry: 0.5 },
        );
    }
  }
  // The skull: a room open before and behind, the long upper jaw held out over the way in, and the lower one lying open
  // on the sand.
  const wide = 1.32 * q;
  const tall = Math.max(2, 2.1 * q);
  const back = neck + 0.1;
  const deep = long * 0.42;
  for (const s of both) {
    k.off(deep, tall + 0.5, 0.42 * q, BONE[1], back + deep / 2, -0.5, s * wide);
    k.deco(0.72 * q, 0.72 * q, 0.06, '#2b2733', back + deep * 0.62, tall * 0.42, s * (wide + 0.22 * q));
    k.deco(1 * q, 0.2 * q, 0.14, BONE[0], back + deep * 0.62, tall * 0.42 + 0.72 * q, s * (wide + 0.24 * q), {
      rz: -0.12,
    });
    k.off(deep * 0.5, 0.6 * q, 0.5 * q, BONE[0], back + deep * 0.3, tall * 0.3, s * (wide + 0.34 * q));
    // The jaw bows out and comes together at the front, with a row of worn teeth.
    const jaw = [
      [back + deep * 0.5, wide * 1.25],
      [back + deep * 1.25, wide * 1.5],
      [back + long * 0.78, wide * 1.12],
      [l / 2 + 0.2, wide * 0.3],
    ] as const;
    for (let i = 0; i < 3; i++) {
      const [ax, az] = jaw[i];
      const [bx, bz] = jaw[i + 1];
      bone(
        k,
        [ax, k.surface(ax, s * az, 'point') + 0.16, s * az],
        [bx, k.surface(bx, s * bz, 'point') + 0.16, s * bz],
        (0.46 - 0.07 * i) * q,
        BONE[i % 2],
      );
      for (let j = 0; j < 4; j++) {
        const u = (j + 0.5) / 4;
        const x = ax + (bx - ax) * u;
        const z = s * (az + (bz - az) * u);
        k.deco(0.13 * q, 0.34 * q, 0.13 * q, '#fffaf0', x, k.surface(x, z, 'point') + 0.3 * q, z, { ry: j });
      }
    }
  }
  k.off(deep, 0.62 * q, wide * 2 + 0.5 * q, BONE[0], back + deep / 2, tall, 0);
  k.off(deep * 0.6, 0.35 * q, wide * 1.5, BONE[1], back + deep * 0.35, tall + 0.62 * q, 0);
  k.off(0.5 * q, 0.5 * q, wide * 1.1, BONE[2], back + deep * 0.1, tall + 0.9 * q, 0);
  for (let i = 0; i < 4; i++) {
    const a = (long - deep) / 4;
    k.off(
      a + 0.05,
      (0.5 - 0.06 * i) * q,
      wide * (1.75 - 0.42 * i),
      BONE[i % 2],
      back + deep + a * (i + 0.5),
      tall + (0.06 + 0.07 * i) * q,
      0,
    );
    for (const s of both)
      k.deco(
        a * 0.8,
        0.3 * q,
        0.07,
        '#cdbf9c',
        back + deep + a * (i + 0.5),
        tall + (0.07 * i - 0.2) * q,
        s * wide * (0.86 - 0.21 * i),
      );
  }
  // What has moved in: worms, weed, stars and a few corals.
  for (let i = 0; i < 16; i++) {
    const x = (r(i) - 0.55) * l * 0.85;
    const z = (r(i + 20) - 0.5) * l * 0.36;
    const g = k.surface(x, z, 'point');
    const p: Place = {
      x,
      z,
      g,
      s: 0.6 + 0.4 * r(i + 40),
      c: pick(BRIGHT.coral, r(i + 60)),
      r: n => r(i * 30 + n + 80),
    };
    if (Math.abs(z) < 0.9) continue;
    if (i % 4 === 0) stag(k, p, {}, 4);
    else if (i % 4 === 1) starfish(k, x, g, z, 0.7, p.c, r(i) * 3);
    else if (i % 4 === 2) tuft(k, p, BRIGHT.weed);
    else shell(k, p, p.c);
  }
  for (let i = 0; i < 7; i++) {
    const x = first + (neck - first) * r(i + 90);
    const { y, s } = at(x);
    k.deco(0.05, 0.4, 0.05, '#ff5a5f', x, y + s * 0.9, 0.2 * (r(i + 97) - 0.5), {
      breeze: [0, 1],
      rz: 0.4 * (r(i + 104) - 0.5),
    });
    k.deco(0.13, 0.16, 0.13, '#ff8d86', x, y + s * 0.9 + 0.34, 0.2 * (r(i + 97) - 0.5), { breeze: 1 });
  }
  home(k, 'bones', l, high, l * 0.3);
  k.mark('loot', 0, 0.05, 1.2);
});

/**
 * Chimneys that smoke black, and beside them a ring of pale stone with air streaming up out of it, to breathe. 8 m
 * across, and 5 m high.
 */
piece('Nature and rock', 'ground', 'Sea vents', { seed: num(1, 0, 99, 1) }, (k, { seed }) => {
  const r = (n: number) => hash(n, seed, 261);
  const CRUST = ['#3d3743', '#4b4350', '#312c39', '#5a4f58'];
  const ORE = ['#d9822f', '#ecc152', '#8cc7ae'];
  const HOT = '#ff8b3d';
  const chimney = (x: number, z: number, w: number, h: number, id: number) => {
    const n = Math.max(2, Math.round(h / 0.85));
    const g = k.surface(x, z, 'point');
    for (let i = 0; i < n; i++) {
      const u = i / n;
      const s = w * (1.15 - 0.55 * u) * (0.9 + 0.25 * r(id * 9 + i));
      const X = x + 0.22 * w * (r(id * 9 + i + 30) - 0.5);
      const Z = z + 0.22 * w * (r(id * 9 + i + 60) - 0.5);
      const y = g + (i * h) / n;
      const lo = y - (i ? 0 : 0.5);
      const tall = h / n + (i ? 0.02 : 0.5);
      const deep = s * (0.86 + 0.2 * r(id + i));
      const c = CRUST[(i + id) % 4];
      k.off(s * 0.86, tall, deep * 0.86, c, X, lo, Z);
      k.deco(s * 0.84, tall - 0.06, deep * 0.84, CRUST[(i + id + 2) % 4], X, lo + 0.02, Z, {
        ry: 0.6 + 0.4 * r(id + i + 5),
      });
      // Ore in ledges round it, and the heat showing through cracks low down.
      k.deco(s * 1.16, 0.13, s * 0.62, i % 2 ? CRUST[(i + id + 1) % 4] : ORE[(i + id) % 3], X, y + (h / n) * 0.72, Z, {
        ry: r(id + i * 3) * 2,
      });
      k.deco(s * 0.6, 0.1, s * 1.14, ORE[(i + id + 1) % 3], X, y + (h / n) * 0.34, Z, { ry: r(id + i * 5) * 2 });
      if (u < 0.65) {
        for (const e of both) {
          const lift = 0.08 + 0.2 * r(id * 5 + i + e);
          k.deco(
            0.09,
            (h / n) * 0.7,
            0.05,
            HOT,
            X + s * 0.2 * (r(id * 7 + i + e) - 0.5),
            y + lift,
            Z + e * deep * 0.44,
            { glow: true, rz: 0.35 * e },
          );
          k.deco(0.05, (h / n) * 0.6, 0.09, HOT, X + e * s * 0.44, y + lift, Z + s * 0.24 * (r(id * 3 + i + e) - 0.5), {
            glow: true,
            rx: 0.35 * e,
          });
        }
      }
    }
    const t = w * 0.42;
    k.deco(t, 0.06, t, HOT, x, g + h + 0.01, z, { glow: true });
    for (const e of both) {
      k.deco(t + 0.22, 0.26, 0.14, CRUST[0], x, g + h - 0.06, z + e * t * 0.56);
      k.deco(0.14, 0.26, t, CRUST[1], x + e * t * 0.56, g + h - 0.06, z);
    }
    home(k, 'smoke', t, 0.1, t, x, g + h, z);
  };
  chimney(-0.7, -0.2, 1.7, 4.6, 1);
  chimney(-2.4, 1.2, 1.2, 2.9, 2);
  chimney(-1.5, -2.2, 1.05, 2.1, 3);
  chimney(0.4, 2.3, 0.8, 1.2, 4);
  // The bed round them, dark and cracked.
  for (let i = 0; i < 12; i++) {
    const a = i * 2.4;
    const d = 3.9 * Math.sqrt((i + 0.5) / 12);
    const x = -0.6 + Math.cos(a) * d;
    const z = Math.sin(a) * d;
    if (Math.hypot(x - 2, z) < 1.5) continue;
    const q = 0.5 + 0.5 * r(i);
    const g = k.surface(x, z, 'point');
    k.deco(1.1 + r(i), 0.05, 0.8 + 0.7 * r(i + 9), CRUST[i % 4], x, g - 0.01, z, { ry: r(i + 18) * 3 });
    k.deco(q, 0.3 * q + 0.1, q * 0.8, CRUST[(i + 1) % 4], x + 0.3, g - 0.05, z, { ry: r(i + 27) * 3 });
  }
  for (let i = 0; i < 7; i++) {
    const a = i * 0.9 + r(i + 40);
    const d = 1.7 + 1.3 * r(i + 50);
    const x = -0.8 + Math.cos(a) * d;
    const z = Math.sin(a) * d;
    if (Math.hypot(x - 2, z) > 1.4)
      k.deco(0.8, 0.05, 0.07, HOT, x, k.surface(x, z, 'point') + 0.05, z, { ry: -a + 0.5, glow: true });
  }
  k.lamps.push({ x: -1.6, y: k.surface(-1.6, 0) + 0.8, z: 0.6, i: 7, halo: HOT });
  // Worms in white tubes, with red plumes.
  for (const [cx, cz, n] of [
    [-3.1, -0.6, 9],
    [-0.4, 1.5, 7],
    [-0.2, -1.8, 6],
  ]) {
    for (let i = 0; i < n; i++) {
      const a = i * 2.4 + cx;
      const d = 0.5 * Math.sqrt(i / n);
      const x = cx + Math.cos(a) * d;
      const z = cz + Math.sin(a) * d;
      const l = 0.6 + 0.9 * r(i + cx * 3 + 70);
      const [X, Y, Z] = stick(k, x, k.surface(x, z, 'point') - 0.1, z, a, 0.12 + 0.2 * r(i + 80), l, 0.11, '#f4efe6');
      k.deco(0.2, 0.26, 0.2, i % 3 ? '#ff4a4f' : '#ff7a6b', X, Y - 0.04, Z, { ry: a, breeze: [0.2, 1] });
    }
  }
  // Where the air comes up. Nothing else down here is so pale, so it is known from far off.
  const x = 2;
  const g = k.surface(x, 0);
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TAU;
    const d = 0.98 + 0.12 * r(i + 90);
    const s = 0.42 + 0.16 * r(i + 99);
    k.deco(
      s,
      0.3 + 0.3 * r(i + 108),
      s * 0.8,
      i % 2 ? '#e9fbf8' : '#cdeef0',
      x + Math.cos(a) * d,
      k.surface(x + Math.cos(a) * d, Math.sin(a) * d, 'point') - 0.08,
      Math.sin(a) * d,
      { ry: -a },
    );
  }
  k.deco(1.5, 0.05, 1, '#8fe9ff', x, g + 0.01, 0, { glow: true });
  k.deco(1, 0.05, 1.5, '#8fe9ff', x, g + 0.012, 0, { glow: true });
  k.deco(0.8, 0.05, 0.8, '#e8fdff', x, g + 0.03, 0, { ry: 0.6, glow: true });
  k.lamps.push({ x, y: g + 1, z: 0, i: 10, halo: '#c9f8ff' });
  k.mark('vent', x, 0, 0);
});

const CAVE = {
  floor: ['#7f9299', '#8d9d9f'],
  wall: ['#4b6673', '#587583', '#405a67', '#648290'],
  dry: ['#6d7d86', '#7a8a92', '#606f79', '#87969d'],
  roof: '#3c5561',
  stone: ['#6b8592', '#7d97a3', '#597380'],
  glow: ['#5cf2ff', '#7dffc6', '#ff7ae4', '#ffd36b'],
};
/**
 * A cave under water from mouth to mouth, dug into the land or the bed. Each of `keys` is an x, how high its floor is
 * there, a z, how wide it is and how high its roof is over the floor, and any with a 1 after that is a chamber whose
 * roof is raised clear of the water, so there is air from `sea` up, with a beach along one side to climb out on. `sea`
 * is how high the sea stands, by the same measure as the keys. It brings its own water.
 */
piece(
  'Underground',
  'underground',
  'Sea cave',
  { keys: data(), sea: num(-0.6, -20, 20), seed: num(1, 0, 99, 1) },
  (k, { keys: given, sea, seed }) => {
    const keys = (given as readonly number[][]).map(q => [q[0], q[1], q[2], q[3], q[4], q[5] ? 1 : 0]);
    if (keys.length < 2) return;
    type Cell = {
      x: number;
      z: number;
      y: number;
      to: number;
      off: number;
      r: number;
      u: number;
      roofed: boolean;
      airy: boolean;
      beach: boolean;
    };
    const cells = new Map<string, Cell>();
    const at = (x: number, z: number) => cells.get(`${x},${z}`);
    const shore = Math.ceil((sea + 0.25) * 2) / 2;
    const run = [0];
    for (let i = 1; i < keys.length; i++)
      run.push(run[i - 1] + Math.hypot(keys[i][0] - keys[i - 1][0], keys[i][2] - keys[i - 1][2]));
    const all = run[run.length - 1];
    const along = (u: number) => {
      let i = 1;
      while (i < keys.length - 1 && run[i] < u) i++;
      const t = clamp((u - run[i - 1]) / (run[i] - run[i - 1]), 0, 1);
      return keys[i - 1].map((a, n) => a + (keys[i][n] - a) * t);
    };
    const xs = keys.map(q => q[0]);
    const zs = keys.map(q => q[2]);
    const most = Math.max(...keys.map(q => q[3])) / 2 + 1;
    const side = hash(seed, 3, 271) < 0.5 ? 1 : -1;
    for (let x = Math.floor(Math.min(...xs) - most); x < Math.max(...xs) + most; x++) {
      for (let z = Math.floor(Math.min(...zs) - most); z < Math.max(...zs) + most; z++) {
        let off = 99;
        let u = 0;
        let across = 0;
        const X = x + 0.5;
        const Z = z + 0.5;
        for (let i = 1; i < keys.length; i++) {
          const [ax, , az] = keys[i - 1];
          const [bx, , bz] = keys[i];
          const dx = bx - ax;
          const dz = bz - az;
          const l = Math.hypot(dx, dz) || 1;
          const t = clamp(((X - ax) * dx + (Z - az) * dz) / (l * l), 0, 1);
          const e = Math.hypot(X - ax - dx * t, Z - az - dz * t);
          if (e < off) {
            off = e;
            u = run[i - 1] + t * l;
            across = (((X - ax) * dz - (Z - az) * dx) / l) * side;
          }
        }
        const [, y, , w, h, air] = along(u);
        const wild = Math.min(1, Math.min(u, all - u) / 5);
        const r = w / 2 + wild * (hash(Math.floor(x / 2), Math.floor(z / 2), seed) - 0.35);
        if (off > r) continue;
        const top = k.surface(x, z);
        const airy = air > 0.45;
        let floor = Math.round(y * 2) / 2;
        let beach = false;
        // The beach shelves up out of the water to the wall on one side. The middle and the other side are left deep,
        // to swim by.
        if (airy) {
          const up = shore - Math.max(0, Math.round(w / 2 - 1.6 - across)) * 0.5;
          if (up > floor && up > sea - 1.3 && across > 1.1) {
            floor = up;
            beach = true;
          }
        }
        if (top <= floor) continue;
        let to = floor + Math.max(2.5, Math.round(h * (1 - 0.32 * (off / r) ** 2) * 2) / 2);
        if (airy)
          to = Math.max(to, shore + 2.3, Math.min(top - 0.6, shore + 2.5 + Math.round(3.2 * (1 - (off / r) ** 2)) / 2));
        cells.set(`${x},${z}`, { x, z, y: floor, to, off, r, u, roofed: top - to > 0.59, airy, beach });
      }
    }
    // No roof over a corner of a cutting, nor a slit in a roof.
    for (const c of cells.values()) {
      const n = [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]
        .map(([a, b]) => at(c.x + a, c.z + b))
        .filter(q => q);
      if (n.length > 2 && n.every(q => q!.roofed !== c.roofed) && k.surface(c.x, c.z) - c.y > 3.1) c.roofed = !c.roofed;
    }
    // Under the bed the sea is over it already. Under the land it needs water of its own, in a rectangle for each
    // stretch, so long as nobody else's cellar would be flooded by it.
    const flooded = (x: number, z: number) => k.surface(x, z) > sea;
    const parts = new Map<number, Cell[]>();
    for (const c of cells.values()) {
      if (c.y < sea && flooded(c.x, c.z)) {
        const n = Math.floor(c.u / 11);
        const l = parts.get(n);
        if (l) l.push(c);
        else parts.set(n, [c]);
      }
    }
    const pours: [number, number, number, number][] = [];
    for (const l of parts.values()) {
      const x0 = Math.min(...l.map(c => c.x));
      const x1 = Math.max(...l.map(c => c.x)) + 1;
      const z0 = Math.min(...l.map(c => c.z));
      const z1 = Math.max(...l.map(c => c.z)) + 1;
      let clear = true;
      for (let x = x0; x < x1 && clear; x++) {
        for (let z = z0; z < z1; z++) {
          if (!at(x, z) && flooded(x, z) && k.height(x, z) < sea) {
            clear = false;
            break;
          }
        }
      }
      if (clear) {
        pours.push([x0, z0, x1, z1]);
      } else {
        for (const c of l) {
          if (!l.some(q => q.z === c.z && q.x === c.x - 1)) {
            let n = 1;
            while (l.some(q => q.z === c.z && q.x === c.x + n)) n++;
            pours.push([c.x, c.z, c.x + n, c.z + 1]);
          }
        }
      }
    }
    for (const [x0, z0, x1, z1] of pours) k.water(x0, z0, x1, z1, sea);
    for (const c of cells.values()) {
      k.sink(
        c.x,
        c.z,
        c.x + 1,
        c.z + 1,
        c.y,
        c.beach ? (c.y > sea - 0.6 ? '#e8d8a6' : '#cfc190') : CAVE.floor[hash(c.x >> 1, c.z >> 1, 7) > 0.5 ? 1 : 0],
      );
      if (c.roofed) k.roof(c.x, c.z, c.x + 1, c.z + 1, undefined, CAVE.roof, Math.min(c.to, k.surface(c.x, c.z) - 0.6));
    }
    // Its walls, in bands, each sheet as long as the wall goes on alike, paler where they are dry and with a line of
    // salt where the water stands.
    const T = 0.08;
    for (const [a, b] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      for (const c of cells.values()) {
        const face = (q = at(0.5, 0)) => {
          const o = q && at(q.x + a, q.z + b);
          if (!q || (o && o.y <= q.y)) return 0;
          const top = o ? o.y : Math.min(q.roofed ? q.to : 99, k.surface(q.x, q.z), k.surface(q.x + a, q.z + b));
          return top > q.y + 0.4 ? (q.y + 500) * 1000 + top + 100 : 0;
        };
        const f = face(c);
        const back = a ? at(c.x, c.z - 1) : at(c.x - 1, c.z);
        if (!f || (back && face(back) === f)) continue;
        let n = 1;
        while (face(at(c.x + (a ? 0 : n), c.z + (a ? n : 0))) === f) n++;
        const y = c.y;
        const top = f - (y + 500) * 1000 - 100;
        const step = at(c.x + a, c.z + b)?.beach;
        const sheet = (q: number, h: number, t: number, colour: string) =>
          k.deco(
            a ? t : n,
            h,
            a ? n : t,
            colour,
            a ? c.x + 0.5 + a * (0.5 - t / 2) : c.x + n / 2,
            q,
            a ? c.z + n / 2 : c.z + 0.5 + b * (0.5 - t / 2),
          );
        for (let q = y; q < top - 0.05; q += 1)
          sheet(
            q,
            Math.min(1, top - q),
            T,
            step && top - q < 1
              ? '#bfae84'
              : (c.airy && q > sea ? CAVE.dry : CAVE.wall)[
                  (((Math.floor(q) + (hash(Math.floor(q), a + 2 * b, seed) > 0.7 ? 1 : 0)) % 4) + 4) % 4
                ],
          );
        if (c.airy && y < sea - 0.2 && top > sea + 0.3) sheet(sea - 0.02, 0.12, T + 0.03, '#d5ebe6');
      }
    }
    const inside = [...cells.values()].filter(c => c.roofed);
    const spot = (c: { x: number; z: number }, s: number) => hash(c.x, c.z, s + seed);
    const sand = (x: number, z: number) => at(Math.floor(x), Math.floor(z))?.y;
    // Weed over both mouths, to be swum through.
    for (const end of both) {
      const row = [...inside].sort((p, q) => end * (q.u - p.u))[0];
      if (!row) continue;
      for (const c of inside) {
        if (Math.abs(c.u - row.u) < 0.9) {
          for (const s of both) {
            const l = (c.to - c.y) * (0.25 + 0.4 * hash(c.x, c.z, s + 5));
            k.veil(
              0.36,
              l,
              0.1,
              hash(c.x, c.z, s) > 0.5 ? '#3f9a62' : '#7fb04a',
              c.x + 0.5 + s * 0.25,
              Math.min(c.to, k.surface(c.x, c.z) - 0.6) - l,
              c.z + 0.5,
              { ry: spot(c, s) * 3, breeze: [0.9, 0] },
            );
          }
        }
      }
    }
    for (const c of inside) {
      const edge = c.r - c.off;
      const h = c.to - c.y;
      const X = c.x + 0.5;
      const Z = c.z + 0.5;
      // Teeth from the roof, longer where there is air.
      if (spot(c, 11) < 0.12 && edge > 0.6) {
        const l = Math.min(h - 2.2, 0.5 + 1.4 * spot(c, 12));
        if (l > 0.3) {
          k.deco(0.42, l * 0.45, 0.42, CAVE.stone[0], X, c.to - l * 0.45, Z, { ry: spot(c, 13) });
          k.deco(0.26, l * 0.4, 0.26, CAVE.stone[1], X, c.to - l * 0.8, Z, { ry: spot(c, 13) });
          k.deco(0.12, l * 0.3, 0.12, CAVE.stone[1], X, c.to - l, Z);
        }
      }
      // Threads of light hang over the water in a chamber, as glow-worms do.
      if (c.airy && spot(c, 18) < 0.55) {
        for (let i = 0; i < 2; i++) {
          const l = 0.15 + 0.6 * spot(c, 19 + i);
          const x = X + 0.8 * (spot(c, 21 + i) - 0.5);
          const z = Z + 0.8 * (spot(c, 23 + i) - 0.5);
          k.deco(0.025, l, 0.025, '#9fd8e6', x, c.to - l, z);
          k.deco(0.07, 0.07, 0.07, i ? '#a8fff0' : '#7fe6ff', x, c.to - l - 0.05, z, { glow: true });
        }
      }
      if (c.beach || edge > 1.6) continue;
      const p: Place = {
        x: X,
        z: Z,
        g: c.y,
        s: 0.55 + 0.35 * spot(c, 15),
        c: pick(DEEP.coral, spot(c, 16)),
        r: n => spot(c, 100 + n),
      };
      const q = spot(c, 14);
      if (c.off > 1.35 && edge > 0.35 && q < 0.07)
        lump(
          k,
          0.9 * p.s + 0.3,
          0.9,
          0.9 * p.s + 0.3,
          X,
          c.y - 0.1,
          Z,
          CAVE.stone[2],
          DEEP.crust[Math.floor(q * 40) % 3],
        );
      else if (q < 0.13) anemone(k, p, { glow: true });
      else if (q < 0.18) tubes(k, { ...p, s: 0.8 }, { glow: true }, 4);
      else if (q < 0.24) tuft(k, p, DEEP.weed);
      else if (q < 0.27) urchin(k, p, '#5a4bb0');
      else if (q < 0.3) starfish(k, X, c.y, Z, 0.6, p.c, q * 90);
    }
    // Something to see by every few metres, on one side and then the other, brightest in the chambers.
    for (let u = 2.4, n = 0; u < all - 1; u += 4.6, n++) {
      const [x, , z, w, , air] = along(u);
      const [p, , q] = along(u + 0.5);
      const s = air > 0.45 ? side : n % 2 ? 1 : -1;
      const l = Math.hypot(p - x, q - z) || 1;
      const nx = (-(q - z) / l) * s * (air > 0.45 ? -1 : 1);
      const nz = ((p - x) / l) * s * (air > 0.45 ? -1 : 1);
      const c = at(Math.floor(x), Math.floor(z));
      if (!c?.roofed) continue;
      let r = 0;
      while (r < w && at(Math.floor(x + nx * (r + 0.4)), Math.floor(z + nz * (r + 0.4)))) r += 0.2;
      r = Math.max(0.6, r - 0.5);
      const X = x + nx * r;
      const Z = z + nz * r;
      const base = sand(X, Z) ?? c.y;
      const tint = CAVE.glow[(n + seed) % 4];
      for (let i = 0; i < 5; i++) {
        const a = i * 1.7 + n;
        const g = i ? 0.35 + 0.5 * hash(n, i, 23) : 1.3;
        const o = i ? 0.34 : 0;
        const gx = X + o * Math.cos(a);
        const gz = Z + o * Math.sin(a);
        k.deco(0.26, g, 0.26, i % 2 ? tint : CAVE.glow[(n + seed + 1) % 4], gx, (sand(gx, gz) ?? base) - 0.05, gz, {
          rx: o * Math.cos(a),
          rz: -o * Math.sin(a),
          glow: true,
        });
      }
      k.lamps.push({ x: X - nx * 0.6, y: base + 1, z: Z - nz * 0.6, i: air > 0.45 ? 10 : 7, halo: tint });
      if (air > 0.45) k.lamps.push({ x, y: shore + 2.4, z, i: 8, halo: '#9ff2ff' });
      if (n % 2) home(k, 'cave', Math.max(2, w - 1.5), 2.4, Math.max(2, w - 1.5), x, c.y, z);
    }
    // On the beach: driftwood, shells and what the tide left.
    const dry = inside.filter(c => c.beach && c.y >= shore);
    dry.forEach((c, i) => {
      const t = spot(c, 31);
      const p: Place = {
        x: c.x + 0.5,
        z: c.z + 0.5,
        g: c.y,
        s: 0.8,
        c: pick(BRIGHT.coral, spot(c, 32)),
        r: n => spot(c, 130 + n),
      };
      if (t < 0.12) shell(k, p, p.c);
      else if (t < 0.18) starfish(k, p.x, p.g, p.z, 0.6, p.c, t * 50);
      else if (i === Math.floor(dry.length / 2)) {
        k.deco(1.9, 0.2, 0.24, '#a98f6d', p.x, p.g, p.z, { ry: 0.5, rz: 0.03 });
        k.deco(0.9, 0.14, 0.16, '#947a5a', p.x + 0.3, p.g + 0.12, p.z + 0.1, { ry: 1.5, rz: 0.2 });
      }
    });
  },
);
