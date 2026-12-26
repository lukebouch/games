// What only Paintball's maps have, besides what engine/pieces/express.ts has for any.
import { type Axis, type Kit, OUT, type Rect, type Side, cut } from '../../../engine/kit.ts';
import {
  type Look,
  type P3,
  Q,
  both,
  glow,
  link,
  paper,
  paperRib,
  stone,
  stoneDark,
  tassel,
  white,
} from '../../../engine/pieces/express.ts';
import { GOLD, word } from '../../../engine/pieces/parts.ts';
import { choice, colour, num, yes } from '../../../engine/pieces/piece.ts';
import { piece } from './piece.ts';
import { stationRailway } from './station-railway.ts';

const ink = '#2b3a5f';
const ink2 = '#33456d';
const inkDark = '#1c2640';
const tileEnd = '#6079a8';
const verm = '#d8452b';
const vermDark = '#a8331f';
const plaster = '#f3e2c2';
const gold = GOLD;
const goldPale = '#ffe08a';
const jade = '#2e9a7e';
const jadeDark = '#1f6f5c';
const cream = '#fbf0d4';
const lacquer = '#2a1f24';
const timber = '#7a4a2e';
const timberDark = '#4c2c1e';
const fox = '#e8742a';
const soot = '#2e2220';
/** A round plate in rows, facing along an axis, its middle at x, y, z. */
function disc(k: Kit, ax: Axis, x: number, y: number, z: number, r: number, t: number, c: string, f: Look = {}, n = 5) {
  for (let i = 0; i < n; i++) {
    const a = -r + ((i + 0.5) * 2 * r) / n;
    const w = 2.08 * Math.sqrt(r * r - a * a);
    const h = (2 * r) / n + 0.004;
    if (ax === 'z') k.deco(w, h, t, c, x, y + a - h / 2, z, f);
    else k.deco(t, h, w, c, x, y + a - h / 2, z, f);
  }
}
/** An eight-pointed crest facing along an axis. */
function star(k: Kit, ax: Axis, x: number, y: number, z: number, s: number, t: number, c: string, f: Look = {}) {
  for (const a of [0, Q]) {
    if (ax === 'z') k.deco(s, s, t, c, x, y - s / 2, z, { rz: a, ...f });
    else k.deco(t, s, s, c, x, y - s / 2, z, { rx: a, ...f });
  }
}

/**
 * A ribbed paper lantern, its middle at y and `r` from its middle to its widest. A crest on two or four sides, and a
 * light at night unless `light` is false.
 */
function chochin(
  k: Kit,
  x: number,
  y: number,
  z: number,
  r: number,
  { c = paper, mon = 2, light = true, i = 5 }: { c?: string; mon?: 0 | 2 | 4; light?: boolean; i?: number } = {},
) {
  const h = r * 2.7;
  const prof = [0.64, 0.9, 1, 0.9, 0.64];
  const bottom = y - h / 2;
  prof.forEach((p, j) => k.deco(2 * r * p, h / 5 + 0.003, 2 * r * p, c, x, bottom + (j * h) / 5, z, glow));
  for (let j = 1; j < 5; j++) {
    const p = Math.max(prof[j - 1], prof[j]) * 2 * r + 0.03;
    k.deco(p, Math.max(0.018, r * 0.05), p, paperRib, x, bottom + (j * h) / 5 - r * 0.025, z, glow);
  }
  k.deco(1.3 * r, r * 0.24, 1.3 * r, lacquer, x, y + h / 2, z);
  k.deco(1.3 * r, r * 0.24, 1.3 * r, lacquer, x, bottom - r * 0.24, z);
  k.deco(0.7 * r, r * 0.12, 0.7 * r, gold, x, y + h / 2 + r * 0.24, z);
  for (let m = 0; m < mon; m++) {
    const [i0, j0] = [
      [0, 1],
      [0, -1],
      [1, 0],
      [-1, 0],
    ][m];
    const ax: Axis = i0 ? 'x' : 'z';
    star(k, ax, x + i0 * (r + 0.012), y + r * 0.42, z + j0 * (r + 0.012), r * 0.84, 0.02, verm, glow);
    disc(k, ax, x + i0 * (r + 0.02), y, z + j0 * (r + 0.02), r * 0.24, 0.02, cream, glow, 3);
  }
  k.deco(0.03, r * 0.5, 0.03, tassel, x, bottom - r * 0.74, z, { breeze: 0.35 });
  k.deco(r * 0.2, r * 0.55, r * 0.2, tassel, x, bottom - r * 1.25, z, { breeze: 0.6 });
  if (light) k.lamps.push({ x, y, z, i, night: true });
}
/** A lantern on a cord from something whose underside is at `top`, its top `drop` below that. */
function hung(
  k: Kit,
  x: number,
  top: number,
  z: number,
  drop: number,
  r: number,
  o: Parameters<typeof chochin>[5] = {},
) {
  const y = top - drop - r * 1.59;
  k.deco(0.035, drop, 0.035, lacquer, x, top - drop, z);
  chochin(k, x, y, z, r, o);
}

const STEPS = [0.62, 0.5, 0.42, 0.36, 0.31, 0.27, 0.24, 0.22, 0.2];
/**
 * A flared tiled roof with lifted corners, its eaves w by d at y. It climbs until its narrow side would be under
 * `until`, then ends in a ridge, or flat if `until` is wide or it has a hole. Solid, but not to be stood on.
 */
function roof(
  k: Kit,
  x: number,
  y: number,
  z: number,
  w: number,
  d: number,
  {
    hole,
    until = 0.9,
    ribs = true,
    bells = false,
    t = 0.22,
  }: { hole?: Rect; until?: number; ribs?: boolean; bells?: boolean; t?: number } = {},
) {
  // Only the station carries bells. Its copper roofs have turned the colour of the train.
  const tiles = bells ? ['#197c77', '#238e84'] : [ink, ink2];
  let lw = w;
  let ld = d;
  let top = y;
  for (let i = 0; ; i++) {
    const r: Rect = [x - lw / 2, z - ld / 2, x + lw / 2, z + ld / 2];
    for (const [a, b, c, e] of hole ? cut(r, [hole]) : [r])
      k.span(a, top, b, c, top + t, e, tiles[i % 2], { off: true });
    top += t;
    const s = STEPS[Math.min(i, STEPS.length - 1)];
    if (Math.min(lw, ld) - 2 * s < until) break;
    if (hole && (lw - 2 * s < hole[2] - hole[0] + 0.8 || ld - 2 * s < hole[3] - hole[1] + 0.8)) break;
    lw -= 2 * s;
    ld -= 2 * s;
  }
  // A gold line under the eaves, and round tile ends along them.
  for (const s of both) {
    k.deco(w - 0.3, 0.06, 0.08, gold, x, y - 0.06, z + s * (d / 2 - 0.12));
    k.deco(0.08, 0.06, d - 0.3, gold, x + s * (w / 2 - 0.12), y - 0.06, z);
  }
  if (ribs) {
    for (const side of ['n', 's', 'e', 'w'] as Side[]) {
      const [i, j] = OUT[side];
      const l = i ? d : w;
      const s0 = STEPS[0];
      for (let u = -l / 2 + 0.6; u <= l / 2 - 0.6; u += 0.5) {
        const ex = i ? x + (i * w) / 2 : x + u;
        const ez = j ? z + (j * d) / 2 : z + u;
        if (i) {
          k.deco(s0, 0.07, 0.13, ink2, ex - (i * s0) / 2, y + t, ez);
          k.deco(0.04, 0.17, 0.17, tileEnd, ex + i * 0.02, y + 0.03, ez);
        } else {
          k.deco(0.13, 0.07, s0, ink2, ex, y + t, ez - (j * s0) / 2);
          k.deco(0.17, 0.17, 0.04, tileEnd, ex, y + 0.03, ez + j * 0.02);
        }
      }
    }
  }
  for (const cx of both) {
    for (const cz of both) {
      const tip: P3 = [x + cx * (w / 2 + 0.32), y + t + 0.44, z + cz * (d / 2 + 0.32)];
      link(k, [x + cx * (w / 2 - 0.7), y + t / 2, z + cz * (d / 2 - 0.7)], tip, 0.42, t, ink);
      link(
        k,
        [x + cx * (w / 2 - 0.3), y + t + 0.06, z + cz * (d / 2 - 0.3)],
        [x + (cx * lw) / 2, top + 0.04, z + (cz * ld) / 2],
        0.24,
        0.16,
        bells ? gold : inkDark,
      );
      k.deco(0.2, 0.2, 0.2, gold, tip[0], tip[1] - 0.02, tip[2]);
      if (bells) {
        k.deco(0.03, 0.3, 0.03, gold, tip[0], tip[1] - 0.32, tip[2]);
        k.deco(0.17, 0.17, 0.17, gold, tip[0], tip[1] - 0.48, tip[2]);
        k.deco(0.1, 0.24, 0.015, cx + cz ? cream : '#7fd3c0', tip[0], tip[1] - 0.74, tip[2], { breeze: 0.9 });
      }
    }
  }
  if (!hole && until < 1.5) {
    const along = lw >= ld;
    const l = Math.max(lw, ld) - Math.min(lw, ld) + 0.5;
    if (along) k.off(l, 0.34, 0.5, inkDark, x, top, z);
    else k.off(0.5, 0.34, l, inkDark, x, top, z);
    for (const s of both) {
      const ex = along ? x + (s * l) / 2 : x;
      const ez = along ? z : z + (s * l) / 2;
      k.deco(0.42, 0.52, 0.42, inkDark, ex, top, ez);
      link(
        k,
        [ex, top + 0.42, ez],
        [along ? ex + s * 0.32 : ex, top + 0.92, along ? ez : ez + s * 0.32],
        0.14,
        0.18,
        gold,
      );
    }
  }
  return { top, lw, ld };
}

/**
 * A wall plane along an axis at `at` across it, from a to b along it and y0 to y1, colour `lo` below `split` and `hi`
 * above. Holes are middle along it, width, and bottom and top above y0.
 */
function panel(
  k: Kit,
  ax: Axis,
  at: number,
  a: number,
  b: number,
  y0: number,
  y1: number,
  holes: [number, number, number, number][],
  lo: string,
  hi: string,
  split: number,
  t = 0.2,
) {
  const ys = [...new Set([0, y1 - y0, split, ...holes.flatMap(h => [h[2], h[3]])])]
    .filter(v => v >= 0 && v <= y1 - y0)
    .sort((p, q) => p - q);
  for (let n = 1; n < ys.length; n++) {
    const ya = ys[n - 1];
    const yb = ys[n];
    const c = ya < split ? lo : hi;
    const cuts = holes
      .filter(h => h[2] < yb - 1e-6 && h[3] > ya + 1e-6)
      .map(h => [h[0] - h[1] / 2, h[0] + h[1] / 2])
      .sort((p, q) => p[0] - q[0]);
    let u = a;
    for (const [p, q] of [...cuts, [b, b]]) {
      if (p - u > 0.01) {
        if (ax === 'x') k.span(u, y0 + ya, at - t / 2, p, y0 + yb, at + t / 2, c, { off: true });
        else k.span(at - t / 2, y0 + ya, u, at + t / 2, y0 + yb, p, c, { off: true });
      }
      u = Math.max(u, q);
    }
  }
}

/** A vermilion pillar on a stone footing, up to `top`. */
function pillar(k: Kit, x: number, z: number, top: number, w = 0.56) {
  k.off(0.92, 0.28, 0.92, stone, x, 0, z);
  k.deco(w + 0.1, 0.45, w + 0.1, lacquer, x, 0.28, z);
  k.off(w, top - 0.28, w, verm, x, 0.28, z);
  k.deco(w + 0.06, 0.1, w + 0.06, gold, x, top - 0.55, z);
  k.deco(w + 0.06, 0.06, w + 0.06, gold, x, 0.73, z);
}
/** A beam between two points on the ground plan, its bottom at y. */
function beam(k: Kit, x0: number, z0: number, x1: number, z1: number, y: number, h = 0.5, t = 0.4) {
  const ax = z0 === z1;
  const l = ax ? Math.abs(x1 - x0) : Math.abs(z1 - z0);
  const x = (x0 + x1) / 2;
  const z = (z0 + z1) / 2;
  if (ax) k.off(l, h, t, verm, x, y, z);
  else k.off(t, h, l, verm, x, y, z);
  if (ax) k.deco(l, 0.07, t + 0.04, gold, x, y + 0.12, z);
  else k.deco(t + 0.04, 0.07, l, gold, x, y + 0.12, z);
}

/** A clock on the face of a tower that looks to a side, `d` from its middle. Ten to six, on the eve of the festival. */
function clock(k: Kit, side: Side, y: number, d: number, r: number) {
  const [i, j] = OUT[side];
  const ax: Axis = i ? 'x' : 'z';
  const at = (u: number, off: number): [number, number] => [i * off + j * u, j * off - i * u];
  const turn = (a: number): Look => (ax === 'z' ? { rz: -a * j } : { rx: -a * i });
  const put = (w: number, h: number, t: number, c: string, u: number, v: number, off: number, f: Look) => {
    const [x, z] = at(u, off);
    if (ax === 'z') k.deco(w, h, t, c, x, y + v - h / 2, z, f);
    else k.deco(t, h, w, c, x, y + v - h / 2, z, f);
  };
  disc(k, ax, i * (d + 0.04), y, j * (d + 0.04), r + 0.16, 0.08, gold, {}, 7);
  disc(k, ax, i * (d + 0.08), y, j * (d + 0.08), r, 0.08, '#fff4d6', glow, 7);
  disc(k, ax, i * (d + 0.1), y, j * (d + 0.1), r * 0.5, 0.04, '#ffe7b0', glow, 5);
  for (let h = 0; h < 12; h++) {
    const a = (h * Math.PI) / 6;
    const big = h % 3 === 0;
    put(
      big ? 0.12 : 0.07,
      big ? 0.3 : 0.14,
      0.04,
      big ? verm : inkDark,
      Math.sin(a) * r * 0.8,
      Math.cos(a) * r * 0.8,
      d + 0.13,
      turn(a),
    );
  }
  for (const [a, l, w] of [
    [((5 + 50 / 60) * Math.PI) / 6, r * 0.55, 0.13],
    [(50 / 60) * 2 * Math.PI, r * 0.82, 0.08],
  ])
    put(
      w,
      l + 0.16,
      0.04,
      inkDark,
      Math.sin(a) * (l / 2 - 0.08),
      Math.cos(a) * (l / 2 - 0.08),
      d + (w > 0.1 ? 0.16 : 0.2),
      turn(a),
    );
  put(0.16, 0.16, 0.14, gold, 0, 0, d + 0.18, {});
}

/** A window to buy tickets at, in a wall that looks to a side, x, z on the wall. */
function ticketWindow(k: Kit, side: Side, x: number, z: number) {
  const [i, j] = OUT[side];
  const ax: Axis = i ? 'z' : 'x';
  const put = (w: number, h: number, t: number, c: string, u: number, y: number, off: number, f: Look = {}) =>
    ax === 'x' ? k.deco(w, h, t, c, x + u, y, z + j * off, f) : k.deco(t, h, w, c, x + i * off, y, z + u, f);
  put(1.3, 0.8, 0.06, '#3a2c35', 0, 1.15, 0.01);
  put(1.1, 0.6, 0.04, '#ffc675', 0, 1.25, 0.05, glow);
  for (let n = -2; n <= 2; n++) put(0.04, 0.8, 0.06, gold, n * 0.24, 1.15, 0.09);
  put(1.5, 0.1, 0.1, verm, 0, 1.95, 0.05);
  put(1.6, 0.07, 0.42, timber, 0, 1.08, 0.21);
  put(1.7, 0.36, 0.08, verm, 0, 2.1, 0.04);
  put(1.5, 0.26, 0.09, cream, 0, 2.15, 0.05, glow);
  for (let n = -2; n <= 2; n++) put(0.16, 0.12, 0.1, inkDark, n * 0.26, 2.22, 0.05);
  // Tickets, a punch and a little bell on the shelf.
  for (let n = 0; n < 4; n++)
    put(0.16, 0.012, 0.09, n % 2 ? jade : cream, -0.5, 1.15 + n * 0.012, 0.22, { ry: n * 0.2 });
  put(0.1, 0.16, 0.18, lacquer, -0.15, 1.15, 0.24);
  put(0.12, 0.13, 0.12, gold, 0.5, 1.15, 0.24);
  put(0.05, 0.05, 0.05, gold, 0.5, 1.28, 0.24);
  // Three skewers of festival dango on the counter that faces the shrine.
  if (side === 'n') {
    put(0.5, 0.04, 0.32, vermDark, 0.16, 1.15, 0.26);
    for (const u of [0.01, 0.16, 0.31]) {
      put(0.025, 0.025, 0.41, gold, u, 1.21, 0.29);
      for (const [i, c] of ['#ff8b9c', cream, '#9acb55'].entries())
        put(0.12, 0.12, 0.09, c, u, 1.19, 0.172 + i * 0.098);
    }
  }
}

piece('Landmarks', 'ground', 'Station clock', {}, k => {
  const xs = [-9.5, -4.6, 4.6, 9.5];
  const zs = [-6.5, -3.7, 3.7, 6.5];
  const beamY = 3.45;
  const eave = 3.95;
  const upper = 7.2;
  // Stone paving with darker joints and a border.
  k.deco(20, 0.05, 14, '#d9cbb0', 0, -0.02, 0);
  for (let x = -8; x <= 8; x += 2) k.deco(0.05, 0.02, 13.4, '#c4b497', x, 0.015, 0);
  for (let z = -6; z <= 6; z += 2) k.deco(19.4, 0.02, 0.05, '#c4b497', 0, 0.015, z);
  for (const s of both) {
    k.deco(20, 0.04, 0.35, stoneDark, 0, 0, s * 6.85);
    k.deco(0.35, 0.04, 14, stoneDark, s * 9.85, 0, 0);
  }
  // The outer frame, open on all four sides, and the four tall pillars round the middle.
  for (const x of xs) {
    for (const z of zs) {
      const inner = Math.abs(x) < 5 && Math.abs(z) < 5;
      const outer = Math.abs(x) > 9 || Math.abs(z) > 6;
      if (inner) pillar(k, x, z, upper, 0.62);
      else if (outer) {
        pillar(k, x, z, beamY);
        const ox = Math.abs(x) > 9 ? Math.sign(x) : 0;
        const oz = Math.abs(z) > 6 ? Math.sign(z) : 0;
        const n = Math.hypot(ox, oz);
        link(k, [x, beamY + 0.12, z], [x + (ox / n) * 1.15, eave - 0.05, z + (oz / n) * 1.15], 0.22, 0.2, verm);
        k.deco(0.2, 0.2, 0.2, gold, x + (ox / n) * 1.15, eave - 0.24, z + (oz / n) * 1.15);
        for (let b = 0; b < 2; b++)
          k.deco(0.86 - b * 0.18, 0.12, 0.86 - b * 0.18, b ? gold : vermDark, x, beamY - 0.24 + b * 0.12, z);
      }
    }
  }
  for (const s of both) {
    beam(k, -9.78, s * 6.5, 9.78, s * 6.5, beamY);
    beam(k, s * 9.5, -6.5, s * 9.5, 6.5, beamY);
    beam(k, -9.5, s * 3.7, 9.5, s * 3.7, beamY, 0.4, 0.34);
    beam(k, s * 4.6, -6.5, s * 4.6, 6.5, beamY, 0.4, 0.34);
    beam(k, -4.6, s * 3.7, 4.6, s * 3.7, upper - 0.45, 0.45);
    beam(k, s * 4.6, -3.7, s * 4.6, 3.7, upper - 0.45, 0.45);
  }
  // The lower roof is a ring, open to light over the hill, under a higher roof that carries the clock.
  roof(k, 0, eave, 0, 22.4, 16.4, { hole: [-6, -5, 6, 5], bells: true });
  stationRailway(k);
  for (const s of both) {
    k.deco(12, 0.42, 0.14, verm, 0, 5.3, s * 5.05);
    k.deco(0.14, 0.42, 10, verm, s * 6.05, 5.3, 0);
    k.deco(12.1, 0.08, 0.2, gold, 0, 5.72, s * 5.05);
    k.deco(0.2, 0.08, 10.1, gold, s * 6.05, 5.72, 0);
  }
  const { top } = roof(k, 0, upper, 0, 13.6, 11.6, { until: 4.6, bells: true });
  // A gallery round the foot of the tower.
  for (const s of both) {
    k.deco(6.6, 0.08, 0.1, verm, 0, top + 0.55, s * 2.3);
    k.deco(0.1, 0.08, 4.6, verm, s * 3.3, top + 0.55, 0);
    for (const u of [-3.3, -1.1, 1.1, 3.3]) k.deco(0.12, 0.6, 0.12, verm, u, top, s * 2.3);
    for (const u of [-1.15, 1.15]) k.deco(0.12, 0.6, 0.12, verm, s * 3.3, top, u);
  }
  // The clock tower: plaster between vermilion posts, a lit face to every side, a belled roof, a lantern room and a
  // gold finial.
  const t0 = top;
  const t1 = t0 + 3.58;
  k.off(3.4, t1 - t0, 3.4, plaster, 0, t0, 0);
  for (const y of [t0, t1 - 0.28]) k.deco(3.56, 0.28, 3.56, verm, 0, y, 0);
  k.deco(3.6, 0.06, 3.6, gold, 0, t1 - 0.34, 0);
  for (const a of both) {
    for (const b of both) k.deco(0.38, t1 - t0, 0.38, verm, a * 1.62, t0, b * 1.62);
  }
  for (const s of ['n', 's', 'e', 'w'] as Side[]) clock(k, s, t0 + 1.8, 1.7, 1.25);
  const crown = roof(k, 0, t1, 0, 5.2, 5.2, { until: 1.5, bells: true }).top;
  k.deco(1.3, 1.1, 1.3, '#ffd58a', 0, crown, 0, glow);
  for (const a of both) {
    for (const b of both) k.deco(0.16, 1.1, 0.16, verm, a * 0.62, crown, b * 0.62);
  }
  for (const a of [-0.3, 0, 0.3]) {
    k.deco(1.34, 1.1, 0.05, lacquer, a, crown, 0);
    k.deco(0.05, 1.1, 1.34, lacquer, 0, crown, a);
  }
  k.lamps.push({ x: 0, y: crown + 0.55, z: 0, i: 9, night: true });
  const cap = roof(k, 0, crown + 1.1, 0, 2.4, 2.4, { until: 0.8, ribs: false }).top;
  k.deco(0.5, 0.2, 0.5, gold, 0, cap, 0);
  k.deco(0.12, 1.1, 0.12, gold, 0, cap + 0.2, 0);
  for (let n = 0; n < 5; n++) k.deco(0.36 - n * 0.04, 0.06, 0.36 - n * 0.04, gold, 0, cap + 0.32 + n * 0.16, 0);
  k.deco(0.3, 0.3, 0.3, goldPale, 0, cap + 1.15, 0, { ry: Q, glow: true });
  k.deco(0.12, 0.22, 0.12, goldPale, 0, cap + 1.42, 0, { ry: Q, glow: true });

  // A great lantern over the hill, and a ring of small ones round the light well.
  hung(k, 0, upper, 0, 0.5, 0.85, { mon: 4, i: 9 });
  for (const s of both) {
    for (const u of [-2.4, -0.8, 0.8, 2.4]) {
      hung(k, u * 1.4, upper - 0.45, s * 3.7, 0.15, 0.16, { mon: 0, light: false });
      if (Math.abs(u) < 2) hung(k, s * 4.6, upper - 0.45, u * 1.6, 0.15, 0.16, { mon: 0, light: false });
    }
  }
  // Streamers from the corners of the light well.
  const ribbon = [verm, gold, jade, cream, '#6f8fd8'];
  for (const a of both) {
    for (const b of both) {
      for (let n = 0; n < 5; n++)
        k.deco(0.22, 2.3 - n * 0.12, 0.03, ribbon[n], a * 4.25 + (n - 2) * 0.09, upper - 2.75 + n * 0.12, b * 3.35, {
          breeze: 0.5 + n * 0.08,
        });
    }
  }
  // Lanterns at every way in, and under the eaves between.
  for (const s of both) {
    for (const u of both) {
      hung(k, u * 3.95, beamY, s * 6.5, 0.3, 0.34);
      hung(k, s * 9.5, beamY, u * 3.1, 0.3, 0.34);
      hung(k, u * 7.05, eave, s * 7.3, 0.35, 0.24, { mon: 0 });
      hung(k, s * 10.2, eave, u * 5.1, 0.35, 0.24, { mon: 0 });
    }
  }
  // The north side is screened towards the shrine: plaster panels painted with mountains at sunset, under gold lattice.
  for (const s of both) {
    const x = s * 7.05;
    k.off(4.34, 2.7, 0.24, plaster, x, 0, -6.5);
    k.deco(4.36, 0.3, 0.3, timberDark, x, 0, -6.5);
    k.deco(4.36, 0.12, 0.3, verm, x, 2.6, -6.5);
    for (const u of [-1.45, 0, 1.45]) k.deco(0.1, 2.3, 0.3, timberDark, x + u, 0.3, -6.5);
    for (let n = 0; n < 9; n++) k.deco(0.05, 0.75, 0.08, gold, x - 2 + n * 0.5, 2.7, -6.5);
    k.deco(4.34, 0.06, 0.1, gold, x, 3.08, -6.5);
    for (const [w, h, u, y] of [
      [2.6, 0.5, -0.4, 0.85],
      [1.7, 0.45, -0.2, 1.3],
      [0.9, 0.42, -0.1, 1.7],
    ])
      k.deco(w, h, 0.03, ink, x + s * u, y, -6.37);
    k.deco(0.42, 0.14, 0.035, cream, x - s * 0.1, 1.98, -6.36);
    k.deco(0.5, 0.2, 0.035, '#41557f', x + s * 1.15, 0.85, -6.365);
    k.deco(1.9, 0.2, 0.03, '#566f9e', x + s * 0.9, 0.62, -6.37);
    disc(k, 'z', x - s * 1.3, 2.05, -6.36, 0.28, 0.03, '#f6a23c', glow);
    bench(k, x, -5.95, 2.4);
  }
  // Split curtains over the north way in.
  for (let n = -3; n <= 3; n++) {
    k.deco(1.16, 0.85, 0.03, '#2d4a8a', n * 1.22, beamY - 0.85, -6.25, { breeze: 0.3 });
    if (n === 0) star(k, 'z', 0, beamY - 0.4, -6.23, 0.42, 0.02, cream, { breeze: 0.3 });
  }
  k.deco(8.8, 0.06, 0.06, gold, 0, beamY - 0.06, -6.25);
  // The evening departure, at ten to six like the clock above it. Readable from either side.
  k.deco(3.8, beamY - 2.38, 0.4, inkDark, 0, 2.38, 6.5);
  for (const h of [2.38, beamY - 0.08]) k.deco(3.86, 0.08, 0.48, gold, 0, h, 6.5);
  for (const s of both) {
    // Inlaid lamps are deep enough that even the small strokes stay lit on Low.
    word(k, '17:50', s * 0.42, 2.91, 6.5 + s * 0.055, 0.13, goldPale, s, glow, 0.38);
    const x = -s * 1.34;
    const z = 6.5 + s * 0.23;
    k.deco(0.68, 0.6, 0.08, jade, x, 2.64, z);
    k.deco(0.5, 0.22, 0.08, cream, x, 2.94, z + s * 0.07, glow);
    for (const i of both) {
      k.deco(0.11, 0.11, 0.38, paper, x + i * 0.2, 2.72, 6.5 + s * 0.13, glow);
      k.deco(0.12, 0.1, 0.08, gold, x + i * 0.2, 2.54, z, { rz: -i * 0.5 });
    }
  }
  star(k, 'z', 0, 3.85, 6.5, 0.36, 0.2, gold);
  for (const s of both) {
    k.deco(0.16, beamY - 2.45, 3.1, lacquer, s * 9.5, 2.45, 0);
    k.deco(0.18, 0.7, 2.9, white, s * 9.5, 2.6, 0);
    for (const u of [-0.9, -0.3, 0.3, 0.9]) k.deco(0.2, 0.42, 0.34, lacquer, s * 9.5, 2.74, u);
    k.deco(0.2, 0.1, 2.9, verm, s * 9.5, 2.5, 0);
    for (const u of both) k.deco(0.21, 0.08, 0.3, gold, s * 9.5, 2.51, u * 1.2);
    kiosk(k, s);
  }
});

function bench(k: Kit, x: number, z: number, l: number) {
  k.box(l, 0.42, 0.62, timber, x, 0, z);
  k.deco(l + 0.06, 0.05, 0.66, timberDark, x, 0.42, z);
  for (const s of both) k.deco(0.1, 0.42, 0.66, timberDark, x + s * (l / 2 - 0.2), 0, z);
  k.deco(l, 0.63, 0.08, timber, x, 0.47, z - 0.32);
}

/** A ticket office in the south corner on a side, with windows towards the hill and the middle. */
function kiosk(k: Kit, s: number) {
  const x = s * 7.05;
  const z = 5;
  k.off(2.8, 2.5, 2, plaster, x, 0, z);
  k.deco(2.9, 0.45, 2.1, timber, x, 0, z);
  k.deco(2.92, 0.06, 2.12, gold, x, 0.45, z);
  for (const a of both) {
    for (const b of both) k.deco(0.22, 2.55, 0.22, verm, x + a * 1.36, 0, z + b * 0.96);
  }
  ticketWindow(k, 'n', x, z - 1);
  ticketWindow(k, s > 0 ? 'w' : 'e', x - s * 1.4, z);
  // A route map on the back, with the interchange in gold.
  k.deco(1.74, 1.18, 0.05, timberDark, x, 0.91, z + 1.02);
  k.deco(1.6, 1.04, 0.05, cream, x, 0.98, z + 1.06);
  k.deco(1.4, 0.08, 0.04, jadeDark, x, 1.46, z + 1.1);
  k.deco(0.08, 0.8, 0.04, verm, x, 1.1, z + 1.12);
  for (const side of both) {
    k.deco(0.16, 0.16, 0.05, jadeDark, x + side * 0.62, 1.42, z + 1.13);
    k.deco(0.16, 0.16, 0.05, verm, x, 1.42 + side * 0.35, z + 1.16);
  }
  k.deco(0.24, 0.24, 0.06, gold, x, 1.38, z + 1.17, { rz: Q });
  roof(k, x, 2.5, z, 3.6, 2.8, { ribs: false });
}

piece('Landmarks', 'ground', 'Shrine walk', {}, k => {
  const deck = 3.5;
  const plank = '#b77a4e';
  const plank2 = '#a96d43';
  const piers = [6.5, 11, 15.5];
  // The deck, its planks, and vermilion fascia.
  k.box(32, 0.35, 6, plank, 0, deck - 0.35, 0);
  for (let x = -15.5; x < 16; x += 1) k.deco(0.5, 0.012, 5.9, plank2, x, deck, 0);
  for (const s of both) {
    k.deco(32.1, 0.5, 0.14, verm, 0, deck - 0.55, s * 3.03);
    k.deco(32.1, 0.06, 0.16, gold, 0, deck - 0.12, s * 3.04);
    k.deco(32, 0.4, 0.3, vermDark, 0, deck - 0.75, s * 2.4);
  }
  // Piers in pairs, none near the middle, so the way beneath is clear.
  for (const p of piers) {
    for (const s of both) {
      for (const z of [-2.4, 2.4]) {
        const bed = k.height(s * p, z);
        if (bed < 0) k.off(0.92, -bed, 0.92, stoneDark, s * p, bed, z);
        pillar(k, s * p, z, deck - 0.35, 0.5);
      }
      k.off(0.3, 0.3, 5.1, verm, s * p, 2.5, 0);
      k.deco(0.32, 0.06, 5.12, gold, s * p, 2.62, 0);
    }
  }
  // Stairs up both ends, with sloping handrails.
  for (const s of both) {
    k.stairs(s * 19.9, 0, 0, 3.6, 7, s > 0 ? 'w' : 'e', stone, 0.5, 0.6);
    for (const z of both) {
      link(k, [s * 16.1, deck + 0.9, z * 1.9], [s * 20.3, 0.95, z * 1.9], 0.1, 0.1, verm);
      link(k, [s * 16.1, deck - 0.05, z * 1.86], [s * 20.3, 0.05, z * 1.86], 0.14, 0.3, vermDark);
      for (const u of [16.2, 18.2, 20.2]) k.deco(0.12, 0.92, 0.12, verm, s * u, deck - (u - 16) * 0.833 + 0.0, z * 1.9);
      k.deco(0.18, 0.18, 0.18, gold, s * 20.2, 0.9, z * 1.9);
      k.barrier(0.2, 0.9, 1.15, s * 15.95, deck, z * 2.425);
      k.deco(0.12, 0.1, 1.2, verm, s * 15.95, deck + 0.85, z * 2.4);
      k.deco(0.12, 0.1, 1.2, verm, s * 15.95, deck + 0.4, z * 2.4);
    }
    torii(k, 'z', s * 21, 0, 0, 4.6, 4.3);
    torii(k, 'z', s * 8.6, deck, 0, 4.9, 3.4);
    for (const z of both) hung(k, s * 8.6, deck + 2.45, z * 1.75, 0.2, 0.24, { mon: 0 });
    // Stone lanterns lighting the way beneath.
    for (const z of both) {
      const bed = k.height(s * 4.6, z * 2.2);
      if (bed < 0) k.off(0.7, -bed, 0.7, stoneDark, s * 4.6, bed, z * 2.2);
      k.off(0.7, 0.35, 0.7, stoneDark, s * 4.6, 0, z * 2.2);
      k.off(0.32, 0.8, 0.32, stone, s * 4.6, 0.35, z * 2.2);
      k.off(0.66, 0.55, 0.66, stone, s * 4.6, 1.15, z * 2.2);
      k.deco(0.68, 0.36, 0.68, '#ffcf7a', s * 4.6, 1.24, z * 2.2, glow);
      k.off(0.95, 0.2, 0.95, stoneDark, s * 4.6, 1.7, z * 2.2);
      k.deco(0.5, 0.2, 0.5, stoneDark, s * 4.6, 1.9, z * 2.2);
      k.lamps.push({ x: s * 4.2, y: 1.4, z: z * 2.2, i: 5, night: true });
    }
  }
  // Open railings: rails to see between, and an unseen barrier. The south side opens in the middle onto a drop towards
  // the hill.
  rails(k, -16, 16, -2.91, deck, []);
  rails(k, -16, 16, 2.91, deck, [[-3.2, 3.2]]);
  // Solid paper screens along the south edge, so the view out is in slices.
  for (const u of [5, 10.3, 14.5]) {
    for (const s of both) {
      const x = s * u;
      const w = u > 14 ? 4.6 : 3.4;
      k.off(w, 2.1, 0.2, '#f7ecd2', x, deck, 2.72);
      k.deco(w + 0.4, 0.14, 0.4, ink, x, deck + 2.1, 2.72);
      k.deco(w + 0.2, 0.06, 0.3, gold, x, deck + 2.08, 2.72);
      k.deco(w, 0.3, 0.26, timberDark, x, deck, 2.72);
      for (const a of both) k.deco(0.16, 2.1, 0.3, verm, x + (a * w) / 2, deck, 2.72);
      for (let n = 1; n < 4; n++) k.deco(0.04, 1.8, 0.24, timberDark, x - w / 2 + (n * w) / 4, deck + 0.3, 2.72);
      for (let n = 1; n < 4; n++) k.deco(w, 0.04, 0.24, timberDark, x, deck + 0.3 + n * 0.45, 2.72);
      disc(k, 'z', x, deck + 1.3, 2.86, 0.32, 0.02, verm, {}, 5);
    }
  }
  // The shrine in the middle of the north side, with its bell, its foxes and its own gate.
  k.off(2.2, 0.9, 0.9, stone, 0, deck, -2.4);
  k.off(1.6, 1.3, 0.8, plaster, 0, deck + 0.9, -2.45);
  for (const a of both) k.deco(0.14, 1.3, 0.14, verm, a * 0.8, deck + 0.9, -2.02);
  k.deco(1.1, 0.95, 0.05, '#3a2c35', 0, deck + 1.05, -2.04);
  for (let n = -2; n <= 2; n++) k.deco(0.04, 0.95, 0.07, gold, n * 0.22, deck + 1.05, -2.02);
  k.deco(0.5, 0.5, 0.06, '#ffd58c', 0, deck + 1.25, -2.05, glow);
  roof(k, 0, deck + 2.2, -2.35, 2.6, 1.7, { ribs: false });
  k.off(1.2, 0.6, 0.5, timber, 0, deck, -1.7);
  for (let n = -2; n <= 2; n++) k.deco(0.06, 0.04, 0.52, timberDark, n * 0.2, deck + 0.6, -1.7);
  k.deco(1.24, 0.06, 0.54, gold, 0, deck + 0.42, -1.7);
  k.deco(0.03, 0.25, 0.03, gold, 0, deck + 2.0, -1.62);
  k.deco(0.32, 0.3, 0.32, gold, 0, deck + 1.7, -1.62, glow);
  k.deco(0.36, 0.06, 0.36, '#c9932a', 0, deck + 1.8, -1.62);
  for (const [a, c] of [
    [-0.05, verm],
    [0.05, white],
  ] as const)
    k.deco(0.06, 1.1, 0.06, c, a, deck + 0.6, -1.6, { breeze: 0.25 });
  for (const s of both) stoneFox(k, s * 1.6, deck, -2.45, s);
  torii(k, 'x', 0, deck, -1.2, 3.0, 3.3, true);
  // Lanterns on poles along the north rail, prayer plaques on one side and paper fortunes on the other.
  for (const x of [-13, -2.6, 2.6, 13]) {
    k.deco(0.12, 2.2, 0.12, lacquer, x, deck, -2.75);
    k.deco(0.6, 0.08, 0.08, verm, x, deck + 2.2, -2.75);
    hung(k, x + 0.25, deck + 2.2, -2.75, 0.12, 0.2, { mon: 2 });
  }
  for (const x of [4, 6.4]) {
    k.deco(0.1, 2.05, 0.1, timberDark, x, deck, -2.75);
    k.deco(0.1, 1.9, 0.1, timberDark, -x, deck, -2.75);
  }
  k.deco(2.4, 1.1, 0.12, timber, 5.2, deck + 0.95, -2.75);
  k.deco(2.6, 0.12, 0.3, ink, 5.2, deck + 2.05, -2.75);
  for (let n = 0; n < 12; n++) {
    const x = 4.25 + (n % 6) * 0.38;
    const y = deck + 1.2 + Math.floor(n / 6) * 0.45;
    k.deco(0.3, 0.24, 0.04, '#e6c08a', x, y, -2.68, { rz: k.rnd(-0.12, 0.12) });
    k.deco(0.04, 0.08, 0.045, tassel, x, y + 0.24, -2.68);
  }
  for (const y of [1.3, 1.75]) {
    k.deco(2.4, 0.025, 0.025, lacquer, -5.2, deck + y, -2.75);
    for (let n = 0; n < 10; n++)
      k.deco(0.08, 0.14, 0.06, white, -6.3 + n * 0.245, deck + y - 0.14, -2.75, { rz: k.rnd(-0.3, 0.3), breeze: 0.2 });
  }
});

/** Deck railings along x at z between a and b, with gaps from and to. */
function rails(k: Kit, a: number, b: number, z: number, y: number, gaps: [number, number][]) {
  let u = a;
  for (const [p, q] of [...gaps, [b, b] as [number, number]]) {
    if (p - u > 0.1) {
      const l = p - u;
      const m = (u + p) / 2;
      k.barrier(l, 1, 0.2, m, y, z);
      for (const [h, t] of [
        [0.88, 0.12],
        [0.45, 0.08],
        [0.1, 0.08],
      ])
        k.deco(l, t, 0.1, verm, m, y + h, z);
      for (let x = u + 0.06; x < p; x += Math.max(0.5, l / Math.ceil(l / 2))) {
        k.deco(0.16, 1.05, 0.16, verm, x, y, z);
        k.deco(0.14, 0.14, 0.14, gold, x, y + 1.05, z);
        k.deco(0.06, 0.08, 0.06, gold, x, y + 1.19, z);
      }
      k.deco(0.16, 1.05, 0.16, verm, p - 0.06, y, z);
      k.deco(0.14, 0.14, 0.14, gold, p - 0.06, y + 1.05, z);
    }
    u = q;
  }
}

/** A vermilion gate whose beams run along an axis, its posts `span` apart and `h` high. */
function torii(k: Kit, ax: Axis, x: number, y: number, z: number, span: number, h: number, rope = false) {
  const at = (u: number): [number, number] => (ax === 'x' ? [x + u, z] : [x, z + u]);
  const bar = (l: number, hh: number, t: number, c: string, yy: number, off = true) =>
    ax === 'x'
      ? k.box(l, hh, t, c, x, yy, z, { off: !!off, deco: !off })
      : k.box(t, hh, l, c, x, yy, z, { off: !!off, deco: !off });
  for (const s of both) {
    const [px, pz] = at((s * span) / 2);
    k.off(0.42, h, 0.42, verm, px, y, pz);
    k.deco(0.52, 0.42, 0.52, lacquer, px, y, pz);
    k.deco(0.48, 0.08, 0.48, gold, px, y + 0.42, pz);
    const [ex, ez] = at(s * (span / 2 + 1.05));
    const [fx, fz] = at(s * (span / 2 + 0.55));
    link(k, [fx, y + h + 0.15, fz], [ex, y + h + 0.48, ez], 0.4, 0.3, lacquer);
  }
  bar(span + 1.1, 0.3, 0.32, verm, y + h - 0.95);
  bar(span + 1.1, 0.2, 0.36, verm, y + h - 0.2, false);
  bar(span + 1.2, 0.3, 0.44, lacquer, y + h, false);
  k.deco(0.22, 0.62, 0.22, verm, x, y + h - 0.65, z);
  if (ax === 'x') k.deco(0.6, 0.5, 0.26, lacquer, x, y + h - 0.6, z);
  else k.deco(0.26, 0.5, 0.6, lacquer, x, y + h - 0.6, z);
  if (ax === 'x') k.deco(0.44, 0.34, 0.28, gold, x, y + h - 0.52, z);
  else k.deco(0.28, 0.34, 0.44, gold, x, y + h - 0.52, z);
  if (rope) {
    // A straw rope sagging between the posts, hung with white paper.
    const n = 8;
    for (let i = 0; i < n; i++) {
      const u0 = -span / 2 + (i * span) / n;
      const u1 = u0 + span / n;
      const sag = (u: number) => -0.28 * (1 - ((2 * u) / span) ** 2);
      const [ax0, az0] = at(u0);
      const [ax1, az1] = at(u1);
      link(k, [ax0, y + h - 1.05 + sag(u0), az0], [ax1, y + h - 1.05 + sag(u1), az1], 0.16, 0.16, '#d9c07a');
      if (i % 2) {
        const [mx, mz] = at((u0 + u1) / 2);
        k.deco(0.12, 0.34, 0.03, white, mx, y + h - 1.47 + sag((u0 + u1) / 2), mz + (ax === 'x' ? 0.06 : 0), {
          breeze: 0.5,
        });
      }
    }
  }
}

/** A small stone fox on a plinth beside the shrine, in a red bib, looking out across the walk. */
function stoneFox(k: Kit, x: number, y: number, z: number, s: number) {
  const g = '#d2cbbd';
  const g2 = '#b9b1a1';
  k.off(0.5, 0.5, 0.6, g2, x, y, z);
  k.deco(0.32, 0.36, 0.36, g, x, y + 0.5, z - 0.05);
  k.deco(0.22, 0.3, 0.2, g, x, y + 0.75, z + 0.06);
  k.deco(0.24, 0.2, 0.22, g, x, y + 1.02, z + 0.08);
  k.deco(0.12, 0.1, 0.16, g, x, y + 1.04, z + 0.24);
  for (const a of both) k.deco(0.06, 0.16, 0.06, g, x + a * 0.08, y + 1.2, z + 0.06);
  k.deco(0.26, 0.2, 0.06, tassel, x, y + 0.72, z + 0.16);
  link(k, [x - s * 0.1, y + 0.55, z - 0.2], [x - s * 0.18, y + 1.0, z - 0.3], 0.16, 0.18, g);
  k.deco(0.1, 0.1, 0.1, white, x - s * 0.2, y + 1.02, z - 0.32);
}

piece('Landmarks', 'ground', 'Lantern train', { l: num(124, 40, 320, 2) }, (k, { l }) => {
  // Ballast, sleepers and steel rails right across the map, under everything.
  k.deco(l, 0.04, 3.6, '#7f7668', 0, 0, 0);
  k.deco(l, 0.08, 3.0, '#958b7c', 0, 0, 0);
  for (let x = -l / 2 + 0.5; x < l / 2; x++)
    k.deco(0.3, 0.1, 2.5, Math.floor(x) % 2 ? '#5a3d2b' : '#63442f', x, 0.06, 0);
  for (const z of both) {
    k.deco(l, 0.05, 0.18, '#3f4048', 0, 0.16, z * 0.72);
    k.deco(l, 0.1, 0.07, '#5d5f68', 0, 0.21, z * 0.72);
    k.deco(l, 0.05, 0.11, '#d5d9e0', 0, 0.31, z * 0.72);
    for (let x = -Math.floor(l / 24) * 12; x < l / 2; x += 12) k.deco(0.5, 0.1, 0.16, '#3f4048', x, 0.19, z * 0.72);
  }
  for (const s of both) {
    coach(k, s);
    // Porters have left the last luggage on low trolleys outside the coaches.
    for (let x = 48; x < l / 2 - 4; x += 36) {
      k.off(3.6, 0.57, 2, inkDark, s * x, 0, 0);
      k.deco(3.8, 0.16, 2.15, verm, s * x, 0.41, 0);
      for (const end of both) {
        for (const side of both) {
          disc(k, 'z', s * x + end * 1.2, 0.37, side * 1.03, 0.31, 0.13, lacquer);
          k.deco(0.16, 0.16, 0.16, gold, s * x + end * 1.2, 0.29, side * 1.04);
        }
      }
      for (const end of both) bag(k, s * (x + end * 0.85), 0.57, 0, 1.65, 0.8, 1.7, end > 0 ? timber : jade, gold);
      bag(k, s * x, 1.37, 0, 2.4, 0.74, 1.5, vermDark, gold);
    }
  }
});

/** A coach from x = 2 to 19 on a side, with its driver's cab at the outer end. */
function coach(k: Kit, s: number) {
  const X = (u: number) => s * (2 + u);
  const span = (u0: number, u1: number): [number, number] => [Math.min(X(u0), X(u1)), Math.max(X(u0), X(u1))];
  const box = (
    u0: number,
    u1: number,
    y0: number,
    y1: number,
    z0: number,
    z1: number,
    c: string,
    f: { off?: boolean; deco?: boolean; glow?: boolean; breeze?: number } = { deco: true },
  ) => {
    const [a, b] = span(u0, u1);
    return k.span(a, y0, Math.min(z0, z1), b, y1, Math.max(z0, z1), c, f);
  };
  const floor = 0.5;
  const top = 3.1;
  const doors: Record<number, number[]> = { 1: [3, 10.5], [-1]: [6.8, 14] };
  box(0, 17, 0, floor, -2.3, 2.3, '#2c2a30', {});
  box(0.2, 16.8, floor, floor + 0.02, -2.1, 2.1, '#8a5a3a');
  // Sides: jade below, cream round the windows, with doors staggered so nobody sees straight through.
  for (const side of both) {
    const ds = doors[side];
    const wins: number[] = [];
    for (let u = 1.1; u < 16.4; u += 1.45) {
      if (ds.every(d => Math.abs(u - d) > 1.25)) wins.push(u);
    }
    const holes: [number, number, number, number][] = [
      ...ds.map(d => [X(d), 1.3, 0, 2.15] as [number, number, number, number]),
      ...wins.map(u => [X(u), 1, 1.25, 2.25] as [number, number, number, number]),
    ];
    panel(k, 'x', side * 2.2, Math.min(X(0), X(17)), Math.max(X(0), X(17)), floor, top, holes, jade, cream, 1.2);
    const lines = ds.map(d => [X(d) - 0.8, X(d) + 0.8]).sort((p, q) => p[0] - q[0]);
    let a = Math.min(X(0), X(17));
    for (const [p, q] of [...lines, [Math.max(X(0), X(17)), 0]]) {
      if (p > a) {
        k.deco(p - a, 0.06, 0.04, gold, (a + p) / 2, floor + 1.13, side * 2.32);
        k.deco(p - a, 0.05, 0.04, gold, (a + p) / 2, top - 0.16, side * 2.32);
      }
      a = q;
    }
    for (const u of wins) {
      box(u - 0.58, u + 0.58, floor + 1.18, floor + 1.25, side * 2.3 - 0.06, side * 2.3 + 0.06, timberDark);
      box(u - 0.58, u + 0.58, floor + 2.25, floor + 2.3, side * 2.3 - 0.05, side * 2.3 + 0.05, gold);
    }
    for (const d of ds) {
      for (const e of both)
        box(d + e * 0.7 - 0.05, d + e * 0.7 + 0.05, floor, floor + 2.25, side * 2.3 - 0.05, side * 2.3 + 0.05, gold);
      box(d - 0.75, d + 0.75, 0, 0.25, side * 2.3, side * 2.72, timberDark, {});
      box(d - 0.75, d + 0.75, 0.22, 0.26, side * 2.68 - 0.04, side * 2.68 + 0.04, gold);
    }
    // Benches along the wall, broken at the doors and before the cab.
    let u = 0.5;
    for (const [p, q] of [...ds.map(d => [d - 0.85, d + 0.85]), [15, 15]].sort((m, n) => m[0] - n[0])) {
      if (p - u > 0.8) {
        const z0 = side > 0 ? 1.55 : -2.1;
        const z1 = side > 0 ? 2.1 : -1.55;
        box(u, p, floor, floor + 0.35, z0, z1, timberDark, {});
        box(u, p, floor + 0.35, floor + 0.48, z0, z1, '#2f6f58', {});
        box(u, p, floor + 0.48, floor + 1.15, side * 2.02 - 0.05, side * 2.02 + 0.05, '#2f6f58');
        box(u, p, floor + 1.15, floor + 1.2, side * 2.02 - 0.06, side * 2.02 + 0.06, gold);
      }
      u = Math.max(u, q);
    }
    // Ceiling brackets carry the luggage racks and the strap rail.
    for (const v of [0.5, 5.5, 10.5, 15.5]) {
      box(v - 0.03, v + 0.03, top - 0.25, top - 0.2, side, side * 2.1, gold);
      box(v - 0.03, v + 0.03, top - 0.2, top - 0.04, side * 1.02, side * 1.08, gold);
    }
    for (const v of [1.7, 2.0]) box(0.4, 15.6, floor + 2.32, floor + 2.36, side * v - 0.02, side * v + 0.02, gold);
    box(0.4, 15.6, top - 0.28, top - 0.25, side * 1.05 - 0.02, side * 1.05 + 0.02, gold);
    for (let v = 1.2; v < 15.4; v += 0.7) {
      box(v - 0.015, v + 0.015, top - 0.52, top - 0.26, side * 1.05 - 0.015, side * 1.05 + 0.015, cream);
      box(v - 0.06, v + 0.06, top - 0.64, top - 0.52, side * 1.05 - 0.012, side * 1.05 + 0.012, cream);
    }
    // Bogies and wheels.
    for (const b of [2.6, 14.4]) {
      box(b - 1.3, b + 1.3, 0.1, 0.42, side * 2.3, side * 2.36, '#3a3036');
      for (const e of both) disc(k, 'z', X(b + e * 0.8), 0.34, side * 2.38, 0.3, 0.05, '#6b2a24', {}, 4);
      for (const e of both) box(b + e * 0.8 - 0.06, b + e * 0.8 + 0.06, 0.28, 0.4, side * 2.4, side * 2.42, gold);
    }
    // The line's crest, and lanterns hung under the eaves for the festival.
    disc(k, 'z', X(8.5), floor + 0.65, side * 2.32, 0.34, 0.04, gold, {}, 5);
    disc(k, 'z', X(8.5), floor + 0.65, side * 2.34, 0.24, 0.04, verm, {}, 4);
    star(k, 'z', X(8.5), floor + 0.81, side * 2.36, 0.2, 0.02, cream);
    for (const v of [1.8, 5.2, 8.6, 12, 15.4]) {
      if (ds.some(d => Math.abs(v - d) < 0.5)) continue;
      box(v - 0.04, v + 0.04, top + 0.02, top + 0.08, side * 2.4, side * 2.55, lacquer);
      hung(k, X(v), top + 0.02, side * 2.5, 0.23, 0.14, { mon: 0, light: v === 5.2 || v === 12 });
    }
  }
  // The roof, arched in steps.
  for (const [w, y0, y1] of [
    [4.84, top, top + 0.18],
    [4.2, top + 0.18, top + 0.36],
    [3.2, top + 0.36, top + 0.5],
    [1.8, top + 0.5, top + 0.6],
  ])
    box(-0.1, 17.1, y0, y1, -w / 2, w / 2, ink, { off: true });
  for (const z of both) box(-0.1, 17.1, top - 0.05, top + 0.02, z * 2.42 - 0.03, z * 2.42 + 0.03, gold);
  for (const v of [3, 7, 11, 15]) box(v - 0.35, v + 0.35, top + 0.6, top + 0.8, -0.3, 0.3, inkDark);
  box(0.2, 16.8, top - 0.04, top, -2.1, 2.1, cream);
  for (const v of [4, 12]) {
    box(v - 0.6, v + 0.6, top - 0.1, top - 0.04, -0.2, 0.2, '#fff3c8', { deco: true, glow: true });
    k.lamp(X(v), top - 0.15, 0, 7);
  }
  for (const v of [2.2, 8, 13.8]) hung(k, X(v), top - 0.04, 0, 0.17, 0.13, { mon: 2, light: false });
  // The inner end has a door onto the gap, framed by its bellows.
  panel(
    k,
    'z',
    X(0.1),
    -2.1,
    2.1,
    floor,
    top,
    [
      [0, 1.2, 0, 2.15],
      [-1.45, 0.8, 1.25, 2.15],
      [1.45, 0.8, 1.25, 2.15],
    ],
    jade,
    cream,
    1.2,
  );
  for (const z of both) box(-0.3, 0, floor, floor + 2.5, z * 0.75 - 0.12, z * 0.75 + 0.12, '#2b2b31');
  box(-0.3, 0, floor + 2.3, floor + 2.5, -0.75, 0.75, '#2b2b31');
  box(-0.4, 0, 0.3, 0.55, -0.15, 0.15, '#3a3036');
  for (const z of both) k.deco(0.06, 0.14, 0.14, '#ff3b2a', X(-0.02), 0.85, z * 1.7, glow);
  // The cab: three windows, a round headboard, a headlamp, buffers and a driver's desk.
  panel(
    k,
    'z',
    X(16.9),
    -2.1,
    2.1,
    floor,
    top,
    [
      [-1.4, 1, 1.15, 2.15],
      [0, 1.15, 1.15, 2.2],
      [1.4, 1, 1.15, 2.15],
    ],
    jade,
    cream,
    1.2,
  );
  for (const z of both) {
    k.deco(0.42, 1.2, 0.42, jade, X(16.88), floor, z * 2.12, { ry: Q });
    k.deco(0.42, top - floor - 1.2, 0.42, cream, X(16.88), floor + 1.2, z * 2.12, { ry: Q });
    k.deco(0.08, 0.14, 0.14, '#ff3b2a', X(17.04), 0.85, z * 1.6, glow);
    k.deco(0.08, 0.14, 0.14, '#fff3c8', X(17.04), 1.1, z * 1.6, glow);
  }
  k.deco(0.06, 0.05, 4.2, gold, X(17.02), floor + 1.13, 0);
  k.deco(0.06, 0.05, 4.2, gold, X(17.02), top - 0.16, 0);
  disc(k, 'x', X(17.03), floor + 0.62, 0, 0.46, 0.06, gold, {}, 6);
  disc(k, 'x', X(17.06), floor + 0.62, 0, 0.36, 0.05, verm, {}, 5);
  chochin(k, X(17.12), floor + 0.6, 0, 0.12, { mon: 0, light: false });
  for (const z of both) k.deco(0.04, 0.12, 0.1, verm, X(17.1), floor + 0.84, z * 0.12, { rx: z * 0.35 });
  k.deco(0.06, 0.24, 1.5, lacquer, X(17.02), top - 0.4, 0);
  k.deco(0.07, 0.15, 1.3, '#fff3c8', X(17.03), top - 0.36, 0, glow);
  disc(k, 'x', X(17.04), top + 0.3, 0, 0.22, 0.1, gold, {}, 4);
  disc(k, 'x', X(17.09), top + 0.3, 0, 0.15, 0.06, '#fffbe8', glow, 3);
  k.lamps.push({ x: X(17.3), y: top + 0.3, z: 0, i: 6, night: true });
  box(17, 17.35, 0.12, 0.5, -2.2, 2.2, lacquer);
  for (const z of both) box(17.35, 17.55, 0.22, 0.42, z * 1.5 - 0.12, z * 1.5 + 0.12, '#3f4048');
  box(17.35, 17.6, 0.2, 0.36, -0.15, 0.15, '#3f4048');
  for (const z of both) {
    box(16.98, 17.09, floor + 2.05, floor + 2.13, z * 0.83, z * 0.92, lacquer);
    link(k, [X(17.05), floor + 2.1, z * 0.9], [X(17.07), floor + 1.6, z * 0.75], 0.03, 0.03, lacquer);
  }
  box(16.05, 16.78, floor, floor + 0.95, -2.1, -0.9, timberDark, { off: true });
  box(16.05, 16.78, floor + 0.95, floor + 1.0, -2.1, -0.9, gold);
  for (const v of [-1.8, -1.45, -1.1]) k.deco(0.12, 0.08, 0.12, '#fff3c8', X(16.6), floor + 1.0, v, glow);
  link(k, [X(16.4), floor + 1.0, -1.3], [X(16.4), floor + 1.25, -1.3], 0.05, 0.05, gold);
  box(16.37, 16.43, floor + 1, floor + 1.18, -1.73, -1.67, lacquer);
  disc(k, 'x', X(16.4), floor + 1.3, -1.7, 0.16, 0.04, gold, {}, 3);
}

/** What a festival stall sells, on its counter and its shelves. */
function wares(k: Kit, kind: string) {
  if (kind !== 'mask') {
    for (const y of [1.45, 2.05]) k.deco(7.4, 0.07, 0.4, timber, 0, y, -0.12);
  }
  const ys = [1.52, 2.12];
  const counter = 1.08;
  if (kind === 'tea') {
    for (const y of ys) {
      for (let i = 0; i < 12; i++) {
        const x = -3.3 + i * 0.6;
        const tin = [jade, verm, gold, '#7d5a8f'][i % 4];
        k.deco(0.24, 0.3, 0.24, tin, x, y, -0.12);
        k.deco(0.26, 0.06, 0.26, i % 2 ? gold : lacquer, x, y + 0.3, -0.12);
      }
    }
    for (const x of [-2.6, -1.4, 1.6]) {
      k.deco(0.42, 0.32, 0.42, '#38323a', x, counter, 0.8);
      k.deco(0.2, 0.07, 0.2, '#38323a', x, counter + 0.32, 0.8);
      k.deco(0.07, 0.07, 0.07, gold, x, counter + 0.39, 0.8);
      link(k, [x + 0.18, counter + 0.18, 0.8], [x + 0.42, counter + 0.34, 0.8], 0.06, 0.06, '#38323a');
      link(k, [x - 0.16, counter + 0.34, 0.8], [x, counter + 0.55, 0.8], 0.03, 0.03, lacquer);
      link(k, [x, counter + 0.55, 0.8], [x + 0.16, counter + 0.34, 0.8], 0.03, 0.03, lacquer);
    }
    for (let i = 0; i < 4; i++) {
      for (let j = 0; j <= i; j++)
        k.deco(0.11, 0.09, 0.11, cream, -0.2 + j * 0.14 - i * 0.07, counter + (3 - i) * 0.09, 1.25);
    }
    k.deco(0.6, 0.55, 0.5, '#b8693a', 2.9, counter, 0.6);
    k.deco(0.64, 0.06, 0.54, gold, 2.9, counter + 0.35, 0.6);
    k.deco(0.2, 0.12, 0.2, '#b8693a', 2.9, counter + 0.55, 0.6);
    for (let i = 0; i < 5; i++)
      k.deco(0.3, 0.06, 0.18, '#557a3a', 0.6 + i * 0.32, counter, 1.3, { ry: k.rnd(-0.3, 0.3) });
    for (const x of [-3, -1, 1, 3]) {
      k.deco(0.05, 0.5, 0.05, '#7d9a4a', x, 2.3, 0.35, { breeze: 0.2 });
      k.deco(0.26, 0.3, 0.12, '#6f8f3e', x, 2.05, 0.35, { breeze: 0.25 });
    }
  } else if (kind === 'mask') {
    k.deco(7.4, 1.3, 0.06, timberDark, 0, 1.35, -0.33);
    for (let i = 0; i < 18; i++) {
      const x = -3.25 + (i % 9) * 0.81;
      const y = 1.6 + Math.floor(i / 9) * 0.62;
      const n = i % 5;
      mask(k, x, y, -0.27, n === 2 ? '#e2412e' : n === 4 ? '#2a2328' : white, n === 2 ? gold : verm);
    }
    for (let i = 0; i < 4; i++) mask(k, -2.6 + i * 0.7, counter, 1.1, i % 2 ? white : gold, verm, true);
    for (const x of [1.1, 2.1, 3.1]) {
      k.deco(0.04, 0.85, 0.04, timber, x, counter, 1.2);
      for (let j = 0; j < 4; j++)
        k.deco(0.26, 0.1, 0.02, [verm, gold, jade, cream][j], x, counter + 0.85, 1.22 + j * 0.01, {
          rz: j * Q,
          breeze: 0.8,
        });
    }
  } else {
    for (const y of ys) {
      for (let i = 0; i < 6; i++) {
        const x = -3 + i * 1.2;
        k.deco(0.9, 0.4, 0.36, '#d6b36a', x, y, -0.12);
        for (const a of [-0.3, 0, 0.3]) k.deco(0.06, 0.42, 0.38, '#a37b3a', x + a, y - 0.01, -0.12);
        k.deco(0.94, 0.32, 0.3, '#e7c98a', x, y + 0.04, -0.12);
      }
    }
    for (let i = 0; i < 6; i++) {
      const x = -3 + i * 0.25;
      link(k, [x, counter, 1.2], [x + 0.08, counter + 0.55, 1.0], 0.025, 0.025, '#c9a06a');
      for (let j = 0; j < 3; j++)
        k.deco(
          0.11,
          0.11,
          0.11,
          ['#f6a7b8', cream, '#8cc06a'][j],
          x + 0.025 + j * 0.016,
          counter + 0.22 + j * 0.12,
          1.14 - j * 0.04,
        );
    }
    for (let i = 0; i < 5; i++) {
      const x = -0.4 + i * 0.36;
      k.deco(0.26, 0.12, 0.2, white, x, counter, 1.2);
      k.deco(0.16, 0.1, 0.2, white, x, counter + 0.12, 1.2);
      k.deco(0.08, 0.06, 0.2, white, x, counter + 0.22, 1.2);
      k.deco(0.12, 0.12, 0.21, '#1f2a24', x, counter, 1.2);
    }
    k.deco(0.9, 0.3, 0.7, '#c99a5a', 2.6, counter, 0.7);
    k.deco(0.94, 0.05, 0.74, '#3a2a22', 2.6, counter + 0.3, 0.7);
    k.deco(0.82, 0.04, 0.62, cream, 2.6, counter + 0.31, 0.7);
    k.deco(0.12, 0.5, 0.1, timber, 2.95, counter + 0.3, 0.7, { rz: -0.5 });
  }
}
/** A festival mask on the wall, or lying on the counter. */
function mask(k: Kit, x: number, y: number, z: number, face: string, mark: string, flat = false) {
  const put = (w: number, h: number, dx: number, dy: number, c: string, dz = 0) =>
    flat ? k.deco(w, 0.05, h, c, x + dx, y + dz, z - dy - h / 2) : k.deco(w, h, 0.06, c, x + dx, y + dy, z + dz);
  put(0.36, 0.38, 0, 0, face);
  put(0.18, 0.16, 0, -0.1, face, 0.05);
  for (const s of both) {
    put(0.09, 0.14, s * 0.13, 0.36, face);
    put(0.05, 0.08, s * 0.13, 0.38, mark, 0.03);
    put(0.1, 0.03, s * 0.08, 0.23, mark, 0.035);
  }
  put(0.04, 0.04, 0, 0.3, gold, 0.035);
  put(0.05, 0.04, 0, -0.06, soot, 0.1);
}

piece(
  'Buildings',
  'ground',
  'Festival shop',
  { kind: choice('tea', 'tea', 'mask', 'rice'), c: colour('#2f4d8c') },
  (k, { kind, c }) => {
    // A solid stall: a back room and a deep counter, under a tiled roof hung with curtains.
    k.off(8, 2.7, 2.2, plaster, 0, 0, -1.4);
    k.deco(8.06, 0.5, 2.26, timber, 0, 0, -1.4);
    k.off(7.6, 1.0, 2.1, timber, 0, 0, 0.75);
    k.deco(7.8, 0.08, 2.2, timberDark, 0, 1.0, 0.75);
    k.deco(7.6, 0.5, 0.06, c, 0, 0.35, 1.82);
    for (let x = -3.6; x <= 3.6; x += 0.4) k.deco(0.06, 0.35, 0.08, timberDark, x, 0, 1.82);
    for (const s of both) {
      k.off(0.2, 2.75, 0.2, verm, s * 3.9, 0, 2.05);
      k.deco(0.24, 0.4, 0.24, lacquer, s * 3.9, 0, 2.05);
      k.off(0.2, 2.75, 2.2, verm, s * 3.9, 0, 0.75);
      k.deco(0.05, 2.0, 0.62, c, s * 4.05, 0.6, 1.7, { breeze: 0.25 });
      k.deco(0.1, 0.06, 0.7, lacquer, s * 4.03, 2.6, 1.7);
      star(k, 'x', s * 4.08, 2.25, 1.7, 0.3, 0.02, cream, { breeze: 0.25 });
      hung(k, s * 4.3, 2.75, 2.35, 0.1, 0.26, { mon: 2 });
    }
    k.deco(8, 0.15, 0.25, verm, 0, 2.6, 2.05);
    roof(k, 0, 2.75, -0.1, 8.6, 5.4, { bells: false });
    // Curtains split in five, and a sign.
    for (let n = -2; n <= 2; n++) {
      k.deco(1.44, 0.62, 0.03, c, n * 1.5, 2.0, 2.18, { breeze: 0.3 });
      if (n === 0) disc(k, 'z', 0, 2.35, 2.2, 0.17, 0.02, cream, { breeze: 0.3 }, 4);
    }
    k.deco(1.8, 0.62, 0.1, timberDark, 0, 2.97, 2.05);
    k.deco(1.6, 0.48, 0.12, cream, 0, 3.04, 2.05);
    if (kind === 'tea') {
      k.deco(0.36, 0.24, 0.14, jade, 0, 3.18, 2.05, { rz: 0.5 });
      k.deco(0.04, 0.22, 0.16, jadeDark, 0, 3.15, 2.05, { rz: 0.5 });
    } else if (kind === 'mask') {
      k.deco(0.3, 0.3, 0.14, white, 0, 3.13, 2.05);
      for (const s of both) {
        k.deco(0.08, 0.12, 0.14, white, s * 0.1, 3.4, 2.05);
        k.deco(0.09, 0.03, 0.15, verm, s * 0.07, 3.33, 2.05);
      }
    } else {
      k.deco(0.5, 0.26, 0.14, '#d6b36a', 0, 3.18, 2.05);
      for (const a of [-0.13, 0.13]) k.deco(0.04, 0.27, 0.15, '#a37b3a', a, 3.17, 2.05);
    }
    wares(k, kind);
  },
);

piece('Lights', 'ground', 'Paper lamp', {}, k => {
  k.off(0.5, 0.3, 0.5, stone, 0, 0, 0);
  k.off(0.16, 3.4, 0.16, lacquer, 0, 0.3, 0);
  k.deco(0.22, 0.1, 0.22, gold, 0, 2.2, 0);
  link(k, [0, 3.35, 0], [0, 3.35, 0.95], 0.1, 0.1, verm);
  link(k, [0, 2.95, 0.02], [0, 3.32, 0.5], 0.06, 0.06, verm);
  k.deco(0.12, 0.12, 0.12, gold, 0, 3.29, 0.95);
  k.deco(0.62, 0.1, 0.62, ink, 0, 3.7, 0);
  k.deco(0.4, 0.1, 0.4, ink2, 0, 3.8, 0);
  k.deco(0.12, 0.14, 0.12, gold, 0, 3.9, 0);
  hung(k, 0, 3.33, 0.86, 0.08, 0.3, { mon: 2, i: 6 });
  k.deco(0.12, 0.5, 0.015, '#f6b3c6', 0.12, 1.5, 0.1, { breeze: 0.6 });
  k.deco(0.12, 0.45, 0.015, '#7fd3c0', -0.1, 1.55, 0.1, { breeze: 0.7 });
});

piece('Cover and props', 'ground', 'Travel bags', { high: yes(false) }, (k, { high }) => {
  const leather = '#7b4a2c';
  const brass = '#d9a441';
  // Stacked in pairs: a trunk under a suitcase, and a case under a hat box.
  bag(k, -0.7, 0, -0.1, 1.6, 0.75, 1.1, leather, brass);
  bag(k, 0.82, 0, 0.05, 1.26, 0.62, 1.2, '#efe0bf', '#9d6b3a');
  bag(k, -0.72, 0.75, -0.12, 1.3, 0.45, 0.85, jade, gold);
  k.off(0.8, 0.58, 0.8, verm, 0.86, 0.62, 0.02);
  k.deco(0.84, 0.08, 0.84, gold, 0.86, 0.9, 0.02);
  k.deco(0.6, 0.06, 0.6, cream, 0.86, 1.2, 0.02);
  k.deco(0.12, 0.06, 0.04, lacquer, 0.86, 1.26, 0.02);
  if (high) {
    bag(k, -0.75, 1.2, -0.12, 1.05, 0.55, 0.72, '#8a3a52', gold);
    k.off(0.72, 0.5, 0.62, '#2f4d8c', -0.75, 1.75, -0.1);
    k.deco(0.74, 0.12, 0.64, '#3d5fa8', -0.75, 2.0, -0.1);
    for (const s of both) k.deco(0.16, 0.24, 0.1, '#2f4d8c', -0.75 + s * 0.1, 2.12, -0.1, { rz: s * 0.4, breeze: 0.1 });
    for (let n = 0; n < 6; n++) k.deco(0.06, 0.06, 0.01, cream, -0.95 + n * 0.08, 1.85, 0.21);
  }
  // A satchel left leaning on the front, and luggage tags stamped with a fox.
  k.deco(0.5, 0.42, 0.2, '#9a5a32', 0.0, 0, 0.6, { rx: -0.12 });
  k.deco(0.54, 0.14, 0.22, '#7b4a2c', 0.0, 0.3, 0.62, { rx: -0.12 });
  k.deco(0.07, 0.07, 0.02, brass, 0.0, 0.33, 0.73);
  for (const [x, y, z] of [
    [-0.2, 0.5, 0.47],
    [1.3, 0.4, 0.66],
    [-1.3, 1.0, 0.3],
  ] as P3[]) {
    k.deco(0.02, 0.14, 0.02, tassel, x, y, z);
    k.deco(0.12, 0.17, 0.015, cream, x, y - 0.17, z + 0.01, { rz: 0.15, breeze: 0.1 });
    k.deco(0.06, 0.06, 0.01, fox, x, y - 0.1, z + 0.02);
  }
});
/** A trunk or suitcase with straps, brass corners and travel stickers. */
function bag(k: Kit, x: number, y: number, z: number, w: number, h: number, d: number, c: string, trim: string) {
  k.off(w, h, d, c, x, y, z);
  for (const s of both) k.deco(0.1, h + 0.02, d + 0.02, '#4c2c1e', x + s * w * 0.28, y, z);
  for (const a of both) {
    for (const b of both)
      k.deco(0.1, 0.1, 0.1, trim, x + a * (w / 2 - 0.03), y + (b > 0 ? h - 0.1 : 0), z + d / 2 - 0.03);
  }
  k.deco(0.24, 0.06, 0.06, trim, x, y + h / 2, z + d / 2 + 0.02);
  k.deco(0.3, 0.04, 0.08, '#4c2c1e', x, y + h + 0.0, z);
  const tints = [verm, gold, '#7fd3c0', cream, '#6f8fd8'];
  for (let n = 0; n < 3; n++)
    k.deco(
      k.rnd(0.14, 0.22),
      k.rnd(0.1, 0.16),
      0.012,
      tints[(n + Math.round(w * 10)) % 5],
      x + w * (n * 0.25 - 0.36),
      y + h * 0.3 + (n % 2) * 0.12,
      z + d / 2 + 0.006,
      { rz: k.rnd(-0.2, 0.2) },
    );
}

piece('Cover and props', 'ground', 'Bell crate', {}, k => {
  const pine = '#c99a5c';
  const pine2 = '#a77a44';
  const straw = '#e3c477';
  const x0 = -0.95;
  const x1 = 0.55;
  const z0 = -0.7;
  const z1 = 0.45;
  const h = 0.85;
  // The crate stands open, packed with straw round the hollow where its bell was.
  for (const s of both) {
    k.off(x1 - x0, h, 0.08, pine, (x0 + x1) / 2, 0, s > 0 ? z1 - 0.04 : z0 + 0.04);
    k.off(0.08, h, z1 - z0 - 0.16, pine, s > 0 ? x1 - 0.04 : x0 + 0.04, 0, (z0 + z1) / 2);
  }
  k.off(x1 - x0 - 0.16, 0.62, z1 - z0 - 0.16, straw, (x0 + x1) / 2, 0, (z0 + z1) / 2);
  for (const y of [0.08, 0.72]) {
    for (const s of both) k.deco(x1 - x0 + 0.04, 0.1, 0.03, pine2, (x0 + x1) / 2, y, s > 0 ? z1 + 0.005 : z0 - 0.005);
  }
  for (const a of both) {
    for (const s of both) k.deco(0.1, h, 0.03, pine2, (x0 + x1) / 2 + a * 0.6, 0, s > 0 ? z1 + 0.005 : z0 - 0.005);
  }
  for (let i = 0; i < 14; i++)
    k.deco(
      k.rnd(0.12, 0.3),
      0.03,
      0.03,
      i % 3 ? straw : '#cfa957',
      k.rnd(x0 + 0.15, x1 - 0.15),
      k.rnd(0.605, 0.62),
      k.rnd(z0 + 0.15, z1 - 0.15),
      { ry: k.rnd(0, 3), rz: k.rnd(-0.4, 0.4) },
    );
  const bx = (x0 + x1) / 2;
  const bz = (z0 + z1) / 2;
  k.deco(0.46, 0.03, 0.5, '#7a5a2a', bx, 0.62, bz);
  k.deco(0.34, 0.035, 0.3, '#5e4420', bx, 0.62, bz - 0.02);
  k.deco(0.1, 0.04, 0.1, '#5e4420', bx, 0.62, bz - 0.25);
  // A gold bell on its side, and stamped arrows.
  disc(k, 'z', bx, 0.43, z1 + 0.02, 0.26, 0.02, gold, {}, 5);
  disc(k, 'z', bx, 0.42, z1 + 0.03, 0.15, 0.02, verm, {}, 4);
  k.deco(0.3, 0.05, 0.02, verm, bx, 0.24, z1 + 0.03);
  k.deco(0.05, 0.05, 0.02, gold, bx, 0.18, z1 + 0.04);
  k.deco(0.06, 0.06, 0.02, verm, bx, 0.6, z1 + 0.03);
  for (const a of both) {
    k.deco(0.04, 0.22, 0.02, '#8a2a20', bx + a * 0.55, 0.3, z1 + 0.025);
    k.deco(0.12, 0.04, 0.02, '#8a2a20', bx + a * 0.55, 0.5, z1 + 0.025, { rz: Q });
  }
  // The lid leans on the east side, its nails still in.
  k.deco(0.06, 1.08, 1.12, pine, x1 + 0.24, 0, (z0 + z1) / 2, { rz: 0.3 });
  for (const v of [-0.4, 0, 0.4])
    k.deco(0.07, 0.1, 1.14, pine2, x1 + 0.24 + 0.15 * (v + 0.5), 0.15 + (v + 0.5) * 0.7, (z0 + z1) / 2, { rz: 0.3 });
  // Festival paper, unwrapped and spilling over the front, with its cord let go.
  k.deco(0.9, 0.015, 0.55, verm, -0.5, 0.005, 0.72, { ry: 0.2 });
  k.deco(0.86, 0.03, 0.3, verm, -0.4, 0.72, z1 + 0.02, { rx: 1.2 });
  for (let i = 0; i < 9; i++)
    k.deco(0.06, 0.02, 0.06, gold, -0.85 + (i % 3) * 0.3 + (i > 5 ? 0.1 : 0), 0.015, 0.55 + Math.floor(i / 3) * 0.14, {
      ry: 0.2,
    });
  for (let i = 0; i < 3; i++) k.deco(0.6, 0.02, 0.03, cream, -0.5, 0.018, 0.6 + i * 0.12, { ry: 0.2 });
  link(k, [-0.1, 0.03, 0.62], [0.4, 0.03, 0.72], 0.04, 0.03, white);
  link(k, [0.4, 0.03, 0.72], [0.62, 0.03, 0.52], 0.04, 0.04, tassel);
  k.deco(0.1, 0.06, 0.1, tassel, 0.64, 0, 0.5);
});

piece('Cover and props', 'ground', 'Fox prints', {}, k => {
  const mud = '#5d4232';
  const gilt = '#ffd36a';
  for (let i = 0; i < 9; i++) {
    const z = 1.35 - i * 0.34;
    const x = (i % 2 ? 0.07 : -0.07) + Math.sin(i * 0.7) * 0.05;
    const y = k.height(x, z) + 0.008;
    // A little gold from the bell clings to every third paw pad.
    const fleck = i % 3 === 1;
    k.deco(0.105, 0.012, 0.095, fleck ? gilt : mud, x, y, z, fleck ? glow : {});
    for (const [dx, dz] of [
      [-0.05, -0.06],
      [-0.018, -0.095],
      [0.018, -0.095],
      [0.05, -0.06],
    ])
      k.deco(0.032, 0.012, 0.035, mud, x + dx, y, z + dz);
  }
  for (const [x, z] of [
    [0.15, -1.25],
    [-0.12, -1.4],
    [0.05, -0.9],
  ])
    k.deco(0.04, 0.02, 0.04, gilt, x, k.height(x, z) + 0.01, z, glow);
});

/**
 * A voxel figure: every v-sized cube inside a solid shape, coloured by the last shape it is in, merged into runs along
 * x.
 */
type Shape = { c: string; at: (x: number, y: number, z: number) => boolean; paint?: boolean };
function sculpt(k: Kit, shapes: Shape[], [x0, y0, z0, x1, y1, z1]: number[], v: number, scale: number) {
  const nx = Math.ceil((x1 - x0) / v);
  const ny = Math.ceil((y1 - y0) / v);
  const nz = Math.ceil((z1 - z0) / v);
  for (let j = 0; j < ny; j++) {
    for (let l = 0; l < nz; l++) {
      const y = y0 + (j + 0.5) * v;
      const z = z0 + (l + 0.5) * v;
      let run: string | undefined;
      let from = 0;
      for (let i = 0; i <= nx; i++) {
        let c: string | undefined;
        if (i < nx) {
          const x = x0 + (i + 0.5) * v;
          let solid = false;
          for (const s of shapes) {
            if (s.at(x, y, z)) {
              if (!s.paint) solid = true;
              c = s.c;
            }
          }
          if (!solid) c = undefined;
        }
        if (c !== run) {
          if (run)
            k.deco(
              (i - from) * v * scale,
              v * scale,
              v * scale,
              run,
              (x0 + ((from + i) * v) / 2) * scale,
              (y - v / 2) * scale,
              z * scale,
            );
          run = c;
          from = i;
        }
      }
    }
  }
}
const ball = (cx: number, cy: number, cz: number, rx: number, ry = rx, rz = rx) => {
  const irx = 1 / rx;
  const iry = 1 / ry;
  const irz = 1 / rz;
  return (x: number, y: number, z: number) => {
    const a = (x - cx) * irx;
    const b = (y - cy) * iry;
    const c = (z - cz) * irz;
    return a * a + b * b + c * c <= 1;
  };
};
const rod = (a: P3, b: P3, r0: number, r1 = r0) => {
  const ax = a[0];
  const ay = a[1];
  const az = a[2];
  const dx = b[0] - ax;
  const dy = b[1] - ay;
  const dz = b[2] - az;
  const invL2 = 1 / (dx * dx + dy * dy + dz * dz);
  const dr = r1 - r0;
  return (x: number, y: number, z: number) => {
    let t = ((x - ax) * dx + (y - ay) * dy + (z - az) * dz) * invL2;
    if (t < 0) t = 0;
    else if (t > 1) t = 1;
    const ex = x - ax - dx * t;
    const ey = y - ay - dy * t;
    const ez = z - az - dz * t;
    const r = r0 + dr * t;
    return ex * ex + ey * ey + ez * ez <= r * r;
  };
};

piece('Landmarks', 'ground', 'Bell fox', {}, k => {
  const S = 1.25;
  const shapes: Shape[] = [];
  const add = (c: string, at: Shape['at'], paint = false) => shapes.push({ c, at, paint });
  // Sitting up, facing south, its tail curled round its right side and over its paws, beside the bell it guards.
  add(fox, ball(0, 0.36, -0.2, 0.34, 0.34, 0.36));
  for (const s of both) {
    add(fox, ball(s * 0.22, 0.26, -0.1, 0.15, 0.24, 0.27));
    add(soot, ball(s * 0.24, 0.05, 0.14, 0.08, 0.06, 0.15));
    add(fox, rod([s * 0.1, 0.6, 0.08], [s * 0.1, 0.06, 0.16], 0.07));
    const sock = rod([s * 0.1, 0.6, 0.08], [s * 0.1, 0.06, 0.16], 0.08);
    add(soot, (x, y, z) => y < 0.34 && sock(x, y, z), true);
    add(soot, ball(s * 0.1, 0.04, 0.2, 0.08, 0.05, 0.11));
  }
  add(fox, ball(0, 0.66, -0.03, 0.25, 0.36, 0.23));
  add(fox, ball(0, 0.92, 0.03, 0.17, 0.18, 0.16));
  add(white, ball(0, 0.68, 0.14, 0.16, 0.3, 0.14), true);
  add(fox, ball(0, 1.05, 0.08, 0.21, 0.17, 0.19));
  for (const s of both) {
    add(white, ball(s * 0.15, 0.98, 0.13, 0.1, 0.09, 0.1));
    add(fox, rod([s * 0.12, 1.12, 0.04], [s * 0.2, 1.44, 0], 0.1, 0.015));
    add(
      '#f6c9a8',
      (x, y, z) => z > 0.06 && rod([s * 0.12, 1.12, 0.06], [s * 0.19, 1.38, 0.02], 0.06, 0.01)(x, y, z),
      true,
    );
    add(soot, (x, y, z) => y > 1.33 && rod([s * 0.12, 1.12, 0.04], [s * 0.2, 1.44, 0], 0.1, 0.015)(x, y, z), true);
  }
  add(fox, ball(0, 1.0, 0.29, 0.085, 0.075, 0.15));
  add(white, (x, y, z) => y < 0.99 && z > 0.12 && ball(0, 1.0, 0.24, 0.13, 0.11, 0.2)(x, y, z), true);
  for (let n = 0; n <= 20; n++) {
    const t = n / 20;
    const a = -Math.PI / 2 + t * 0.82 * Math.PI;
    const r = 0.1 + 0.13 * Math.sin(Math.PI * Math.min(1, t / 0.86));
    add(
      t > 0.8 ? white : fox,
      ball(0.52 * Math.cos(a), 0.15 + 0.1 * Math.sin(Math.PI * t), -0.12 + 0.52 * Math.sin(a), r + 0.02, r, r + 0.02),
    );
  }
  add(gold, ball(-0.46, 0.26, 0.3, 0.19));
  add('#c9932a', (x, y, z) => Math.abs(y - 0.27) < 0.03 && ball(-0.46, 0.26, 0.3, 0.2)(x, y, z), true);
  sculpt(k, shapes, [-0.7, 0, -0.75, 0.75, 1.48, 0.5], 0.05, S);
  // Amber eyes, a black nose, a red cord collar, the bell's slit and loop, and the cushion it rests on.
  for (const s of both) {
    k.deco(0.072 * S, 0.095 * S, 0.05, soot, s * 0.096 * S, 1.04 * S, 0.27 * S);
    k.deco(0.048 * S, 0.04 * S, 0.02, '#ffae2a', s * 0.096 * S, 1.045 * S, 0.295 * S, glow);
    k.deco(0.025 * S, 0.025 * S, 0.02, white, (s * 0.096 - 0.015) * S, 1.095 * S, 0.295 * S, glow);
  }
  k.deco(0.07 * S, 0.05 * S, 0.06 * S, soot, 0, 1.01 * S, 0.44 * S);
  k.deco(0.34 * S, 0.04 * S, 0.05 * S, verm, 0, 0.85 * S, 0.18 * S);
  for (const s of both) k.deco(0.05 * S, 0.04 * S, 0.3 * S, verm, s * 0.165 * S, 0.85 * S, 0.04 * S);
  k.deco(0.1 * S, 0.1 * S, 0.06 * S, gold, 0, 0.74 * S, 0.21 * S);
  k.deco(0.24 * S, 0.04 * S, 0.04 * S, soot, -0.46 * S, 0.16 * S, 0.48 * S);
  k.deco(0.06 * S, 0.06 * S, 0.06 * S, soot, -0.46 * S, 0.12 * S, 0.48 * S);
  k.deco(0.12 * S, 0.08 * S, 0.04 * S, gold, -0.46 * S, 0.45 * S, 0.3 * S, { emit: 'bell' });
  k.deco(0.7 * S, 0.085 * S, 0.62 * S, verm, -0.46 * S, 0, 0.3 * S);
  for (const a of both) {
    for (const b of both) k.deco(0.05, 0.1, 0.05, gold, (-0.46 + a * 0.33) * S, 0, (0.3 + b * 0.29) * S);
  }
  link(k, [-0.46 * S, 0.5 * S, 0.3 * S], [-0.18 * S, 0.12 * S, 0.3 * S], 0.03, 0.03, verm);
  // The glint in the trail ends in the light cast by the bell.
  k.lamps.push({ x: -0.46 * S, y: 0.56 * S, z: 0.45 * S, i: 4, night: true });
  // Unseen bodies to stop players and paint, a little inside the fur.
  k.box(0.5 * S, 0.95 * S, 0.62 * S, '#fff', 0, 0, -0.18 * S, { off: true, hide: true });
  k.box(0.3 * S, 0.3 * S, 0.3 * S, '#fff', -0.46 * S, 0, 0.3 * S, { off: true, hide: true });
});

piece('Landmarks', 'ground', 'Fox lantern', { flute: yes(false) }, (k, { flute }) => {
  const lit = '#f28c3c';
  const ribs = '#c9602a';
  const blush = '#ffd2b0';
  const bamboo = '#e8c48a';
  const at = (a: P3, b: P3, t: number): P3 => [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
    a[2] + (b[2] - a[2]) * t,
  ];
  /** The gold bell stamped on the bell crate, facing south, or north if `f` is -1. */
  const emblem = (x: number, y: number, z: number, r: number, f = 1) => {
    disc(k, 'z', x, y, z, r, 0.02, gold, {}, 3);
    disc(k, 'z', x, y + r * 0.08, z + f * 0.01, r * 0.52, 0.02, verm, {}, 2);
    k.deco(r * 1.1, r * 0.18, 0.02, verm, x, y - r * 0.6, z + f * 0.01);
  };
  // A festival float: a lacquered bed on four wheels, gold-edged, stamped front and back with the bell.
  k.off(2.7, 0.5, 2.9, lacquer, 0, 0, 0);
  k.deco(2.74, 0.18, 2.94, verm, 0, 0.14, 0);
  k.deco(2.78, 0.06, 2.98, gold, 0, 0.46, 0);
  for (const s of both) {
    emblem(0, 0.26, s * 1.48, 0.17, s);
    for (const z of both) {
      disc(k, 'x', s * 1.41, 0.3, z * 0.95, 0.3, 0.1, timberDark, {}, 3);
      k.deco(0.12, 0.12, 0.12, gold, s * 1.47, 0.24, z * 0.95);
    }
  }
  // A paper lantern sitting up, lit from inside: ribbed haunches narrowing to the chest, a white bib, and white paws.
  const W = [1.5, 1.62, 1.56, 1.42, 1.2, 0.96];
  const D = [1.36, 1.46, 1.4, 1.26, 1.06, 0.86];
  const cz = -0.2;
  const H = 0.28;
  W.forEach((w, j) => {
    k.deco(w, H + 0.003, D[j], lit, 0, 0.5 + j * H, cz, glow);
    if (j)
      k.deco(
        Math.max(w, W[j - 1]) + 0.03,
        0.035,
        Math.max(D[j], D[j - 1]) + 0.03,
        ribs,
        0,
        0.5 + j * H - 0.017,
        cz,
        glow,
      );
  });
  [0.24, 0.42, 0.56, 0.62].forEach((w, i) =>
    k.deco(w, H, 0.03, white, 0, 0.5 + (i + 2) * H, cz + D[i + 2] / 2 + 0.02, glow),
  );
  for (const s of both) {
    disc(k, 'x', s * (W[1] / 2 + 0.02), 0.95, cz - 0.1, 0.36, 0.03, ribs, glow, 3);
    k.deco(0.34, 0.2, 0.42, white, s * 0.6, 0.5, 0.48, glow);
  }
  // The head: a big ribbed lantern, white cheek ruffs, a long muzzle with a black nose, smiling closed eyes and red
  // festival marks.
  const hz = 0.02;
  [
    [1.08, 0.9, 2.3],
    [1.28, 0.98, 2.58],
    [1.22, 0.94, 2.86],
    [0.96, 0.76, 3.12],
  ].forEach(([w, d, y], j, all) => {
    k.deco(w, j === 3 ? 0.14 : H + 0.003, d, lit, 0, y, hz, glow);
    if (j)
      k.deco(Math.max(w, all[j - 1][0]) + 0.03, 0.035, Math.max(d, all[j - 1][1]) + 0.03, ribs, 0, y - 0.017, hz, glow);
  });
  for (const s of both) k.deco(0.36, 0.36, 0.62, white, s * 0.66, 2.38, hz + 0.08, { glow: true, rz: Q });
  k.deco(0.58, 0.3, 0.36, lit, 0, 2.36, 0.63, glow);
  k.deco(0.36, 0.22, 0.22, lit, 0, 2.4, 0.9, glow);
  k.deco(0.5, 0.1, 0.38, white, 0, 2.33, 0.66, glow);
  k.deco(0.32, 0.08, 0.22, white, 0, 2.38, 0.91, glow);
  k.deco(0.17, 0.11, 0.08, soot, 0, 2.53, 1.0);
  for (const s of both) {
    for (const t of both) k.deco(0.17, 0.045, 0.03, soot, s * 0.27 + t * 0.055, 2.94, hz + 0.48, { rz: -t * 0.6 });
    k.deco(0.22, 0.05, 0.03, verm, s * 0.3, 3.06, hz + 0.48, { rz: s * 0.4 });
    k.deco(0.2, 0.045, 0.03, verm, s * 0.46, 2.68, hz + 0.5, { rz: -s * 0.25 });
    // Triangular ears, leaning out, each with a pale inside and a black tip.
    const a = s * 0.22;
    const dir = [Math.sin(a), Math.cos(a)];
    const ex = s * 0.39;
    const ey = 3.41;
    const ez = hz - 0.1;
    const r = 0.58 * Math.SQRT1_2;
    k.deco(0.58, 0.58, 0.14, lit, ex, ey - 0.29, ez, { glow: true, rz: Q - a });
    k.deco(0.34, 0.34, 0.04, blush, ex + dir[0] * 0.04, ey + dir[1] * 0.04 - 0.17, ez + 0.08, {
      glow: true,
      rz: Q - a,
    });
    const tx = ex + dir[0] * (r - 0.12);
    const ty = ey + dir[1] * (r - 0.12);
    k.deco(0.17, 0.17, 0.16, soot, tx, ty - 0.085, ez, { rz: Q - a });
  }
  k.deco(0.13, 0.13, 0.03, gold, 0, 3.0, hz + 0.49, { rz: Q });
  // A red cord at the neck, hung with the stamped bell, and tied behind in a bow whose ends lift in the breeze.
  k.deco(1.17, 0.14, 1.12, verm, 0, 2.16, -0.055);
  k.deco(0.06, 0.14, 0.05, verm, 0, 2.05, 0.48);
  emblem(0, 1.98, 0.5, 0.17);
  for (const s of both) {
    k.deco(0.2, 0.2, 0.06, verm, s * 0.15, 2.14, -0.58, { rz: Q });
    link(k, [s * 0.08, 2.2, -0.6], [s * 0.18, 1.5, -0.92], 0.08, 0.02, verm, { breeze: 0.4 });
  }
  k.deco(0.09, 0.09, 0.08, gold, 0, 2.2, -0.6);
  // A full brush tail curling up behind its left side, white at the tip.
  const tail: P3[] = [
    [0.35, 0.75, -0.85],
    [0.85, 0.95, -1.08],
    [1.1, 1.45, -1.1],
    [1.1, 2.05, -0.95],
    [0.95, 2.55, -0.82],
    [0.72, 2.85, -0.74],
  ];
  const tw = [0.5, 0.64, 0.68, 0.6, 0.46];
  for (let i = 0; i < 5; i++) {
    link(k, tail[i], tail[i + 1], tw[i], tw[i], i === 4 ? white : lit, glow);
    if (i)
      link(
        k,
        at(tail[i], tail[i - 1], 0.08),
        at(tail[i], tail[i + 1], 0.08),
        tw[i] + 0.05,
        tw[i] + 0.05,
        i === 4 ? '#f4e6cf' : ribs,
        glow,
      );
  }
  k.deco(0.26, 0.26, 0.26, white, 0.72, 2.72, -0.74, glow);
  // Paws up to play, from the shoulders.
  const paw = (p: P3, from: P3) => {
    link(k, from, p, 0.24, 0.24, lit, glow);
    k.deco(0.2, 0.18, 0.2, white, p[0], p[1] - 0.09, p[2], glow);
  };
  if (!flute) {
    // A festival drum on posts in front, one stick raised and the other on the skin, with tassels swinging from the
    // posts.
    const dz = 0.86;
    const dy = 1.2;
    disc(k, 'z', 0, dy, dz, 0.46, 0.46, lacquer, {}, 4);
    for (const z of [dz - 0.2, dz + 0.2]) disc(k, 'z', 0, dy, z, 0.475, 0.04, gold, {}, 3);
    disc(k, 'z', 0, dy, dz + 0.235, 0.42, 0.02, cream, {}, 4);
    emblem(0, dy, dz + 0.25, 0.17);
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2 + Math.PI / 4;
      k.deco(0.05, 0.05, 0.03, gold, Math.cos(a) * 0.44, dy + Math.sin(a) * 0.44 - 0.025, dz + 0.24);
    }
    for (const s of both) {
      k.deco(0.1, 0.72, 0.12, lacquer, s * 0.53, 0.5, dz);
      k.deco(0.14, 0.06, 0.16, gold, s * 0.53, 1.22, dz);
      k.deco(0.03, 0.4, 0.03, tassel, s * 0.55, 0.82, dz + 0.1, { breeze: 0.3 });
      k.deco(0.1, 0.28, 0.1, tassel, s * 0.55, 0.55, dz + 0.1, { breeze: 0.55 });
    }
    const up: P3 = [-0.6, 2.05, 0.55];
    const down: P3 = [0.42, 1.55, 0.72];
    paw(up, [-0.6, 1.85, -0.05]);
    paw(down, [0.6, 1.85, -0.05]);
    link(k, up, [-0.98, 2.6, 0.72], 0.06, 0.06, bamboo);
    link(k, down, [0.12, 1.3, 1.12], 0.06, 0.06, bamboo);
    k.deco(0.09, 0.09, 0.09, verm, -0.98, 2.56, 0.72);
    k.box(0.86, 0.84, 0.46, '#fff', 0, 0.78, dz, { off: true, hide: true });
  } else {
    // A long transverse flute to its right, bound in red, a tassel and a paper streamer swaying from its end, and two
    // gold notes drifting off.
    const a: P3 = [0.18, 2.44, 0.97];
    const b: P3 = [-1.3, 2.3, 0.72];
    link(k, at(a, b, 0.01), at(a, b, 0.99), 0.075, 0.075, lacquer);
    for (const t of [0.12, 0.42, 0.78]) link(k, at(a, b, t - 0.03), at(a, b, t + 0.03), 0.095, 0.095, verm);
    for (const t of [0, 1]) link(k, at(a, b, t - 0.02 * (t ? 1 : -1)), at(a, b, t), 0.1, 0.1, gold);
    for (const t of [0.52, 0.6, 0.68]) {
      const [x, y, z] = at(a, b, t);
      k.deco(0.035, 0.02, 0.035, gold, x, y + 0.035, z);
    }
    paw([...at(a, b, 0.25)].map((v, i) => (i === 1 ? v - 0.05 : v)) as P3, [0.6, 1.85, -0.05]);
    paw([...at(a, b, 0.62)].map((v, i) => (i === 1 ? v - 0.05 : v)) as P3, [-0.6, 1.85, -0.05]);
    k.deco(0.03, 0.45, 0.03, tassel, b[0] + 0.03, b[1] - 0.45, b[2], { breeze: 0.3 });
    k.deco(0.1, 0.26, 0.1, tassel, b[0] + 0.03, b[1] - 0.7, b[2], { breeze: 0.55 });
    k.deco(0.12, 0.08, 0.12, gold, b[0] + 0.03, b[1] - 0.48, b[2], { breeze: 0.4 });
    k.deco(0.12, 0.42, 0.01, white, b[0] + 0.12, b[1] - 0.46, b[2] + 0.04, { breeze: 0.6, rz: 0.15 });
    for (const [x, y, z] of [
      [-1.05, 2.75, 0.9],
      [-1.3, 3.1, 0.8],
    ] as P3[]) {
      k.deco(0.11, 0.08, 0.03, gold, x, y, z, { glow: true, breeze: 0.5, rz: 0.3 });
      k.deco(0.025, 0.26, 0.03, gold, x + 0.045, y + 0.04, z, { glow: true, breeze: 0.5 });
    }
  }
  // Its glow pools on the float bed and the ground in front.
  k.lamps.push({ x: 0, y: 1.9, z: 0.8, i: 7, night: true });
  // Opaque cores keep the paper continuous where the collision boxes meet the tapered neck.
  k.box(1.36, 1.66, 1.22, lit, 0, 0.5, cz, { off: true, glow: true });
  k.box(1.06, 0.86, 0.84, lit, 0, 2.16, hz, { off: true, glow: true });
});
