// The bed of the sea off Splashdown's island, at 0: an arch and a whale's bones to swim through, chimneys where the bed
// smokes and gives off air, and a cave in under the land.
import { type Kit, hash } from '../../../engine/kit.ts';
import { both } from '../../../engine/pieces/parts.ts';
import { num } from '../../../engine/pieces/piece.ts';
import { home } from './homes.ts';
import { piece } from './piece.ts';
import { LOOKS, type Place, TAU, anemone, fan, lump, pick, shell, stag, starfish, stick, tubes, tuft } from './reef.ts';

type Flags = NonNullable<Parameters<Kit['deco']>[7]>;
const BRIGHT = LOOKS.bright;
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

const ROCK = ['#a59cb0', '#8d86a0', '#b5aab6', '#7f7f98'];
/** How big an arch is: how wide its feet are, how deep it is through and how thick over the top. */
type Arch = { w: number; h: number; legWide: number; depth: number; thick: number; chance: (n: number) => number };
/** A stone of the bow, and how much it is to the side of it rather than on top. */
type Stone = {
  i: number;
  x: number;
  y: number;
  z: number;
  side: number;
  wide: number;
  high: number;
  deep: number;
  angle: number;
};

/** Growth on its faces, both ways through. */
function growthOnFaces(k: Kit, { i, x, y, z, wide, high, deep }: Stone, chance: (n: number) => number) {
  for (const face of both) {
    if (chance(i * 2 + face + 90) < 0.7) {
      const colours = pick(BRIGHT.coral, chance(i + face + 120));
      const cx = x + (chance(i + face + 100) - 0.5) * wide * 0.5;
      const cy = y + (chance(i + face + 110) - 0.6) * high * 0.5;
      for (let j = 0; j < 5; j++) {
        const size = 0.2 + 0.24 * chance(i * 5 + j + face + 95);
        const out = j ? 0.3 : 0;
        k.deco(
          size,
          size,
          0.2 + 0.25 * chance(j + i),
          colours[j % 2],
          cx + out * Math.cos(j * 1.57 + i),
          cy + out * Math.sin(j * 1.57 + i),
          z + face * deep * 0.53,
          { rz: j + i },
        );
      }
    }
  }
}

/** Weed and crust hang over the edge. */
function fringe(k: Kit, { i, x, y, z, side, wide, high, deep, angle }: Stone, chance: (n: number) => number) {
  if (side < 0.8) {
    for (const face of both) {
      for (let j = 0; j < 3; j++) {
        const length = high * (0.18 + 0.3 * chance(i * 3 + j + face + 130));
        k.deco(
          wide * (0.3 + 0.06 * j),
          length,
          0.1 + 0.03 * j,
          BRIGHT.crust[i % 3],
          x + (j - 1) * wide * 0.3,
          y + high / 2 - length,
          z + face * deep * 0.53,
          { rz: clamp(Math.cos(angle) * -0.2, -0.1, 0.1) },
        );
      }
    }
  }
}

/**
 * Stone after stone round a bow, stout at the feet and thinner over the top. What stops you is upright, and the rough
 * stone laid over it leans with the bow.
 */
function bow(k: Kit, { w, h, legWide, depth, thick, chance }: Arch, count: number, stones: [number, number, number][]) {
  // The first rise is steeper than the rest. Carry each foot up into the next stone.
  const rise = Math.sin(Math.PI / (count - 1)) ** 0.75 * (h - thick / 2);
  for (let i = 0; i < count; i++) {
    const foot = i === 0 || i === count - 1;
    const angle = (Math.PI * i) / (count - 1);
    const up = Math.sin(angle) ** 0.75;
    const x = Math.cos(angle) * (w / 2 - legWide / 2) * (1 - 0.06 * up);
    const y = foot ? (rise - thick / 2) / 2 : up * (h - thick / 2);
    const side = Math.abs(Math.cos(angle));
    const stout = thick + (legWide - thick) * side;
    const tall = foot ? rise + thick / 2 : Math.min(2.8, ((Math.PI * h) / count) * (0.55 + 0.6 * side));
    const deep = depth * (0.82 + 0.3 * side) * (0.9 + 0.2 * chance(i));
    const z = (chance(i + 20) - 0.5) * 0.6;
    const step = (w * 1.45) / count;
    const wide = Math.max(stout * side, step * 1.15);
    const high = Math.max(thick, tall * side);
    const stone: Stone = { i, x, y, z, side, wide, high, deep, angle };
    k.off(wide * 0.94, high, deep * 0.94, ROCK[i % 4], x, y - high / 2, z);
    stones.push([x, wide * 0.94, y + high / 2]);
    k.deco(wide * 1.02, high * 1.04, deep * 1.03, ROCK[(i + 1) % 4], x, y - high * 0.52, z, {
      ry: (chance(i + 40) - 0.5) * 0.24,
      rz: clamp(Math.cos(angle) * -0.5, -0.22, 0.22) * (i % 2 ? 1 : 0.5),
      rx: (chance(i + 50) - 0.5) * 0.12,
    });
    if (i % 3 === 1)
      k.deco(
        wide * 0.5,
        high * 0.45,
        0.5,
        ROCK[(i + 2) % 4],
        x + (chance(i + 60) - 0.5) * 0.4,
        y - high * 0.3,
        z + deep * 0.5 * (i % 2 ? 1 : -1),
        { ry: 0.3 * (chance(i + 70) - 0.5), rz: 0.2 },
      );
    if (i > 1 && i < count - 2)
      k.deco(wide * 0.86, 0.14, deep * 0.84, BRIGHT.crust[i % 3], x, y + high / 2 - 0.02, z + 0.1, {
        ry: (chance(i + 80) - 0.5) * 0.5,
        rz: clamp(Math.cos(angle) * -0.4, -0.2, 0.2),
      });
    else if (i === 1 || i === count - 2) {
      for (const face of both)
        k.deco(wide * 0.55, high * 0.3, 0.14, BRIGHT.crust[(i + 1) % 3], x, y - high * 0.1, z + face * deep * 0.53);
    }
    growthOnFaces(k, stone, chance);
    fringe(k, stone, chance);
  }
}

/** Rubble at its feet, and what grows on it. */
function rubble(k: Kit, { w, legWide, depth, chance }: Arch) {
  for (let i = 0; i < 6; i++) {
    const s = i % 2 ? 1 : -1;
    const x = s * (w / 2 - legWide * (0.2 + 0.7 * chance(i + 30)));
    const z = ((i % 3) - 1 || 0.6) * (depth * 0.62 + 0.5 * chance(i + 36));
    const size = 0.8 + 0.8 * chance(i + 42);
    lump(
      k,
      size,
      size * 0.7 + 0.4,
      size * 0.9,
      x,
      k.surface(x, z, 'point') - 0.4,
      z,
      ROCK[i % 4],
      i % 3 ? undefined : BRIGHT.crust[i % 3],
    );
  }
}

function topGrowth(k: Kit, onTop: (x: number, z: number, s: number, i: number) => Place, depth: number) {
  fan(k, onTop(-0.13, 0.1, 1.5, 1), {});
  stag(k, onTop(0.12, -0.2, 1.2, 2), {}, 6);
  anemone(k, onTop(0, depth * 0.2, 0.8, 3), {});
  tubes(k, onTop(0.32, 0.2, 1, 4), {}, 5);
  fan(k, onTop(-0.32, -0.3, 1.1, 5), {});
  stag(k, onTop(-0.42, 0.2, 0.7, 12), {}, 4);
  anemone(k, onTop(0.42, 0, 0.7, 13), {});
}

function footGrowth(
  k: Kit,
  { w, depth, chance }: Arch,
  spot: (x: number, y: number, z: number, s: number, i: number) => Place,
) {
  for (const side of both) {
    const x = side * (w / 2 + 0.8);
    const z = side * depth * 0.3;
    stag(k, spot(x, k.surface(x, z, 'point'), z, 0.9, 6 + side), {}, 5);
    tuft(k, spot(x * 0.96, k.surface(x * 0.96, -z * 1.8, 'point'), -z * 1.8, 1, 9 + side), BRIGHT.weed);
    starfish(
      k,
      x * 1.05,
      k.surface(x * 1.05, z + 1.4, 'point'),
      z + 1.4,
      0.7,
      pick(BRIGHT.coral, chance(12 + side)),
      1,
    );
  }
}

/** Weed hanging in the way through. */
function hangingWeed(k: Kit, { w, h, depth, thick, chance }: Arch) {
  for (let i = 0; i < 9; i++) {
    const length = (0.5 + 1.1 * chance(i + 70)) * Math.min(1, h / 6);
    k.deco(
      0.18,
      length + 0.3,
      0.06,
      BRIGHT.weed[i % 2],
      (i - 4) * w * 0.05,
      h - thick * (i > 2 && i < 7 ? 1.15 : 0.98) - length + 0.1,
      (chance(i + 80) - 0.5) * depth * 0.7,
      { ry: i, breeze: [1, 0] },
    );
  }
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
    const chance = (n: number) => hash(n, seed, 241);
    const legWide = clamp(w * 0.22, 1.4, 3.6);
    const depth = clamp(w * 0.25, 1.9, 4.2);
    const thick = clamp(h * 0.27, 0.9, 2.2);
    const count = Math.round(clamp((w + h * 2) / 2.4, 9, 15)) | 1;
    const stones: [number, number, number][] = [];
    const arch: Arch = { w, h, legWide, depth, thick, chance };
    bow(k, arch, count, stones);
    rubble(k, arch);
    const spot = (x: number, y: number, z: number, s: number, i: number): Place => ({
      x,
      z,
      g: y,
      s,
      c: pick(BRIGHT.coral, chance(i + 50)),
      r: m => chance(i * 40 + m + 60),
    });
    /** The top of whichever stone is highest at an x. */
    const topAt = (x: number) =>
      Math.max(...stones.filter(q => Math.abs(q[0] - x) < q[1] / 2 - 0.1).map(q => q[2]), 0) - 0.05;
    const onTop = (x: number, z: number, s: number, i: number) => spot(x * w, topAt(x * w), z, s, i);
    topGrowth(k, onTop, depth);
    footGrowth(k, arch, spot);
    hangingWeed(k, arch);
    home(k, 'arch', w, h, depth);
  },
);

const BONE = ['#f4ecd8', '#e6dabf', '#d3c6a9'];
/** A skeleton `l` long: its skull is from `neck` forward and its ribs are from `ribsFrom` to there. */
type Whale = {
  l: number;
  scale: number;
  skull: number;
  neck: number;
  ribsFrom: number;
  spine: number;
  chance: (n: number) => number;
};
/** The room in the skull. */
type Head = { wide: number; tall: number; back: number; deep: number };

/** How high the spine is, how far out the ribs go, and how big a joint is, all the way along. */
function along({ l, scale, neck, ribsFrom, spine }: Whale, x: number) {
  const u = clamp((x + l / 2) / (neck + l / 2), 0, 1);
  const belly = Math.sin(Math.PI * clamp((x - ribsFrom + 1.2) / (neck - ribsFrom + 2.4), 0, 1));
  return {
    y:
      x > ribsFrom - 2
        ? 0.45 +
          (spine - 0.45) * Math.sin((Math.PI / 2) * clamp((x - ribsFrom + 2) / 3.4, 0, 1)) -
          (x > neck - 2 ? (x - neck + 2) * 0.12 * scale : 0)
        : 0.18 + 0.12 * u,
    out: 0.135 * l * (0.55 + 0.45 * belly),
    s: (0.34 + 0.5 * Math.min(1, u * 1.4)) * scale,
  };
}

/** What is left of a rib by the spine, and the rest of it in two on the sand. */
function brokenRib(k: Kit, side: number, out: number, x: number, scale: number, thick: number, y: number) {
  const z = side * (out + 1.3);
  bone(
    k,
    [x - 0.9 * scale, k.surface(x, z, 'point') + 0.05, z],
    [x + 0.5 * scale, k.surface(x, z, 'point') + 0.12, z + 0.5 * side],
    thick,
    BONE[1],
  );
  bone(
    k,
    [x + 0.45 * scale, k.surface(x, z, 'point') + 0.1, z + 0.5 * side],
    [x + 1.4 * scale, k.surface(x, z, 'point'), z + 0.2 * side],
    thick * 0.85,
    BONE[1],
  );
  bone(k, [x, y + 0.2, 0], [x, y * 0.93, side * out * 0.55], thick, BONE[0]);
}

function backbone(k: Kit, whale: Whale) {
  const { l, scale, neck, ribsFrom } = whale;
  const joint = 0.95 * scale;
  const spine: number[] = [];
  let previous: [number, number, number] | undefined;
  for (let x = -l / 2 + 0.2, i = 0; x < neck; x += joint * (0.62 + 0.38 * clamp((x + l / 2) / (l * 0.3), 0, 1)), i++) {
    const { y, s } = along(whale, x);
    if (x >= ribsFrom) spine.push(x);
    const low = x < ribsFrom - 1;
    const ground = low ? k.surface(x, 0, 'point') : 0;
    const off = low ? 0.25 * Math.sin(i * 1.3) : 0;
    const next = along(whale, x + 0.5).y - along(whale, x - 0.5).y;
    // The vertebrae taper faster than their spacing, especially where the tail rises off the sand.
    const centre: [number, number, number] = [x, (low ? ground - 0.1 : y) + s * 0.45, off];
    if (previous) bone(k, previous, centre, 0.32 * s, BONE[1]);
    previous = centre;
    if (low) k.deco(s * 0.95, s, s, BONE[i % 2], x, ground - 0.1, off, { ry: 0.25 * Math.sin(i * 2) });
    else k.off(s * 0.86, s * 0.9, s, BONE[i % 2], x, y, 0);
    k.deco(s * 0.3, s * 0.85, s * 0.18, BONE[1], x - 0.08, ground + y * (low ? 0 : 1) + s * 0.75, off, {
      rz: 0.3 + next * 0.4,
    });
    if (s > 0.4) k.deco(s * 0.35, s * 0.18, s * 2.1, BONE[2], x, ground + y * (low ? 0 : 1) + s * 0.35, off);
  }
  return spine;
}

/** Ribs: out from the spine, down, and in under to the sand. One has come away on each side. */
function ribs(k: Kit, whale: Whale) {
  const { scale, neck, ribsFrom } = whale;
  const pairs = Math.max(4, Math.round((neck - ribsFrom) / (1.62 * Math.sqrt(scale))));
  for (let i = 0; i < pairs; i++) {
    for (const side of both) {
      const x = ribsFrom + 0.3 + ((i + 0.5) * (neck - ribsFrom - 0.6)) / pairs;
      const { y, out } = along(whale, x);
      const thick = 0.27 * scale;
      const ground = k.surface(x, side * out, 'point');
      const broken = i === (side > 0 ? 1 : pairs - 2);
      const knee = y * 0.72;
      if (broken) {
        brokenRib(k, side, out, x, scale, thick, y);
        continue;
      }
      bone(k, [x, y + 0.25 * scale, side * 0.15], [x, y * 0.95 + 0.1, side * out * 0.62], thick, BONE[0]);
      bone(k, [x, y * 0.95 + 0.1, side * out * 0.62], [x, knee, side * out], thick, BONE[0]);
      k.off(thick, knee - 0.3 * y, thick, BONE[i % 2], x, 0.3 * y, side * out);
      bone(k, [x, 0.33 * y, side * out], [x + 0.1, ground - 0.15, side * out * 0.8], thick * 0.92, BONE[1]);
      for (let j = 0; j < (i % 2 ? 1 : 3); j++)
        k.deco(
          0.14,
          0.12,
          0.14,
          j % 2 ? '#9fc7b4' : '#6fa893',
          x + (j - 1) * 0.09,
          knee * (0.6 + 0.12 * side) + j * 0.17,
          side * (out + thick * 0.5),
          { ry: 0.5 },
        );
    }
  }
}

function jaws(k: Kit, { l, scale, skull }: Whale, { wide, tall, back, deep }: Head) {
  for (const side of both) {
    k.off(deep, tall + 0.5, 0.42 * scale, BONE[1], back + deep / 2, -0.5, side * wide);
    k.deco(0.72 * scale, 0.72 * scale, 0.06, '#2b2733', back + deep * 0.62, tall * 0.42, side * (wide + 0.22 * scale));
    k.deco(
      1 * scale,
      0.2 * scale,
      0.14,
      BONE[0],
      back + deep * 0.62,
      tall * 0.42 + 0.72 * scale,
      side * (wide + 0.24 * scale),
      {
        rz: -0.12,
      },
    );
    k.off(deep * 0.5, 0.6 * scale, 0.5 * scale, BONE[0], back + deep * 0.3, tall * 0.3, side * (wide + 0.34 * scale));
    // The jaw bows out and comes together at the front, with a row of worn teeth.
    const jaw = [
      [back + deep * 0.5, wide * 1.25],
      [back + deep * 1.25, wide * 1.5],
      [back + skull * 0.78, wide * 1.12],
      [l / 2 + 0.2, wide * 0.3],
    ] as const;
    for (let i = 0; i < 3; i++) {
      const [ax, az] = jaw[i];
      const [bx, bz] = jaw[i + 1];
      bone(
        k,
        [ax, k.surface(ax, side * az, 'point') + 0.16, side * az],
        [bx, k.surface(bx, side * bz, 'point') + 0.16, side * bz],
        (0.46 - 0.07 * i) * scale,
        BONE[i % 2],
      );
      for (let j = 0; j < 4; j++) {
        const u = (j + 0.5) / 4;
        const x = ax + (bx - ax) * u;
        const z = side * (az + (bz - az) * u);
        k.deco(0.13 * scale, 0.34 * scale, 0.13 * scale, '#fffaf0', x, k.surface(x, z, 'point') + 0.3 * scale, z, {
          ry: j,
        });
      }
    }
  }
}

function skullTop(k: Kit, { scale, skull }: Whale, { wide, tall, back, deep }: Head) {
  k.off(deep, 0.62 * scale, wide * 2 + 0.5 * scale, BONE[0], back + deep / 2, tall, 0);
  k.off(deep * 0.6, 0.35 * scale, wide * 1.5, BONE[1], back + deep * 0.35, tall + 0.62 * scale, 0);
  k.off(0.5 * scale, 0.5 * scale, wide * 1.1, BONE[2], back + deep * 0.1, tall + 0.9 * scale, 0);
  for (let i = 0; i < 4; i++) {
    const part = (skull - deep) / 4;
    k.off(
      part + 0.05,
      (0.5 - 0.06 * i) * scale,
      wide * (1.75 - 0.42 * i),
      BONE[i % 2],
      back + deep + part * (i + 0.5),
      tall + (0.06 + 0.07 * i) * scale,
      0,
    );
    for (const side of both)
      k.deco(
        part * 0.8,
        0.3 * scale,
        0.07,
        '#cdbf9c',
        back + deep + part * (i + 0.5),
        tall + (0.07 * i - 0.2) * scale,
        side * wide * (0.86 - 0.21 * i),
      );
  }
}

/** What has moved in: worms, weed, stars and a few corals. */
function settlers(k: Kit, { l, chance }: Whale) {
  for (let i = 0; i < 16; i++) {
    const x = (chance(i) - 0.55) * l * 0.85;
    const z = (chance(i + 20) - 0.5) * l * 0.36;
    const ground = k.surface(x, z, 'point');
    const place: Place = {
      x,
      z,
      g: ground,
      s: 0.6 + 0.4 * chance(i + 40),
      c: pick(BRIGHT.coral, chance(i + 60)),
      r: n => chance(i * 30 + n + 80),
    };
    if (Math.abs(z) < 0.9) continue;
    if (i % 4 === 0) stag(k, place, {}, 4);
    else if (i % 4 === 1) starfish(k, x, ground, z, 0.7, place.c, chance(i) * 3);
    else if (i % 4 === 2) tuft(k, place, BRIGHT.weed);
    else shell(k, place, place.c);
  }
}

/** Red worms on the bones, as only whales have. */
function boneWorms(k: Kit, whale: Whale, spine: readonly number[]) {
  const { chance } = whale;
  for (let i = 0; i < 7; i++) {
    const joint = spine[Math.floor(((i + 0.5) * spine.length) / 7)];
    const { y, s } = along(whale, joint);
    const x = joint + 0.5 * s * (chance(i + 90) - 0.5);
    const z = 0.2 * (chance(i + 97) - 0.5);
    k.deco(0.05, 0.4, 0.05, '#ff5a5f', x, y + s * 0.88, z, {
      breeze: [0, 1],
      rz: 0.4 * (chance(i + 104) - 0.5),
    });
    k.deco(0.13, 0.16, 0.13, '#ff8d86', x, y + s * 0.88 + 0.34, z, { breeze: 1 });
  }
}

/**
 * A whale's skeleton lying where it sank: ribs to swim between, and a skull to swim into by its mouth, which is to the
 * east.
 */
piece('Nature and rock', 'ground', 'Whale fall', { l: num(20, 10, 30, 1) }, (k, { l }) => {
  const scale = clamp(l / 20, 0.72, 1.35);
  const skull = l * 0.27;
  const neck = l / 2 - skull;
  const chance = (n: number) => hash(n, l, 251);
  const spine = 0.16 * l + 0.35;
  const ribsFrom = -l * 0.24;
  const whale: Whale = { l, scale, skull, neck, ribsFrom, spine, chance };
  const joints = backbone(k, whale);
  ribs(k, whale);
  // The skull: a room open before and behind, the long upper jaw held out over the way in, and the lower one lying open
  // on the sand.
  const wide = 1.32 * scale;
  const tall = Math.max(2, 2.1 * scale);
  const back = neck + 0.1;
  const deep = skull * 0.42;
  const head: Head = { wide, tall, back, deep };
  jaws(k, whale, head);
  skullTop(k, whale, head);
  settlers(k, whale);
  boneWorms(k, whale, joints);
  home(k, 'bones', l, spine, l * 0.3);
  k.mark('loot', -0.9, k.surface(-0.9, 1.2, 'point'), 1.2);
});

const CRUST = ['#3d3743', '#4b4350', '#312c39', '#5a4f58'];
const ORE = ['#d9822f', '#ecc152', '#8cc7ae'];
const HOT = '#ff8b3d';
const VENT = 2;

function chimney(
  k: Kit,
  chance: (n: number) => number,
  { x, z, wide, high, id }: { x: number; z: number; wide: number; high: number; id: number },
) {
  const courses = Math.max(2, Math.round(high / 0.85));
  const ground = k.surface(x, z, 'point');
  for (let i = 0; i < courses; i++) {
    const up = i / courses;
    const size = wide * (1.15 - 0.55 * up) * (0.9 + 0.25 * chance(id * 9 + i));
    const cx = x + 0.22 * wide * (chance(id * 9 + i + 30) - 0.5);
    const cz = z + 0.22 * wide * (chance(id * 9 + i + 60) - 0.5);
    const y = ground + (i * high) / courses;
    const foot = y - (i ? 0 : 0.5);
    const tall = high / courses + (i ? 0.02 : 0.5);
    const deep = size * (0.86 + 0.2 * chance(id + i));
    const colour = CRUST[(i + id) % 4];
    k.off(size * 0.86, tall, deep * 0.86, colour, cx, foot, cz);
    k.deco(size * 0.84, tall - 0.06, deep * 0.84, CRUST[(i + id + 2) % 4], cx, foot + 0.02, cz, {
      ry: 0.6 + 0.4 * chance(id + i + 5),
    });
    // Ore in ledges round it, and the heat showing through cracks low down.
    k.deco(
      size * 1.16,
      0.13,
      size * 0.62,
      i % 2 ? CRUST[(i + id + 1) % 4] : ORE[(i + id) % 3],
      cx,
      y + (high / courses) * 0.72,
      cz,
      {
        ry: chance(id + i * 3) * 2,
      },
    );
    k.deco(size * 0.6, 0.1, size * 1.14, ORE[(i + id + 1) % 3], cx, y + (high / courses) * 0.34, cz, {
      ry: chance(id + i * 5) * 2,
    });
    if (up < 0.65) {
      for (const face of both) {
        const lift = 0.08 + 0.2 * chance(id * 5 + i + face);
        k.deco(
          0.09,
          (high / courses) * 0.7,
          0.05,
          HOT,
          cx + size * 0.2 * (chance(id * 7 + i + face) - 0.5),
          y + lift,
          cz + face * deep * 0.44,
          { glow: true, rz: 0.35 * face },
        );
        k.deco(
          0.05,
          (high / courses) * 0.6,
          0.09,
          HOT,
          cx + face * size * 0.44,
          y + lift,
          cz + size * 0.24 * (chance(id * 3 + i + face) - 0.5),
          {
            glow: true,
            rx: 0.35 * face,
          },
        );
      }
    }
  }
  const mouth = wide * 0.42;
  k.deco(mouth, 0.06, mouth, HOT, x, ground + high + 0.01, z, { glow: true });
  for (const edge of both) {
    k.deco(mouth + 0.22, 0.26, 0.14, CRUST[0], x, ground + high - 0.06, z + edge * mouth * 0.56);
    k.deco(0.14, 0.26, mouth, CRUST[1], x + edge * mouth * 0.56, ground + high - 0.06, z);
  }
  home(k, 'smoke', mouth, 0.1, mouth, x, ground + high, z);
}

/** The bed round them, dark and cracked. */
function crackedBed(k: Kit, chance: (n: number) => number) {
  for (let i = 0; i < 12; i++) {
    const angle = i * 2.4;
    const far = 3.9 * Math.sqrt((i + 0.5) / 12);
    const x = -0.6 + Math.cos(angle) * far;
    const z = Math.sin(angle) * far;
    if (Math.hypot(x - 2, z) < 1.5) continue;
    const size = 0.5 + 0.5 * chance(i);
    const ground = k.surface(x, z, 'point');
    k.deco(1.1 + chance(i), 0.05, 0.8 + 0.7 * chance(i + 9), CRUST[i % 4], x, ground - 0.01, z, {
      ry: chance(i + 18) * 3,
    });
    k.deco(size, 0.3 * size + 0.1, size * 0.8, CRUST[(i + 1) % 4], x + 0.3, ground - 0.05, z, {
      ry: chance(i + 27) * 3,
    });
  }
  for (let i = 0; i < 7; i++) {
    const angle = i * 0.9 + chance(i + 40);
    const far = 1.7 + 1.3 * chance(i + 50);
    const x = -0.8 + Math.cos(angle) * far;
    const z = Math.sin(angle) * far;
    if (Math.hypot(x - 2, z) > 1.4)
      k.deco(0.8, 0.06, 0.07, HOT, x, k.surface(x, z, 'point') - 0.01, z, { ry: -angle + 0.5, glow: true });
  }
}

/** Worms in white tubes, with red plumes. */
function plumeWorms(k: Kit, chance: (n: number) => number) {
  for (const [cx, cz, worms] of [
    [-3.1, -0.6, 9],
    [-0.4, 1.5, 7],
    [-0.2, -1.8, 6],
  ]) {
    for (let i = 0; i < worms; i++) {
      const angle = i * 2.4 + cx;
      const far = 0.5 * Math.sqrt(i / worms);
      const x = cx + Math.cos(angle) * far;
      const z = cz + Math.sin(angle) * far;
      const length = 0.6 + 0.9 * chance(i + cx * 3 + 70);
      const [tipX, tipY, tipZ] = stick(
        k,
        x,
        k.surface(x, z, 'point') - 0.1,
        z,
        angle,
        0.12 + 0.2 * chance(i + 80),
        length,
        0.11,
        '#f4efe6',
      );
      k.deco(0.2, 0.26, 0.2, i % 3 ? '#ff4a4f' : '#ff7a6b', tipX, tipY - 0.04, tipZ, { ry: angle, breeze: [0.2, 1] });
    }
  }
}

function airSpring(k: Kit, chance: (n: number) => number) {
  const ground = k.surface(VENT, 0);
  for (let i = 0; i < 9; i++) {
    const angle = (i / 9) * TAU;
    const far = 0.98 + 0.12 * chance(i + 90);
    const size = 0.42 + 0.16 * chance(i + 99);
    k.deco(
      size,
      0.3 + 0.3 * chance(i + 108),
      size * 0.8,
      i % 2 ? '#e9fbf8' : '#cdeef0',
      VENT + Math.cos(angle) * far,
      k.surface(VENT + Math.cos(angle) * far, Math.sin(angle) * far, 'point') - 0.08,
      Math.sin(angle) * far,
      { ry: -angle },
    );
  }
  k.deco(1.5, 0.05, 1, '#8fe9ff', VENT, ground + 0.01, 0, { glow: true });
  k.deco(1, 0.05, 1.5, '#8fe9ff', VENT, ground + 0.012, 0, { glow: true });
  k.deco(0.8, 0.05, 0.8, '#e8fdff', VENT, ground + 0.03, 0, { ry: 0.6, glow: true });
  k.lamps.push({ x: VENT, y: ground + 1, z: 0, i: 10, halo: '#c9f8ff' });
}

/**
 * Chimneys that smoke black, and beside them a ring of pale stone with air streaming up out of it, to breathe. 8 m
 * across, and 5 m high.
 */
piece('Nature and rock', 'ground', 'Sea vents', { seed: num(1, 0, 99, 1) }, (k, { seed }) => {
  const chance = (worms: number) => hash(worms, seed, 261);
  chimney(k, chance, { x: -0.7, z: -0.2, wide: 1.7, high: 4.6, id: 1 });
  chimney(k, chance, { x: -2.4, z: 1.2, wide: 1.2, high: 2.9, id: 2 });
  chimney(k, chance, { x: -1.5, z: -2.2, wide: 1.05, high: 2.1, id: 3 });
  chimney(k, chance, { x: 0.4, z: 2.3, wide: 0.8, high: 1.2, id: 4 });
  crackedBed(k, chance);
  k.lamps.push({ x: -1.6, y: k.surface(-1.6, 0) + 0.8, z: 0.6, i: 7, halo: HOT });
  plumeWorms(k, chance);
  airSpring(k, chance);
  k.mark('vent', VENT, 0, 0);
});
