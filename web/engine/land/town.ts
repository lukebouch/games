// A city's towers, and the bridge into it.
import type { Kind } from './features.ts';
import { CORNERS, type Site } from './site.ts';

const STONES = ['#b9b2a4', '#a8a39a', '#c9c2b2', '#8f96a0', '#7f93a8', '#9aa7b4', '#6d7682'];
const GLASS = ['#3c4a5c', '#2f3a48', '#4d6178', '#45535f'];
const BRICKS = ['#a2624c', '#8e4f3c', '#9a6a4c', '#b9805f', '#c9b48f'];
const STOREY = 3.6;
/** How far off towers lose their piers and water tanks, and then their lit windows. */
const PLAIN = 260;
const BARE = 460;

/** One building, or one tier of it. */
type Tower = { x: number; y: number; z: number; w: number; h: number; d: number; wall: string; glass: string };

/**
 * A city block of towers, `w` by `d`, some of them old brick ones with a tank on the roof. The farther off, the plainer.
 */
export function towers({ x, z, w, d, tall }: Kind<'towers'>, site: Site) {
  const far = Math.hypot(x, z);
  const lot = 24 + far * 0.08;
  const nx = Math.max(1, Math.min(5, Math.round(w / lot)));
  const nz = Math.max(1, Math.min(5, Math.round(d / lot)));
  const lotW = w / nx;
  const lotD = d / nz;
  const { at } = site;
  for (let i = 0; i < nx; i++) {
    for (let j = 0; j < nz; j++) {
      const n = (i * 7 + j) * 40;
      const plot = {
        x: -w / 2 + lotW * (i + 0.5),
        z: -d / 2 + lotD * (j + 0.5),
        w: Math.max(6, lotW - 3 - at(n + 1) * 4),
        d: Math.max(6, lotD - 3 - at(n + 2) * 4),
      };
      if (at(n) < 0.3) brickTower(site, plot, n, far);
      else skyscraper(site, plot, tall, n, far);
    }
  }
}
type Plot = Pick<Tower, 'x' | 'z' | 'w' | 'd'>;

/** Old brick, with a water tower. */
function brickTower(site: Site, plot: Plot, n: number, far: number) {
  const { at, box } = site;
  const { x, z, w, d } = plot;
  const h = 12 + Math.floor(at(n + 3) * 6) * 3;
  const wall = BRICKS[Math.floor(at(n + 4) * BRICKS.length)];
  storeys(site, { ...plot, y: -3, h, wall, glass: '#3a3f4c' }, n + 5, far);
  box(w + 0.4, 0.8, d + 0.4, '#8f8a80', x, h - 3, z);
  if (at(n + 6) <= 0.35 || far > PLAIN) return;
  for (const [i, j] of CORNERS) box(0.3, 2.4, 0.3, '#2a2b30', x + i * 1.2, h - 2.2, z + j * 1.2);
  box(3, 2.8, 3, '#8a5a36', x, h + 0.2, z);
  box(3.4, 0.6, 3.4, '#5b3a22', x, h + 3, z);
  box(2, 0.6, 2, '#5b3a22', x, h + 3.6, z);
}
/** Glass and stone, some much taller than others, in tiers with a spire on the tallest. */
function skyscraper(site: Site, plot: Plot, tall: number, n: number, far: number) {
  const { at, box } = site;
  const { x, z, w, d } = plot;
  const height = 22 + tall * (0.2 + 0.8 * at(n + 3) ** 2);
  const wall = STONES[Math.floor(at(n + 4) * STONES.length)];
  const glass = GLASS[Math.floor(at(n + 5) * GLASS.length)];
  const tiers = height > 120 ? 3 : height > 65 ? 2 : 1;
  let y = -3;
  let k = 1;
  for (let tier = 0; tier < tiers; tier++) {
    const h = tier === tiers - 1 ? height + 3 - (y + 3) : (height + 3) * (tier ? 0.25 : 0.55);
    storeys(site, { x, y, z, w: w * k, h, d: d * k, wall, glass }, n + 10 + tier * 50, far);
    y += h;
    k *= 0.72;
    box((w * k) / 0.72 + 0.3, 0.7, (d * k) / 0.72 + 0.3, wall, x, y - 0.3, z);
  }
  if (tiers === 3) {
    box(2.4, 8, 2.4, wall, x, y, z);
    box(0.5, 18, 0.5, '#d0d4da', x, y + 8, z);
  } else box(w * k * 0.5, 3, d * k * 0.4, '#8d929a', x, y, z);
}

/** One storey after another, with bands of glass, piers between the windows, and some lit. */
function storeys({ box, at }: Site, { x, y, z, w, h, d, wall, glass }: Tower, n: number, far: number) {
  box(w, h, d, wall, x, y, z);
  let step = STOREY;
  if (far > BARE) step = STOREY * 4;
  else if (far > PLAIN) step = STOREY * 2;
  for (let u = Math.max(y, 0) + 1.2; u < y + h - 1.4; u += step) box(w + 0.12, 1.6, d + 0.12, glass, x, u, z);
  if (far <= PLAIN) {
    const across = Math.max(2, Math.round(w / 4));
    for (let i = 1; i < across; i++) box(0.5, h - 0.6, d + 0.24, wall, x - w / 2 + (i * w) / across, y + 0.3, z);
    const deep = Math.max(2, Math.round(d / 4));
    for (let i = 1; i < deep; i++) box(w + 0.24, h - 0.6, 0.5, wall, x, y + 0.3, z - d / 2 + (i * d) / deep);
  }
  if (far > BARE) return;
  for (let i = 0; i < Math.min(12, h / 6); i++) {
    const roll = at(n + i * 3);
    const side = Math.floor(roll * 4);
    const u = Math.floor(at(n + i * 3 + 1) * Math.max(1, (h - 3) / step)) * step + Math.max(y, 0) + 1.2;
    const along = (at(n + i * 3 + 2) - 0.5) * 0.7;
    const long = 2 + roll * 2;
    if (u > y + h - 2) continue;
    if (side < 2) box(0.08, 1.4, long, '#ffe2a0', x + (side ? 1 : -1) * (w / 2 + 0.1), u + 0.1, z + along * d, true);
    else box(long, 1.4, 0.08, '#ffe2a0', x + along * w, u + 0.1, z + (side === 2 ? 1 : -1) * (d / 2 + 0.1), true);
  }
}

/** A suspension bridge along x, its deck `h` up, coming down to the streets at its ends. */
export function bridge({ l, h }: Kind<'bridge'>, { box }: Site) {
  const top = h + 34;
  /** Where the towers stand, either way from the middle. */
  const tower = l * 0.3;
  /** How high the cables hang at `u` along it. */
  const cable = (u: number) => {
    if (Math.abs(u) > tower) return top - (top - h - 1) * Math.min(1, (Math.abs(u) - tower) / (l * 0.2));
    return h + 2 + (top - h - 2) * (u / tower) ** 2;
  };
  for (let u = -l / 2; u < l / 2; u += 2) {
    const y = Math.min(h, ((l / 2 - Math.abs(u + 1)) * h) / 22);
    box(2, 1.4, 14, '#6f6a62', u + 1, y - 1.4, 0);
    box(2, 0.1, 11, '#4a4d55', u + 1, y, 0);
    for (const s of [-1, 1]) box(2, 1, 0.3, '#8f8a80', u + 1, y, s * 6.6);
  }
  for (const u of [-tower, tower]) {
    for (const s of [-1, 1]) box(2.6, top + 14, 2.6, '#9c958a', u, -12, s * 6.6);
    for (const y of [h + 8, top - 4]) box(2.4, 2, 15.8, '#9c958a', u, y, 0);
    box(2.4, 3, 15.8, '#9c958a', u, top - 0.5, 0);
  }
  for (let u = -l / 2 + 1; u < l / 2; u += 2) {
    for (const s of [-1, 1]) {
      box(2.1, 0.45, 0.45, '#5f6874', u, cable(u), s * 6.6);
      if (Math.abs(u) < tower && Math.round(u + l) % 6 === 1) box(0.12, cable(u) - h, 0.12, '#5f6874', u, h, s * 6.6);
    }
  }
}
