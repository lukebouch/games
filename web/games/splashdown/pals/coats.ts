// What every four-legged pal is made of, in each of its coats: eight dogs, six foxes, five raccoons, six piglets and six little goats. The last of each is the one hardly anybody ever sees.
import type { Rig } from '../../../kit/three/rig.ts';
import { INK, SIDES, egg, nowAndThen, stem, type Block, type Pose } from '../wildlife/bones.ts';
import { eyes, floppy, mouth, pricked, wags, type Build, type Look } from './body.ts';
import type { Moves } from './moves.ts';

const CREAM = '#fff4e0', SNOW = '#fbfaf6', ROSE = '#f3a7a0', GOLD = '#ffc93f';
const tick = (q: Look, each: number, long: number, k = 0) => nowAndThen(q as unknown as Pose, each, long, k);
/** A band round its neck, with something hung from it. */
const band = (w: number, h: number, at: number, hangs: (r: Rig, q: Look, m: Moves) => void) => (r: Rig, long: number, m: Moves, q: Look) => { if (q.far > 1) return; r.push().move(0, 0, -long * at).push().rx(Math.PI / 2).can(w * 1.12, 0.06, h * 1.12, q.trim, 0, 0, 0, 1, 0.7).pop(); if (!q.far) hangs(r.move(0, -h * 0.56, 0), q, m); r.pop(); };
const tag = (r: Rig) => { r.ball(0.065, 0.07, 0.035, GOLD, 0, -0.03, -0.01); };
/** A square of cloth, knotted behind. */
const kerchief = (w: number, h: number) => band(w, h, 0.25, (r, q) => { r.push().move(0, 0.03, -0.035).rx(0.35).rx(Math.PI).can(w * 1.05, 0.21, 0.05, q.trim, 0, 0.06, 0, 0.12, 0.6).rx(-Math.PI); for (const s of [-1, 0, 1]) r.ball(0.032, 0.032, 0.03, '#fff6e6', s * w * 0.22, s ? -0.03 : -0.09, -0.014); r.pop(); });

// ---- Dogs
type Ears = 'flop' | 'long' | 'half' | 'prick';
type Dog = {
  c: string; under: string; face: string; snout: string; leg: string; paw: string; hind?: string; ears: Ears; ear: string; lobe?: string; tail: 'plume' | 'curl' | 'whip' | 'stub'; tip: string;
  hip?: number; w?: number; rump?: string; ruff?: string; blaze?: string; eye?: string; white?: string; brow?: string; beard?: string; saddle?: string; marks?: Build['marks']; jumper?: readonly [string, string];
};
function dogOf(d: Dog): Build {
  const w = d.w ?? 1, hip = d.hip ?? 0.4, over = d.jumper?.[0] ?? d.c, chest: Block[] = [egg(0.33 * w, 0.37, 0.42, over, 0, 0.045, -0.01)], rump: Block[] = [egg(0.31 * w, 0.32, 0.38, d.rump ?? d.c, 0, 0.045, 0.01)];
  return {
    hip, out: 0.1 * w, thick: 0.105, thin: 0.082, paw: [0.055, 0.15], fore: [d.c, d.leg, d.paw], hind: [d.rump ?? d.c, d.hind ?? d.leg, d.paw],
    chest, rump, belly: [0.25 * w, 0.24, 0.055, d.jumper ? d.jumper[1] : d.saddle ?? d.c, d.under],
    marks: { chest: [egg(0.25 * w, 0.28, 0.3, d.ruff ?? d.under, 0, 0.01, -0.09), ...(d.ruff ? [egg(0.35 * w, 0.32, 0.2, d.ruff, 0, 0.07, -0.1)] : []), ...(d.saddle ? [egg(0.33 * w, 0.24, 0.4, d.saddle, 0, 0.125, 0.04)] : []), ...(d.jumper ? [egg(0.345 * w, 0.385, 0.09, d.jumper[1], 0, 0.045, 0.01)] : []), ...(d.marks?.chest ?? [])], rump: [...(d.saddle ? [egg(0.31 * w, 0.22, 0.36, d.saddle, 0, 0.115, -0.02)] : []), ...(d.marks?.rump ?? [])] },
    neck: { y: 0.16, z: -0.09, long: 0.17, up: 0.95, w: 0.2 * w, h: 0.2, c: d.ruff ?? d.c }, collar: band(0.235 * w, 0.235, 0.42, tag), tailAt: [0.15, 0.15],
    head(r, m, q) {
      r.ball(0.31, 0.29, 0.31, d.c, 0, 0.06, -0.05).pill(0.165, 0.135, 0.24, d.snout, 0, 0.015, -0.21);
      if (q.far > 1) return;
      r.ball(0.27, 0.17, 0.24, d.face, 0, -0.015, -0.095).ball(0.095, 0.07, 0.06, INK, 0, 0.065, -0.315);
      if (d.blaze) r.ball(0.08, 0.27, 0.24, d.blaze, 0, 0.08, -0.095);
      if (d.white) for (const s of SIDES) r.ball(0.12, 0.17, 0.08, d.white, s * 0.075, 0.06, -0.155);
      if (d.beard) r.ball(0.2, 0.17, 0.17, d.beard, 0, -0.055, -0.235);
      eyes(r, m, q, 0.27, 0.095, -0.149, 0.062, d.eye);
      // Brows that go up when it wants something.
      if (!q.far) for (const s of SIDES) r.push().move(s * 0.078, 0.158 + 0.014 * tick(q, 5.3, 1.2, s) + m.cock * s * 0.03, -0.167).rz(-s * (0.12 + 0.35 * m.sad)).pill(0.07, 0.028, 0.03, d.brow ?? d.face).pop();
      mouth(r, m, q, 0.15, 0.16, -0.045, -0.15, d.face);
      for (const s of SIDES) {
        if (d.ears === 'flop') floppy(r, m, q, s, 0.135, 0.165, -0.02, 0.055, 0.2, 0.13, d.ear, d.lobe);
        else if (d.ears === 'long') floppy(r, m, q, s, 0.135, 0.14, -0.015, 0.055, 0.29, 0.14, d.ear, d.lobe);
        else if (d.ears === 'half') { r.push().move(s * 0.1, 0.17, -0.01).rz(-s * 0.2).pill(0.11, 0.16, 0.07, d.ear, 0, 0.04, 0); r.move(0, 0.1, -0.01).rx(-1.1 - m.flap * 0.4 + 0.5 * Math.max(0, m.prick)).ball(0.11, 0.13, 0.055, d.lobe ?? d.ear, 0, 0.02, 0).pop(); }
        else pricked(r, m, q, s, 0.09, 0.165, -0.01, 0.105, 0.17, 0.05, d.ear, ROSE, null);
      }
    },
    tail(r, m, q) {
      const up = m.tail, few = q.far > 1;
      if (d.tail === 'stub') { r.rx(0.9).ry(wags(m, 0.6)).ball(0.1, 0.1, 0.2, d.tip, 0, 0, 0.05); return; }
      if (d.tail === 'curl') { r.rx(-0.1 + 0.95 * up).ry(wags(m, 0.2)).bone(0, 0, 0, 0, 0, 0.13, 0.11, 0.15, d.c).move(0, 0, 0.13).rx(1.15 * up); if (!few) r.bone(0, 0, 0, 0, 0, 0.12, 0.15, 0.15, d.c).move(0, 0, 0.12).rx(1.2 * up).bone(0, 0, 0, 0, 0, 0.1, 0.15, 0.1, d.tip); return; }
      const plume = d.tail === 'plume', hair = plume ? 0.15 : 0.07;
      r.rx(-0.75 + 1.25 * up).ry(wags(m, 0)).bone(0, 0, -0.02, 0, 0, 0.16, 0.08, hair * 0.85, d.rump ?? d.c).move(0, 0, 0.16).rx(0.18 * up).ry(wags(m, 0.5)).bone(0, 0, 0, 0, 0, 0.15, hair * 0.85, hair, d.rump ?? d.c); if (few) return;
      r.move(0, 0, 0.15).rx(0.25 * up).ry(wags(m, 1)).bone(0, 0, 0, 0, 0, 0.13, hair, hair * 0.4, d.tip);
    },
    ...(d.jumper ? { tack(r: Rig, _: Moves, q: Look) { if (!q.far) for (let i = 0; i < 3; i++) r.push().move(0, 0, -0.13 + i * 0.13).rx(Math.PI / 2).can(0.27 * w, 0.06, 0.265, d.jumper![0], 0, 0, 0, 1, 0.6).pop(); } } : {}),
  };
}
const dots = (c: string, at: readonly (readonly [s: number, y: number, z: number, k: number])[], half: number, top: number): Block[] => at.map(([s, y, z, k]) => s ? egg(0.05, k * 1.25, k * 1.35, c, s * half * 1.12 * Math.sqrt(1 - Math.min(0.7, ((y - 0.045) / 0.18) ** 2 + (z / 0.2) ** 2)), y, z) : egg(k * 1.3, 0.05, k * 1.3, c, z * 0.3, top * Math.sqrt(1 - (z / 0.24) ** 2) + 0.008, z));
const COAL = '#33303c';
const DOGS = [
  dogOf({ c: '#e8a951', under: '#f7d79c', face: '#f4cd88', snout: '#f7d79c', leg: '#efbb6b', paw: '#f7d79c', ears: 'flop', ear: '#c9842f', tail: 'plume', tip: '#f7d79c' }),
  dogOf({ c: COAL, under: SNOW, face: SNOW, snout: SNOW, leg: SNOW, hind: COAL, paw: SNOW, ears: 'half', ear: COAL, tail: 'plume', tip: SNOW, ruff: SNOW, blaze: SNOW, brow: COAL, rump: COAL }),
  dogOf({ c: '#b9652f', under: SNOW, face: SNOW, snout: SNOW, leg: SNOW, paw: SNOW, ears: 'long', ear: '#93481f', tail: 'whip', tip: SNOW, blaze: SNOW, saddle: '#3c2f33', rump: '#b9652f', brow: '#e09a5c' }),
  dogOf({ c: '#6f7d92', under: SNOW, face: SNOW, snout: SNOW, leg: SNOW, paw: SNOW, ears: 'prick', ear: '#56627a', tail: 'curl', tip: SNOW, ruff: '#eef1f6', eye: '#6cc7ff', white: SNOW, saddle: '#56627a', brow: SNOW }),
  dogOf({
    c: SNOW, under: SNOW, face: SNOW, snout: SNOW, leg: SNOW, paw: SNOW, ears: 'flop', ear: COAL, tail: 'whip', tip: COAL, brow: '#b9b4ba',
    marks: { chest: dots(COAL, [[-1, 0.12, -0.08, 0.07], [-1, 0, 0.05, 0.06], [-1, -0.05, -0.12, 0.045], [1, 0.1, 0.06, 0.075], [1, 0.02, -0.1, 0.06], [1, -0.06, 0.02, 0.04], [0, 0, -0.08, 0.07], [0, 0, 0.09, 0.055]], 0.142, 0.207), rump: dots(COAL, [[-1, 0.1, 0.02, 0.08], [-1, 0.02, -0.08, 0.05], [1, 0.08, -0.05, 0.06], [1, 0, 0.07, 0.075], [0, 0, 0.05, 0.07], [0, 0, -0.1, 0.05]], 0.132, 0.187) },
  }),
  dogOf({ c: '#b6a893', under: '#d8cdb9', face: '#e6ddcb', snout: '#cbbda6', leg: '#a4957f', paw: '#8d7f6c', ears: 'half', ear: '#7d7061', tail: 'stub', tip: '#a4957f', beard: '#ece4d4', brow: '#ece4d4', hip: 0.32, w: 0.95, saddle: '#968873' }),
  dogOf({ c: '#ef9b4a', under: SNOW, face: SNOW, snout: SNOW, leg: SNOW, paw: SNOW, ears: 'prick', ear: '#ef9b4a', tail: 'stub', tip: SNOW, blaze: SNOW, ruff: SNOW, hip: 0.22, w: 1.05, marks: { rump: [egg(0.24, 0.24, 0.16, SNOW, 0, 0.01, 0.13)] } }),
  dogOf({ c: '#8e4a2b', under: '#c98650', face: '#c98650', snout: '#a55a34', leg: '#a55a34', paw: '#c98650', ears: 'long', ear: '#6a3420', tail: 'whip', tip: '#6a3420', hip: 0.19, w: 0.92, jumper: ['#e6483c', '#fff4e0'] }),
];

// ---- Foxes
type Fox = { c: string; under: string; leg: string; ear: string; tip: string; big?: number; inner?: string; tails?: 2; eye?: string; mark?: string; back?: string };
const foxOf = (f: Fox): Build => ({
  hip: 0.31, out: 0.08, thick: 0.08, thin: 0.06, paw: [0.045, 0.115], fore: [f.c, f.leg, f.leg], hind: [f.c, f.leg, f.leg],
  chest: [egg(0.24, 0.27, 0.34, f.c, 0, 0.035, -0.01)], rump: [egg(0.24, 0.25, 0.32, f.c, 0, 0.03, 0.01)], belly: [0.185, 0.18, 0.04, f.c, f.under],
  marks: { chest: [egg(0.19, 0.22, 0.22, f.under, 0, 0, -0.085), ...(f.back ? [egg(0.2, 0.12, 0.34, f.back, 0, 0.12, 0.01)] : [])], rump: f.back ? [egg(0.2, 0.12, 0.32, f.back, 0, 0.105, 0)] : [] },
  neck: { y: 0.11, z: -0.08, long: 0.14, up: 0.85, w: 0.155, h: 0.155, c: f.c },
  // A scarf, with an end that flies out behind as it goes.
  collar(r, long, m, q) {
    if (q.far > 1) return;
    r.push().move(0, 0, -long * 0.25).push().rx(Math.PI / 2).can(0.215, 0.095, 0.215, q.trim, 0, 0, 0, 1, 0.9); if (!q.far) r.can(0.222, 0.03, 0.222, CREAM); r.pop();
    r.move(q.n & 1 ? 0.1 : -0.1, 0.03, 0.02).rx(-0.9 + 0.9 * m.go + 0.2 * Math.sin(q.t * 3)).ry(0.12 * Math.sin(q.t * (2 + 9 * m.go))).soft(0.035, 0.085, 0.24, q.trim, 0, 0, 0.1, 0.8); if (!q.far) r.soft(0.04, 0.09, 0.035, CREAM, 0, 0, 0.17, 0.6);
    r.pop();
  },
  tailAt: [0.08, 0.13],
  head(r, m, q) {
    r.ball(0.28, 0.23, 0.26, f.c, 0, 0.04, -0.045).push().move(0, 0.01, -0.09); stem(r, 0.14, 0.12, 0.21, f.c, 0.5); r.pop();
    if (q.far > 1) return;
    r.ball(0.12, 0.09, 0.22, f.under, 0, -0.022, -0.185).ball(0.056, 0.048, 0.045, INK, 0, 0.016, -0.305);
    // Tufts on its cheeks.
    for (const s of SIDES) { r.push().move(s * 0.115, -0.015, -0.05).rz(s * 0.35).ball(0.1, 0.13, 0.17, f.under, -s * 0.012, 0, -0.02).pop(); }
    if (f.mark && !q.far) r.ball(0.04, 0.11, 0.05, f.mark, 0, 0.095, -0.14);
    eyes(r, m, q, 0.24, 0.066, -0.124, 0.05, f.eye ?? '#d98a2b'); mouth(r, m, q, 0.09, 0.13, -0.045, -0.15, f.under);
    const k = f.big ?? 1; for (const s of SIDES) pricked(r, m, q, s, 0.078 + (k - 1) * 0.02, 0.12, -0.01, 0.1 * k, 0.17 * k, 0.045, f.c, f.inner ?? CREAM, f.ear, 0.14 + (k - 1) * 0.35);
  },
  tail(r, m, q) {
    // Nearly as long as the rest of it, and it goes to sleep under that. Wet, there is hardly anything to it.
    const side = q.n & 1 ? 1 : -1, few = q.far > 1, w = 1 - 0.5 * q.damp;
    for (let i = 0; i < (f.tails ?? 1); i++) {
      const lean = f.tails ? (i ? 0.42 : -0.42) : 0;
      r.push().rx(-0.55 + 0.75 * m.tail + 0.25 * m.go - 0.2 * m.lie).ry(wags(m, 0) * 0.6 + lean + side * m.curl * 0.9 + 0.12 * Math.sin(q.t * 1.7 + q.n + i)).bone(0, 0, 0, 0, 0, 0.11, 0.09, 0.12 * w, f.c).move(0, 0, 0.11).ry(wags(m, 0.4) * 0.5 + lean * 0.3 + side * m.curl * 0.8).rx(0.05 + 0.12 * Math.sin(q.t * 2.1 + i));
      if (few) { r.ball(0.18, 0.18, 0.42, f.c, 0, 0, 0.16).pop(); continue; }
      r.bone(0, 0, 0, 0, 0, 0.15, 0.13 * w, 0.2 * w, f.c).move(0, 0, 0.15).ry(wags(m, 0.8) * 0.5 + side * m.curl * 0.8).rx(0.1).bone(0, 0, 0, 0, 0, 0.14, 0.2 * w, 0.18 * w, f.c).move(0, 0, 0.16).ry(side * m.curl * 0.7).rx(0.12).ball(0.185 * w, 0.185 * w, 0.27, f.tip, 0, 0, 0.055).pop();
    }
  },
});
const FOXES = [
  foxOf({ c: '#e8743a', under: CREAM, leg: '#3a2a33', ear: '#3a2a33', tip: CREAM }), foxOf({ c: '#f4f7fb', under: '#ffffff', leg: '#e1e8f0', ear: '#d3dce6', tip: '#ffffff', eye: '#2f3c52', inner: '#e6c3c0' }),
  foxOf({ c: '#474a5a', under: '#8b90a3', leg: '#2b2c38', ear: '#2b2c38', tip: SNOW, back: '#8b90a3', eye: '#ffb52e' }), foxOf({ c: '#b9824e', under: '#efe0c4', leg: '#43343a', ear: '#43343a', tip: SNOW, back: '#5a4146' }),
  foxOf({ c: '#eec88d', under: '#fff4dc', leg: '#e2b472', ear: '#e2b472', tip: '#7a5236', big: 1.65, inner: '#f6b9a4' }), foxOf({ c: '#fbf6ec', under: '#ffffff', leg: '#e2473f', ear: '#e2473f', tip: '#e2473f', tails: 2, mark: '#e2473f', eye: '#ffb52e', inner: '#f3a7a0' }),
];

// ---- Raccoons
type Coon = { c: string; dark: string; pale: string; belly: string; ring: string; legs?: string; panda?: true };
const coonOf = (k: Coon): Build => ({
  hip: 0.25, out: 0.105, thick: 0.1, thin: 0.075, paw: [0.045, 0.13], fore: [k.legs ?? k.c, k.dark, k.dark], hind: [k.legs ?? k.c, k.dark, k.dark],
  chest: [egg(0.31, 0.3, 0.36, k.c, 0, 0.055, 0)], rump: [egg(0.37, 0.36, 0.42, k.c, 0, 0.08, 0.02)], belly: [0.29, 0.26, 0.07, k.c, k.belly],
  neck: { y: 0.12, z: -0.1, long: 0.09, up: 0.6, w: 0.19, h: 0.19, c: k.c }, collar: kerchief(0.225, 0.225), tailAt: [0.1, 0.16],
  head(r, m, q) {
    r.ball(0.33, 0.27, 0.26, k.c, 0, 0.05, -0.05);
    if (q.far > 1) return;
    if (k.panda) { r.ball(0.15, 0.11, 0.17, k.pale, 0, 0.005, -0.185); for (const s of SIDES) r.ball(0.1, 0.07, 0.07, k.pale, s * 0.085, 0.12, -0.13).ball(0.12, 0.12, 0.18, k.pale, s * 0.1, -0.005, -0.09); }
    else { r.ball(0.29, 0.22, 0.13, k.pale, 0, 0.055, -0.125).pill(0.3, 0.09, 0.12, k.dark, 0, 0.065, -0.145).ball(0.15, 0.12, 0.2, k.pale, 0, 0, -0.18); }
    r.ball(0.068, 0.052, 0.05, INK, 0, 0.03, -0.268);
    eyes(r, m, q, 0.29, 0.07, -0.15, 0.054, k.panda ? INK : '#f4efe2'); mouth(r, m, q, 0.12, 0.1, -0.04, -0.14, k.pale);
    for (const s of SIDES) pricked(r, m, q, s, 0.108, 0.14, -0.02, 0.1, 0.1, 0.045, k.panda ? k.pale : k.c, k.panda ? k.dark : k.pale, k.panda ? null : k.pale, 0.28);
  },
  tail(r, m, q) {
    r.rx(-0.45 + 0.7 * m.tail + m.go * 0.2).ry(0.25 * Math.sin(q.t * 1.5 + q.n) + wags(m, 0) * 0.5 + (q.n & 1 ? 1 : -1) * m.curl);
    if (q.far > 1) { r.ball(0.18, 0.18, 0.52, k.ring, 0, 0, 0.2); return; }
    for (let i = 0; i < 5; i++) r.move(0, 0, i ? 0.092 : 0.03).rx(0.09 * m.tail).ry((q.n & 1 ? 0.35 : -0.35) * m.curl + wags(m, i * 0.2) * 0.14).ball(0.18 - (i === 4 ? 0.04 : i ? 0 : 0.03), 0.18 - (i === 4 ? 0.04 : i ? 0 : 0.03), 0.16, i & 1 ? k.dark : k.ring, 0, 0, 0.04);
  },
});
const COONS = [
  coonOf({ c: '#8b8791', dark: '#3a3742', pale: '#f3eff3', belly: '#6d6974', ring: '#b2aeb8' }), coonOf({ c: '#9b7a5c', dark: '#43302a', pale: '#fbe9cf', belly: '#7b5d44', ring: '#c9a883' }), coonOf({ c: '#c9c2b6', dark: '#6d6458', pale: '#fffaf0', belly: '#aaa295', ring: '#e6e0d4' }),
  coonOf({ c: '#5b5a6b', dark: '#23222d', pale: '#d9d8e6', belly: '#454453', ring: '#8c8a9e' }), coonOf({ c: '#cf5b2c', dark: '#5a2a24', pale: '#fff1dc', belly: '#4a2320', ring: '#eb9a56', legs: '#5a2a24', panda: true }),
];

// ---- Piglets
type Pig = { c: string; pink: string; snout: string; rump?: string; belly?: string; ear?: string; marks?: Build['marks']; stripes?: string; wings?: true; leg?: string };
const pigOf = (k: Pig): Build => ({
  hip: 0.2, out: 0.1, thick: 0.095, thin: 0.082, paw: [0.05, 0.105], fore: [k.c, k.leg ?? k.pink, '#7a5a58'], hind: [k.rump ?? k.c, k.leg ?? k.rump ?? k.c, '#7a5a58'],
  chest: [egg(0.35, 0.34, 0.4, k.c, 0, 0.065, 0)], rump: [egg(0.37, 0.36, 0.4, k.rump ?? k.c, 0, 0.07, 0.01)], belly: [0.325, 0.3, 0.065, k.belly ?? k.c, k.pink],
  marks: { chest: k.marks?.chest, rump: k.marks?.rump }, neck: { y: 0.1, z: -0.13, long: 0.05, up: 0.35, w: 0.24, h: 0.23, c: k.c }, tailAt: [0.13, 0.17],
  // Four little rubber boots, for the mud.
  boot(r, q) { r.ball(0.135, 0.09, 0.18, q.trim, 0, 0.045, -0.02).can(0.125, 0.09, 0.125, q.trim, 0, 0.065, 0).can(0.142, 0.026, 0.142, CREAM, 0, 0.105, 0); },
  head(r, m, q) {
    r.ball(0.31, 0.28, 0.29, k.c, 0, 0.035, -0.06);
    if (q.far > 1) return;
    const sniffs = Math.sin(q.t * 13 + q.n) * 0.006 * (m.down + 0.4);
    r.push().move(0, 0.005 + sniffs, -0.2).rx(Math.PI / 2).can(0.155, 0.12, 0.125, k.snout, 0, 0, 0, 1, 0.4).pop();
    if (!q.far) for (const s of SIDES) r.ball(0.034, 0.055, 0.025, '#a8455c', s * 0.036, 0.008 + sniffs, -0.258);
    eyes(r, m, q, 0.27, 0.08, -0.156, 0.054); mouth(r, m, q, 0.13, 0.09, -0.055, -0.15, k.pink);
    for (const s of SIDES) { r.push().move(s * 0.095, 0.135, -0.03).rz(-s * (0.35 + m.flap * 0.4 + 0.3 * tick(q, 2.9 + s * 0.6, 0.3, s))).pill(0.13, 0.14, 0.055, k.ear ?? k.c, 0, 0.04, 0).move(0, 0.09, -0.005).rx(-0.95 - m.flap * 0.5 + 0.55 * Math.max(0, m.prick)).can(0.13, 0.14, 0.05, k.ear ?? k.c, 0, 0.04, 0, 0.2, 0.7).pop(); }
  },
  tail(r, m, q) { if (q.far > 1) return; r.rz(wags(m, 0.5)); const c = k.rump ?? k.c; r.bone(0, 0, 0, 0.02, 0.01, 0.055, 0.045, 0.04, c).bone(0.02, 0.01, 0.055, 0, 0.065, 0.07, 0.04, 0.035, c).bone(0, 0.065, 0.07, -0.03, 0.02, 0.095, 0.035, 0.025, c); },
  tack(r, m, q) {
    if (k.stripes && !q.far) for (const s of [-1, 0, 1]) r.push().move(s * 0.1, s ? 0.115 : 0.148, 0).ball(0.045, 0.05, 0.6, k.stripes).pop();
    if (!k.wings || q.far > 1) return;
    // No use to it whatever, though it tries.
    const beats = Math.sin(q.t * 26) * (0.2 + 0.8 * Math.max(m.air, m.go * 0.5, m.wag * 0.6));
    for (const s of SIDES) r.push().move(s * 0.13, 0.15, -0.05).rz(s * (0.75 + beats * 0.5)).rx(0.25).ball(0.2, 0.04, 0.16, '#ffffff', s * 0.07, 0, 0).ball(0.22, 0.034, 0.11, '#ffffff', s * 0.17, 0, 0.03).pop();
  },
});
const PINK = '#f7b3b0', PIGS = [
  pigOf({ c: PINK, pink: '#f59c9f', snout: '#ef8c93' }), pigOf({ c: '#38343f', pink: '#e79ba0', snout: '#c97a82', belly: PINK, leg: PINK, marks: { chest: [egg(0.355, 0.345, 0.2, PINK, 0, 0.065, 0.05)] } }), pigOf({ c: '#d9793f', pink: '#eda271', snout: '#c06a3c', ear: '#b85f2d' }),
  pigOf({ c: '#f6cfc4', pink: '#f3a9a2', snout: '#ef9a98', marks: { chest: dots(COAL, [[-1, 0.12, -0.04, 0.1], [1, 0.02, 0.05, 0.08], [0, 0, 0.02, 0.09]], 0.152, 0.206), rump: dots(COAL, [[-1, 0.02, 0.03, 0.09], [1, 0.12, -0.03, 0.12], [0, 0, 0.08, 0.08]], 0.162, 0.222) } }),
  pigOf({ c: '#a5703f', pink: '#c79465', snout: '#84553a', stripes: '#e9c58e', ear: '#84553a' }), pigOf({ c: '#fbd3da', pink: '#f7b0bf', snout: '#f29bb0', wings: true }),
];

// ---- Little goats
type Kid = { c: string; under: string; leg: string; hoof: string; head: string; ear: string; blaze?: string; horn?: string; rump?: string; back?: string; marks?: Build['marks']; daisies?: true };
const kidOf = (k: Kid): Build => ({
  hip: 0.36, out: 0.08, thick: 0.08, thin: 0.058, paw: [0.05, 0.075], fore: [k.c, k.leg, k.hoof], hind: [k.rump ?? k.c, k.leg, k.hoof],
  chest: [egg(0.24, 0.27, 0.31, k.c, 0, 0.03, 0)], rump: [egg(0.24, 0.26, 0.31, k.rump ?? k.c, 0, 0.035, 0.01)], belly: [0.205, 0.2, 0.03, k.rump ?? k.c, k.under],
  marks: { chest: [egg(0.17, 0.18, 0.16, k.under, 0, -0.01, -0.085), ...(k.back ? [egg(0.07, 0.06, 0.32, k.back, 0, 0.145, 0)] : []), ...(k.marks?.chest ?? [])], rump: [...(k.back ? [egg(0.07, 0.06, 0.32, k.back, 0, 0.145, 0)] : []), ...(k.marks?.rump ?? [])] },
  neck: { y: 0.12, z: -0.07, long: 0.17, up: 1.05, w: 0.115, h: 0.13, c: k.head },
  collar: k.daisies ? (r, long, _, q) => { if (q.far > 1) return; r.push().move(0, 0, -long * 0.35).push().rx(Math.PI / 2).can(0.16, 0.04, 0.175, '#4fa24a', 0, 0, 0, 1, 0.8).pop(); if (!q.far) for (const [x, y] of [[-0.075, 0.035], [0.075, 0.035], [-0.07, -0.05], [0.07, -0.05], [0, 0.09], [0, -0.09]]) r.ball(0.055, 0.055, 0.045, '#ffffff', x, y, 0).ball(0.024, 0.024, 0.056, GOLD, x, y, 0); r.pop(); }
    : band(0.145, 0.16, 0.4, (r, q, m) => { r.rx(-0.9 + 0.5 * Math.sin(q.t * 11) * Math.max(m.go, m.air)).can(0.09, 0.085, 0.09, GOLD, 0, -0.045, 0, 0.55, 0.5).ball(0.035, 0.035, 0.035, INK, 0, -0.095, 0); }),
  tailAt: [0.12, 0.12],
  head(r, m, q) {
    r.ball(0.2, 0.2, 0.23, k.head, 0, 0.035, -0.04).push().move(0, 0.01, -0.07); stem(r, 0.14, 0.13, 0.17, k.head, 0.75); r.pop();
    if (q.far > 1) return;
    r.ball(0.11, 0.09, 0.08, k.under, 0, -0.005, -0.205).ball(0.06, 0.032, 0.03, '#e79a98', 0, 0.022, -0.236); if (k.blaze) r.ball(0.07, 0.14, 0.23, k.blaze, 0, 0.065, -0.1);
    // Eyes with their middles on their sides.
    eyes(r, m, q, 0.18, 0.06, -0.108, 0.05, '#f2c14a'); mouth(r, m, q, 0.11, 0.1, -0.04, -0.13, k.under);
    if (!q.far) r.push().move(0, -0.08, -0.185).rx(Math.PI).can(0.05, 0.08, 0.045, k.under, 0, 0, 0, 0.2, 0.6).pop();
    for (const s of SIDES) {
      r.push().move(s * 0.055, 0.105, -0.01).rz(-s * 0.16).rx(0.35).can(0.048, 0.12, 0.048, k.horn ?? '#8f8578', 0, 0.045, 0, 0.35, 0.6).pop();
      // Held out to the sides, and flapping.
      r.push().move(s * 0.08, 0.075, 0).rz(s * (0.25 * m.prick - 0.25 - m.flap * 0.5 - 0.4 * tick(q, 2.6 + s * 0.5, 0.35, s))).ry(s * 0.35).ball(0.19, 0.04, 0.09, k.ear, s * 0.075, 0, 0).pop();
    }
  },
  tail(r, m, q) { r.rx(0.95 + 0.3 * m.tail - 1.2 * m.sad).ry(wags(m, 0.8) + 0.5 * tick(q, 2.3, 0.4) * Math.sin(q.t * 30)).ball(0.085, 0.055, 0.17, k.rump ?? k.c, 0, 0, 0.05); if (q.far < 2) r.ball(0.06, 0.03, 0.13, k.under, 0, -0.018, 0.05); },
});
const KIDS = [
  kidOf({ c: SNOW, under: '#ffffff', leg: '#efeae0', hoof: '#6b625c', head: SNOW, ear: '#f1e4d6' }), kidOf({ c: '#3a343c', under: '#d08a4c', leg: '#d08a4c', hoof: '#2a252c', head: '#3a343c', ear: '#d08a4c', blaze: '#d08a4c' }),
  kidOf({ c: SNOW, under: '#ffffff', leg: SNOW, hoof: '#5d5048', head: '#a4552f', ear: '#8a4425', blaze: SNOW }), kidOf({ c: '#c98f5a', under: '#f4dfc2', leg: '#e8c79c', hoof: '#54453d', head: '#c98f5a', ear: '#a87042', back: '#5c4033', marks: { chest: dots(CREAM, [[-1, 0.06, 0.02, 0.06], [1, 0.03, -0.04, 0.05], [1, 0.1, 0.06, 0.04]], 0.103, 0.146), rump: dots(CREAM, [[-1, 0.03, -0.03, 0.055], [-1, 0.1, 0.06, 0.05], [1, 0.05, 0.04, 0.065]], 0.103, 0.146) } }),
  kidOf({ c: '#8f939f', under: '#d5d8e0', leg: '#4a4c58', hoof: '#2c2d36', head: '#7b7f8c', ear: '#5c5f6b', blaze: '#e7e9ee', back: '#4a4c58' }), kidOf({ c: '#fff3d2', under: '#ffffff', leg: '#fbe6b4', hoof: '#e0a526', head: '#fff3d2', ear: '#fbe6b4', horn: '#ffc52e', daisies: true }),
];
/** By kind (kinds.ts), those on four legs, and then by coat. */
export const BUILDS: readonly (readonly Build[] | null)[] = [DOGS, null, null, FOXES, COONS, PIGS, KIDS, null];
/** Collars, scarves and boots. */
export const TRIMS = ['#e6483c', '#2f8fd8', '#ffc22e', '#3fb06a', '#9a5fd0', '#ff7bb0'] as const;
