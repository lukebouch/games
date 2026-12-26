// What each plant looks like, out of boxes: unripe, ripe, and once somebody has had it. Each stands at the middle of
// the bottom of its frame, facing back out of it, which is z. Only drawn, so nothing here has any say in play.
import type { Rig } from '../../../kit/three/rig.ts';
import { TAU, ball, drum, hash } from '../toys/craft.ts';
import { PLANTS, type Id } from './plants.ts';

export const GREEN = 0;
export const RIPE = 1;
export const PICKED = 2;
/** What spores look like. */
export const SPORES = '#a37a3a';
export type State = typeof GREEN | typeof RIPE | typeof PICKED;
/**
 * How one is to be drawn. `n` is a number of its own to grow by, `far` leaves out what can't be seen from there, `when`
 * is the season, 0 for spring, and `shine` is called with what lights the boxes after it: itself, or the day.
 */
export type Look = {
  n: number;
  state: State;
  far: boolean;
  when: number;
  /** Snow lies on it. */ white: boolean;
  shine(on: boolean): void;
};
type Draw = (r: Rig, f: () => number, l: Look) => void;

const some = (f: () => number, from: number, to: number) => from + f() * (to - from);
const of = <T>(f: () => number, l: readonly T[]) => l[Math.floor(f() * l.length) % l.length];
/**
 * A leaf that goes out from where the frame is and bends over, `l` long and `w` wide, along z. `up` is how steeply it
 * sets off, and `bend` how far it falls over.
 */
function leaf(r: Rig, l: number, w: number, c: string, tip: string, up: number, bend: number) {
  r.push()
    .rx(-up)
    .box(w, 0.025, l * 0.5, c, 0, 0, l * 0.25)
    .move(0, 0, l * 0.47)
    .rx(bend)
    .box(w * 0.78, 0.024, l * 0.34, c, 0, 0, l * 0.16)
    .move(0, 0, l * 0.31)
    .rx(bend)
    .box(w * 0.44, 0.023, l * 0.24, tip, 0, 0, l * 0.1)
    .pop();
}
/** Leaves all round, from one height. */
function rosette(
  r: Rig,
  f: () => number,
  n: number,
  l: number,
  w: number,
  cs: readonly string[],
  tip: string,
  up: number,
  bend: number,
  y = 0.03,
) {
  const turn = f() * TAU;
  for (let i = 0; i < n; i++) {
    r.push()
      .move(0, y, 0)
      .ry(turn + (i * TAU) / n + some(f, -0.2, 0.2))
      .move(0, 0, 0.03);
    leaf(r, l * some(f, 0.8, 1.15), w, of(f, cs), tip, up + some(f, -0.15, 0.15), bend);
    r.pop();
  }
}
const cap = (r: Rig, l: Look, w: number, x: number, y: number, z: number) => {
  if (l.white) r.box(w, w * 0.28, w * 0.9, '#fbfdff', x, y, z);
};

// ---- One each
/** A low, dark bush hung with chillies like coals, each curled up at the end like a tail, yellow at the tip. */
const pepper: Draw = (r, f, l) => {
  const leaves = ['#2f7a3a', '#3f8f42', '#276b35'];
  const ripe = l.state === RIPE;
  r.up(0.07, 0.42, 0.07, '#5d7a3a');
  const n = l.far ? 4 : 5;
  const turn = f() * TAU;
  for (let i = 0; i < n; i++) {
    const a = turn + (i * TAU) / n;
    const high = 0.4 + 0.12 * (i % 2);
    r.push()
      .move(0, high * 0.7, 0)
      .ry(a)
      .limb(0, 0, 0, 0, high * 0.55, 0.3, 0.05, '#5d7a3a');
    r.push().move(0, high * 0.55, 0.28);
    leaf(r, 0.36, 0.2, leaves[i % 3], '#57a84c', 0.5, 0.5);
    r.ry(1.1);
    leaf(r, 0.28, 0.17, leaves[(i + 1) % 3], '#57a84c', 0.7, 0.45);
    if (!l.far) {
      r.ry(-2.2);
      leaf(r, 0.28, 0.17, leaves[(i + 2) % 3], '#57a84c', 0.8, 0.45);
    }
    r.pop();
    if (l.state !== PICKED) {
      const k = ripe ? some(f, 1, 1.3) : 0.72;
      r.push()
        .move(0, high * 0.52, 0.34)
        .ry(some(f, -0.4, 0.4))
        .scale(k)
        .box(0.13, 0.05, 0.13, '#3f8f42', 0, 0.01, 0)
        .box(0.035, 0.08, 0.035, '#5d9a48', 0, 0.06, 0);
      l.shine(ripe);
      r.box(0.13, 0.13, 0.13, ripe ? '#d8261c' : '#5fae46', 0, -0.07, 0)
        .move(0, -0.13, 0)
        .rx(-0.35)
        .box(0.11, 0.13, 0.11, ripe ? '#f03a1e' : '#74bf50', 0, -0.05, 0)
        .move(0, -0.11, 0)
        .rx(-0.55)
        .box(0.08, 0.12, 0.08, ripe ? '#ff7a22' : '#8fce5c', 0, -0.045, 0)
        .move(0, -0.1, 0)
        .rx(-0.7)
        .box(0.05, 0.1, 0.05, ripe ? '#ffd23c' : '#a9dc6c', 0, -0.035, 0);
      l.shine(false);
      r.pop();
    }
    r.pop();
  }
  r.push().move(0, 0.52, 0);
  rosette(r, f, l.far ? 4 : 6, 0.3, 0.17, leaves, '#6cc05a', 0.9, 0.4, 0);
  r.pop();
};
/**
 * One big cap like a lampshade on a pale stalk, with little ones round its foot. The light is in its gills, and runs
 * down the stalk.
 */
const lantern: Draw = (r, f, l) => {
  const one = (k: number, open: boolean, lit: boolean) => {
    r.push().scale(k);
    l.shine(lit);
    r.up(0.1, 0.5, 0.1, lit ? '#a7f5df' : '#8fb0a8').up(0.14, 0.09, 0.14, lit ? '#7fe8cc' : '#7d9c96');
    if (open) {
      drum(r, 0.26, 0.05, lit ? '#d6fff2' : '#90aaa4', 0.46);
      l.shine(false);
      drum(r, 0.33, 0.1, '#1d8f8a', 0.5);
      drum(r, 0.27, 0.09, '#24a59c', 0.6);
      drum(r, 0.17, 0.08, '#3cbcae', 0.69);
      l.shine(lit);
      if (!l.far) {
        for (let i = 0; i < 7; i++) {
          const a = i * 0.9 + 0.3;
          const d = 0.31 - (i % 3) * 0.075;
          r.box(
            0.075,
            0.035,
            0.075,
            lit ? '#c8fff0' : '#6fb5ab',
            Math.cos(a) * d,
            0.6 + (i % 3) * 0.093,
            Math.sin(a) * d,
          );
        }
      }
    } else {
      l.shine(false);
      drum(r, 0.15, 0.12, '#1d8f8a', 0.42);
      drum(r, 0.1, 0.07, '#3cbcae', 0.54);
    }
    l.shine(false);
    r.pop();
  };
  const ripe = l.state === RIPE;
  if (l.state !== PICKED) {
    r.push()
      .rz(some(f, -0.1, 0.1))
      .rx(some(f, -0.1, 0.1));
    one(ripe ? 1 : 0.62, ripe, ripe);
    r.pop();
  } else {
    r.up(0.1, 0.09, 0.1, '#8fb0a8');
  }
  for (let i = 0; i < 3; i++) {
    const a = f() * TAU;
    const d = some(f, 0.2, 0.34);
    r.push()
      .move(Math.cos(a) * d, 0, Math.sin(a) * d)
      .rz(Math.cos(a) * -0.2)
      .rx(Math.sin(a) * 0.2);
    one(some(f, 0.22, 0.42), i < 2, ripe || (l.state === GREEN && i === 0));
    r.pop();
  }
  if (!l.far) {
    for (let i = 0; i < 4; i++)
      r.up(
        some(f, 0.1, 0.2),
        0.04,
        some(f, 0.1, 0.2),
        of(f, ['#4d6a4a', '#5c7a50']),
        some(f, -0.4, 0.4),
        0,
        some(f, -0.4, 0.4),
      );
  }
};
/** A stalk as high as a chest with a ball of down on it as big as a head, every seed on its own little parasol. */
const clock: Draw = (r, f, l) => {
  rosette(r, f, l.far ? 5 : 8, 0.42, 0.11, ['#4f9a3a', '#5fae44', '#468c36'], '#7cc255', 0.35, 0.28);
  const lean = some(f, -0.08, 0.08);
  const high = l.state === GREEN ? some(f, 0.45, 0.6) : some(f, 0.74, 0.92);
  r.push()
    .rz(lean)
    .rx(-lean)
    .up(0.045, high * 0.6, 0.045, '#8bbf58')
    .up(0.04, high * 0.42, 0.04, '#a9cf74', 0, high * 0.58, 0)
    .move(0, high, 0);
  if (l.state === GREEN) {
    for (let i = 0; i < 3; i++) r.ry(0.52).box(0.24, 0.07, 0.24, i ? '#ffc928' : '#ffb51c', 0, i * 0.03, 0);
    r.box(0.12, 0.08, 0.12, '#ffdf5c', 0, 0.09, 0).box(0.13, 0.05, 0.13, '#5fae44', 0, -0.05, 0);
  } else if (l.state === PICKED) {
    r.box(0.08, 0.07, 0.08, '#d9cfa8').box(0.13, 0.025, 0.13, '#7fae58', 0, -0.05, 0);
  } else {
    const R = 0.23;
    r.move(0, 0.12, 0).box(0.09, 0.09, 0.09, '#b9a878').box(0.13, 0.03, 0.13, '#7fae58', 0, -0.07, 0);
    if (l.far) {
      ball(r, R * 0.86, '#f7f9f2');
      r.ry(0.78).rx(0.6);
      ball(r, R * 0.86, '#e9eee2');
    } else {
      for (let i = 0; i < 30; i++) {
        // Round the ball like the seeds of a sunflower.
        const y = 1 - (i + 0.5) / 15;
        const a = i * 2.39996;
        r.push()
          .ry(-a)
          .rx(Math.acos(y))
          .box(0.013, R * 0.8, 0.013, '#e4e2cf', 0, R * 0.5, 0)
          .move(0, R * some(f, 0.92, 1.06), 0)
          .ry(a)
          .box(0.105, 0.012, 0.03, '#ffffff')
          .box(0.03, 0.012, 0.105, '#ffffff')
          .box(0.055, 0.02, 0.055, '#f4f7ee', 0, -0.008, 0)
          .pop();
      }
    }
  }
  r.pop();
};
/** Broad leaves in a clump and a ball of white stars over them. */
const garlic: Draw = (r, f, l) => {
  rosette(r, f, l.far ? 5 : 7, 0.55, 0.15, ['#3f9140', '#4fa548', '#358038'], '#69bd58', 1, 0.42);
  if (l.state === PICKED) {
    for (let i = 0; i < 2; i++) r.up(0.03, 0.14, 0.03, '#9ccf78', 0.05 * i, 0, 0.04);
    return;
  }
  const heads = l.state === RIPE ? 3 : 2;
  for (let i = 0; i < heads; i++) {
    const a = i * 2.2 + f();
    const high = some(f, 0.4, 0.56);
    r.push()
      .move(Math.cos(a) * 0.07, 0, Math.sin(a) * 0.07)
      .rz(-Math.cos(a) * 0.2)
      .rx(Math.sin(a) * 0.2)
      .up(0.032, high, 0.032, '#9ccf78')
      .move(0, high, 0);
    if (l.state === GREEN) {
      r.box(0.07, 0.13, 0.07, '#d7ecb8', 0, 0.05, 0).box(0.03, 0.05, 0.03, '#b4d98a', 0, 0.13, 0);
      r.pop();
      continue;
    }
    if (l.far) {
      ball(r, 0.13, '#fdfff8', 0, 0.05, 0);
    } else {
      for (let j = 0; j < 9; j++) {
        const y = 0.95 - j * 0.16;
        const q = Math.sqrt(Math.max(0, 1 - y * y));
        const b = j * 2.4;
        r.push()
          .move(Math.cos(b) * q * 0.13, 0.04 + y * 0.11, Math.sin(b) * q * 0.13)
          .ry(-b)
          .rz(-0.9 * q);
        r.box(0.12, 0.02, 0.035, '#ffffff')
          .ry(1.05)
          .box(0.12, 0.02, 0.035, '#ffffff')
          .ry(1.05)
          .box(0.12, 0.02, 0.035, '#f3f8ec')
          .box(0.03, 0.035, 0.03, '#d9e86a', 0, 0.01, 0)
          .pop();
      }
    }
    r.pop();
  }
};
/** Out of a hole in a trunk hang three combs, running with honey. Its frame is against the bark, facing out of it. */
const honey: Draw = (r, f, l) => {
  r.push().move(0, 1.5, 0);
  // The hollow, with a lip of bark round it.
  r.box(0.56, 0.62, 0.05, '#2a1c14', 0, 0.08, 0.005);
  for (const s of [-1, 1])
    r.box(0.11, 0.74, 0.13, '#6b4a30', s * 0.31, 0.08, 0.03).box(0.08, 0.5, 0.17, '#7d5838', s * 0.31, 0.12, 0.03);
  r.box(0.66, 0.12, 0.15, '#6b4a30', 0, 0.44, 0.03)
    .box(0.5, 0.09, 0.19, '#7d5838', 0, 0.47, 0.03)
    .box(0.6, 0.1, 0.12, '#5d3f29', 0, -0.27, 0.03);
  const full = l.state === RIPE;
  const wax = ['#f2b23a', '#ffc64a', '#e89f2c'];
  for (let i = -1; i <= 1; i++) {
    const long = (i ? 0.42 : 0.62) * (full ? 1 : 0.3);
    const z = 0.08 + (i ? 0 : 0.08);
    r.push()
      .move(i * 0.19, 0.34, z)
      .rz(i * 0.05);
    for (let j = 0, n = full ? 4 : 1; j < n; j++)
      r.box(0.17 - j * 0.028, long / n + 0.01, 0.13 - j * 0.016, wax[(i + j + 4) % 3], 0, (-long * (j + 0.5)) / n, 0);
    if (full && !l.far) {
      for (let j = 0; j < 7; j++)
        r.box(
          0.036,
          0.036,
          0.02,
          j % 3 ? '#c77a1c' : '#a85f14',
          ((j % 2) - 0.5) * 0.085,
          -0.05 - j * long * 0.12,
          0.062 - j * 0.004,
        );
    }
    l.shine(full);
    r.box(0.045, full ? 0.13 : 0.05, 0.045, '#ffdc6a', 0, -long - 0.03, 0);
    l.shine(false);
    r.pop();
  }
  // It has run down the bark.
  for (let i = 0; i < 4; i++) {
    const h = some(f, 0.12, 0.5);
    r.box(0.05, h, 0.04, i % 2 ? '#f0a92e' : '#ffc64a', -0.21 + i * 0.14, -0.3 - h / 2, 0.075);
  }
  r.pop();
};
/** Ribbons of weed up off the bed of the sea, with bunches of round fruit like lamps at a party. */
const grape: Draw = (r, f, l) => {
  r.up(0.26, 0.08, 0.22, '#5c5a4a').up(0.16, 0.13, 0.16, '#6d6a55');
  const n = l.far ? 3 : 4;
  const c = l.state === GREEN ? ['#6fae5a', '#87c26c'] : ['#7a4fd0', '#9468ea', '#6a3fbd'];
  for (let i = 0; i < n; i++) {
    const a = (i * TAU) / n + f();
    const high = some(f, 0.85, 1.45);
    const segs = l.far ? 3 : 5;
    r.push().ry(a).move(0, 0.08, 0.05).rx(0.16);
    for (let j = 0; j < segs; j++) {
      const h = high / segs;
      r.up(0.05, h * 1.05, 0.04, j % 2 ? '#4f8a4a' : '#5c9a52').box(
        0.24 - j * 0.02,
        h * 0.62,
        0.022,
        j % 2 ? '#79b04e' : '#69a146',
        (j % 2 ? 1 : -1) * 0.13,
        h * 0.55,
        0,
      );
      if (l.state !== PICKED && j > 0) {
        const k = l.state === RIPE ? 0.088 : 0.045;
        l.shine(l.state === RIPE && j % 2 === 0);
        for (let m = 0; m < (l.far ? 2 : 3); m++) {
          const x = (j % 2 ? -1 : 1) * (0.06 + 0.075 * (m % 2));
          const y = h * 0.2 + m * 0.085;
          const z = 0.05 * (m - 1);
          r.push().move(x, y, z).ry(m).rz(0.5);
          if (l.far) {
            r.box(k * 1.7, k * 1.7, k * 1.7, of(f, c));
          } else {
            const q = of(f, c);
            r.box(k * 1.9, k * 1.35, k * 1.35, q)
              .box(k * 1.35, k * 1.9, k * 1.35, q)
              .box(k * 1.35, k * 1.35, k * 1.9, q)
              .box(k * 0.5, k * 0.5, k * 0.3, '#e8dcff', -k * 0.4, k * 0.7, k * 0.6);
          }
          r.pop();
        }
        l.shine(false);
      }
      r.move(0, h, 0)
        .rx(some(f, -0.16, 0.12))
        .rz(some(f, -0.12, 0.12));
    }
    r.up(0.13, 0.2, 0.022, '#93c65c').pop();
  }
};
/**
 * As big as a football and as round as boxes get, on nothing at all, creased and freckled, with a hole on top once it
 * is full.
 */
const puffball: Draw = (r, f, l) => {
  if (l.state === PICKED) {
    // A torn skin.
    for (let i = 0; i < 6; i++)
      r.push()
        .ry((i * TAU) / 6 + 0.2)
        .move(0, 0.05, 0.16)
        .rx(0.7)
        .box(0.17, 0.02, 0.18, i % 2 ? '#8d7350' : '#a08660')
        .pop();
    r.up(0.2, 0.05, 0.2, '#6b5538');
    return;
  }
  const ripe = l.state === RIPE;
  const k = ripe ? some(f, 0.92, 1.12) : some(f, 0.4, 0.55);
  const c = ripe ? '#efe4cb' : '#fbf7ec';
  const d = ripe ? '#e0d0ae' : '#efe8d8';
  r.push()
    .scale(k)
    .ry(f() * TAU);
  drum(r, 0.2, 0.1, d);
  drum(r, 0.3, 0.12, c, 0.08);
  drum(r, 0.34, 0.18, c, 0.18);
  drum(r, 0.3, 0.1, c, 0.35);
  drum(r, 0.21, 0.08, ripe ? '#e6d6b2' : c, 0.44);
  if (ripe) {
    drum(r, 0.11, 0.05, '#c7ad7c', 0.51);
    r.box(0.11, 0.03, 0.11, '#5b452c', 0, 0.555, 0);
    if (!l.far) {
      for (let i = 0; i < 14; i++) {
        const a = i * 2.4;
        const j = i % 3;
        r.push()
          .ry(a)
          .move(0, 0.2 + j * 0.1, 0.33 - j * 0.03)
          .box(some(f, 0.05, 0.1), 0.045, 0.03, i % 2 ? '#c9b48a' : '#b89c6c')
          .pop();
      }
    }
  }
  r.pop();
  if (!l.far) {
    for (let i = 0; i < 4; i++) {
      const a = f() * TAU;
      r.push()
        .ry(a)
        .move(0, 0, 0.36 * k)
        .rx(0.3)
        .up(0.045, some(f, 0.1, 0.2), 0.03, '#6fae45')
        .pop();
    }
  }
};
/** A crooked grey stem, out of the dry ground, with fat striped pods on it that can't keep still. */
const bean: Draw = (r, f, l) => {
  const wood = '#8a7a5c';
  const turn = f() * TAU;
  r.push()
    .ry(turn)
    .up(0.09, 0.36, 0.09, wood)
    .move(0, 0.34, 0)
    .rz(0.3)
    .up(0.075, 0.34, 0.075, '#97876a')
    .move(0, 0.32, 0)
    .rz(-0.6)
    .up(0.06, 0.32, 0.06, wood)
    .move(0, 0.3, 0);
  for (let i = 0; i < (l.far ? 4 : 6); i++) {
    r.push().ry(i * 1.05);
    leaf(r, 0.24, 0.16, of(f, ['#8fae3e', '#a3bd4c', '#7d9c38']), '#c5d468', 0.5, 0.3);
    r.pop();
  }
  r.pop();
  for (let i = 0; i < 3; i++) {
    const a = turn + 0.6 + i * 2.1;
    const y = 0.36 + i * 0.2;
    r.push().move(0, y, 0).ry(a).limb(0, 0, 0, 0, 0.13, 0.22, 0.04, wood).push().move(0, 0.13, 0.22);
    leaf(r, 0.2, 0.15, '#9cb848', '#c5d468', 0.7, 0.4);
    r.pop();
    if (l.state !== PICKED) pod(r.move(0, 0.1, 0.24), l.state === RIPE, 0, l.far);
    r.pop();
  }
};
/** One pod, hanging from where the frame is, as far open as `gape`, from 0 to 1. */
export function pod(r: Rig, ripe: boolean, gape: number, far = false) {
  const k = ripe ? 1 : 0.62;
  const c = ripe ? '#d98a3a' : '#9cc255';
  const d = ripe ? '#a8552a' : '#7da543';
  r.push().scale(k).box(0.05, 0.06, 0.05, '#8a7a5c', 0, -0.02, 0);
  for (const s of [-1, 1]) {
    r.push()
      .move(0, -0.04, 0)
      .rz(s * gape * 0.5)
      .box(0.085, 0.13, 0.16, c, s * 0.045, -0.07, 0)
      .box(0.095, 0.17, 0.19, c, s * 0.05, -0.2, 0)
      .box(0.075, 0.11, 0.14, c, s * 0.04, -0.32, 0);
    if (!far) r.box(0.1, 0.035, 0.195, d, s * 0.052, -0.16, 0).box(0.1, 0.035, 0.195, d, s * 0.052, -0.245, 0);
    r.pop();
  }
  r.box(0.05, 0.06, 0.05, d, 0, -0.4, 0).pop();
}
/**
 * A brown bun, shining wet, over a yellow sponge, on a stout stalk with a ring round it, and slime running off its
 * brim.
 */
const jack: Draw = (r, f, l) => {
  const one = (k: number) => {
    r.push()
      .scale(k)
      .up(0.15, 0.3, 0.15, '#f0dfa4')
      .up(0.19, 0.1, 0.19, '#e2cc8a')
      .box(0.2, 0.04, 0.2, '#a9744c', 0, 0.2, 0);
    drum(r, 0.24, 0.06, '#f2cf4e', 0.27);
    drum(r, 0.29, 0.08, '#8a4a22', 0.32);
    drum(r, 0.25, 0.08, '#9c5628', 0.4);
    drum(r, 0.16, 0.06, '#ad6530', 0.48);
    // Where the light catches it.
    l.shine(true);
    r.box(0.16, 0.012, 0.07, '#f6dcb8', -0.05, 0.545, 0.05).box(0.09, 0.012, 0.05, '#f6dcb8', 0.14, 0.488, 0.08);
    l.shine(false);
    if (!l.far) {
      for (let i = 0; i < 5; i++) {
        const a = i * 1.26 + 0.4;
        const h = 0.05 + 0.05 * (i % 3);
        r.box(0.045, h, 0.045, i % 2 ? '#b8743a' : '#c98542', Math.cos(a) * 0.26, 0.33 - h / 2, Math.sin(a) * 0.26);
      }
    }
    r.pop();
  };
  if (l.state === PICKED) {
    r.up(0.15, 0.08, 0.15, '#e2cc8a');
  } else {
    r.push().rz(some(f, -0.12, 0.12));
    one(l.state === RIPE ? some(f, 0.92, 1.1) : 0.45);
    r.pop();
  }
  for (let i = 0; i < 2; i++) {
    const a = f() * TAU;
    r.push()
      .move(Math.cos(a) * 0.32, 0, Math.sin(a) * 0.32)
      .rz(-Math.cos(a) * 0.25)
      .rx(Math.sin(a) * 0.25);
    one(some(f, 0.3, 0.52));
    r.pop();
  }
  if (!l.far) {
    for (let i = 0; i < 4; i++)
      r.push()
        .move(some(f, -0.4, 0.4), 0.02, some(f, -0.4, 0.4))
        .ry(f() * 6)
        .box(0.24, 0.018, 0.03, of(f, ['#a3672f', '#8a5228', '#b97b3c']))
        .pop();
  }
};
/** Up through a heap of snow, blue leaves with a white edge and berries like cut ice. */
const ice: Draw = (r, f, l) => {
  drum(r, 0.34, 0.06, '#f4f9ff');
  r.up(0.36, 0.11, 0.3, '#ffffff', 0.03, 0, -0.03);
  for (let i = 0, n = l.far ? 4 : 5; i < n; i++) {
    r.push()
      .ry((i * TAU) / n + f())
      .move(0, 0.06, 0.04)
      .rx(0.42)
      .up(0.035, 0.36, 0.035, '#6f8fa8')
      .move(0, 0.2, 0);
    leaf(r, 0.24, 0.13, '#7fb3cf', '#eaf7ff', 0.2, 0.3);
    r.ry(2.2);
    leaf(r, 0.2, 0.12, '#92c4dc', '#eaf7ff', 0.3, 0.3);
    r.ry(-2.2).move(0, 0.17, 0);
    if (l.state !== PICKED) {
      const k = l.state === RIPE ? 0.105 : 0.055;
      const c = l.state === RIPE ? ['#5fc8f5', '#a5e6ff', '#3fa9e6'] : ['#dcecf5'];
      l.shine(l.state === RIPE);
      for (let j = 0; j < 3; j++) {
        r.push()
          .move((j - 1) * 0.095, j === 1 ? 0.07 : -0.01, 0.03 * j)
          .ry(0.78 + j)
          .rx(0.62)
          .box(k, k, k, c[j % c.length]);
        if (!l.far)
          r.rx(0.78)
            .box(k * 0.92, k * 0.92, k * 0.92, c[(j + 1) % c.length])
            .box(k * 0.3, k * 0.3, k * 1.05, '#ffffff', -k * 0.2, k * 0.2, 0);
        r.pop();
      }
      l.shine(false);
    }
    r.pop();
  }
};
/**
 * Round leaves flat on the water, a white flower with three petals, and a fat green fruit with two bumps on it that
 * could be looking at you.
 */
const frogbit: Draw = (r, f, l) => {
  for (let i = 0; i < (l.far ? 4 : 5); i++) {
    const a = i * 1.35 + f();
    const d = i ? some(f, 0.3, 0.46) : 0;
    const k = some(f, 0.17, 0.25);
    drum(r, k, 0.024, i % 2 ? '#58a842' : '#6cbb4c', 0.006 + i * 0.004, Math.cos(a) * d, Math.sin(a) * d);
    if (!l.far)
      r.push()
        .move(Math.cos(a) * d, 0.034 + i * 0.004, Math.sin(a) * d)
        .ry(-a)
        .box(k * 1.3, 0.008, 0.025, '#93d468', k * 0.2, 0, 0)
        .pop();
  }
  const flower = (x: number, z: number, high: number) => {
    r.push()
      .move(x, 0, z)
      .up(0.03, high, 0.03, '#7dbb54')
      .move(0, high, 0)
      .ry(f() * 6);
    for (let i = 0; i < 3; i++)
      r.push()
        .ry((i * TAU) / 3)
        .rx(-0.35)
        .box(0.14, 0.025, 0.15, '#ffffff', 0, 0.01, 0.09)
        .pop();
    r.box(0.07, 0.07, 0.07, '#ffcf3f', 0, 0.03, 0).pop();
  };
  flower(0.26, -0.2, 0.14);
  if (l.state === GREEN) flower(-0.14, 0.16, 0.2);
  if (l.state === RIPE) {
    // It sits up on the middle leaf.
    r.push()
      .move(0, 0.03, 0)
      .ry(some(f, -0.5, 0.5));
    drum(r, 0.15, 0.09, '#4f9a34');
    drum(r, 0.19, 0.12, '#6fc93f', 0.06);
    drum(r, 0.13, 0.05, '#86d84f', 0.17);
    for (const s of [-1, 1])
      r.box(0.1, 0.1, 0.1, '#86d84f', s * 0.09, 0.24, 0.05)
        .box(0.066, 0.066, 0.02, '#ffe14a', s * 0.09, 0.25, 0.103)
        .box(0.026, 0.06, 0.02, '#22301c', s * 0.09, 0.25, 0.108);
    if (!l.far)
      r.box(0.22, 0.018, 0.02, '#3c7a28', 0, 0.12, 0.178)
        .box(0.06, 0.06, 0.02, '#a6e86c', -0.11, 0.09, 0.16)
        .box(0.04, 0.04, 0.02, '#a6e86c', 0.1, 0.07, 0.165);
    r.pop();
  }
};
/**
 * Stalks that bend at the top like the necks of geese, each with a white tuft for a head and an orange bud for a bill,
 * out of a tangle of whorls.
 */
const goosegrass: Draw = (r, f, l) => {
  const cs = ['#7dae48', '#8fbf55', '#6c9c3e'];
  for (let i = 0; i < (l.far ? 5 : 8); i++) {
    const a = i * 2.4 + f();
    const h = some(f, 0.22, 0.42);
    r.push()
      .ry(a)
      .move(0, 0, 0.1)
      .rx(some(f, 0.3, 0.7))
      .up(0.03, h, 0.03, cs[i % 3]);
    if (!l.far) {
      for (const y of [0.45, 0.95])
        r.push()
          .move(0, h * y, 0)
          .box(0.2, 0.014, 0.04, cs[(i + 1) % 3])
          .ry(1.05)
          .box(0.2, 0.014, 0.04, cs[(i + 1) % 3])
          .ry(1.05)
          .box(0.2, 0.014, 0.04, cs[(i + 2) % 3])
          .pop();
    }
    r.pop();
  }
  const n = l.state === PICKED ? 0 : 3;
  const turn = f() * TAU;
  const ripe = l.state === RIPE;
  for (let i = 0; i < n; i++) {
    const high = some(f, 0.5, 0.74) - i * 0.06;
    const white = ripe ? '#fdfdf6' : '#b9d48a';
    r.push()
      .ry(turn + i * 2.1)
      .move(0, 0, 0.06)
      .rx(-0.22)
      .up(0.05, high * 0.55, 0.05, '#9cc860')
      .move(0, high * 0.53, 0)
      .rx(0.3)
      .up(0.05, high * 0.4, 0.05, ripe ? '#cfe0a4' : '#a6cf6a')
      .move(0, high * 0.38, 0)
      .rx(0.5)
      .up(0.052, 0.12, 0.052, white)
      .move(0, 0.12, 0)
      .rx(0.75);
    if (ripe) {
      r.box(0.115, 0.13, 0.13, white, 0, 0.04, 0)
        .box(0.09, 0.09, 0.17, white, 0, 0.05, 0)
        .box(0.062, 0.1, 0.05, '#ff9a2e', 0, 0.14, 0.01)
        .box(0.05, 0.05, 0.035, '#e87d1c', 0, 0.2, 0.01);
      if (!l.far) {
        for (const s of [-1, 1]) r.box(0.02, 0.028, 0.028, '#22262e', s * 0.06, 0.07, -0.035);
      }
    } else {
      r.box(0.07, 0.1, 0.07, white, 0, 0.03, 0);
    }
    r.pop();
  }
};
/**
 * Long canes that arch over and down, with thorns: pink flowers on them in spring, hips the colour of a post box from
 * then on, and not a leaf left by winter.
 */
const rosehip: Draw = (r, f, l) => {
  const bare = l.when === 3;
  const cs = l.when === 2 ? ['#c9892e', '#a8a03c', '#b8622c'] : ['#4f8f3e', '#5fa048', '#437f38'];
  const wood = bare ? '#7a5442' : '#6d6a3a';
  const n = l.far ? 6 : 8;
  for (let i = 0; i < n; i++) {
    const a = (i * TAU) / n + some(f, -0.25, 0.25);
    const high = some(f, 0.75, 1.15);
    const parts = 4;
    r.push().ry(a).move(0, 0, 0.06).rx(0.12);
    for (let j = 0; j < parts; j++) {
      const h = high * [0.42, 0.34, 0.3, 0.26][j];
      r.up(0.045 - j * 0.006, h * 1.06, 0.045 - j * 0.006, wood);
      if (!l.far) r.box(0.09, 0.02, 0.02, '#a87a5c', 0, h * 0.5, 0);
      if (!bare && (j > 0 || i % 2)) {
        for (const s of [-1, 1]) {
          r.push()
            .move(0, h * (0.4 + 0.3 * (s > 0 ? 1 : 0)), 0)
            .ry(s * 1.4);
          leaf(r, 0.2, 0.12, of(f, cs), of(f, cs), 0.3, 0.25);
          r.pop();
          if (l.far) break;
        }
      }
      r.move(0, h, 0);
      const out = j === parts - 1 || (j === 2 && i % 2 === 0);
      if (l.white && j === 1) r.box(0.12, 0.05, 0.13, '#fbfdff', 0, 0.02, 0.03);
      if (out && l.state === RIPE) {
        r.push();
        for (let m = 0; m < 2; m++) {
          r.push().move((m - 0.5) * 0.11, -0.07 - 0.04 * m, 0.03);
          hip(r, l.far);
          cap(r, l, 0.12, 0, 0.09, 0);
          r.pop();
        }
        r.pop();
      } else if (out && l.state === GREEN && l.when < 2) {
        r.push().move(0, 0.03, 0).rx(-0.6);
        rose(r, f, l.far);
        r.pop();
      } else if (out && l.state === GREEN) r.box(0.06, 0.08, 0.06, '#9aa84a', 0, -0.05, 0.02);
      r.rx(some(f, 0.42, 0.62));
    }
    r.pop();
  }
  if (l.when === 0 && !l.far) {
    for (let i = 0; i < 5; i++)
      r.push()
        .move(some(f, -0.6, 0.6), 0.02, some(f, -0.6, 0.6))
        .ry(f() * 6)
        .box(0.1, 0.014, 0.08, '#ffb7cf')
        .pop();
  }
};
const hip = (r: Rig, far: boolean) => {
  r.box(0.115, 0.12, 0.115, '#e8301f');
  if (!far)
    r.box(0.09, 0.16, 0.09, '#f2452c')
      .box(0.04, 0.04, 0.02, '#ffb09a', -0.03, 0.03, 0.055)
      .box(0.05, 0.05, 0.05, '#4d3a22', 0, -0.1, 0);
};
const rose = (r: Rig, f: () => number, far: boolean) => {
  const c = of(f, ['#ff9fc0', '#ffb7cf', '#ff8ab2']);
  if (far) {
    r.box(0.2, 0.05, 0.2, c);
    return;
  }
  for (let i = 0; i < 5; i++)
    r.push()
      .ry((i * TAU) / 5)
      .rx(-0.3)
      .box(0.11, 0.025, 0.12, c, 0, 0, 0.075)
      .pop();
  r.box(0.07, 0.05, 0.07, '#ffd84a', 0, 0.03, 0);
};
/**
 * Nothing about it is the right colour: a stem like a corkscrew, black leaves with a pink edge, and one berry at the
 * end of each that is no colour for long. One of them has a label, which nobody has filled in.
 */
const nameless: Draw = (r, f, l) => {
  r.push();
  for (let i = 0; i < 7; i++)
    r.push()
      .ry(i * 0.95)
      .box(0.1, 0.13, 0.1, i % 2 ? '#3d2a5c' : '#523a78', 0.055, 0.06 + i * 0.11, 0)
      .pop();
  r.move(0, 0.8, 0);
  for (let i = 0, n = l.far ? 4 : 5; i < n; i++) {
    r.push()
      .ry((i * TAU) / n)
      .push()
      .move(0, -0.24, 0.04);
    leaf(r, 0.34, 0.15, i % 2 ? '#241a38' : '#30224a', '#ff5fa2', 0.3, -0.3);
    r.pop();
    if (l.state !== PICKED) {
      const ripe = l.state === RIPE;
      r.limb(0, 0, 0, 0, 0.1, 0.24, 0.028, '#6a4a94').move(0, 0.1, 0.25).box(0.09, 0.03, 0.09, '#ff5fa2', 0, 0.07, 0);
      l.shine(ripe);
      ball(r, ripe ? 0.085 : 0.045, ripe ? BERRY[(i + l.n) % BERRY.length] : '#6b5a80');
      if (!l.far && ripe) r.box(0.03, 0.03, 0.02, '#ffffff', -0.03, 0.035, 0.085);
      l.shine(false);
    }
    r.pop();
  }
  r.pop();
  cap(r, l, 0.2, 0, 0.84, 0);
  if (l.n % 16 === 0) {
    r.push()
      .move(0.42, 0, 0.36)
      .ry(0.3)
      .rz(-0.08)
      .up(0.045, 0.42, 0.035, '#b98352')
      .move(0, 0.44, 0.02)
      .rx(-0.18)
      .box(0.34, 0.22, 0.03, '#f7efdc')
      .box(0.36, 0.03, 0.034, '#c9a468', 0, 0.115, 0);
    // A question mark, crossed out.
    r.box(0.09, 0.022, 0.01, '#4a4038', 0, 0.065, 0.018)
      .box(0.022, 0.045, 0.01, '#4a4038', 0.045, 0.035, 0.018)
      .box(0.05, 0.022, 0.01, '#4a4038', 0.015, 0.008, 0.018)
      .box(0.022, 0.035, 0.01, '#4a4038', 0, -0.02, 0.018)
      .box(0.024, 0.024, 0.01, '#4a4038', 0, -0.066, 0.018)
      .push()
      .rz(0.5)
      .box(0.25, 0.018, 0.01, '#d8432e', 0, 0, 0.022)
      .pop()
      .pop();
  }
};
export const BERRY = ['#ffd23c', '#3fe0b0', '#ff7ac0', '#6fb7ff', '#c8f04a'] as const;

const DRAWS: Record<Id, Draw> = {
  pepper,
  lantern,
  clock,
  garlic,
  honey,
  grape,
  puffball,
  bean,
  jack,
  ice,
  frogbit,
  goosegrass,
  rosehip,
  nameless,
};
/**
 * How much bigger than life each is drawn, so that a patch shows from thirty metres and one of them is worth walking
 * over to.
 */
const BIG: Partial<Record<Id, number>> = {
  pepper: 1.12,
  clock: 1.08,
  garlic: 1.15,
  jack: 1.15,
  ice: 1.2,
  frogbit: 1.2,
  goosegrass: 1.15,
};
/** One of plants.ts PLANTS. */
export function plant(r: Rig, kind: number, l: Look) {
  const id = PLANTS[kind].id;
  let k = 0;
  const f = () => hash(l.n * 7 + 3, ++k);
  r.push().scale((BIG[id] ?? 1) * (id === 'honey' || id === 'nameless' ? 1 : some(f, 0.88, 1.1)));
  DRAWS[id](r, f, l);
  r.pop();
}
