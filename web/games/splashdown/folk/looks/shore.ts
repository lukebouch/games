// Those who live by the water: the lighthouse keeper and the fisherwoman.
import { SAIL } from '../act.ts';
import { HEAD, LB, LEAN, LL, LO, NOD, RB, RL, RO, SIT, SWAY, TIP, TURN, beat, face, lantern, swing, type Look } from '../doll.ts';
import { full, leg, upright } from './park.ts';

const INK = '#2d2a33', BRASS = '#d8a63c', STEEL = '#9aa3ae';

// ---- Old Wick
const NAVY = '#2f3f5e', WEATHERED = '#d79c6c', BEARD = '#f1efe9';
export const wick: Look = {
  hip: 0.6, chest: 0.92, neck: 0.96, wide: 0.33, apart: 0.12, deep: 0.2, sleeve: NAVY, cuff: '#24304a', hand: WEATHERED, arm: 0.66, scarf: '#c0503e',
  leg: (r, p, _s, hip) => { if (p.far > 1) r.box(0.18, hip, 0.2, INK, 0, -hip / 2, 0); else leg(r, hip, '#3a3a42', '#26222b', 0.18, 0.24); },
  trunk(r, p) {
    // Down to his shins, and wider the further down it goes.
    r.soft(0.72, 1.36, 0.54, NAVY, 0, 0.27, 0, 0.75, 0.74);
    if (p.far > 1) return;
    r.can(0.46, 0.12, 0.42, INK, 0, 0.92, 0);
    for (let i = 0; i < (p.far ? 2 : 4); i++) for (const s of [-1, 1]) r.ball(0.065, 0.065, 0.04, BRASS, s * 0.12, 0.12 + i * (p.far ? 0.42 : 0.19), -0.235 + i * 0.012);
    if (p.far) return;
        for (const s of [-1, 1]) r.soft(0.24, 0.07, 0.26, BRASS, s * 0.3, 0.95, 0, 0.9);
  },
  head(r, p) {
    r.soft(0.46, 0.48, 0.44, WEATHERED, 0, 0.26, 0, 0.95);
    if (p.far < 2) r.soft(0.5, 0.26, 0.28, BEARD, 0, 0.25, 0.1, 0.8);
    face(r, p, { skin: WEATHERED, at: 0.32, front: 0.225, brow: BEARD, nose: '#b57a4c', snout: 0.12, mouth: null });
    // It has had longer to grow than most people have had.
    r.push().move(0, -0.12, -0.19).rx(Math.PI).soft(0.52, 0.72, 0.24, BEARD, 0, 0, 0, 1, 0.3).pop();
    if (!p.far) { const say = p.talk < 1.6 ? Math.abs(Math.sin(p.talk * 15)) * 0.06 : 0; r.pill(0.15, 0.07, 0.07, BEARD, 0.08, 0.2 + say * 0.3, -0.27).pill(0.15, 0.07, 0.07, BEARD, -0.08, 0.2 + say * 0.3, -0.27).box(0.1, 0.03 + say, 0.02, '#6b2b30', 0, 0.155, -0.285); }
    if (p.less === 'hat') { r.can(0.3, 0.05, 0.3, BEARD, 0, 0.515, 0.06); return; }
    r.can(0.52, 0.14, 0.5, INK, 0, 0.51, 0).can(0.52, 0.2, 0.5, '#f4f1ea', 0, 0.65, 0.01, 1.28, 0.6);
    if (p.far < 2) r.soft(0.42, 0.05, 0.24, INK, 0, 0.47, -0.28, 1).ball(0.15, 0.13, 0.05, BRASS, 0, 0.56, -0.26);
  },
  hold(r, p, s) {
    if (full(p)) return;
    // The lamp goes wherever he does.
    if (s < 0) { if (p.act === 1 && p.rest >= 0) return; upright(r, p, -1).limb(0, -0.9, 0, 0, 1.05, 0, 0.05, '#7a5a3c').pill(0.05, 0.05, 0.34, INK, 0, 1.05, -0.14).move(0, 1.0, -0.28).scale(1.35); hung(r, p); return; }
    if (p.act === 2 && p.rest >= 0) upright(r, p, 1).ball(0.13, 0.13, 0.04, BRASS, 0, 0.02, -0.06).ball(0.1, 0.1, 0.045, '#f4f1ea', 0, 0.02, -0.06).box(0.015, 0.04, 0.05, INK, 0, 0.035, -0.065);
  },
  work(j, p) { j[SIT] = 0.18; j[LEAN] = 0.34; j[RL] = 1.5; j[RB] = 0.65; j[RO] = -0.12; j[LL] = 1.6; j[LB] = 0.3; j[LO] = -0.12; j[NOD] = 0.26; j[TURN] = Math.sin(p.t * 0.3) * 0.3; j[TIP] = 0.1; },
  // The time, by a watch that stopped, and then the sky, which has not.
  habit(j, p) { const u = swing(beat(p.t, 6)); j[RL] = 0.95; j[RB] = 1.35; j[RO] = -0.3; j[LL] = 0.35; j[LB] = 0.5; j[LO] = 0.25; j[NOD] = -0.35 + u * 0.75; j[HEAD] = u * 0.3; },
};
/** A lamp hanging from its hook, whatever the pole does. */
function hung(r: Parameters<Look['head']>[0], p: Parameters<Look['head']>[1]) {
  const c = '#3a3a42';
  r.pill(0.03, 0.12, 0.03, c, 0, -0.05, 0).can(0.2, 0.05, 0.2, c, 0, -0.13, 0).can(0.12, 0.05, 0.12, c, 0, -0.09, 0).can(0.22, 0.04, 0.22, c, 0, -0.37, 0);
  p.glow(true); r.can(0.14, 0.2, 0.14, p.dark ? '#ffe2a0' : '#ffd07a', 0, -0.25, 0); p.glow(false);
  if (!p.far) for (const x of [-0.085, 0.085]) for (const z of [-0.085, 0.085]) r.pill(0.025, 0.2, 0.025, c, x, -0.25, z);
}

// ---- Nell Haddock
const OIL = '#dcb848', DARK = '#bf9a35', RUDDY = '#d79c6c', PLAIT = '#b9b4ad';
export const nell: Look = {
  hip: 0.44, chest: 0.66, neck: 0.7, wide: 0.4, apart: 0.15, deep: 0.25, sleeve: OIL, cuff: DARK, hand: RUDDY, thick: 0.19, scarf: '#3f6f7d',
  leg: (r, p, _s, hip) => { if (p.far > 1) r.box(0.24, hip, 0.28, '#3f5a45', 0, -hip / 2, 0); else r.can(0.25, hip - 0.04, 0.27, '#3f5a45', 0, -hip / 2, 0).soft(0.27, 0.16, 0.42, '#3f5a45', 0, -hip + 0.08, -0.07, 0.8); },
  trunk(r, p) {
    r.soft(0.86, 0.92, 0.64, OIL, 0, 0.24, 0, 0.75, 0.72);
    if (p.far > 1) return;
    r.can(0.5, 0.13, 0.5, DARK, 0, 0.67, 0);
    if (p.far) return;
    for (let i = 0; i < 4; i++) r.pill(0.14, 0.05, 0.05, '#5d4d36', 0, 0.02 + i * 0.16, -0.3 + i * 0.018);
    for (const s of [-1, 1]) r.pill(0.2, 0.05, 0.05, DARK, s * 0.24, 0.1, -0.28);
    // Lunch, or bait. She has never said.
    r.box(0.07, 0.24, 0.03, '#8fa7b0', -0.36, 0.0, -0.1).box(0.12, 0.05, 0.03, '#8fa7b0', -0.36, -0.13, -0.1).pill(0.02, 0.02, 0.035, INK, -0.35, 0.07, -0.1);
  },
  head(r, p) {
    r.soft(0.5, 0.46, 0.46, RUDDY, 0, 0.25, 0, 0.95);
    if (p.far < 2) { r.up(0.54, 0.2, 0.3, PLAIT, 0, 0.18, 0.1); for (const s of [-1, 1]) r.push().move(s * 0.27, 0.2, 0.02).rz(s * 0.12).can(0.12, 0.42, 0.12, PLAIT, 0, -0.22, 0).can(0.13, 0.05, 0.13, '#3f6f7d', 0, -0.38, 0).ball(0.09, 0.09, 0.09, PLAIT, 0, -0.45, 0).pop(); }
    face(r, p, { skin: RUDDY, at: 0.27, front: 0.235, brow: '#8d8780', nose: '#b57a4c', snout: 0.11, cheeks: '#b57a4c', mouth: 0.1 });
    if (!p.far && p.talk > 1.6) r.push().move(0.1, 0.09, -0.27).rx(-0.2).pill(0.03, 0.03, 0.2, '#5d4030', 0, 0, -0.06).can(0.08, 0.1, 0.08, '#5d4030', 0, 0.02, -0.18).pop();
    if (p.less === 'hat') { r.up(0.54, 0.1, 0.5, PLAIT, 0, 0.42, 0).can(0.2, 0.16, 0.2, PLAIT, 0, 0.58, 0.1); return; }
    // Brim up at the front and halfway down her back.
    r.dome(0.6, 0.36, 0.58, OIL, 0, 0.42, 0).push().move(0, 0.43, 0.1).rx(0.22).can(0.86, 0.06, 0.96, OIL, 0, 0, 0, 0.9).pop();
    if (p.far < 2) r.can(0.615, 0.07, 0.595, DARK, 0, 0.5, 0);
  },
  hold(r, p, s) {
    if (s < 0) { if (p.dark && !full(p) && p.act !== SAIL) lantern(r, p); return; }
    if (full(p) || p.act === SAIL || p.act === 2 && p.rest >= 0) return;
    // Over her shoulder on the way, and out over the water once she is there. Its line is drawn with the float (props.ts).
    upright(r, p, 1);
    if (p.act === 1 && p.rest >= 0) r.rx(-0.95 + Math.sin(p.t * 0.9) * 0.05); else r.rx(0.7);
    r.limb(0, -0.28, 0, 0, 0.9, 0, 0.045, '#8a5a34').limb(0, 0.9, 0, 0, 2.1, 0, 0.026, '#a9793f').ball(0.11, 0.11, 0.09, STEEL, 0.05, -0.1, 0.03);
    for (let i = 0; i < 3; i++) p.tip[i] = r.m[9 + i] + r.m[3 + i] * 2.1;
  },
  work(j, p) { const u = Math.sin(p.t * 0.9) * 0.05; j[SIT] = 0.8; j[LEAN] = 0.12; j[RL] = 0.95 + u; j[RB] = 0.35; j[RO] = -0.05; j[LL] = 0.6; j[LB] = 0.7; j[LO] = -0.05; j[NOD] = -0.1; j[HEAD] = Math.sin(p.t * 0.23) * 0.25; },
  // It was this big. It gets bigger.
  habit(j, p) { const u = swing(beat(p.t, 3.2)); j[SIT] = 0; j[LL] = j[RL] = 1.45; j[LO] = j[RO] = 0.05 + u * 0.65; j[LB] = j[RB] = 0.15; j[LEAN] = -0.06; j[NOD] = 0.12; j[SWAY] = Math.sin(p.t * 2) * 0.05; },
};
