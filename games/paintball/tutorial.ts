import * as G from './rules.ts';
import { C } from './look.ts';
import { POSE, cloth, fighter, grenade, hands, helicopter, sentry, banner, type Hold, type Pose } from './models.ts';
import { Sketch } from './sketch.ts';
import { ROLE, drawGun } from './hud.ts';
import { chance } from './chance.ts';
import { ramp, type Kit, type Picture, type Step, type Tutorial } from '../../shared/client/tutorial.ts';
import { COLORS, type Settings } from '../../shared/protocol.ts';

const W = 1000, H = 562.5, VIEW: Picture['view'] = [0, 0, W], [RED, BLUE] = G.TEAM_COLORS, WOOD = '#c98d4d', DARK = '#a96f38';
const GRASS = ['#78bd4e', '#83c957'];
function field(k: Kit, set: (s: Sketch) => void) {
  const g = k.g, s = new Sketch(g, W, H);
  g.save(); g.beginPath(); g.rect(0, 0, W, H); g.clip();
  k.box(0, 0, W, H, '#7fd0f2');
  set(s);
  g.restore();
  return s;
}
const ground = (s: Sketch) => { s.layer = 0; s.flat(-60, -60, 60, 12, 0, GRASS[0]); s.paint(); s.layer = 0; for (let x = -15; x < 15; x += 3) for (let z = -15; z < 9; z += 3) if ((x + z) / 3 & 1) s.flat(x, z, x + 3, z + 3, 0, GRASS[1]); s.paint(); };
const man = (s: Sketch, x: number, y: number, z: number, yaw: number, p: Partial<Pose>) => { s.rig.reset().move(x, y, z).ry(yaw); fighter(s.rig, { ...POSE, ...p }); };
const crate = (s: Sketch, x: number, z: number, w = 1.4) => { s.rig.reset().up(w, w, w, WOOD, x, 0, z).up(w + 0.1, 0.16, w + 0.1, DARK, x, w - 0.16, z).up(w + 0.1, 0.16, w + 0.1, DARK, x, 0, z); };
const cover = (s: Sketch, x: number, z: number, w: number, d: number, c: string, h = 1.3) => { s.rig.reset().up(w, h, d, c, x, 0, z).up(w + 0.12, 0.14, d + 0.12, C.cream, x, h - 0.02, z); };
const tree = (s: Sketch, x: number, z: number, k = 1) => { s.rig.reset().up(0.7 * k, 2.4 * k, 0.7 * k, '#8c5a35', x, 0, z).up(3 * k, 1.6 * k, 3 * k, '#3f9148', x, 2 * k, z).up(2.1 * k, 1.3 * k, 2.1 * k, '#4faa52', x, 3.5 * k, z).up(k, 0.8 * k, k, '#66bd5c', x, 4.8 * k, z); };
const fence = (s: Sketch, z: number) => { for (let x = -14; x <= 14; x += 2.5) s.rig.reset().up(0.25, 1.5, 0.25, C.cream, x, 0, z); for (const y of [0.5, 1.1]) s.rig.reset().up(28, 0.2, 0.1, C.cream, 0, y, z); };
const HOLD: Hold = { c: BLUE, outfit: 0, ammo: G.HOPPER, reload: -1, kick: 0, bobX: 0, bobY: 0, lagX: 0, lagY: 0, tall: false, draw: 0, item: G.RIFLE, aim: 0 };
/** Your own hands, drawn over everything painted so far. */
const mine = (s: Sketch, h: Partial<Hold>) => { s.paint(); s.eye(0, 0, 0, 0, 0, 62); s.stacked = true; hands(s.rig.reset(), { ...HOLD, ...h }); s.paint(); };
/** The crosshair. `gap` is how far its arms stand from the middle: wider the more a shot can miss. */
const cross = (k: Kit, hit = false, gap = 6) => {
  const x = W / 2, y = H / 2;
  const arms = (c: string, from: number, to: number, w: number) => { k.g.fillStyle = c; for (const a of [-to, from]) { k.g.fillRect(x + a, y - w / 2, to - from, w); k.g.fillRect(x - w / 2, y + a, w, to - from); } };
  arms(C.navy, gap, gap + 14, 10); arms('#fff', gap + 2.5, gap + 11.5, 5);
  if (hit) for (const [i, j] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) k.line(x + i * 20, y + j * 20, x + i * 32, y + j * 32, '#fff', 6);
};
const blot = (s: Sketch, x: number, y: number, z: number, c: string, seed: number, size = 0.09) => { const r = chance(seed); for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) if (Math.hypot(i, j) + r() * 1.8 - 0.9 < 3.2) s.rig.reset().box(size, size, 0.02, c, x + i * size, y + j * size, z); };
const ammoBar = (k: Kit, n: number, c: string) => { for (let i = 0; i < 20; i++) { k.box(26 + i * 17, 500, 13, 34, C.navy); k.box(29 + i * 17, 503, 7, 28, i < Math.ceil(n * 20 / G.HOPPER) ? c : '#ffffff88'); } k.box(374, 494, 66, 46, C.navy); k.say(String(n), 407, 518, { size: 3.4, edge: null }); };
const pic = (loop: number, at: number, draw: Picture['draw']): Picture => ({ view: VIEW, loop, still: at, draw });
const ease = (x: number) => x * x * (3 - 2 * x);
/** 0 to 1 from `a` to `b`, starting and stopping gently. */
const span = (t: number, a: number, b: number) => ease(ramp(t, a, b));
const lerp = (a: number, b: number, f: number) => a + (b - a) * f;
/** The yaw that turns someone at one spot to face another. */
const facing = (x0: number, z0: number, x1: number, z1: number) => Math.atan2(x0 - x1, z0 - z1);
/** A paintball fired at `at` seconds from one point to another, taking `fly` seconds, or nothing if it isn't in the air. */
const shot = (s: Sketch, t: number, at: number, from: number[], to: number[], c: string, fly = 0.3) => {
  const u = (t - at) / fly;
  if (u > 0 && u < 1) s.rig.reset().move(lerp(from[0], to[0], u), lerp(from[1], to[1], u) + Math.sin(u * Math.PI) * 0.15, lerp(from[2], to[2], u)).ry(t * 9).box(0.15, 0.15, 0.15, c);
};
/** Paint bursting where a ball landed, for a moment after `at`. */
const burst = (s: Sketch, t: number, at: number, x: number, y: number, z: number, c: string) => {
  const b = t - at;
  if (b > 0 && b < 0.25) for (let i = 0; i < 6; i++) s.rig.reset().box(0.09, 0.09, 0.09, c, x + Math.cos(i * 1.05) * b * 2.4, y + Math.sin(i * 1.05) * b * 2.4, z);
};
/** How far a gun has kicked back, firing at each of `times`. */
const kickAt = (t: number, times: number[]) => Math.max(0, ...times.map(a => t >= a && t < a + 0.16 ? 1 - (t - a) / 0.16 : 0));
/** The scene the first-person pictures share. */
const yard = (s: Sketch) => { ground(s); fence(s, -13); tree(s, -7, -11, 1.4); tree(s, 8, -11, 1.2); };

/** W, A, S and D, each held while it moves you and not otherwise, then the mouse to look around. */
const walk = pic(8.2, 0.9, (k, t) => {
  const W_ = [0.3, 1.4], A_ = [1.8, 2.8], S_ = [3.2, 4.3], D_ = [4.7, 5.7], held = ([a, b]: number[]) => t > a - 0.05 && t < b - 0.1;
  const x = -1.4 * span(t, A_[0], A_[1]) + 1.4 * span(t, D_[0], D_[1]), z = 6 - 2 * span(t, W_[0], W_[1]) + 2 * span(t, S_[0], S_[1]);
  const look = ramp(t, 6, 8), yaw = Math.sin(look * Math.PI * 2) * 0.38, moving = [W_, A_, S_, D_].some(held), side = held(A_) ? 1 : held(D_) ? -1 : 0;
  field(k, s => {
    s.eye(x, 1.65, z, yaw, 0.02, 62);
    ground(s); fence(s, -13); tree(s, -8, -10, 1.3); tree(s, 9, -11, 1.5); crate(s, -3.2, -2); crate(s, 3.4, -3); cover(s, 0.6, -6, 3.4, 0.8, RED); man(s, 5, 0, -7, -0.5, { c: RED, team: 0, outfit: 2 });
    mine(s, moving ? { bobX: Math.sin(t * 9) * 0.012, bobY: -Math.abs(Math.cos(t * 9)) * 0.012, lagX: side * 0.02 } : { lagX: -Math.cos(look * Math.PI * 2) * 0.03 * (look > 0 && look < 1 ? 1 : 0) });
  });
  cross(k, false, moving ? 16 : 6);
  k.key('W', 120, 400, held(W_)); k.key('A', 45, 485, held(A_)); k.key('S', 120, 485, held(S_)); k.key('D', 195, 485, held(D_));
  if (t > 5.8) k.mouse(880 - yaw * 220, 430);
});
/** Elimination's pink wall, as a curtain along a circle around (cx, cz). */
const wall = (k: Kit, s: Sketch, cx: number, cz: number, r: number) => {
  const { g } = k, top: { x: number; y: number }[] = [], foot: { x: number; y: number }[] = [];
  for (let a = -0.9; a <= 0.9; a += 0.02) { const x = cx + Math.sin(a) * r, z = cz + Math.cos(a) * r; top.push(s.at(x, 9, z)); foot.push(s.at(x, 0, z)); }
  g.beginPath(); for (const p of [...top, ...foot.reverse()]) g.lineTo(p.x, p.y); g.closePath(); g.fillStyle = '#ff3d7f40'; g.fill();
  g.beginPath(); for (const p of foot) g.lineTo(p.x, p.y); g.strokeStyle = '#ff3d7f'; g.lineWidth = 4; g.stroke();
};
/** Caught outside as the ring closes, then back in before the count runs out. */
const ring = pic(6, 1.4, (k, t) => {
  const r = 26 - t * 0.12, cz = -30, run = ramp(t, 0.7, 3.2), z = 1 - ease(run) * 6.6, inside = Math.hypot(0.4, z - cz) < r;
  field(k, s => {
    const cam = Math.max(z, -2.2); s.look(2.6, 2.6, cam + 5.2, 0, 1.1, cam - 3, 50); ground(s); fence(s, -13); tree(s, -7, -11, 1.4); tree(s, 7, -9, 1.2); crate(s, -3.4, -7);
    const me = () => man(s, 0.4, 0, z, 0, { c: BLUE, team: 1, stride: t * 9, pace: run > 0 && run < 1 ? 0.8 : 0 });
    // The wall is see-through, so what is beyond it is painted first, then the wall, then what is in front of it.
    if (inside) me();
    s.paint(); wall(k, s, 0, cz, r);
    if (!inside) me();
    s.paint();
  });
  if (inside) k.tag('Inside the ring', 500, 70, { size: 4.6, color: C.navy, ink: '#fff' });
  else k.tag(`Get inside the ring! ${Math.max(1, Math.ceil(G.RING_OUT / 60 - t))}`, 500, 70, { size: 4.6, color: '#ff3d7f', ink: '#fff' });
});
const shoot = pic(2.4, 0.75, (k, t) => {
  const n = t < 1.5 ? Math.floor(t * 6) : 9, kick = t < 1.5 ? 1 - (t * 6) % 1 : 0, hit = t > 0.9;
  field(k, s => {
    s.eye(0, 1.65, 6, 0.02, 0.0, 62);
    ground(s); fence(s, -13); tree(s, -7, -11, 1.4); tree(s, 8, -11, 1.2); cover(s, -3.4, -3, 3, 0.8, BLUE); blot(s, -3, 0.7, -2.55, RED, 5); crate(s, 3.6, -2.6);
    man(s, 0.1, 0, -3.5, 0.2, hit ? { c: RED, team: 0, outfit: 1, out: Math.min(1.1, t - 0.9), paint: BLUE } : { c: RED, team: 0, outfit: 1 });
    for (let i = 0; i < n; i++) { const u = (t - i / 6) / 0.3; if (u > 0 && u < 1 && !(hit && i > 3)) s.rig.reset().move(0.3 * (1 - u), 1.35 + u * 0.1 + Math.sin(u * 3) * 0.1, 5.2 - u * 8.4).ry(i + t * 8).box(0.14, 0.14, 0.14, BLUE); }
    mine(s, { ammo: G.HOPPER - n, kick });
  });
  cross(k, hit && t < 1.4); ammoBar(k, G.HOPPER - n, BLUE); k.mouse(60, 395, t < 1.5);
});
const reload = pic(3.4, 1.9, (k, t) => {
  const u = t < 0.8 ? -1 : t < 2.8 ? (t - 0.8) / 2 : -1, n = t < 0.8 ? 4 - Math.floor(t * 6) : t < 2.8 ? 0 : G.HOPPER;
  field(k, s => { s.eye(0, 1.65, 6, 0, 0, 62); ground(s); fence(s, -13); cover(s, 1, -4, 4, 0.8, BLUE); tree(s, -6, -10, 1.3); mine(s, { ammo: Math.max(0, n), reload: u, kick: t < 0.66 ? 1 - (t * 6) % 1 : 0 }); });
  cross(k); ammoBar(k, u >= 0 ? Math.floor(u * G.HOPPER) : Math.max(0, n), BLUE); k.key('R', 120, 420, t > 0.7 && t < 1.1);
});
const snipe = pic(4, 2, (k, t) => {
  const up = ramp(t, 1, 1.15) - ramp(t, 3.3, 3.45), n = t < 2.4 ? 5 : 4, hit = t > 2.5;
  field(k, s => {
    s.eye(0, 1.65, 6, 0, 0, up > 0.5 ? 18 : 62);
    ground(s); fence(s, -13); tree(s, -7, -11, 1.4); tree(s, 8, -11, 1.2); cover(s, 2.2, -8, 2, 0.8, RED);
    man(s, 0, 0, -11, 0.2, hit ? { c: RED, team: 0, outfit: 2, out: Math.min(1.1, t - 2.5), paint: BLUE } : { c: RED, team: 0, outfit: 2 });
    if (up > 0.5) s.paint(); else mine(s, { item: G.SNIPER, ammo: n });
  });
  if (up > 0.5) {
    const { g } = k;
    g.fillStyle = '#0b0f18'; g.beginPath(); g.rect(0, 0, W, H); g.moveTo(W / 2 + H * 0.46, H / 2); g.arc(W / 2, H / 2, H * 0.46, 0, Math.PI * 2, true); g.fill();
    k.line(W / 2 - H * 0.46, H / 2, W / 2 + H * 0.46, H / 2, '#0b0f18', 3); k.line(W / 2, H * 0.04, W / 2, H * 0.96, '#0b0f18', 3);
  } else cross(k);
  k.key('F', 120, 500, t > 0.9 && t < 1.2 || t > 3.2 && t < 3.5); k.mouse(190, 450, t > 2.3 && t < 2.55);
});
const throwing = pic(3.4, 2, (k, t) => {
  const gone = t > 0.9, u = Math.min(1, Math.max(0, t - 0.9) / 1.1), boom = t - 2;
  const item = t < 0.3 || gone ? G.RIFLE : G.GRENADE, draw = t < 0.3 ? span(t, 0.1, 0.3) : gone ? 1 - span(t, 1, 1.3) : 1 - span(t, 0.3, 0.55);
  field(k, s => {
    s.eye(0, 1.65, 6, 0, 0, 62);
    ground(s); fence(s, -13); tree(s, -7, -11, 1.4); cover(s, 0, -1.6, 4, 0.8, RED, 1.1);
    for (const x of [-0.9, 0.9]) man(s, x, 0, -3.4, 0.2, { c: RED, team: 0, outfit: x < 0 ? 1 : 2, ...(boom > 0 ? { out: Math.min(1.1, boom), paint: BLUE } : {}) });
    if (gone && boom < 0) grenade(s.rig.reset().move(0.3 * (1 - u), 1.5 + Math.sin(u * 2.6) * 1.2 - u, 5 - u * 8.2).rx(t * 9), BLUE);
    if (boom > 0 && boom < 0.4) for (let i = 0; i < 16; i++) s.rig.reset().box(0.2, 0.2, 0.2, BLUE, Math.cos(i * 2.4) * boom * 6, 0.6 + (i % 4) * boom * 1.6, -3 + Math.sin(i * 2.4) * boom * 3);
    mine(s, { item, draw });
  });
  cross(k); k.key('2', 120, 490, t > 0.05 && t < 0.3); k.mouse(190, 450, t > 0.75 && t < 0.95);
});
const guard = pic(4, 1.6, (k, t) => {
  const hit = t > 1.7;
  field(k, s => {
    s.look(5.4, 4.2, 6.4, -0.2, 0.7, -0.8, 42); ground(s); fence(s, -13); tree(s, -8, -8, 1.4);
    s.layer = 1; for (const a of [-1, 1]) s.rig.reset().move(0, 0.03, 2.4).ry(a * G.SENTRY_ARC).box(0.1, 0.03, 8, C.yellow, 0, 0, -4);
    const x = Math.min(0.2, -2.4 + t * 1.6), aim = Math.max(-G.SENTRY_ARC, Math.min(G.SENTRY_ARC, facing(0, 2.4, Math.min(x, 0.2), -4)));
    s.layer = 2; man(s, x, 0, -4, -Math.PI / 2, { c: RED, team: 0, outfit: 1, ...(hit ? { out: Math.min(1.1, t - 1.7), paint: BLUE } : { stride: t * 9, pace: 0.8 }) });
    s.layer = 3; shot(s, t, 1.45, [0, 0.9, 1.7], [0.2, 1.1, -4], BLUE, 0.25);
    s.layer = 4; sentry(s.rig.reset().move(0, 0, 2.4), BLUE, 0, aim, 0);
    s.paint();
  });
});
/** The cards that come up to choose a gun, as the game shows them. */
const CARD = 200, CARDS = (W - CARD * 4 - 30) / 2;
const card = (k: Kit, i: number, y: number, on: boolean, hover: boolean) => {
  const { g } = k, x = CARDS + i * (CARD + 10), top = y - (on ? 10 : 0), h = 168, px = x + 12, py = top + 44, pw = CARD - 24, ph = pw * 5 / 12;
  g.fillStyle = '#20283ae6'; g.fillRect(x, top, CARD, h);
  g.lineWidth = 5; g.strokeStyle = on ? C.yellow : hover ? '#ffcf3f88' : C.navy; g.strokeRect(x + 2.5, top + 2.5, CARD - 5, h - 5);
  k.say(String(i + 1), x + 16, top + 18, { size: 1.6, edge: null, color: '#ffffffaa' });
  k.say(G.GUNS[i].name, x + CARD / 2 + 6, top + 24, { size: 2.1, edge: null });
  g.fillStyle = on ? C.yellow : '#e3d8bb'; g.fillRect(px, py, pw, ph); g.lineWidth = 3; g.strokeStyle = C.navy; g.strokeRect(px, py, pw, ph);
  g.save(); g.translate(px, py); g.beginPath(); g.rect(0, 0, pw, ph); g.clip(); drawGun(g, pw, ph, i as G.Gun, BLUE); g.restore();
  k.say(ROLE[i], x + CARD / 2, py + ph + 18, { size: 1.3, edge: null, color: C.yellow });
  k.say(`Holds ${G.GUNS[i].hopper}`, x + CARD / 2, py + ph + 38, { size: 1.3, edge: null, color: '#ffffffcc' });
};
/** The cards come up, a click takes the sniper, and you have it in your hands. */
const guns = pic(5, 1.5, (k, t) => {
  const picked = t > 1.75, gun = picked ? G.SNIPER : G.RIFLE, rise = span(t, 0, 0.3) - span(t, 2, 2.3), open = rise > 0;
  const mx = lerp(560, CARDS + CARD * 1.5 + 10, span(t, 0.5, 1.4)), my = lerp(250, 470, span(t, 0.5, 1.4));
  field(k, s => {
    s.eye(0, 1.65, 6, 0, 0, 62); yard(s); cover(s, 2.2, -8, 2, 0.8, RED); man(s, 0, 0, -11, 0.2, { c: RED, team: 0, outfit: 2 });
    mine(s, { item: gun, ammo: G.GUNS[gun].hopper, draw: picked ? 1 - span(t, 2.1, 2.6) : 0 });
  });
  if (open) { for (let i = 0; i < 4; i++) card(k, i, lerp(H + 20, 370, rise), i === gun, i === 1 && t > 1.3); k.mouse(mx, my, t > 1.6 && t < 1.85); }
  else cross(k);
});
const DUCK = [1.05, 1.35, 1.65, 1.95];
/** Down behind cover as the other side opens up: the paint goes over or hits the wall. */
const duck = pic(3.8, 1.5, (k, t) => {
  const d = span(t, 0.7, 0.9) - span(t, 3.1, 3.3);
  field(k, s => {
    s.look(5.2, 2.5, 4.4, 0.3, 0.9, -2.2, 44); ground(s); fence(s, -13); tree(s, -6, -11, 1.3); tree(s, 6, -12, 1.2);
    s.layer = 1; cover(s, 0, 0, 3, 0.6, BLUE); man(s, 0.1, 0, 0.9, 0, { c: BLUE, team: 1, crouch: d });
    man(s, 0.5, 0, -7.5, Math.PI, { c: RED, team: 0, outfit: 1, kick: kickAt(t, DUCK) });
    DUCK.forEach((a, i) => {
      const wall = i % 2 === 1, to = wall ? [0.15, 1, -0.32] : [-0.2, 1.65, 4];
      shot(s, t, a, [0.55, 1.4, -6.9], to, RED, wall ? 0.32 : 0.5);
      if (wall) burst(s, t, a + 0.32, to[0], to[1], to[2], RED);
    });
    s.paint();
  });
  k.key('C', 120, 480, d > 0.5);
});
/** How far a shot can miss: wide on the run, steadier standing still, steadiest crouched and still. */
const steady = pic(7, 4.3, (k, t) => {
  const low = span(t, 2.4, 2.8) - span(t, 6.2, 6.6), gap = 32 - 15 * span(t, 1.6, 2.3) - 12 * span(t, 2.6, 3.3) + 12 * span(t, 6.2, 6.6);
  const run = t < 1.6, z = 8.5 - 1.4 * Math.min(t, 1.6), shots = [3.7, 3.9, 4.1], fired = shots.filter(a => t > a).length, hit = t > 4;
  field(k, s => {
    const y = 1.65 - 0.55 * low;
    s.eye(0, y, z, 0, 0, 62); yard(s); cover(s, -3.6, -6, 3, 0.8, RED); crate(s, 3.8, -5);
    man(s, 0.15, 0, -4, Math.PI - 0.3, hit ? { c: RED, team: 0, outfit: 1, out: Math.min(1.1, t - 4), paint: BLUE } : { c: RED, team: 0, outfit: 1 });
    for (const a of shots) shot(s, t, a, [0.25, y - 0.3, z - 0.8], [0.15, 1.2, -4], BLUE);
    mine(s, { ammo: G.HOPPER - fired, kick: kickAt(t, shots), ...(run ? { bobX: Math.sin(t * 12) * 0.02, bobY: -Math.abs(Math.cos(t * 12)) * 0.02 } : {}) });
  });
  cross(k, hit && t < 4.4, gap); ammoBar(k, G.HOPPER - fired, BLUE);
  k.key('W', 120, 420, run); k.key('C', 200, 420, t > 2.4 && t < 6.2); k.mouse(260, 390, t > 3.65 && t < 4.2);
  k.tag(run ? 'Running: shots go wide' : low < 0.5 ? 'Standing still: steadier' : 'Crouched and still: steadiest', 500, 60, { size: 4.2, color: C.navy, ink: '#fff' });
});
const climb = pic(4, 1.3, (k, t) => {
  const y = Math.min(3, Math.max(0, t - 0.4) * 1.5), up = y >= 3;
  field(k, s => {
    s.look(6.4, 3.6, 6.4, -0.2, 2.1, -0.6, 44); ground(s); tree(s, -8, -9, 1.4);
    s.rig.reset().up(4.4, 3, 4, '#f0b8a0', 0, 0, -2.2).up(4.6, 0.25, 4.2, WOOD, 0, 2.85, -2.2);
    s.layer = 2; s.rig.reset().up(1, 3, 0.1, DARK, 0, 0, -0.05);
    for (let i = 0; i < 6; i++) s.rig.reset().up(1, 0.1, 0.1, C.cream, 0, 0.35 + i * 0.5, 0.04);
    s.layer = 3; man(s, 0, y, up ? 0.4 - Math.min(1.6, (t - 2.4) * 2) : 0.4 + 1.6 * (1 - ramp(t, 0, 0.4)), 0, { c: BLUE, team: 1, outfit: 2, climb: !up && t > 0.4, stride: up || t < 0.4 ? t * 9 : y * 5, pace: up && t < 3.2 || t < 0.4 ? 0.8 : 0 });
    s.paint();
  });
  k.key('W', 120, 480, t < 3.2);
});
const under = pic(4, 1, (k, t) => {
  k.box(0, 0, W, H, '#6b5230');
  const s = new Sketch(k.g, W, H);
  k.g.save(); k.g.beginPath(); k.g.rect(0, 0, W, H); k.g.clip();
  s.eye(0.2, 1.6, 0.5, 0.02, -0.03, 64);
  for (let z = 0; z < 8; z++) { const f = (c: number[]) => `#${c.map(v => Math.round(v * (1 - z * 0.06)).toString(16).padStart(2, '0')).join('')}`, a = -z * 2; s.layer = 0; s.flat(-2, a - 2, 2, a + 0.2, 0, f([200, 162, 96])); s.rig.reset().up(0.2, 2.7, 2.02, f([178, 140, 86]), -2.1, 0, a - 1).up(0.2, 2.7, 2.02, f([178, 140, 86]), 2.1, 0, a - 1).box(4.2, 0.1, 2.02, f([120, 96, 52]), 0, 2.7, a - 1); s.layer = 1; if (z % 2) { s.rig.reset().up(0.3, 2.5, 0.3, f([169, 111, 56]), -1.85, 0, a).up(0.3, 2.5, 0.3, f([169, 111, 56]), 1.85, 0, a).box(4, 0.25, 0.35, f([201, 141, 77]), 0, 2.5, a); } else if (z) s.rig.reset().box(0.4, 0.2, 0.4, '#fff0b0', 0, 2.5, a); }
  s.layer = 2; man(s, -0.5, 0, -6.5 + t * 0.5, Math.PI + 0.1, { c: RED, team: 0, outfit: 1, stride: t * 8, pace: 0.6 });
  mine(s, {}); k.g.restore(); cross(k);
});
/** Splatted from the side, then watching: whoever did it while you wait to come back, or everyone else when you are out for good. */
const out = (how: 'base' | 'away' | 'last', team: boolean, seconds: number) => pic(how === 'last' ? 6.4 : seconds + 3, 1.1, (k, t) => {
  const me = team ? BLUE : COLORS[1], foe = team ? RED : COLORS[0], mate = team ? BLUE : COLORS[2], my = team ? 1 : -1, their = team ? 0 : -1;
  const hit = 0.75, d = t - hit, back = how !== 'last' && d > seconds, pan = back ? 0 : span(t, 1.7, 2.5);
  const B = [-1.3, 0.6], R = [2.8, -4.4], M = [-2.2, -6.6], toMe = facing(R[0], R[1], B[0], B[1]), mateHit = 3.6;
  field(k, s => {
    if (back) {
      s.look(4, 3, 6.2, 0, 1, -0.6, 40); ground(s); fence(s, -13); tree(s, -7, -9, 1.4);
      if (how === 'base') { s.layer = 0; s.flat(-2.5, -2.5, 2.5, 2.5, 0.01, '#9cc0ea'); s.layer = 1; s.rig.reset().up(5, 1.6, 0.4, BLUE, 0, 0, -2.5).up(0.4, 1.6, 5, BLUE, -2.5, 0, 0).up(0.4, 1.6, 5, BLUE, 2.5, 0, 0).up(5.1, 0.14, 0.5, C.cream, 0, 1.6, -2.5); }
      else { crate(s, -2.6, -2); tree(s, 3, -4, 1); }
      s.layer = 2; if (Math.sin(t * 22) > -0.4) man(s, 0, 0, 0, Math.PI + 0.5, { c: me, team: my });
      s.paint(); return;
    }
    s.look(lerp(2.2, 5.6, pan), 2.8, lerp(7.4, 1.4, pan), lerp(0.6, R[0] - 1.4, pan), 0.9, lerp(-1.6, R[1] - 1, pan), 46);
    ground(s); fence(s, -13); tree(s, -7, -10, 1.4); tree(s, 7, -11, 1.2); crate(s, -3.2, -1.6); crate(s, 5.4, -6.4);
    if (d < 1.5) man(s, B[0], 0, B[1], 0.2, d < 0 ? { c: me, team: my } : { c: me, team: my, out: d, paint: foe });
    const down = how === 'last' && t > mateHit, look = toMe + (t > 2.2 ? Math.sin((t - 2.2) * 1.3) * 0.7 : 0);
    if (!down || t < mateHit + 1.5) man(s, R[0], 0, R[1], how === 'last' && t > 2.6 ? facing(R[0], R[1], M[0], M[1]) : look, down ? { c: foe, team: their, outfit: 1, out: t - mateHit, paint: mate } : { c: foe, team: their, outfit: 1, kick: kickAt(t, [hit - 0.35]) });
    shot(s, t, hit - 0.35, [R[0] - 0.3, 1.4, R[1] + 0.3], [B[0], 1.25, B[1]], foe, 0.35);
    if (how === 'last') { man(s, M[0], 0, M[1], facing(M[0], M[1], R[0], R[1]), { c: mate, team: my, outfit: 2, kick: kickAt(t, [mateHit - 0.35]) }); shot(s, t, mateHit - 0.35, [M[0] + 0.4, 1.4, M[1]], [R[0], 1.25, R[1]], mate, 0.35); }
    s.paint();
  });
  const top = (s: string) => k.tag(s, 500, 70, { size: 5, color: C.navy, ink: '#fff' }), foot = (s: string, c = foe) => k.tag(s, 500, 505, { size: 4.4, color: c, ink: '#fff' });
  if (how === 'last') { if (d >= 0) top('Out until the match ends'); if (pan > 0.5) foot(team ? 'Watching your team play on' : 'Watching the others play on', team ? mate : C.navy); return; }
  if (back) { top(how === 'base' ? 'Back in your base' : 'Back, away from everyone'); foot('Nothing can hurt you for a moment', C.navy); }
  else if (d >= 0) { top(`Back in ${Math.max(1, Math.ceil(seconds - d))}`); if (pan > 0.5) foot('Watching whoever got you'); }
});
const teams = pic(6, 1, (k, t) => {
  field(k, s => { s.look(0, 1.7, 5.6, 0, 1.05, 0, 40); ground(s); fence(s, -13); tree(s, -7, -11, 1.3); tree(s, 7, -11, 1.5); const a = Math.sin(t * Math.PI / 3) * 0.5; man(s, -1.3, 0, 0, Math.PI + a, { c: RED, team: 0, outfit: 1 }); man(s, 1.3, 0, 0, Math.PI + a, { c: BLUE, team: 1 }); s.paint(); });
  k.tag('Red: a square', 270, 500, { size: 4.4, color: RED, ink: '#fff' }); k.tag('Blue: two bars', 730, 500, { size: 4.4, color: BLUE, ink: '#fff' });
});
const everyone = pic(6, 1, (k, t) => { field(k, s => { s.look(0, 2.2, 8, 0, 1, 0, 42); ground(s); fence(s, -13); for (let i = 0; i < 5; i++) man(s, (i - 2) * 1.5, 0, -Math.abs(i - 2) * 0.4, Math.PI + Math.sin(t + i) * 0.4, { c: COLORS[i], team: -1, outfit: i % 3 }); s.paint(); }); k.tag('Everyone else is a target', 500, 500, { size: 4.4, color: C.navy, ink: '#fff' }); });
const hill = (team: boolean) => pic(7, 1.6, (k, t) => {
  const contested = t > 2.8 && t < 5.2, a = team ? RED : COLORS[0], b = team ? BLUE : COLORS[1], secs = t < 2.8 ? Math.floor(t) : t < 5.2 ? 2 : 2 + Math.floor(t - 5.2);
  field(k, s => {
    s.look(6.4, 5, 8, 0, 1.4, 0, 42); ground(s); fence(s, -13); tree(s, -8, -8, 1.4); s.layer = 1; s.rig.reset().up(7, 0.7, 6, '#d0b070', 0, 0, 0); s.layer = 2;
    for (const i of [-1, 1]) { s.flat(-2.8, i * 2.3 - 0.1, 2.8, i * 2.3 + 0.1, 0.72, C.yellow); s.flat(i * 2.8 - 0.1, -2.3, i * 2.8 + 0.1, 2.3, 0.72, C.yellow); }
    s.layer = 3; s.rig.reset().up(0.16, 4.6, 0.16, C.cream, -1.8, 0.7, -1.4); cloth(s.rig.reset().move(-1.8, 0.7, -1.4), a, team ? 0 : -1, t);
    const aim = facing(-0.5, 0.5, 1.7, 0.6), turn = span(t, 4.2, 4.6), fire = [4.75, 4.95];
    s.layer = 4; man(s, -0.5, 0.7, 0.5, lerp(0.4 + Math.PI, aim + Math.PI * 2, turn), { c: a, team: team ? 0 : -1, kick: kickAt(t, fire) });
    for (const f of fire) shot(s, t, f, [-0.1, 2.05, 0.5], [1.7, 1.9, 0.6], a, 0.25);
    if (t > 2.2) { const u = ramp(t, 2.2, 3), dead = t > 5.2; if (!dead || t < 6.4) man(s, 3.9 - u * 2.2, u > 0.4 ? 0.7 : u * 1.7, 0.6, 1.3, { c: b, team: team ? 1 : -1, outfit: 2, stride: t * 9, pace: u < 1 ? 0.8 : 0, ...(dead ? { out: t - 5.2, paint: a } : {}) }); }
    s.paint();
  });
  k.tag(contested ? 'Contested: nobody scores' : `${team ? 'Red holds' : 'Held'}: +${secs}`, 500, 505, { size: 5, color: contested ? C.yellow : C.navy, ink: contested ? C.navy : '#fff' });
});

const flags = pic(6, 1.6, (k, t) => {
  const got = t > 1.4, home = t > 4.4, x = t < 1.4 ? 1.2 + t * 1.4 : Math.max(-3.2, 3.2 - (t - 1.4) * 2.14), run = t < 4.4;
  field(k, s => {
    s.look(0, 4.4, 9, 0, 1.2, 0, 46); ground(s); fence(s, -13); tree(s, -8, -8, 1.4); tree(s, 8, -9, 1.2);
    s.layer = 1; for (const [a, c] of [[-3.2, BLUE], [3.2, RED]] as const) s.rig.reset().up(1.8, 0.1, 1.8, c, a, 0, 0);
    s.layer = 2; banner(s.rig.reset().move(-3.2, 0.1, -0.5), BLUE, 1, t);
    if (!got || home) banner(s.rig.reset().move(3.2, 0.1, -0.5), RED, 0, t);
    else banner(s.rig.reset().move(x + 0.4, 0.6, 0), RED, 0, t);
    s.layer = 3; man(s, x, 0, 0.1, got ? Math.PI / 2 : -Math.PI / 2, { c: BLUE, team: 1, stride: t * 9, pace: run ? 0.8 : 0 });
    s.paint();
  });
  k.tag(home ? 'Captured: +1' : got ? 'Bring it to your stand' : 'Take their flag', 500, 505, { size: 5, color: C.navy, ink: '#fff' });
});

const night = (s: Sketch) => { yard(s); crate(s, 3.4, -3); man(s, 0.2, 0, -3, 0.2, { c: RED, team: 0, outfit: 1 }); };
/** Dark everywhere but a beam `r` across, as a share of the picture's height. */
const beam = (k: Kit, r: number) => {
  const { g } = k, l = g.createRadialGradient(W / 2, H / 2, H * r * 0.3, W / 2, H / 2, H * r);
  l.addColorStop(0, '#05070e18'); l.addColorStop(1, '#05070ef0'); g.fillStyle = l; g.fillRect(0, 0, W, H);
};
/** In the dark: what the flashlight shows, and who can see it. */
const dark = pic(5, 1.6, (k, t) => {
  const on = t > 0.8 && t < 4;
  field(k, s => { s.eye(0, 1.65, 6, 0, 0, 62); night(s); s.paint(); });
  if (on) beam(k, 0.7); else { k.g.fillStyle = '#05070ee0'; k.g.fillRect(0, 0, W, H); }
  cross(k); k.key('T', 120, 490, t > 0.7 && t < 0.95 || t > 3.9 && t < 4.15);
  if (on) k.tag('Others see it too', 500, 500, { size: 4.4, color: C.navy, ink: '#fff' });
});
/** Zoomed in, then the light on the gun: narrower and further than the flashlight. */
const aimDark = pic(5.6, 2.6, (k, t) => {
  const zoom = span(t, 0.6, 0.8) - span(t, 4.7, 4.9), lit = t > 1.6 && t < 4.7;
  field(k, s => { s.eye(0, 1.65, 6, 0, 0, 62 - zoom * 18); night(s); mine(s, { aim: zoom, torch: true }); });
  if (lit) beam(k, 0.42); else { k.g.fillStyle = '#05070ee0'; k.g.fillRect(0, 0, W, H); }
  cross(k, false, 6 - zoom * 3);
  k.key('F', 120, 490, t > 0.5 && t < 0.75 || t > 4.6 && t < 4.85); k.key('T', 200, 490, t > 1.5 && t < 1.75);
  if (lit) k.tag('Others see it too', 500, 500, { size: 4.4, color: C.navy, ink: '#fff' });
});
/** Out come the binoculars, and through them people glow white, whichever side they are on. */
const heat = pic(5.4, 2.4, (k, t) => {
  const up = t > 1.1 && t < 4.6, { g } = k, x = Math.sin(t) * 0.8, item = t < 0.4 ? G.RIFLE : G.THERMAL, draw = t < 0.4 ? span(t, 0.2, 0.4) : 1 - span(t, 0.4, 0.7);
  const scene = (s: Sketch) => { yard(s); cover(s, 1.6, -2.6, 2, 0.8, BLUE); };
  if (!up) {
    field(k, s => { s.eye(0, 1.65, 6, 0, 0, 62); scene(s); man(s, x, 0, -3.4, 0.2, { c: RED, team: 0, stride: t * 7, pace: 0.5 }); mine(s, { item, draw }); });
    g.fillStyle = '#05070ee0'; g.fillRect(0, 0, W, H); cross(k);
  } else {
    g.fillStyle = '#020304'; g.fillRect(0, 0, W, H);
    g.save(); g.beginPath(); for (const i of [-1, 1]) { g.moveTo(W / 2 + i * H * 0.17 + H * 0.38, H / 2); g.arc(W / 2 + i * H * 0.17, H / 2, H * 0.38, 0, Math.PI * 2); } g.clip();
    field(k, s => { s.eye(0, 1.65, 6, 0, 0, 30); scene(s); s.paint(); });
    g.fillStyle = '#0b0d10e8'; g.fillRect(0, 0, W, H);
    const s = new Sketch(g, W, H), put = s.rig.put;
    s.rig.put = (m, w, h, d, c) => put(m, w, h, d, c === C.ink || c === C.lens ? '#b4b8bd' : '#f4f6f8');
    s.eye(0, 1.65, 6, 0, 0, 30); man(s, x, 0, -3.4, 0.2, { c: '#ffffff', team: -1, stride: t * 7, pace: 0.5 }); s.paint();
    g.restore();
  }
  k.key('4', 120, 490, t > 0.15 && t < 0.4); k.key('F', 200, 490, t > 0.9 && t < 1.15 || t > 4.4 && t < 4.65);
});

/** Hold E beside it until you are in, then up it goes. */
const board = pic(6, 1, (k, t) => {
  const done = ramp(t, 0.2, 0.2 + G.COPTER_BOARD / 60), inside = done >= 1, up = span(t, 2, 3.4), y = up * 2.2;
  field(k, s => {
    s.look(6.5, 3.4, 8.5, 0, 2, 0, 44); ground(s); fence(s, -13); tree(s, -8, -8, 1.4); tree(s, 8, -9, 1.2);
    s.layer = 1; s.rig.reset().up(4.4, 0.06, 4.4, C.yellow, 0, 0, 0).up(4, 0.08, 4, '#8d97a8', 0, 0, 0);
    s.layer = 2; helicopter(s.rig.reset().move(0, 0.08 + y, 0).ry(0.5 + up * 0.4), inside ? BLUE : '#f0a23c', t * (inside ? 8 : 0), inside);
    s.layer = 3; if (!inside) man(s, 1.9, 0, 1.2, 1, { c: BLUE, team: 1 }); else man(s, 0, 0.58 + y, 0, 0.5 + up * 0.4, { c: BLUE, team: 1, crouch: 1 });
    s.paint();
  });
  k.key('E', 120, 490, t > 0.2 && !inside);
  if (!inside && t > 0.2) { k.tag('Hold E to fly', 760, 460, { size: 4.4, color: C.navy, ink: '#fff' }); k.box(640, 496, 240, 26, C.navy); k.box(645, 501, 230 * done, 16, '#8ee06f'); }
});
/** Space up, W ahead, C down, S back: flown like walking. */
const fly = pic(7, 2.4, (k, t) => {
  const W_ = [1.8, 3.4], S_ = [5.2, 6.7], UP = [0.3, 1.5], DOWN = [3.7, 4.9], held = ([a, b]: number[]) => t > a - 0.05 && t < b - 0.1;
  const y = 0.5 + 2.2 * span(t, UP[0], UP[1]) - 2.2 * span(t, DOWN[0], DOWN[1]), x = 2.6 - 5.2 * span(t, W_[0], W_[1]) + 5.2 * span(t, S_[0], S_[1]);
  const lean = held(W_) ? -0.12 : held(S_) ? 0.12 : 0;
  field(k, s => {
    s.look(0, 3.2, 11, 0, 2, 0, 46); ground(s); fence(s, -13); tree(s, -8, -8, 1.4); tree(s, 7, -9, 1.2); tree(s, 1, -10, 1);
    s.layer = 2; helicopter(s.rig.reset().move(x, y, 0).ry(Math.PI / 2).rx(lean), BLUE, t * 8, true);
    s.layer = 3; fighter(s.rig.reset().move(x, y, 0).ry(Math.PI / 2).rx(lean).move(0, 0.58, 0), { ...POSE, c: BLUE, team: 1, crouch: 1 });
    s.paint();
  });
  k.key('W', 70, 420, held(W_)); k.key('S', 70, 495, held(S_)); k.key('Space', 205, 495, held(UP)); k.key('C', 330, 495, held(DOWN));
});
const HULL_HITS = [0.6, 1, 1.4];
/** Paint on the body makes it hard to fly; paint on the pilot brings it down. */
const shootDown = pic(6.5, 2.2, (k, t) => {
  const P = [-0.6, 2.8, -1.2], G_ = [4.4, 0, -2.6], pilotHit = 3.1, wild = ramp(t, 1.4, 1.8), fall = span(t, pilotHit + 0.2, pilotHit + 1.6);
  const y = P[1] * (1 - fall) + 0.04, sway = wild * (1 - fall) * Math.sin(t * 6), out = t > pilotHit;
  field(k, s => {
    s.look(7.4, 2, 5.2, 0.8, 1.9, -1.3, 50); ground(s); fence(s, -13); tree(s, -9, -5, 1.4); tree(s, 6, -11, 1.2);
    s.layer = 2; const ride = () => s.rig.reset().move(P[0] + sway * 0.4, y, P[2]).ry(Math.PI / 2 + sway * 0.25).rz(sway * 0.12);
    helicopter(ride(), BLUE, t * 8, true);
    fighter(ride().move(0, 0.58, 0), { ...POSE, c: BLUE, team: 1, crouch: 1, ...(out ? { out: Math.min(1.1, t - pilotHit), paint: RED } : {}) });
    s.layer = 3; man(s, G_[0], 0, G_[2], facing(G_[0], G_[2], P[0], P[2]), { c: RED, team: 0, outfit: 1, pitch: 0.5, kick: kickAt(t, [...HULL_HITS, pilotHit].map(a => a - 0.3)) });
    for (const a of HULL_HITS) { shot(s, t, a - 0.3, [G_[0] - 0.4, 1.6, G_[2] - 0.4], [P[0] + 0.6, P[1] + 0.5, P[2] + 0.4], RED); burst(s, t, a, P[0] + 0.6, P[1] + 0.5, P[2] + 0.4, RED); }
    shot(s, t, pilotHit - 0.3, [G_[0] - 0.4, 1.6, G_[2] - 0.4], [P[0], P[1] + 1.3, P[2]], RED);
    s.paint();
  });
  const n = HULL_HITS.filter(a => t > a).length;
  k.tag(out ? 'Pilot splatted: down it comes' : n ? `Hits on the body: ${n}. Harder to fly` : 'Shoot the helicopter', 500, 505, { size: 4.6, color: out ? RED : C.navy, ink: '#fff' });
});

/** Splat whoever has your flag, then touch it to send it home. */
const flagBack = pic(6, 1.2, (k, t) => {
  const hit = 1.3, hx = -1.4 + hit * 1.2, x = Math.min(hx, -1.4 + t * 1.2), walk = ramp(t, 1.9, 3.4), home = walk >= 1, bx = lerp(-3.8, hx - 0.6, ease(walk));
  field(k, s => {
    s.look(0, 4.4, 9, 0, 1.2, 0, 46); ground(s); fence(s, -13); tree(s, -8, -8, 1.4); tree(s, 8, -9, 1.2);
    s.layer = 1; for (const [a, c] of [[-3.2, BLUE], [3.2, RED]] as const) s.rig.reset().up(1.8, 0.1, 1.8, c, a, 0, 0);
    s.layer = 2; banner(s.rig.reset().move(3.2, 0.1, -0.5), RED, 0, t);
    if (home) banner(s.rig.reset().move(-3.2, 0.1, -0.5), BLUE, 1, t);
    else if (t < hit) banner(s.rig.reset().move(x - 0.4, 0.6, 0), BLUE, 1, t);
    else banner(s.rig.reset().move(hx, 0, 0), BLUE, 1, t, 0.3);
    s.layer = 3;
    if (t < hit + 1.5) man(s, x, 0, 0.1, -Math.PI / 2, t < hit ? { c: RED, team: 0, outfit: 1, stride: t * 9, pace: 0.8 } : { c: RED, team: 0, outfit: 1, out: t - hit, paint: BLUE });
    man(s, bx, 0, 0.9, walk > 0 && !home ? facing(-3.8, 0.9, hx, 0) : facing(-3.8, 0.9, t < hit ? x : hx, 0.1), { c: BLUE, team: 1, stride: t * 9, pace: walk > 0 && !home ? 0.8 : 0, kick: kickAt(t, [hit - 0.35]) });
    shot(s, t, hit - 0.35, [-3.5, 1.4, 0.8], [hx, 1.2, 0.1], BLUE, 0.35);
    s.paint();
  });
  k.tag(home ? 'Home again' : t > hit ? 'Touch it to send it home' : 'Splat whoever has your flag', 500, 505, { size: 5, color: C.navy, ink: '#fff' });
});

export function tutorial(all: Settings): Tutorial {
  const s = all as G.Settings, team = G.isTeams(s.mode), hills = G.isHill(s.mode), flag = G.isFlag(s.mode), elim = G.isElimination(s.mode), goal = G.goalOf(s), side = team ? 'your team' : 'you', base = team && !elim;
  const after: Step[] = [
    { title: 'Find your way', text: 'It is dark. Lanterns and lamps give a little light, but you can’t see much else. Press [T] to turn on your **flashlight**. Its beam is wide. But everyone can see the light, and they can see who is holding it.', picture: dark },
    { title: 'Look for heat', text: 'Everyone carries **thermal binoculars**. Press [4] to take them out. Then hold the right mouse button or press [F] to look through them. People show up white, even in the dark. But you can’t tell which side they are on. Your view is narrow, and you can’t shoot. The binoculars make no light, so nobody can see you use them.', picture: heat },
    { title: 'Aim in the dark', text: 'Your flashlight stays as it was when you zoom in. Press [T] while zoomed in to turn on the light on your gun too. Others can see it, just like a flashlight. It stays on the next time you zoom in, until you turn it off. Scroll the mouse wheel to change how bright a light is. Scroll past the dimmest to turn it off, and back to turn it on. A bright light is narrow and reaches far. A dim one is wide. Your gun’s light is narrower than your flashlight. The **sniper** has no light, because its scope has night vision and can see without one. It has the narrowest view of all.', picture: aimDark },
    { title: 'Robots and sentries', text: 'Robots have flashlights too. A robot can only see you if you are close, under a lamp, in someone’s beam, showing a light, firing, or in a sniper’s scope. Sentries find you by your heat, so the dark does not hide you from them.', picture: heat },
  ];
  const modes: Step[] = [
    team ? { title: 'Red against blue', text: `Everyone is split into two even teams. Red wears a **square** and blue wears **two bars**. You can see these on vests, caps and flags. ${s.friendly ? 'Friendly fire is **on**, so your paint can hit your own team. Be careful who you shoot.' : 'Your paint can’t hurt your own team.'}`, picture: teams }
      : { title: 'Everyone for themselves', text: 'You wear your own colour. Your paint is that colour too.', picture: everyone },
    ...(s.fill ? [{ title: 'Robots', text: `Robots fill the empty places, so you can play alone or with a few friends. They are ${['slow and clumsy', 'fairly good', 'very good'][s.skill]}, and can only see and hear what a player could. When someone joins and there is no room, a robot leaves to make space.`, picture: everyone }] : [{ title: 'Practice', text: 'If you play alone with no robots, nobody is against you. You can look around the field and shoot at things until time runs out.', picture: walk }]),
    ...(hills ? [{ title: 'Hold the hill', text: `Stand inside the yellow outline by the flag. For each second that ${side} hold it alone, ${side} get a point. If anyone else is inside it too, nobody scores. The marker on your screen shows the way to the hill. It also shows who holds it.`, picture: hill(team) }] : []),
    ...(flag ? [
      { title: 'Capture their flag', text: 'Walk into the other team’s flag to take it. Then carry it to your own stand. The capture only counts while **your own flag is there**. When you take a flag, your protection ends. You can’t carry the flag into your base. It drops at the door.', picture: flags },
      { title: 'Win yours back', text: `If you splat the player who has your flag, they drop it. Touch your flag to send it home. Do this before the other team picks it up again. If nobody touches it, it goes home after **${G.FLAG_HOME / 60} seconds**. Markers on everyone’s screen show where both flags are.`, picture: flagBack },
    ] : []),
    ...(elim ? [{ title: 'Stay inside the ring', text: `A pink wall rings the field. Near the end of the match it starts to close in, at a slow walk, until there is nothing left of it. Its middle is somewhere different each match. The map shows where it is. If you are outside it for **${G.RING_OUT / 60} seconds**, you are out. Step back in to start the count again.`, picture: ring }] : []),
    elim ? { title: 'One life', text: `**One hit** splats you, and you are out until the match ends. Then you watch ${team ? 'your team' : 'the others'} play on. ${team ? 'Bases are open to everyone, and paint goes in and out of them. ' : ''}At first nothing can hurt you for ${team ? G.SHIELD : G.SOLO_SHIELD} seconds. This protection ends early if you shoot, throw a grenade or place a sentry. If you join after the match has begun, you watch until the next one.`, picture: out('last', team, s.respawn) }
    : { title: 'Getting splatted', text: `**One hit** splats you. You come back ${s.respawn} seconds later. While you wait, you watch the player who splatted you. ${team ? 'You come back in your base. Only your team can go in, and no paint can get in or out. After you leave your base' : 'You come back somewhere else on the map, away from everyone. At first'}, nothing can hurt you for ${team ? G.SHIELD : G.SOLO_SHIELD} seconds. This protection ends early if you shoot, throw a grenade or place a sentry.`, picture: out(team ? 'base' : 'away', team, s.respawn) },
  ];
  return {
    goal: elim ? `Be the last ${team ? 'team with anyone' : 'one'} still in. You have one life, and the ring closes to nothing after ${s.minutes} minutes. If the last ${team ? 'players' : 'two'} go out together, they share the win.` : flag ? `Carry the other team’s flag to your own stand. ${goal ? `The first team to make **${goal}** captures wins. If no team does that, the team with the most captures` : 'The team with the most captures'} after ${s.minutes} minutes wins.` : hills ? `Hold the hill for as many seconds as you can. ${team ? 'A team gets a point for every second it holds the hill alone' : 'You get a point for every second you hold the hill alone'}. ${goal ? `The first ${team ? 'team' : 'player'} to reach **${goal}** points wins. If nobody does that, the ${team ? 'team' : 'player'} with the most points` : `The ${team ? 'team' : 'player'} with the most points`} after ${s.minutes} minutes wins.` : `Splat ${team ? 'the other team' : 'everyone'} with paintballs. ${goal ? `The first ${team ? 'team' : 'player'} to get **${goal}** splats wins. If nobody does that, the ${team ? 'team' : 'player'} with the most splats` : `The ${team ? 'team' : 'player'} with the most splats`} after ${s.minutes} minutes wins.`,
    controls: [['Move', '[W] [A] [S] [D] or arrows'], ['Look and fire', 'Move the mouse to look. Click to fire.'], ['Jump, crouch, sprint', '[Space] to jump. [C] to crouch. Hold [Shift] to sprint: your gun goes away first, and takes a moment to come back out when you stop. A Pistol stays out.'], ['Reload', '[R]. Your gun also reloads by itself when it runs out.'], ['Zoom, throw or place', 'Right-click, or [F]'], ['Hotbar', `Press [1] to [${G.isNight(s) ? 4 : 3}] to pick an item, or [Q] for the next one.`], ...(G.isNight(s) ? [['Flashlight', '[T], Up on a controller, or Light on a touch screen. Scroll the mouse wheel to make it brighter or dimmer, or to turn it off and on.'] as [string, string]] : []), ['See yourself', '[V], Down on a controller, or View on a touch screen. Press it again to see yourself from the front. Press it once more to go back to first person.'], ['Scores, menu', 'Hold [Tab] to see the scores. Press [Esc] for the menu.'], ['Controller', 'The sticks move and look. Click the left stick to sprint. RT fires. A jumps. B crouches. X reloads. LT zooms, throws or places. LB picks the next item. Y shows the scores.'], ['Touch', 'Drag on the left to move. Drag on the right to look. There are buttons for everything else.']],
    chapters: [
      { title: 'Playing', steps: [
        { title: 'Get about', text: 'Click the game. After that, moving the mouse looks around. Walk with [W] [A] [S] [D]. Press [Esc] to get your mouse back. You can also change how fast you look there.', picture: walk },
        { title: 'Splat someone', text: 'Hold the mouse button to fire. Paintballs take time to reach their target, and they drop a little on the way. If someone is running, aim a little ahead of them. If someone is far away, aim a little high.', picture: shoot },
        { title: 'Choose a gun', text: `You choose a gun before a match and ${elim ? 'it starts' : `each time you are splatted${base ? ', and again each time you walk into your base' : ''}`}. The guns come up on cards with the mouse free: click one, or press [1] to [4], to take it and go back to aiming. Click the field or press [Space] to keep the one you have. The guns are the **rifle**, the **sniper**, the **pistol** and the **machine gun**. The pistol is short range and holds ${G.GUNS[G.PISTOL].hopper}, but you run faster with it and it stays more accurate while you move. The machine gun fires fastest and holds ${G.GUNS[G.MACHINE].hopper}, but you move much slower with it. You carry only the gun you choose. You can change your choice until you fire or ${base ? 'leave your base for the first time' : 'your protection at the start runs out'}.`, picture: guns },
        { title: 'Watch your hopper', text: `The hopper holds your paintballs. The rifle’s hopper holds ${G.HOPPER}, the sniper’s holds ${G.GUNS[G.SNIPER].hopper}, the pistol’s holds ${G.GUNS[G.PISTOL].hopper}, and the machine gun’s holds ${G.GUNS[G.MACHINE].hopper}. You can see how much paint is left in it. Press [R] to fill it when you are behind cover. Filling it takes **${G.RELOAD_TICKS / 60} seconds**, ${G.GUNS[G.SNIPER].reload / 60} seconds for the sniper, ${G.GUNS[G.PISTOL].reload / 60} for the pistol, or ${G.GUNS[G.MACHINE].reload / 60} for the machine gun.`, picture: reload },
        { title: 'Steady your aim', text: `Your crosshair shows how far a shot can miss. Your aim is steadiest when you **crouch and stay still**. Standing still is the next best. Your aim is worse when you move while crouched. It is worse again when you run, and worst of all when you jump. After you stop, your aim takes a moment to get steady. Fire in short bursts too. After ${G.WARM} quick shots, the rifle shoots wider and wider. The machine gun heats up much more slowly. A gun steams when it gets hot. To cool it, stop firing for a second or reload.`, picture: steady },
        { title: 'Zoom in and snipe', text: `Hold the right mouse button or press [F] to zoom in. Zooming makes your aim a little steadier. The **sniper** zooms in **${G.GUNS[G.SNIPER].zoom} times**. Its paint flies faster and farther. If you stay still and zoom in, its paint flies perfectly straight. But it can only fire once every ${G.GUNS[G.SNIPER].fire / 60} seconds.`, picture: snipe },
        { title: 'Earn grenades', text: `Each time you get **${G.GRENADE_STREAK}** splats without being splatted, you earn a grenade. You can save grenades up. Press [2] to take one out. Then right-click or fire to throw it. It blows up after a moment. It splats ${team && s.friendly ? '**anyone else** near it, even your own team,' : 'any enemy near it'} who is not behind something. It can’t hurt you. When you are splatted, you keep your grenades, but your count of splats in a row starts again.`, picture: throwing },
        { title: 'Earn a sentry', text: `Get **${G.SENTRY_STREAK}** splats in a row to earn a sentry. Press [3] and look where it should guard. Then right-click or fire to put it down. You can put it anywhere except in a base. It shoots enemies up to ${G.SENTRY_RANGE} metres in front of it, but it can only turn 40 degrees. It stays for **${G.SENTRY_LIFE / 60} seconds**, or until you leave the game. It blinks for its last ${G.SENTRY_ENDS / 60} seconds. Its splats add to your score, but they don’t count as splats in a row. Put it at least ${G.SENTRY_GAP} metres from ${team ? 'your team’s' : 'your'} other sentries and ${G.SENTRY_BASE} metres from ${team ? 'the other team’s base' : 'both bases'}.`, picture: guard },
        { title: 'Keep your head down', text: 'Press [C] to crouch. Most cover hides you when you crouch. You move slowly, and your steps make no sound.', picture: duck },
      ] },
      { title: 'The field', steps: [
        { title: 'Climb', text: 'Walk into a ladder to climb it. Almost every roof, tower, fort wall and treehouse has a way up. You can jump off anything and you will not get hurt.', picture: climb },
        { title: 'Go underground', text: 'Every field has tunnels. They are a safe way to cross the field, unless someone is waiting at the other end.', picture: under },
      ] },
      ...(G.hasCopter(s) ? [{ title: 'The helicopter', steps: [
        { title: 'Get to it first', text: `One **helicopter** lands on its pad after ${G.COPTER_FIRST / 60} seconds. Either team can take it. Stand next to it and hold [E] for ${G.COPTER_BOARD / 60} seconds to get in. You can be splatted while you get in, and your protection ends. If you are carrying a flag, you drop it.`, picture: board },
        { title: 'Fly it', text: `You move the same way you do on foot. Press [Space] to go up and [C] to go down. You have the **gun you came with**, and nothing else. A full tank lasts **${G.FUEL / 60} seconds**. It fills up again on the pad. You can’t fly near the other team’s base or shoot into it. You can’t hold the hill from the helicopter. Splats from the air add to your score, but they don’t earn grenades or sentries. Hold [E] again to get out.`, picture: fly },
        { title: 'Bring it down', text: `**One hit** on the pilot splats them. Then the helicopter comes down, and anyone can take it. From below, the body of the helicopter blocks your shots at the pilot. But every hit on the body makes it harder to fly. It is slower to do what the pilot wants, and it drifts and swings around. After **${G.HULL - G.HULL_WILD} hits**, it flies out of control until it crashes. After ${G.HULL} hits, it has no power left. The pilot can always get out. After ${G.COPTER_DOWN / 60} seconds on the ground, the helicopter disappears. A new one lands on the pad ${G.COPTER_AGAIN / 60} seconds later.`, picture: shootDown },
      ] }] : []),
      ...(G.isNight(s) ? [{ title: 'At night', steps: after }] : []),
      { title: hills || flag ? 'Scoring' : 'Teams and scores', steps: modes },
    ].map(c => ({ ...c, title: c.title === 'Teams and scores' && !team ? 'Scores' : c.title })),
    tips: ['Press [Esc] to open the menu and choose what you wear. Everyone can see it.', 'Paint stays where it lands. You can use it to see where people have been shooting.', 'You only see another player’s name when you can see them and aim near them.' + (team ? ' You always see the names of your own team.' : ''), 'You can walk up steps that are about knee high without jumping.', ...(hills ? ['The flag turns the colour of whoever held the hill last.'] : []), ...(s.map < 0 ? ['The map is a surprise each match.'] : [])],
  };
}
