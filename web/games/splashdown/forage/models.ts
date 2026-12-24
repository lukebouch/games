// What each plant looks like, out of a few round shapes each, as if cut from paper: unripe, ripe, and once somebody has had it. Each stands at the middle of the bottom of its frame, facing back out of it, which is z. Only drawn, so nothing here has any say in play.
import type { Rig } from '../../../kit/three/rig.ts';
import { TAU, drum, hash } from '../toys/craft.ts';
import { PLANTS, type Id } from './plants.ts';

export const GREEN = 0, RIPE = 1, PICKED = 2;
/** What spores look like. */
export const SPORES = '#a37a3a';
export type State = typeof GREEN | typeof RIPE | typeof PICKED;
/** How one is to be drawn. `n` is a number of its own to grow by, `far` leaves out what can't be seen from there, `when` is the season, 0 for spring, and `shine` is called with what lights the boxes after it: itself, or the day. */
export type Look = { n: number; state: State; far: boolean; when: number; /** Snow lies on it. */ white: boolean; shine(on: boolean): void };
type Draw = (r: Rig, f: () => number, l: Look) => void;

const some = (f: () => number, from: number, to: number) => from + f() * (to - from);
const of = <T>(f: () => number, l: readonly T[]) => l[Math.floor(f() * l.length) % l.length];
/** A leaf that goes out from where the frame is and bends over, `l` long and `w` wide, along z. `up` is how steeply it sets off, and `bend` how far it falls over. */
function leaf(r: Rig, l: number, w: number, c: string, tip: string, up: number, bend: number) {
  r.push().rx(-up).ball(w, 0.036, l * 0.66, c, 0, 0, l * 0.32).move(0, 0, l * 0.5).rx(bend * 1.4).ball(w * 0.82, 0.032, l * 0.6, tip === c ? c : tip, 0, 0, l * 0.2).pop();
}
/** Leaves all round, from one height. */
function rosette(r: Rig, f: () => number, n: number, l: number, w: number, cs: readonly string[], tip: string, up: number, bend: number, y = 0.03) {
  const turn = f() * TAU;
  for (let i = 0; i < n; i++) { r.push().move(0, y, 0).ry(turn + i * TAU / n + some(f, -0.2, 0.2)).move(0, 0, 0.03); leaf(r, l * some(f, 0.8, 1.15), w, of(f, cs), tip, up + some(f, -0.15, 0.15), bend); r.pop(); }
}
const cap = (r: Rig, l: Look, w: number, x: number, y: number, z: number) => { if (l.white) r.dome(w, w * 0.36, w * 0.95, '#fbfdff', x, y - w * 0.14, z); };
/** A stalk from the frame straight up. */
const stalk = (r: Rig, thick: number, high: number, c: string, x = 0, y = 0, z = 0, taper = 0.8) => r.can(thick, high, thick, c, x, y + high / 2, z, taper, 0.3);
/** A mushroom's cap, by the middle of its underside. */
const hood = (r: Rig, wide: number, high: number, c: string, under: string, y: number) => r.can(wide * 0.94, 0.03, wide * 0.94, under, 0, y, 0).dome(wide, high, wide, c, 0, y, 0);

// ---- One each
/** A low, dark bush hung with chillies like coals, each curled up at the end like a tail, yellow at the tip. */
const pepper: Draw = (r, f, l) => {
  const leaves = ['#2f7a3a', '#3f8f42', '#276b35'], ripe = l.state === RIPE;
  stalk(r, 0.08, 0.44, '#5d7a3a');
  const n = l.far ? 4 : 5, turn = f() * TAU;
  for (let i = 0; i < n; i++) {
    const a = turn + i * TAU / n, high = 0.4 + 0.12 * (i % 2);
    r.push().move(0, high * 0.7, 0).ry(a).limb(0, 0, 0, 0, high * 0.55, 0.3, 0.05, '#5d7a3a');
    r.push().move(0, high * 0.55, 0.28); leaf(r, 0.4, 0.24, leaves[i % 3], leaves[i % 3], 0.5, 0.5); if (!l.far) { r.ry(1.3); leaf(r, 0.32, 0.2, leaves[(i + 1) % 3], '#57a84c', 0.7, 0.45); r.ry(-2.6); leaf(r, 0.32, 0.2, leaves[(i + 2) % 3], leaves[(i + 2) % 3], 0.8, 0.45); } r.pop();
    if (l.state !== PICKED) {
      const k = ripe ? some(f, 1.05, 1.3) : 0.72;
      r.push().move(0, high * 0.52, 0.34).ry(some(f, -0.4, 0.4)).scale(k).dome(0.15, 0.07, 0.15, '#3f8f42', 0, -0.02, 0).can(0.035, 0.1, 0.035, '#5d9a48', 0, 0.07, 0);
      l.shine(ripe);
      // Fat at the top, and curled up at the end.
      r.bone(0, -0.06, 0, 0, -0.21, -0.03, 0.145, 0.115, ripe ? '#d8261c' : '#5fae46').bone(0, -0.21, -0.03, 0, -0.33, 0.02, 0.115, 0.07, ripe ? '#f03a1e' : '#74bf50').bone(0, -0.33, 0.02, 0, -0.39, 0.1, 0.07, 0.03, ripe ? '#ffd23c' : '#a9dc6c');
      l.shine(false); r.pop();
    }
    r.pop();
  }
  r.push().move(0, 0.52, 0); rosette(r, f, l.far ? 4 : 5, 0.34, 0.21, leaves, '#57a84c', 0.9, 0.4, 0); r.pop();
};
/** One big cap like a lampshade on a pale stalk, with little ones round its foot. The light is in its gills, and runs down the stalk. */
const lantern: Draw = (r, f, l) => {
  const one = (k: number, open: boolean, lit: boolean, small = false) => {
    r.push().scale(k);
    l.shine(lit); stalk(r, 0.14, 0.5, lit ? '#a7f5df' : '#8fb0a8', 0, 0, 0, 0.7);
    if (open) {
      r.can(0.62, 0.045, 0.62, lit ? '#d6fff2' : '#90aaa4', 0, 0.49, 0);
      l.shine(false); r.dome(0.76, 0.3, 0.76, '#24a59c', 0, 0.505, 0).ring(0.78, 0.055, 0.78, '#1d8f8a', 0, 0.52, 0);
      // Big round spots, sunk into the cap.
      l.shine(lit); if (!l.far && !small) for (let i = 0; i < 6; i++) { const a = i * TAU / 5 + 0.3, up = i === 5 ? 1.45 : 0.62 + 0.2 * (i % 2), q = 0.105 - (i % 2) * 0.025; r.push().move(0, 0.505, 0).ry(a).rx(-up).ball(q, q, 0.03, lit ? '#c8fff0' : '#6fb5ab', 0, 0, 1 / Math.hypot(Math.cos(up) / 0.38, Math.sin(up) / 0.3)).pop(); }
    } else { l.shine(false); r.dome(0.36, 0.26, 0.36, '#1d8f8a', 0, 0.42, 0); }
    l.shine(false); r.pop();
  };
  const ripe = l.state === RIPE;
  if (l.state !== PICKED) { r.push().rz(some(f, -0.1, 0.1)).rx(some(f, -0.1, 0.1)); one(ripe ? 1 : 0.62, ripe, ripe); r.pop(); } else stalk(r, 0.13, 0.09, '#8fb0a8');
  for (let i = 0; i < 3; i++) { const a = f() * TAU, d = some(f, 0.3, 0.42); r.push().move(Math.cos(a) * d, 0, Math.sin(a) * d).rz(Math.cos(a) * -0.2).rx(Math.sin(a) * 0.2); one(some(f, 0.26, 0.44), i < 2, ripe || l.state === GREEN && i === 0, true); r.pop(); }
  if (!l.far) for (let i = 0; i < 3; i++) { const q = some(f, 0.2, 0.34); r.dome(q, 0.07, q, of(f, ['#4d6a4a', '#5c7a50']), some(f, -0.4, 0.4), 0, some(f, -0.4, 0.4)); }
};
/** A stalk as high as a chest with a ball of down on it as big as a head, every seed on its own little parasol. */
const clock: Draw = (r, f, l) => {
  rosette(r, f, l.far ? 5 : 7, 0.46, 0.14, ['#4f9a3a', '#5fae44', '#468c36'], '#5fae44', 0.35, 0.28);
  const lean = some(f, -0.08, 0.08), high = l.state === GREEN ? some(f, 0.45, 0.6) : some(f, 0.74, 0.92);
  r.push().rz(lean).rx(-lean); stalk(r, 0.05, high, '#8bbf58').move(0, high, 0);
  if (l.state === GREEN) { r.dome(0.14, 0.08, 0.14, '#5fae44', 0, -0.05, 0); for (let i = 0; i < 9; i++) r.push().ry(i * TAU / 9).rx(-0.22).ball(0.1, 0.045, 0.17, i % 2 ? '#ffb51c' : '#ffc928', 0, 0.02, 0.09).pop(); r.ball(0.14, 0.09, 0.14, '#ffdf5c', 0, 0.045, 0); }
  else if (l.state === PICKED) r.ball(0.1, 0.09, 0.1, '#d9cfa8').dome(0.14, 0.03, 0.14, '#7fae58', 0, -0.06, 0);
  else {
    const R = 0.23;
    r.move(0, 0.12, 0).ball(0.11, 0.11, 0.11, '#b9a878').ball(0.13, 0.04, 0.13, '#7fae58', 0, -0.07, 0);
    if (l.far) r.ball(R * 2, R * 2, R * 2, '#f7f9f2');
    else for (let i = 0; i < 26; i++) {
      // Round the ball like the seeds of a sunflower, each a round tuft on a hair.
      const y = 1 - (i + 0.5) / 13, a = i * 2.39996;
      r.push().ry(-a).rx(Math.acos(y)).can(0.012, R * 0.8, 0.012, '#e4e2cf', 0, R * 0.5, 0).ball(0.105, 0.035, 0.105, '#ffffff', 0, R * some(f, 0.94, 1.05), 0).pop();
    }
  }
  r.pop();
};
/** Broad leaves in a clump and a ball of white stars over them. */
const garlic: Draw = (r, f, l) => {
  rosette(r, f, l.far ? 5 : 7, 0.6, 0.19, ['#3f9140', '#4fa548', '#358038'], '#4fa548', 1, 0.42);
  if (l.state === PICKED) { for (let i = 0; i < 2; i++) stalk(r, 0.035, 0.14, '#9ccf78', 0.05 * i, 0, 0.04); return; }
  const heads = l.state === RIPE ? 3 : 2;
  for (let i = 0; i < heads; i++) {
    const a = i * 2.2 + f(), high = some(f, 0.42, 0.58);
    r.push().move(Math.cos(a) * 0.07, 0, Math.sin(a) * 0.07).rz(-Math.cos(a) * 0.24).rx(Math.sin(a) * 0.24); stalk(r, 0.035, high, '#9ccf78').move(0, high, 0);
    if (l.state === GREEN) { r.ball(0.09, 0.17, 0.09, '#d7ecb8', 0, 0.06, 0); r.pop(); continue; }
    if (l.far) r.ball(0.28, 0.25, 0.28, '#fdfff8', 0, 0.05, 0);
    else for (let j = 0; j < 7; j++) {
      // Stars of five round petals.
      const y = 0.95 - j * 0.2, q = Math.sqrt(Math.max(0, 1 - y * y)), b = j * 2.4;
      r.push().move(Math.cos(b) * q * 0.13, 0.04 + y * 0.11, Math.sin(b) * q * 0.13).ry(-b).rz(-0.9 * q);
      for (let m = 0; m < 5; m++) r.push().ry(m * TAU / 5).ball(0.048, 0.018, 0.075, '#ffffff', 0, 0, 0.045).pop();
      r.ball(0.04, 0.035, 0.04, '#d9e86a', 0, 0.008, 0).pop();
    }
    r.pop();
  }
};
/** Out of a hole in a trunk hang three combs, running with honey. Its frame is against the bark, facing out of it. */
const honey: Draw = (r, f, l) => {
  r.push().move(0, 1.5, 0);
  // The hollow, with a lip of bark round it.
  r.push().move(0, 0.08, 0.02).rx(Math.PI / 2).ring(0.82, 0.17, 1.02, '#7d5838').pop().ball(0.66, 0.86, 0.06, '#2a1c14', 0, 0.08, 0.01);
  const full = l.state === RIPE, wax = ['#f2b23a', '#ffc64a', '#e89f2c'];
  for (let i = -1; i <= 1; i++) {
    const long = (i ? 0.42 : 0.62) * (full ? 1 : 0.34), z = 0.09 + (i ? 0 : 0.08);
    // Each comb is one long drop, ringed where the bees left off.
    r.push().move(i * 0.19, 0.36, z).rz(i * 0.05).bone(0, -0.05, 0, 0, -long, 0, 0.19, 0.09, wax[(i + 4) % 3], 0.8);
    if (full && !l.far) for (let j = 1; j < 4; j++) { const w = 0.2 - j * 0.026; r.ring(w, 0.03, w * 0.82, '#c77a1c', 0, -long * j * 0.24, 0); }
    l.shine(full); r.ball(0.06, full ? 0.15 : 0.07, 0.06, '#ffdc6a', 0, -long - 0.04, 0); l.shine(false);
    r.pop();
  }
  // It has run down the bark.
  for (let i = 0; i < 4; i++) { const h = some(f, 0.12, 0.42), x = -0.21 + i * 0.14; r.bone(x, -0.42 - h, 0.03, x, -0.32, 0.03, 0.075, 0.04, i % 2 ? '#f0a92e' : '#ffc64a', 0.7); }
  r.pop();
};
/** Ribbons of weed up off the bed of the sea, with bunches of round fruit like lamps at a party. */
const grape: Draw = (r, f, l) => {
  r.dome(0.34, 0.17, 0.3, '#5c5a4a');
  const n = l.far ? 3 : 4, ripe = l.state === RIPE, c = ripe ? ['#7a4fd0', '#9468ea', '#6a3fbd'] : ['#6fae5a', '#87c26c'];
  for (let i = 0; i < n; i++) {
    const a = i * TAU / n + f(), high = some(f, 0.85, 1.45), segs = l.far ? 3 : 4;
    r.push().ry(a).move(0, 0.08, 0.06).rx(0.2);
    for (let j = 0; j < segs; j++) {
      const h = high / segs, s = j % 2 ? 1 : -1;
      r.can(0.05, h * 1.08, 0.04, j % 2 ? '#4f8a4a' : '#5c9a52', 0, h / 2, 0).push().move(s * 0.03, h * 0.45, 0).rz(-s * 0.75).ball(0.13, h * 0.95, 0.03, j % 2 ? '#79b04e' : '#69a146', 0, h * 0.42, 0).pop();
      if (l.state !== PICKED && j > 0) {
        const k = ripe ? 0.19 : 0.1;
        l.shine(ripe && j % 2 === 0);
        for (let m = 0; m < (l.far ? 1 : 3); m++) { const q = k * (l.far ? 1.7 : 1 - m * 0.12), x = -s * (0.07 + 0.09 * (m % 2)), y = h * 0.7 - m * 0.12, z = 0.06 * (m - 1); r.ball(q, q, q, c[(i + j + m) % c.length], x, y, z); if (ripe && !l.far) r.ball(q * 0.26, q * 0.26, q * 0.12, '#e8dcff', x - q * 0.18, y + q * 0.24, z + q * 0.38); }
        l.shine(false);
      }
      r.move(0, h, 0).rx(some(f, -0.16, 0.12)).rz(some(f, -0.12, 0.12));
    }
    r.ball(0.14, 0.3, 0.03, '#93c65c', 0, 0.1, 0).pop();
  }
};
/** As big as a football and as round as boxes get, on nothing at all, creased and freckled, with a hole on top once it is full. */
const puffball: Draw = (r, f, l) => {
  if (l.state === PICKED) {
    // A torn skin.
    for (let i = 0; i < 6; i++) r.push().ry(i * TAU / 6 + 0.2).move(0, 0.05, 0.15).rx(0.7).ball(0.19, 0.04, 0.24, i % 2 ? '#8d7350' : '#a08660').pop();
    r.dome(0.24, 0.07, 0.24, '#6b5538'); return;
  }
  const ripe = l.state === RIPE, k = ripe ? some(f, 0.92, 1.12) : some(f, 0.4, 0.55);
  r.push().scale(k).ry(f() * TAU).ball(0.7, 0.6, 0.7, ripe ? '#efe4cb' : '#fbf7ec', 0, 0.26, 0);
  if (ripe) {
    r.ring(0.25, 0.07, 0.25, '#c7ad7c', 0, 0.55, 0).can(0.14, 0.02, 0.14, '#5b452c', 0, 0.553, 0);
    // A few big freckles over its shoulders.
    if (!l.far) for (let i = 0; i < 8; i++) { const q = 0.055 + 0.03 * (i % 3), up = 0.25 + 0.3 * (i % 3); r.push().move(0, 0.26, 0).ry(i * TAU / 8).rx(-up).ball(q, q, 0.02, '#c9b48a', 0, 0, 1 / Math.hypot(Math.cos(up) / 0.35, Math.sin(up) / 0.3)).pop(); }
  }
  r.pop();
  if (!l.far) for (let i = 0; i < 5; i++) { const a = f() * TAU; r.push().ry(a).move(0, 0, 0.36 * k).rx(0.35).can(0.055, some(f, 0.12, 0.24), 0.03, '#6fae45', 0, 0.08, 0, 0.1, 0.3).pop(); }
};
/** A crooked grey stem, out of the dry ground, with fat striped pods on it that can't keep still. */
const bean: Draw = (r, f, l) => {
  const wood = '#8a7a5c', turn = f() * TAU;
  r.push().ry(turn).bone(0, 0, 0, 0, 0.36, 0, 0.1, 0.085, wood).move(0, 0.35, 0).rz(0.3).bone(0, 0, 0, 0, 0.33, 0, 0.085, 0.07, wood).move(0, 0.33, 0).rz(-0.6).bone(0, 0, 0, 0, 0.3, 0, 0.07, 0.05, wood).move(0, 0.3, 0);
  for (let i = 0; i < (l.far ? 4 : 6); i++) { r.push().ry(i * 1.05); leaf(r, 0.32, 0.21, of(f, ['#8fae3e', '#a3bd4c', '#7d9c38']), '#a3bd4c', 0.5, 0.3); r.pop(); }
  r.pop();
  for (let i = 0; i < 3; i++) {
    const a = turn + 0.6 + i * 2.1, y = 0.36 + i * 0.2;
    r.push().move(0, y, 0).ry(a).limb(0, 0, 0, 0, 0.13, 0.22, 0.045, wood).push().move(0, 0.13, 0.22); leaf(r, 0.26, 0.19, '#9cb848', '#9cb848', 0.7, 0.4); r.pop();
    if (l.state !== PICKED) pod(r.move(0, 0.1, 0.24), l.state === RIPE, 0, l.far);
    r.pop();
  }
};
/** One pod, hanging from where the frame is, as far open as `gape`, from 0 to 1. */
export function pod(r: Rig, ripe: boolean, gape: number, far = false) {
  const k = ripe ? 1 : 0.62, c = ripe ? '#e0a040' : '#9cc255', d = ripe ? '#a8552a' : '#7da543';
  r.push().scale(k).can(0.05, 0.1, 0.05, '#8a7a5c', 0, -0.02, 0);
  // Two halves of one fat drop, that come apart at the bottom.
  for (const s of [-1, 1]) { r.push().move(0, -0.04, 0).rz(s * gape * 0.5).ball(0.16, 0.36, 0.21, c, s * 0.03, -0.19, 0); if (!far) r.ring(0.17, 0.035, 0.225, d, s * 0.03, -0.14, 0).ring(0.165, 0.035, 0.22, d, s * 0.03, -0.24, 0); r.pop(); }
  r.can(0.05, 0.08, 0.05, d, 0, -0.41, 0, 1.6).pop();
}
/** A brown bun, shining wet, over a yellow sponge, on a stout stalk with a ring round it, and slime running off its brim. */
const jack: Draw = (r, f, l) => {
  const one = (k: number, small = false) => {
    r.push().scale(k).can(0.23, 0.36, 0.23, '#f0dfa4', 0, 0.17, 0, 0.76, 0.5).ring(0.26, 0.05, 0.26, '#a9744c', 0, 0.21, 0);
    hood(r, 0.62, 0.27, '#9c5628', '#f2cf4e', 0.31).ring(0.64, 0.075, 0.64, '#8a4a22', 0, 0.33, 0);
    // Where the light catches it.
    l.shine(true); r.push().move(0, 0.31, 0).ry(-0.45).rx(-0.95).ball(0.17, 0.09, 0.03, '#f6dcb8', 0, 0, 0.275).pop(); l.shine(false);
    if (!l.far && !small) for (let i = 0; i < 5; i++) { const a = i * 1.26 + 0.4, h = 0.05 + 0.05 * (i % 3); r.bone(Math.cos(a) * 0.29, 0.31 - h, Math.sin(a) * 0.29, Math.cos(a) * 0.29, 0.32, Math.sin(a) * 0.29, 0.055, 0.04, '#c98542'); }
    r.pop();
  };
  if (l.state === PICKED) stalk(r, 0.22, 0.09, '#e2cc8a'); else { r.push().rz(some(f, -0.12, 0.12)); one(l.state === RIPE ? some(f, 0.92, 1.1) : 0.45); r.pop(); }
  for (let i = 0; i < 2; i++) { const a = f() * TAU; r.push().move(Math.cos(a) * 0.36, 0, Math.sin(a) * 0.36).rz(-Math.cos(a) * 0.25).rx(Math.sin(a) * 0.25); one(some(f, 0.3, 0.52), true); r.pop(); }
  if (!l.far) for (let i = 0; i < 4; i++) r.push().move(some(f, -0.4, 0.4), 0.02, some(f, -0.4, 0.4)).ry(f() * 6).pill(0.24, 0.025, 0.025, of(f, ['#a3672f', '#8a5228', '#b97b3c'])).pop();
};
/** Up through a heap of snow, blue leaves with a white edge and berries like cut ice. */
const ice: Draw = (r, f, l) => {
  r.dome(0.78, 0.15, 0.72, '#f7fbff');
  for (let i = 0, n = l.far ? 4 : 5; i < n; i++) {
    r.push().ry(i * TAU / n + f()).move(0, 0.06, 0.04).rx(0.5); stalk(r, 0.04, 0.38, '#6f8fa8').move(0, 0.2, 0);
    leaf(r, 0.28, 0.16, '#7fb3cf', '#eaf7ff', 0.2, 0.3); r.ry(2.2); leaf(r, 0.24, 0.14, '#92c4dc', '#92c4dc', 0.3, 0.3); r.ry(-2.2).move(0, 0.17, 0);
    if (l.state !== PICKED) {
      const ripe = l.state === RIPE, k = ripe ? 0.15 : 0.075, c = ripe ? ['#5fc8f5', '#a5e6ff', '#3fa9e6'] : ['#dcecf5'];
      l.shine(ripe);
      for (let j = 0; j < 3; j++) { const x = (j - 1) * 0.11, y = j === 1 ? 0.09 : -0.01, z = 0.03 * j; r.ball(k, k, k, c[j % c.length], x, y, z); if (!l.far && ripe) r.ball(k * 0.3, k * 0.3, k * 0.14, '#ffffff', x - k * 0.18, y + k * 0.24, z + k * 0.38); }
      l.shine(false);
    }
    r.pop();
  }
};
/** Round leaves flat on the water, a white flower with three petals, and a fat green fruit with two bumps on it that could be looking at you. */
const frogbit: Draw = (r, f, l) => {
  for (let i = 0; i < (l.far ? 4 : 5); i++) { const a = i * 1.35 + f(), d = i ? some(f, 0.3, 0.46) : 0, k = some(f, 0.17, 0.25); drum(r, k, 0.024, i % 2 ? '#58a842' : '#6cbb4c', 0.006 + i * 0.004, Math.cos(a) * d, Math.sin(a) * d); if (!l.far) r.push().move(Math.cos(a) * d, 0.034 + i * 0.004, Math.sin(a) * d).ry(-a).pill(k * 1.3, 0.012, 0.025, '#93d468', k * 0.2, 0, 0).pop(); }
  const flower = (x: number, z: number, high: number) => { r.push().move(x, 0, z); stalk(r, 0.035, high, '#7dbb54').move(0, high, 0).ry(f() * 6); for (let i = 0; i < 3; i++) r.push().ry(i * TAU / 3).rx(-0.35).ball(0.17, 0.035, 0.19, '#ffffff', 0, 0.01, 0.1).pop(); r.ball(0.09, 0.08, 0.09, '#ffcf3f', 0, 0.03, 0).pop(); };
  flower(0.26, -0.2, 0.14); if (l.state === GREEN) flower(-0.14, 0.16, 0.2);
  if (l.state === RIPE) {
    // It sits up on the middle leaf.
    r.push().move(0, 0.03, 0).ry(some(f, -0.5, 0.5)).ball(0.42, 0.27, 0.38, '#6fc93f', 0, 0.12, 0);
    for (const s of [-1, 1]) r.ball(0.13, 0.13, 0.13, '#86d84f', s * 0.095, 0.25, 0.05).ball(0.095, 0.095, 0.04, '#ffe14a', s * 0.1, 0.255, 0.1).ball(0.035, 0.07, 0.03, '#22301c', s * 0.1, 0.255, 0.115);
    // A wide smile.
    if (!l.far) for (const s of [-1, 1]) r.bone(0, 0.1, 0.19, s * 0.1, 0.13, 0.17, 0.018, 0.018, '#2f6a24');
    r.pop();
  }
};
/** Stalks that bend at the top like the necks of geese, each with a white tuft for a head and an orange bud for a bill, out of a tangle of whorls. */
const goosegrass: Draw = (r, f, l) => {
  const cs = ['#7dae48', '#8fbf55', '#6c9c3e'];
  for (let i = 0; i < (l.far ? 5 : 8); i++) { const a = i * 2.4 + f(), h = some(f, 0.24, 0.42); r.push().ry(a).move(0, 0, 0.08).rx(some(f, 0.3, 0.7)); stalk(r, 0.03, h, cs[i % 3]); for (const y of l.far ? [0.95] : [0.5, 0.95]) { r.push().move(0, h * y, 0); for (let m = 0; m < 3; m++) r.ry(1.05).ball(0.24, 0.018, 0.06, cs[(i + 1) % 3]); r.pop(); } r.pop(); }
  const n = l.state === PICKED ? 0 : 3, turn = f() * TAU, ripe = l.state === RIPE;
  for (let i = 0; i < n; i++) {
    const high = some(f, 0.54, 0.78) - i * 0.06, white = ripe ? '#fdfdf6' : '#b9d48a', neck = ripe ? '#fdfdf6' : '#a6cf6a';
    r.push().ry(turn + i * 2.1).move(0, 0, 0.06).rx(-0.22).bone(0, 0, 0, 0, high * 0.55, 0, 0.055, 0.05, '#9cc860').move(0, high * 0.55, 0).rx(0.3).bone(0, 0, 0, 0, high * 0.4, 0, 0.06, 0.05, neck).move(0, high * 0.4, 0).rx(0.55).bone(0, 0, 0, 0, 0.1, 0, 0.055, 0.055, neck).move(0, 0.12, 0).rx(0.75);
    if (ripe) { r.ball(0.15, 0.19, 0.16, white, 0, 0.05, 0).can(0.085, 0.13, 0.05, '#ff9a2e', 0, 0.18, 0.01, 0.55, 0.5); if (!l.far) for (const s of [-1, 1]) r.ball(0.02, 0.034, 0.034, '#22262e', s * 0.068, 0.08, -0.03); }
    else r.ball(0.085, 0.13, 0.085, white, 0, 0.03, 0);
    r.pop();
  }
};
/** Long canes that arch over and down, with thorns: pink flowers on them in spring, hips the colour of a post box from then on, and not a leaf left by winter. */
const rosehip: Draw = (r, f, l) => {
  const bare = l.when === 3, cs = l.when === 2 ? ['#c9892e', '#a8a03c', '#b8622c'] : ['#4f8f3e', '#5fa048', '#437f38'], wood = bare ? '#7a5442' : '#6d6a3a', n = l.far ? 6 : 8;
  for (let i = 0; i < n; i++) {
    const a = i * TAU / n + some(f, -0.25, 0.25), high = some(f, 0.75, 1.15), parts = 4;
    r.push().ry(a).move(0, 0, 0.06).rx(0.12);
    for (let j = 0; j < parts; j++) {
      const h = high * [0.42, 0.34, 0.3, 0.26][j];
      r.bone(0, 0, 0, 0, h, 0, 0.05 - j * 0.006, 0.044 - j * 0.006, wood);
      if (!bare && (j > 0 || i % 2)) for (const s of [-1, 1]) { r.push().move(0, h * (0.4 + 0.3 * (s > 0 ? 1 : 0)), 0).ry(s * 1.4); const c = of(f, cs); leaf(r, 0.27, 0.17, c, c, 0.3, 0.25); r.pop(); if (l.far) break; }
      r.move(0, h, 0);
      const out = j === parts - 1 || j === 2 && i % 2 === 0;
      if (l.white && j === 1) r.ball(0.13, 0.07, 0.15, '#fbfdff', 0, 0.02, 0.03);
      if (out && l.state === RIPE) { r.push(); for (let m = 0; m < 2; m++) { r.push().move((m - 0.5) * 0.11, -0.07 - 0.04 * m, 0.03); hip(r, l.far); cap(r, l, 0.12, 0, 0.09, 0); r.pop(); } r.pop(); }
      else if (out && l.state === GREEN && l.when < 2) { r.push().move(0, 0.03, 0).rx(-0.6); rose(r, f, l.far); r.pop(); }
      else if (out && l.state === GREEN) r.ball(0.08, 0.1, 0.08, '#9aa84a', 0, -0.05, 0.02);
      r.rx(some(f, 0.42, 0.62));
    }
    r.pop();
  }
  if (l.when === 0 && !l.far) for (let i = 0; i < 5; i++) r.push().move(some(f, -0.6, 0.6), 0.02, some(f, -0.6, 0.6)).ry(f() * 6).ball(0.12, 0.02, 0.09, '#ffb7cf').pop();
};
const hip = (r: Rig, far: boolean) => { r.ball(0.135, 0.17, 0.135, '#e8301f'); if (!far) r.ball(0.035, 0.05, 0.02, '#ffb09a', -0.03, 0.03, 0.06).can(0.05, 0.05, 0.05, '#4d3a22', 0, -0.09, 0, 0.5); };
const rose = (r: Rig, f: () => number, far: boolean) => { const c = of(f, ['#ff9fc0', '#ffb7cf', '#ff8ab2']); if (far) { r.ball(0.24, 0.06, 0.24, c); return; } for (let i = 0; i < 5; i++) r.push().ry(i * TAU / 5).rx(-0.3).ball(0.13, 0.035, 0.14, c, 0, 0, 0.08).pop(); r.ball(0.08, 0.06, 0.08, '#ffd84a', 0, 0.025, 0); };
/** Nothing about it is the right colour: a stem like a corkscrew, black leaves with a pink edge, and one berry at the end of each that is no colour for long. One of them has a label, which nobody has filled in. */
const nameless: Draw = (r, f, l) => {
  r.push();
  // A corkscrew that closes as it goes up.
  const at = (i: number, k: number) => { const a = i * 1.05, d = 0.085 * (1 - i / 9); return [Math.cos(a) * d, i * 0.1, Math.sin(a) * d][k]; };
  for (let i = 0; i < 8; i++) r.bone(at(i, 0), at(i, 1), at(i, 2), at(i + 1, 0), at(i + 1, 1), at(i + 1, 2), 0.12 - i * 0.008, 0.112 - i * 0.008, '#523a78');
  r.move(0, 0.8, 0);
  for (let i = 0, n = l.far ? 4 : 5; i < n; i++) {
    r.push().ry(i * TAU / n).push().move(0, -0.24, 0.04); leaf(r, 0.4, 0.18, i % 2 ? '#241a38' : '#30224a', '#ff5fa2', 0.3, -0.3); r.pop();
    if (l.state !== PICKED) {
      const ripe = l.state === RIPE;
      r.limb(0, 0, 0, 0, 0.1, 0.24, 0.028, '#6a4a94').move(0, 0.1, 0.25).dome(0.12, 0.045, 0.12, '#ff5fa2', 0, 0.06, 0);
      l.shine(ripe); { const q = ripe ? 0.2 : 0.1; r.ball(q, q, q, ripe ? BERRY[(i + l.n) % BERRY.length] : '#6b5a80'); } if (!l.far && ripe) r.ball(0.045, 0.045, 0.02, '#ffffff', -0.035, 0.045, 0.082); l.shine(false);
    }
    r.pop();
  }
  r.pop();
  cap(r, l, 0.2, 0, 0.84, 0);
  if (l.n % 16 === 0) {
    r.push().move(0.42, 0, 0.36).ry(0.3).rz(-0.08).up(0.045, 0.42, 0.035, '#b98352').move(0, 0.44, 0.02).rx(-0.18).box(0.34, 0.22, 0.03, '#f7efdc').box(0.36, 0.03, 0.034, '#c9a468', 0, 0.115, 0);
    // A question mark, crossed out.
    r.box(0.09, 0.022, 0.01, '#4a4038', 0, 0.065, 0.018).box(0.022, 0.045, 0.01, '#4a4038', 0.045, 0.035, 0.018).box(0.05, 0.022, 0.01, '#4a4038', 0.015, 0.008, 0.018).box(0.022, 0.035, 0.01, '#4a4038', 0, -0.02, 0.018).box(0.024, 0.024, 0.01, '#4a4038', 0, -0.066, 0.018).push().rz(0.5).box(0.25, 0.018, 0.01, '#d8432e', 0, 0, 0.022).pop().pop();
  }
};
export const BERRY = ['#ffd23c', '#3fe0b0', '#ff7ac0', '#6fb7ff', '#c8f04a'] as const;

const DRAWS: Record<Id, Draw> = { pepper, lantern, clock, garlic, honey, grape, puffball, bean, jack, ice, frogbit, goosegrass, rosehip, nameless };
/** How much bigger than life each is drawn, so that a patch shows from thirty metres and one of them is worth walking over to. */
const BIG: Partial<Record<Id, number>> = { pepper: 1.12, clock: 1.08, garlic: 1.15, jack: 1.15, ice: 1.2, frogbit: 1.2, goosegrass: 1.15 };
/** One of plants.ts PLANTS. */
export function plant(r: Rig, kind: number, l: Look) {
  const id = PLANTS[kind].id;
  let k = 0;
  const f = () => hash(l.n * 7 + 3, ++k);
  r.push().scale((BIG[id] ?? 1) * (id === 'honey' || id === 'nameless' ? 1 : some(f, 0.88, 1.1)));
  DRAWS[id](r, f, l);
  r.pop();
}
