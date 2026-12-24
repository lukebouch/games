// Those who are at it for the good of others: the baker, the painter and the one-man band.
import type { Rig } from '../../../../kit/three/rig.ts';
import { tint } from '../../../paintball/models.ts';
import { DANCE } from '../act.ts';
import { HEAD, LB, LEAN, LIFT, LL, LO, NOD, RB, RL, RO, SIT, SWAY, TIP, TURN, beat, face, swing, type Look, type Pose } from '../doll.ts';
import { full, leg, upright } from './park.ts';

const INK = '#2d2a33', BRASS = '#d8a63c', GILT = '#e6bd5a', WOOD = '#a9793f';

// ---- Dolly Crumb
const CANDY = '#cf7f8c', APRON = '#f6f1e6', ROSY = '#f3cda6', RUST = '#a8492f', DOUGH = '#e8c48c';
export const dolly: Look = {
  hip: 0.34, chest: 0.66, neck: 0.72, wide: 0.44, apart: 0.17, deep: 0.35, sleeve: CANDY, cuff: APRON, hand: ROSY, thick: 0.2, arm: 0.48, scarf: '#6d8fa8', brolly: '#c98a4a',
  leg: (r, p, _s, hip) => { if (p.far > 1) { r.box(0.2, hip, 0.24, APRON, 0, -hip / 2, 0); return; } r.can(0.19, hip, 0.2, APRON, 0, -hip / 2, 0).soft(0.25, 0.14, 0.38, '#7a3f38', 0, -hip + 0.07, -0.05, 0.9); },
  trunk(r, p) {
    // As wide as she is tall, very nearly, and all of it bun.
    r.soft(1.06, 0.9, 0.86, CANDY, 0, 0.3, 0, 0.9, 0.62);
    if (p.far > 1) { r.box(0.6, 0.6, 0.05, APRON, 0, 0.2, -0.38); return; }
    r.push().move(0, 0.12, -0.375).rx(-0.18).soft(0.68, 0.52, 0.08, APRON, 0, 0, 0, 0.9).pop().push().move(0, 0.52, -0.3).rx(-0.18).soft(0.42, 0.34, 0.07, APRON, 0, 0, 0, 0.9).pop().soft(0.9, 0.08, 0.74, APRON, 0, 0.36, 0, 0.9);
    if (p.far) return;
    r.soft(0.3, 0.17, 0.05, CANDY, 0, 0.12, -0.41, 0.9).box(0.2, 0.12, 0.05, APRON, 0.12, 0.34, 0.39).box(0.2, 0.12, 0.05, APRON, -0.12, 0.34, 0.39).box(0.07, 0.26, 0.04, APRON, 0.06, 0.18, 0.4).box(0.07, 0.26, 0.04, APRON, -0.06, 0.18, 0.4);
    // Flour, by the hand.
    r.ball(0.16, 0.14, 0.05, '#ffffff', 0.42, 0.12, -0.34).can(0.42, 0.1, 0.42, APRON, 0, 0.7, 0);
  },
  head(r, p) {
    r.soft(0.56, 0.48, 0.5, ROSY, 0, 0.26, 0, 0.95);
    if (p.far < 2) { r.soft(0.62, 0.3, 0.36, RUST, 0, 0.29, 0.12, 0.8).soft(0.34, 0.26, 0.2, RUST, 0, 0.16, 0.34, 0.8); for (const s of [-1, 1]) r.soft(0.12, 0.16, 0.14, RUST, s * 0.29, 0.38, -0.16, 0.8).can(0.12, 0.13, 0.12, RUST, s * 0.31, 0.24, -0.1); }
    face(r, p, { skin: ROSY, at: 0.29, front: 0.255, apart: 0.13, brow: RUST, cheeks: '#e58a78', nose: '#d79c6c', mouth: 0.11 });
    // It rose.
    r.can(0.56, 0.18, 0.52, APRON, 0, 0.56, 0);
    const lag = p.pace * Math.sin(p.step) * 0.06;
    if (p.less === 'hat') return;
    r.push().move(0, 0.62, 0).rz(lag).ball(0.8, 0.52, 0.76, APRON, 0.02, 0.2, 0);
    r.pop();
  },
  hold(r, p, s) {
    if (full(p)) return;
    if (p.act === 2 && p.rest >= 0) { if (s > 0 && p.far < 2) { const u = p.t % 1.5 / 1.5, h = Math.sin(u * Math.PI) * 0.75; upright(r, p, 1).move(-0.42, 0.14 + h, -0.1).ry(p.t * 9).rz(0.12).box(0.52 + h * 0.2, 0.06, 0.4 + h * 0.2, DOUGH).box(0.4 + h * 0.2, 0.06, 0.52 + h * 0.2, DOUGH); } return; }
    if (s > 0 && p.act !== 9) upright(r, p, 1).rz(0.5).rx(-0.4).limb(-0.0, -0.3, 0, 0, 0.34, 0, 0.12, WOOD).limb(0, -0.42, 0, 0, -0.28, 0, 0.05, tint(WOOD, 0.75)).limb(0, 0.32, 0, 0, 0.46, 0, 0.05, tint(WOOD, 0.75));
  },
  // One bun a little to the left, and then back.
  work(j, p) { const u = beat(p.t, 1.6); j[LEAN] = 0.16; j[LL] = 1.05 + u * 0.25; j[RL] = 1.3 - u * 0.25; j[LO] = -0.1; j[RO] = 0.05; j[LB] = 0.5; j[RB] = 0.45; j[TURN] = Math.sin(p.t * 0.8) * 0.22; j[NOD] = -0.2; j[SWAY] = Math.sin(p.t * 1.6) * 0.04; },
  habit(j, p) { const u = p.t % 1.5 / 1.5, h = Math.sin(u * Math.PI); j[LL] = j[RL] = 1.1 + (1 - h) * 0.5; j[LO] = j[RO] = 0.02; j[LB] = j[RB] = 1; j[NOD] = h * 0.4; j[SIT] = (1 - h) * 0.16; j[SWAY] = Math.sin(p.t * 4) * 0.05; },
};

// ---- Ottoline Daub
const LILAC = '#a893c4', IVORY = '#f3cda6', BOB = '#231d22', SPLOTS = [['#d8553f', -0.18, 0.3], ['#e0b03c', 0.14, 0.42], ['#3f8fa8', 0.2, 0.14], ['#5f9a55', -0.12, 0.06], ['#d8553f', 0.05, -0.12], ['#3f8fa8', -0.26, -0.14], ['#e0b03c', 0.28, -0.1]] as const;
export const ottoline: Look = {
  hip: 0.5, chest: 0.66, neck: 0.72, wide: 0.35, apart: 0.12, deep: 0.23, sleeve: '#efe9dd', hand: IVORY, thick: 0.16, arm: 0.6, scarf: '#d8553f', brolly: '#3a3440',
  leg: (r, p, _s, hip) => { if (p.far > 1) r.box(0.16, hip, 0.18, BOB, 0, -hip / 2, 0); else leg(r, hip, '#4a4050', '#8a2f35', 0.15, 0.1); },
  trunk(r, p) {
    r.soft(0.86, 0.95, 0.68, LILAC, 0, 0.21, 0, 0.8, 0.56);
    if (p.far > 1) return;
    // A bow as big as her opinions.
    for (const s of [-1, 1]) { r.push().move(s * 0.13, 0.62, -0.23).rz(s * 0.3).ball(0.26, 0.2, 0.1, '#d8553f').pop(); if (!p.far) r.push().move(s * 0.05, 0.48, -0.23).rz(s * 0.2).box(0.07, 0.24, 0.03, '#b8432f').pop(); }
    r.soft(0.08, 0.1, 0.09, '#b8432f', 0, 0.62, -0.24, 0.8);
    if (p.far) return;
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const l = s < 0 ? LL : RL; r.push().move(s * 0.35, 0.6, 0).rz(s * p.j[l + 1]).rx(p.j[l]).can(0.185, 0.035, 0.185, BOB, 0, -0.02 - i * 0.075, 0).pop(); }
    for (const [c, x, y] of SPLOTS) { r.ball(0.1, 0.1, 0.05, c, x, y, -0.29 + (y + 0.2) * 0.13); }
    r.box(0.26, 0.2, 0.03, tint(LILAC, 0.85), 0, 0.12, -0.265).pill(0.025, 0.2, 0.025, WOOD, -0.05, 0.26, -0.27).pill(0.025, 0.24, 0.025, WOOD, 0.04, 0.28, -0.27).box(0.04, 0.06, 0.04, '#3f8fa8', 0.04, 0.41, -0.27);
  },
  head(r, p) {
    r.soft(0.46, 0.48, 0.44, IVORY, 0, 0.26, 0, 0.95);
    if (p.far < 2) { r.soft(0.56, 0.44, 0.38, BOB, 0, 0.27, 0.1, 1).pill(0.52, 0.13, 0.12, BOB, 0, 0.43, -0.2); for (const s of [-1, 1]) r.soft(0.1, 0.4, 0.32, BOB, s * 0.25, 0.25, -0.05, 1); }
    face(r, p, { skin: IVORY, at: 0.29, front: 0.225, brow: BOB, cheeks: '#e9a596', snout: 0.075, mouth: null });
    if (!p.far) { const say = p.talk < 1.6 ? Math.abs(Math.sin(p.talk * 17)) * 0.08 : 0; r.box(0.1, 0.045 + say, 0.02, '#b8323a', 0, 0.115, -0.226); for (const s of [-1, 1]) r.box(0.03, 0.1, 0.1, '#e0b03c', s * 0.3, 0.12, -0.08); r.box(0.06, 0.05, 0.02, '#3f8fa8', -0.15, 0.2, -0.228); }
    if (p.less === 'hat') { r.up(0.52, 0.1, 0.5, BOB, 0, 0.45, 0.02); return; }
    // As flat as a plate, and over one ear.
    r.push().move(0.06, 0.5, 0.02).rz(-0.24).can(0.52, 0.1, 0.5, '#2f2a38', -0.05, -0.02, 0).ball(0.88, 0.26, 0.86, '#2f2a38', 0.08, 0.08, 0).pill(0.05, 0.12, 0.05, '#2f2a38', 0.1, 0.24, 0).pop();
  },
  hold(r, p, s) {
    if (full(p)) return;
    if (s < 0) { if (p.wet) return; upright(r, p, -1).move(0.02, 0.06, -0.12).rx(0.35).box(0.44, 0.03, 0.34, WOOD).box(0.34, 0.032, 0.42, WOOD); if (p.far < 2) for (const [x, z, c] of [[-0.14, -0.1, '#d8553f'], [0, -0.15, '#e0b03c'], [0.13, -0.08, '#3f8fa8'], [-0.15, 0.06, '#5f9a55'], [0.1, 0.1, '#ffffff'], [-0.02, 0.0, LILAC]] as const) r.can(0.08, 0.035, 0.08, c, x, 0.025, z); return; }
    if (p.less === 'brush') return;
    // Longer than it need be, for the look of it.
    if (p.act === 1 && p.rest >= 0) r.rx(-1.5); else upright(r, p, 1);
    r.limb(0, -0.16, 0, 0, 0.4, 0, 0.032, WOOD).box(0.045, 0.06, 0.045, '#b9c0c8', 0, 0.42, 0).soft(0.05, 0.1, 0.05, SPLOTS[Math.floor(p.t / 4) % 4][0], 0, 0.5, 0, 0.8);
  },
  work(j, p) {
    // Dabs, then stands back from it to see what has been done.
    const u = p.t % 6, back = u > 4.2 ? swing((u - 4.2) * 2) * (u > 5.6 ? (6 - u) / 0.4 : 1) : 0, dab = Math.sin(p.t * 6.5) * (1 - back);
    j[RL] = 1.42 + dab * 0.12 - back * 0.5; j[RB] = 0.3 + back * 0.9; j[RO] = Math.sin(p.t * 1.1) * 0.22; j[LL] = 0.75; j[LB] = 0.95; j[LO] = 0.12; j[LEAN] = 0.1 - back * 0.26; j[HEAD] = Math.sin(p.t * 1.1) * 0.2; j[TIP] = back * 0.35; j[NOD] = 0.04;
  },
  // One eye shut and a thumb out, at whatever it is.
  habit(j, p) { j[RL] = 1.55; j[RB] = 0.05; j[RO] = Math.sin(p.t * 1.3) * 0.18; j[LL] = 0.7; j[LB] = 1; j[LO] = 0.15; j[LEAN] = -0.12; j[TIP] = 0.3; j[TURN] = Math.sin(p.t * 0.7) * 0.4; j[HEAD] = 0.1; },
};

// ---- Professor Oompah
const REDCOAT = '#9c3a44', FACE = '#d79c6c', WAX = '#3a2a24';
/** Round and round, over his shoulder, and out over his head. */
function tuba(r: Rig, p: Pose) {
  const puff = p.act === 1 && p.rest >= 0 || p.act === DANCE ? Math.max(0, Math.sin(p.t * 7.4)) * 0.06 : 0;
  // The coil he stands in, from his left hip over his right shoulder.
  r.push().move(0.02, 0.4, 0).rz(-0.62);
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; if (p.far > 1 && i % 2) continue; r.push().move(Math.cos(a) * 0.55, 0, Math.sin(a) * 0.44).ry(-a).pill(0.13, 0.13, 0.42, i % 2 ? GILT : BRASS).pop(); }
  r.pop();
  r.limb(0.5, 0.72, 0.1, 0.56, 1.72, 0.2, 0.16, BRASS).limb(0.56, 1.66, 0.2, 0.62, 2.02, 0.06, 0.2, GILT);
  // And the bell of it, which looks where he does, past his hat.
  r.push().move(0.66, 2.1, -0.06).ry(-0.2).rx(0.14).rz(-0.1).scale(1 + puff);
  if (p.far > 1) { r.box(1, 1, 0.2, GILT, 0, 0, -0.1).pop(); return; }
  r.soft(0.3, 0.3, 0.24, BRASS, 0, 0, 0.1, 0.8);
  if (!p.far) disc(r, 0.56, 0.14, BRASS, 0, true);
  disc(r, 0.84, 0.08, BRASS, -0.1, !p.far); disc(r, 1.12, 0.05, GILT, -0.17, !p.far); disc(r, 0.86, 0.02, tint(BRASS, 0.8), -0.195, !p.far); disc(r, 0.52, 0.02, tint(BRASS, 0.58), -0.202, !p.far); r.ball(0.24, 0.24, 0.02, '#4a3416', 0, 0, -0.208);
  r.pop();
}
/** Round, or as good as, looking along z. */
function disc(r: Rig, w: number, d: number, c: string, z: number, fine: boolean) { if (!fine) { r.box(w * 0.92, w * 0.62, d, c, 0, 0, z).box(w * 0.62, w * 0.92, d * 0.99, c, 0, 0, z); return; } r.push().move(0, 0, z); for (let i = 0; i < 4; i++) r.box(w, w * 0.414, d * (1 - i * 0.012), c).rz(Math.PI / 4); r.pop(); }
/** Behind him, worked by a string to one heel. */
function drum(r: Rig, p: Pose) {
  const hit = p.act === 1 && p.rest >= 0 || p.act === DANCE ? Math.max(0, Math.sin(p.t * 7.4 + Math.PI)) : p.pace * Math.max(0, Math.sin(p.step));
  r.push().move(0, 0.34, 0.52);
  if (p.far > 1) { r.soft(0.5, 0.8, 0.8, '#f1ead8', 0, 0, 0, 0.8).pop(); return; }
  r.push().ry(Math.PI / 2); disc(r, 0.84, 0.4, '#7f2d38', 0, !p.far); disc(r, 0.88, 0.06, GILT, 0.17, !p.far); disc(r, 0.88, 0.06, GILT, -0.17, !p.far); disc(r, 0.76, 0.46, '#f1ead8', 0, !p.far); disc(r, 0.26, 0.47, REDCOAT, 0, false); r.pop();
  for (const s of [-1, 1]) r.push().move(s * 0.36, 0.46, 0).rz(s * (0.5 - hit * 0.42)).pill(0.03, 0.44, 0.03, WOOD, 0, -0.2, 0).ball(0.13, 0.13, 0.13, '#f6f1e6', 0, -0.42, 0).pop();
  r.pop();
}
export const oompah: Look = {
  hip: 0.5, chest: 0.66, neck: 0.72, wide: 0.4, apart: 0.16, deep: 0.27, sleeve: REDCOAT, cuff: GILT, hand: '#f6f1e6', scarf: '#4f7a55', brolly: '#b8862f',
  leg(r, p, s, hip) {
    if (p.far > 1) { r.box(0.22, hip, 0.24, '#37425c', 0, -hip / 2, 0); return; }
    leg(r, hip, '#37425c', INK, 0.22, 0.12); r.box(0.02, hip - 0.12, 0.08, GILT, s * 0.12, -(hip - 0.12) / 2, 0);
    // A cymbal inside each knee.
    if (!p.far) r.box(0.03, 0.3, 0.3, GILT, -s * 0.13, -hip * 0.46, -0.03).soft(0.06, 0.09, 0.09, BRASS, -s * 0.13, -hip * 0.46, -0.03, 0.8);
  },
  trunk(r, p) {
    r.soft(0.7, 0.7, 0.5, REDCOAT, 0, 0.35, 0, 0.85).up(0.74, 0.12, 0.54, INK);
    drum(r, p); tuba(r, p);
    if (p.far > 1) return;
    r.box(0.14, 0.11, 0.03, GILT, 0, 0.06, -0.28);
    if (p.far) return;
    for (let i = 0; i < 4; i++) r.box(0.46 - i * 0.03, 0.035, 0.03, GILT, 0, 0.2 + i * 0.12, -0.26).ball(0.05, 0.05, 0.05, BRASS, 0, 0.2 + i * 0.12, -0.27);
    for (const s of [-1, 1]) r.ball(0.3, 0.14, 0.32, GILT, s * 0.39, 0.7, 0);
  },
  head(r, p) {
    r.soft(0.5, 0.46, 0.46, FACE, 0, 0.25, 0, 0.95);
    if (p.far < 2) r.soft(0.54, 0.26, 0.3, WAX, 0, 0.27, 0.11, 0.8);
    const blows = p.act === 1 && p.rest >= 0, puff = blows ? 0.06 + Math.max(0, Math.sin(p.t * 7.4)) * 0.07 : 0;
    face(r, p, { skin: FACE, at: 0.3, front: 0.235, brow: WAX, nose: '#b57a4c', snout: 0.12, cheeks: '#f0958c', mouth: blows ? null : 0.09 });
    if (p.far < 2) for (const s of [-1, 1]) { r.pill(0.19, 0.08, 0.08, WAX, s * 0.1, 0.17, -0.26).ball(0.07, 0.07, 0.05, WAX, s * 0.21, 0.2, -0.26).soft(0.05, 0.09, 0.05, WAX, s * 0.25, 0.26, -0.26, 0.8); if (blows) r.ball(0.12 + puff, 0.15, 0.1 + puff, '#f0958c', s * (0.2 + puff * 0.4), 0.13, -0.2); }
    if (blows && !p.far) r.limb(0, 0.1, -0.28, 0.2, 0, -0.42, 0.05, GILT).ball(0.1, 0.1, 0.05, GILT, 0, 0.1, -0.27);
    // Fur, braid, a plume, and a strap to stop it getting away.
    r.can(0.53, 0.1, 0.51, INK, 0, 0.5, 0).soft(0.36, 0.05, 0.24, INK, 0, 0.47, -0.27, 1);
    if (p.less === 'hat') return;
    r.can(0.5, 0.42, 0.48, REDCOAT, 0, 0.74, 0, 1.08).can(0.58, 0.08, 0.56, GILT, 0, 0.95, 0);
    if (p.far < 2) r.ball(0.17, 0.17, 0.03, GILT, 0, 0.76, -0.25).pill(0.4, 0.03, 0.03, GILT, 0, 0.6, -0.25);
    r.soft(0.15, 0.42, 0.15, '#f6f1e6', 0, 1.15, -0.2, 1, 1);
  },
  hold(r, p, s) {
    if (full(p) || p.far) return;
    if (s < 0 && p.less !== 'drumstick' || s > 0) upright(r, p, s).rx(-0.9).limb(0, -0.08, 0, 0, 0.36, 0, 0.035, WOOD).ball(0.07, 0.07, 0.07, '#f6f1e6', 0, 0.38, 0);
  },
  // Left, right, left, and every bit of him on the beat.
  work(j, p) { const b = p.t * 7.4, u = Math.sin(b / 2); j[LIFT] = Math.abs(u) * 0.06; j[SWAY] = u * 0.1; j[RL] = 1.2 + Math.sin(b) * 0.25; j[RB] = 0.95; j[RO] = -0.2; j[LL] = 1.1 - Math.sin(b) * 0.25; j[LB] = 0.95; j[LO] = -0.1; j[NOD] = Math.sin(b) * 0.06; j[LEAN] = -0.05; j[TURN] = Math.sin(b / 8) * 0.35; },
  habit(j, p) { const b = p.t * 7.4; j[TURN] = p.rest * 2.4 % (Math.PI * 2); j[LIFT] = Math.abs(Math.sin(b / 2)) * 0.1; j[LL] = j[RL] = 1.7 + Math.sin(b) * 0.2; j[LO] = j[RO] = 0.8; j[HEAD] = 0; j[SIT] = 0; j[TIP] = Math.sin(b / 2) * 0.12; },
};
