// The high ground of Parrot Keys.
import { fbm, hash, lerp, near, noise, smooth } from '../sums.mjs';
import { cells, onShell, OTHER } from './grid.mjs';
import { ISLANDS, SEA, SHELL } from './plan.mjs';
import { LIP, POOLS, STREAM } from './pools.mjs';

const bump = (x, z, cx, cz, r, h, squash = 1) => h * (1 - smooth(0, 1, Math.hypot(x - cx, (z - cz) * squash) / r));

/** The plates of the turtle's shell, along it and off to the side. */
const PLATES = [
  ...[-30, -15, 0, 15, 30].map(a => [a, 0]),
  ...[-22, -7, 8, 22].flatMap(a => [
    [a, 15],
    [a, -15],
  ]),
  ...Array.from({ length: 16 }, (_, i) => {
    const t = ((i + 0.5) * Math.PI) / 8;
    return [Math.cos(t) * SHELL.a * 0.93, Math.sin(t) * SHELL.b * 0.93];
  }),
];
const HILLS = {
  macaw: (x, z) =>
    5.5 +
    bump(x, z, -158, -126, 40, 3.5) +
    bump(x, z, -192, -138, 24, 6) +
    bump(x, z, -128, -154, 26, 3) +
    bump(x, z, -188, -100, 20, 4),
  banyan: (x, z) =>
    4 +
    bump(x, z, -52, -174, 34, 6) +
    bump(x, z, 0, -176, 30, 6) +
    bump(x, z, 18, -152, 20, 6) +
    bump(x, z, -72, -158, 16, 3),
  falls: (x, z) =>
    4.5 +
    bump(x, z, 108, -166, 52, 21) +
    bump(x, z, 156, -152, 34, 7) +
    bump(x, z, 188, -164, 40, 8) +
    bump(x, z, 90, -120, 34, 6) +
    bump(x, z, 166, -112, 34, 4) +
    bump(x, z, 68, -144, 22, 5),
  moon: (x, z) => 4 + bump(x, z, 210, 4, 40, 6) + bump(x, z, 186, 40, 18, 3),
  keel: (x, z) => 3 + bump(x, z, 200, 134, 48, 11) + bump(x, z, 188, 88, 20, 4) + bump(x, z, 160, 180, 26, 4),
  quay: (x, z) => 2 + bump(x, z, 34, 184, 20, 3),
  coco: (x, z) => 3 + bump(x, z, -214, 116, 34, 6) + bump(x, z, -196, 88, 18, 3.5) + bump(x, z, -208, 164, 24, 3),
  hush: (x, z) => 13 + bump(x, z, -204, -22, 34, 7) + bump(x, z, -208, 34, 24, 4) + bump(x, z, -164, -28, 24, 3),
};
const CLIFF = { macaw: 4.5, banyan: 5, falls: 7, moon: 4, keel: 5, quay: 2, coco: 5, hush: 9 };

/** A shell in plates with seams between, and the beach round it. */
function turtle(g, { c, x, z, d, beach }) {
  const { H, steep, shell, seam, plate } = g;
  const [a, b] = onShell(x, z);
  const q = Math.hypot(a / SHELL.a, b / SHELL.b);
  shell[c] = q;
  if (q < 1) {
    let one = 99;
    let two = 99;
    let is = 0;
    for (const [i, [p, o]] of PLATES.entries()) {
      const l = Math.hypot(a - p, b - o);
      if (l < one) [two, one, is] = [one, l, i];
      else if (l < two) two = l;
    }
    plate[c] = is;
    seam[c] = two - one < 1.7 ? 1 : 0;
    H[c] = 3.5 + 13 * (1 - smooth(-0.12, 1.02, q)) - (seam[c] ? 0.5 : 0);
    if (q > 0.9) steep[c] = 1;
  } else H[c] = Math.min(beach, 1.6 + 0.5 * fbm(x, z, 14, 89));
}

/** Hills inland, and beach or cliff at the edge. */
function island(g, { c, x, z, d, beach }, key) {
  const { rocky, cove, H } = g;
  const r = smooth(0.35, 0.65, rocky[c] + 0.15 * fbm(x, z, 16, 41));
  let h = HILLS[key](x, z) + 1.1 * fbm(x, z, 26, 45) + 1.5 * smooth(0.15, 0.6, fbm(x, z, 18, 49, 2));
  if (key === 'hush') {
    // Sheer inside, but for a beach, and easier down its back to the east.
    h = Math.min(h, 1 + Math.max(0, 0.42 * ((-142 - x) * 0.92 + 14 + 0.12 * Math.abs(z - 8))));
    const i = -cove[c];
    if (rocky[c] < 0.3 && x < -164 && i < 13) h = Math.min(h, 0.3 + i * 0.11);
  }
  const cliff =
    d < 1.4 + 1.8 * noise(x / 6, z / 6, 51)
      ? 0.6
      : CLIFF[key] * (0.6 + 0.8 * noise(x / 22, z / 22, 53)) + (d - 2) * (key === 'hush' ? 1.6 : 0.5);
  H[c] = Math.min(Math.max(h, 0.8), lerp(beach, cliff, r));
}

/** How high the ground would be. */
function high(g) {
  const { inland, rocky, which, rockUp, H } = g;
  for (const [c, x, z] of cells()) {
    const d = inland[c];
    if (d <= 0) continue;
    const w = which[c];
    const beach = d < 16 ? 0.1 + d * 0.075 : 1.3 + (d - 16) * 0.34;
    const at = { c, x, z, d, beach };
    if (w === OTHER.star) H[c] = Math.min(beach, 1.2 + 0.7 * fbm(x, z, 14, 43));
    else if (w === OTHER.bar) H[c] = Math.min(0.9, 0.1 + d * 0.2);
    else if (w === OTHER.tangle) {
      // Creeks wind through it, none too deep to wade.
      const creek = Math.abs(fbm(x, z, 19, 83, 2)) - 0.075;
      H[c] = creek < 0 && d > 2 ? -1.5 : Math.min(beach + 0.25, 0.9 + 0.7 * fbm(x, z, 9, 85));
    } else if (w === OTHER.rock)
      H[c] =
        rocky[c] > 0.5
          ? Math.min(rockUp[c], 1.5 + d * 1.3 + 1.5 * hash(x >> 1, z >> 1, 87))
          : Math.min(beach, rockUp[c] + 0.6);
    else if (w === OTHER.turtle) turtle(g, at);
    else island(g, at, ISLANDS[w - 1].key);
  }
}

function gorge(g) {
  const { inland, H, steep, bankOff } = g;
  // The great fall's crag, and terraces down beside the stream.
  for (const [c, x, z] of cells([70, -190, 160, -56])) {
    if (inland[c] <= 1) continue;
    const bx = Math.floor(x / 2) * 2 + 1;
    const bz = Math.floor(z / 2) * 2 + 1;
    const n = near(STREAM, x, z);
    const s = lerp(n.p[2], n.q[2], n.u);
    const half = lerp(n.p[3], n.q[3], n.u);
    const off = n.off - half;
    if (z > LIP.z) {
      bankOff[c] = off;
      H[c] = lerp(SEA + s / 2 + 0.9, H[c], smooth(1.5, 17, off));
    }
    // A wall round the head of the valley, straight down behind the first big pool, with buttresses either side of it.
    const away = Math.abs(bx - LIP.x);
    const front = LIP.z - (away > 5 ? 2 * Math.round(1.6 * noise(bx / 7, 3, 95) + 0.8 * Math.sin(bx * 0.33)) : 0);
    const wall = Math.hypot((bx - LIP.x) / 21, (bz - (LIP.z + 1)) / 13);
    if (bz > front && wall < 1.15 && z < -128) {
      H[c] = Math.min(H[c], SEA + POOLS[1][3] / 2 + 0.9);
      // Fallen blocks at the foot of it.
      if (away > 7 && bz < front + 4 && hash(bx, bz, 97) < 0.5) H[c] += 1 + Math.floor(3 * hash(bx, bz, 98));
      if (wall > 0.8) steep[c] = 1;
    } else if (bz <= front && bz > LIP.z - 8 && away < 26) {
      const broken = away > 8 ? 4 * noise(bx / 9, bz / 5, 96) * smooth(8, 16, away) : 0;
      H[c] = Math.max(H[c], Math.min(24.4, 27 - away * 0.2) - broken);
      steep[c] = 1;
    }
  }
}

function flatten(g) {
  const { inland, H, pads } = g;
  // ---- Level ground for what is built
  for (const [px, pz, a, b, y, skirt] of pads) {
    for (const [c, x, z] of cells([px - a - skirt, pz - b - skirt, px + a + skirt, pz + b + skirt])) {
      if (inland[c] <= 0) continue;
      const q = Math.hypot(Math.max(0, Math.abs(x - px) - a), Math.max(0, Math.abs(z - pz) - b));
      if (q < skirt) H[c] = lerp(y, H[c], smooth(0, skirt, q));
    }
  }
}

/** All the high ground, in metres. */
export function raise(g) {
  high(g);
  gorge(g);
  flatten(g);
}
