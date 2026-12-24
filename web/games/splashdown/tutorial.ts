import * as G from '../paintball/rules.ts';
import { C } from '../paintball/look.ts';
import { skin } from '../paintball/guns.ts';
import { POSE, fighter, type Pose } from '../paintball/models.ts';
import { Sketch } from '../../kit/three/sketch.ts';
import { device, forDevice } from '../../kit/input/device.ts';
import { along, ramp, type Kit, type Lessons, type Picture, type Step, type Tutorial } from '../../shared/client/tutorial.ts';
import { LIP } from './flight.ts';
import { canopy, hung, type Shape } from './chute.ts';
import { handsOn, craft } from './fleet/models.ts';
import { gantry, trolley } from './rides/models.ts';
import { inPaper } from './paper.ts';
import { SHEETS } from './poster/sheets.ts';
import { TINTS, floating, plane, smock } from './models.ts';
import { GLEAM, SOAKERS, WATER } from './arms/soakers.ts';
import { SOLO, TOGETHER, type Settings } from './rules.ts';
import { DRIPS } from './soak/rules.ts';
import { NAMES, SLOTS, gunWith, type Kind } from './gear.ts';

const W = 1000, H = 562.5, [RED, BLUE] = G.TEAM_COLORS, PINK = '#d61f62', SEA = '#1f86a4', SAND = '#f7dfa6', GRASS = ['#93ab55', '#a5b85c'], LEAF = ['#2f7552', '#4f9a55'], NOON = SHEETS[3].from, ROOF = [NOON.red[0], NOON.blue[0], NOON.yellow[0]];
/** How wide the pale edge is that people and things are cut out with, in the picture's own units. */
const EDGE = 3;
const by = <T>(keys: T, pad: T, touch: T) => forDevice({ keys, pad, touch });
/** Flat bands of the noon sky, the darkest at the top, and a couple of paper clouds. */
const sky = (k: Kit) => {
  const { g } = k, all = NOON.sky.slice(1, 6).reverse(), cloud = (x: number, y: number, n: number, c: string) => { g.beginPath(); for (const [i, j, w] of [[-n, 0, 2 * n], [-0.55 * n, -20, n], [-0.1 * n, 20, 1.5 * n]] as const) g.roundRect(x + i, y + j, w, 21, 10.5); g.fillStyle = c; g.fill(); };
  k.box(0, 0, W, H, NOON.sky[1]); all.forEach((c, i) => { const y = [0, 60, 120, 180, 235][i]; g.beginPath(); g.moveTo(0, y); g.quadraticCurveTo(W * 0.5, y - 26 * +(i > 0), W, y + 14 * +(i > 0)); g.lineTo(W, H); g.lineTo(0, H); g.closePath(); g.fillStyle = c; g.fill(); });
  cloud(150, 84, 92, NOON.cloud[0]); cloud(860, 120, 74, NOON.cloud[0]); cloud(560, 40, 54, NOON.cloud[1]);
};
/** A flat shape through places on the ground or up from it, straight onto the picture. */
const sheet = (k: Kit, s: Sketch, c: string, l: readonly (readonly [x: number, y: number, z: number])[]) => { k.g.beginPath(); for (const p of l) { const q = s.at(...p); k.g.lineTo(q.x, q.y); } k.g.closePath(); k.g.fillStyle = c; k.g.fill(); };
/** An island's outline, a little uneven. */
const isle = (k: Kit, s: Sketch, c: string, x: number, z: number, w: number, d: number, y: number) => sheet(k, s, c, Array.from({ length: 48 }, (_, i) => { const a = i * Math.PI / 24, r = 1 + 0.05 * Math.sin(a * 3 + 1) + 0.035 * Math.sin(a * 5); return [x + Math.sin(a) * w * r, y, z + Math.cos(a) * d * r] as const; }));
const pic = (loop: number, still: number, draw: (k: Kit, s: Sketch, t: number) => void): Picture => ({ view: [0, 0, W], loop, still, draw(k, t) {
  const { g } = k;
  g.save(); g.beginPath(); g.rect(0, 0, W, H); g.clip();
  sky(k);
  // The page how to play is on may show Paintball's too, so the water guns are out only while this is drawn.
  const was = skin(SOAKERS);
  try { inPaper(() => draw(k, new Sketch(g, W, H), t)); } finally { skin(was); }
  g.restore();
} });
const man = (s: Sketch, x: number, y: number, z: number, yaw: number, p: Partial<Pose>, tip = 0) => { s.sticker(p.sit ? 0 : EDGE).rig.reset().move(x, y, z).ry(yaw).rx(tip); fighter(s.rig, { ...POSE, outfit: 1, ...p }); s.sticker(0); };
const tree = (s: Sketch, x: number, y: number, z: number, k = 1) => { s.rig.reset().can(0.55 * k, 2.6 * k, 0.55 * k, '#7d4a3c', x, y + 1.3 * k, z, 0.7).ball(3.1 * k, 2.3 * k, 3.1 * k, LEAF[0], x, y + 3 * k, z).ball(2.3 * k, 1.9 * k, 2.3 * k, LEAF[1], x + 0.1 * k, y + 4.3 * k, z + 0.1 * k); };
const hut = (s: Sketch, x: number, y: number, z: number, c: string) => { s.rig.reset().up(4, 2.6, 3.4, C.cream, x, y, z).up(4.6, 0.7, 4, c, x, y + 2.6, z).up(3, 0.7, 2.6, c, x, y + 3.3, z); s.layer = 2; s.rig.reset().up(0.9, 1.7, 0.1, '#8c5a35', x, y, z + 1.71); s.layer = 1; };
const lawn = (s: Sketch) => {
  s.layer = 0; s.flat(-60, -60, 60, 14, 0, GRASS[0]); s.paint();
  // Mown in stripes.
  s.layer = 0; for (let z = -36; z < 9; z += 6) s.flat(-60, z, 60, z + 3, 0, GRASS[1]); s.paint();
};
/** A button to press on the device in use, low on the left. */
const press = (k: Kit, keys: string, pad: string, touch: string, down: boolean) => k.key({ keys, pad, touch }[device()], 130, 495, down);
const lerp = (a: number, b: number, f: number) => a + (b - a) * f;

/** The island from high up, `by` metres further on, with its houses and trees. */
const island = (k: Kit, s: Sketch, by: number) => {
  s.layer = 0; s.flat(-900, -30, 900, 900, -70, NOON.sea[3]); s.paint();
  for (const [i, out] of [34, 18, 7].entries()) isle(k, s, NOON.sea[2 - i], -15, 128 + by, 96 + out, 66 + out, -70);
  isle(k, s, SAND, -15, 128 + by, 96, 66, -69); isle(k, s, GRASS[0], -15, 128 + by, 86, 57, -68); isle(k, s, GRASS[1], -4, 118 + by, 48, 26, -68);
  for (const [x, z, c] of [[-50, 100, ROOF[0]], [-15, 92, ROOF[1]], [30, 105, ROOF[2]]] as const) { s.rig.reset().up(14, 9, 11, C.cream, x, -68, z + by).up(17, 5, 14, c, x, -59, z + by); }
  for (const [x, z] of [[-75, 90], [-34, 84], [8, 82], [48, 88], [-62, 130], [10, 140]]) tree(s, x, -68, z + by, 3);
  s.paint();
};
/** Someone under their canopy, or falling on their front while it is still packed. */
const jumper = (s: Sketch, x: number, y: number, z: number, a: Shape, c: string, t: number) => {
  const flat = 1 - Math.min(1, a.open * 2.2), hand = (e: -1 | 1, pulled: number) => [e * lerp(0.36, 0.72, flat), lerp(1.12 - 0.72 * pulled, 0.72, flat), -0.15] as const;
  if (a.open) { s.sticker(EDGE); canopy(hung(s.rig, x, y, z, a), a, c, t); s.paint(); }
  s.sticker(EDGE); fighter(hung(s.rig, x, y, z, { ...a, nose: a.nose - 1.35 * flat }).move(0, -1.25, 0), { ...POSE, outfit: 1, c, team: -1, air: true, hands: [hand(-1, a.left), hand(1, a.right)] });
  s.paint();
};
const CREW = ['#f0503c', '#8f5be8', '#12b5b0', '#ff8a1f', '#ffcf3f', '#2f7de0'];
/** Seen from behind the plane, someone runs down its hold and off the ramp, and their parachute opens. */
const jump = pic(6, 3, (k, s, t) => {
  const go = 1.6, u = t - go, on = Math.max(0, u), yaw = Math.PI + 0.5, c = Math.cos(yaw), d = Math.sin(yaw), px = 9.5 + on * 3.2, pz = 24 + on * 6;
  const at = (x: number, z: number) => [px + x * c + z * d, pz - x * d + z * c] as const;
  s.look(-3, 9.6, -13, 1, 6.6, 6, 54);
  island(k, s, 0);
  plane(s.rig.reset().move(px, 6.6, pz).ry(yaw), t, 1); s.paint();
  const run = (n: number, x: number, z: number, away: number) => { const [i, j] = at(x, z); man(s, i, 6.6, j, yaw + away, { c: CREW[n], outfit: n % 3, team: -1, stride: t * 9, pace: away ? 0.9 : 0 }); };
  for (const [n, x, z] of [[1, -1.9, 3], [2, 1.9, 5], [3, -1.7, 7.5]] as const) run(n, x, z, 0);
  if (u < 0) run(0, 0.2, lerp(3, LIP, t / go), Math.PI);
  s.paint();
  if (u >= 0) { const [x, z] = [9.5 + 0.2 * c + LIP * d, 24 - 0.2 * d + LIP * c], open = ramp(u, 0, 1.3); jumper(s, x - u * 0.7, 7.85 - 1.1 * Math.min(1, u) - u * 0.55, z - 1.4 * Math.min(1, u * 1.5) - u * 0.5, { open, head: 0.3, nose: -0.15, bank: 0, left: 0, right: 0 }, RED, t); }
  press(k, 'W', '↑', '↑', u < 0);
});
/** Seen from behind, they bank one way and the other, then nose down and gain speed, and nose up and slow. */
const steer = pic(8, 1, (k, s, t) => {
  const turns = t < 4, w = turns ? t * Math.PI / 2 : 0, pull = Math.sin(w), bank = 0.7 * Math.sin(w) ** 3, tip = turns ? 0 : t < 6 ? -ramp(t, 4, 4.7) * (1 - ramp(t, 5.7, 6)) : ramp(t, 6, 6.7) * (1 - ramp(t, 7.5, 8));
  s.look(0, 9.5, -14, 0, 5.6, 0, 58);
  island(k, s, 0);
  jumper(s, turns ? -(1 - Math.cos(w)) * 1.6 : 0, 4 + Math.abs(bank) * -0.5 + tip * 1.3, 0, { open: 1, head: Math.PI - bank * 0.5, nose: -0.15 + tip * 0.6, bank, left: Math.max(0, -pull), right: Math.max(0, pull) }, RED, t);
  const left = pull < -0.25, right = pull > 0.25, down = tip < -0.25, up = tip > 0.25;
  if (device() === 'keys') { k.key('W', 170, 420, down); k.key('A', 92, 495, left); k.key('S', 170, 495, up); k.key('D', 248, 495, right); } else k.key(left ? '←' : right ? '→' : down ? '↑' : up ? '↓' : '→', 130, 495, left || right || down || up);
});
/** A find on its pad, which is flat shapes here, as its boxes run through each other. */
const lying = (k: Kit, s: Sketch, x: number, z: number, kind: Kind, t: number) => {
  for (const [r, y, c] of [[0.7, 0, NOON.cream[1]], [0.7, 0.1, NOON.cream[0]], [0.57, 0.1, NOON.ink[0]], [0.57, 0.22, TINTS[kind]]] as const) {
    k.g.beginPath(); for (let i = 0; i < 20; i++) { const a = i * Math.PI / 10, p = s.at(x + Math.sin(a) * r, y, z + Math.cos(a) * r); k.g.lineTo(p.x, p.y); }
    k.g.closePath(); k.g.fillStyle = c; k.g.fill();
  }
  s.sticker(EDGE); floating(s.rig.reset().move(x, 0, z), kind, t); s.paint();
};
/** Someone walking along a row of finds, one every so often, and what each is called as it is picked up. */
const TIMES = [1.7, 3.4, 5.2] as const, SPOTS = [-1.7, 1.4, 4.4] as const;
const gather = (s: Sketch, k: Kit, t: number, kinds: readonly [Kind, string][], wear: (got: readonly boolean[]) => { pose: Partial<Pose>; smock?: boolean }) => {
  const p = along(t, [0, -5.4, 1.4], [1.7, -1.7, 0.2], [2, -1.7, 0.2], [3.4, 1.4, 0.2], [3.7, 1.4, 0.2], [4.9, 4.2, 0.2]), got = TIMES.map(at => t > at);
  s.look(0.5, 3.1, 8.4, 0.4, 0.95, -0.4, 44);
  lawn(s); hut(s, -6, 0, -9, ROOF[0]); tree(s, 6.5, 0, -9, 1.3); tree(s, -13, 0, -12, 1.6); s.paint();
  kinds.forEach(([kind], i) => { if (!got[i]) lying(k, s, SPOTS[i], -0.6, kind, t + 2); });
  const yaw = -Math.PI / 2 + (p.moving ? 0 : -0.5), { pose, smock: worn } = wear(got);
  man(s, p.x, 0, p.y + 0.4, yaw, { c: BLUE, team: -1, stride: t * 9, pace: p.moving ? 0.8 : 0, ...pose });
  if (worn) smock(s.rig.reset().move(p.x, 0, p.y + 0.4).ry(yaw));
  s.paint();
  kinds.forEach(([, name], i) => { const u = t - TIMES[i]; if (u > 0 && u < 0.8) { const q = s.at(Math.min(4, SPOTS[i]), 2.5, 0); k.tag(name, q.x, q.y - u * 30, { size: 4.6 }); } });
};
/** A rifle, a jug of water and a sniper are picked up on the way, and then the rifle is taken in hand again. */
const loot = pic(7.4, 1.15, (k, s, t) => {
  const back = t > 6.2;
  gather(s, k, t, [['rifle', NAMES.rifle], ['paint', NAMES.paint], ['sniper', NAMES.sniper]], got => ({ pose: { gun: got[2] && !back ? G.SNIPER : got[0] ? G.RIFLE : G.PISTOL } }));
  if (t > 5.8) press(k, '2', 'LB', NAMES.rifle, back && t < 6.6);
});
/** Rarer things, picked up the same way. */
const rare = pic(6.2, 1.15, (k, s, t) => gather(s, k, t, [['smock', NAMES.smock], ['wings', NAMES.wings], ['goldRifle', NAMES.goldRifle]], got => ({ smock: got[0], pose: { wings: got[1], gun: got[2] ? G.RIFLE : G.PISTOL } })));
/** The ring's wall around (`cx`, `cz`), as much of it as is from `a` to `b` round. */
const wall = (k: Kit, s: Sketch, cx: number, cz: number, r: number, a: number, b: number) => {
  const { g } = k, top: { x: number; y: number }[] = [], foot: { x: number; y: number }[] = [], n = 48;
  for (let i = 0; i <= n; i++) { const q = lerp(a, b, i / n), x = cx + Math.sin(q) * r, z = cz + Math.cos(q) * r; top.push(s.at(x, 5, z)); foot.push(s.at(x, 0, z)); }
  g.beginPath(); for (const p of [...top, ...[...foot].reverse()]) g.lineTo(p.x, p.y); g.closePath(); g.fillStyle = '#ffa3b880'; g.fill();
  g.beginPath(); for (const p of foot) g.lineTo(p.x, p.y); g.strokeStyle = PINK; g.lineWidth = 5; g.stroke();
};
/** The whole island from the air as the ring draws in, with someone running to stay in it. */
const ring = pic(6, 2.6, (k, s, t) => {
  const r = lerp(17, 7.5, ramp(t, 0.6, 5)), run = ramp(t, 1.3, 4), x = lerp(12.6, 3, run), z = lerp(6, 1.2, run), late = Math.hypot(x, z) > r;
  // Larger than life, as they are seen from so high up.
  const big = (x: number, z: number, yaw: number, p: Partial<Pose>) => { s.sticker(EDGE).rig.reset().move(x, 0, z).ry(yaw).scale(1.7); fighter(s.rig, { ...POSE, outfit: 1, ...p }); s.sticker(0); };
  s.look(0, 19, 25, 0, 0, 1.2, 46);
  s.layer = 0; s.flat(-200, -200, 200, 24, -1, NOON.sea[3]); s.paint();
  for (const [i, out] of [5, 2.6, 1].entries()) isle(k, s, NOON.sea[2 - i], 0, -1.5, 21 + out, 13.5 + out, -0.5);
  isle(k, s, SAND, 0, -1.5, 21, 13.5, -0.5); isle(k, s, GRASS[0], 0, -1.5, 19.2, 11.9, 0); isle(k, s, GRASS[1], 1, -2.4, 11, 6, 0);
  wall(k, s, 0, 0, r, Math.PI / 2, Math.PI * 1.5);
  // The circle it is closing to.
  { const { g } = k; g.save(); g.beginPath(); for (let i = 0; i < 48; i++) { const q = i * Math.PI / 24, p = s.at(Math.sin(q) * 7.5, 0, Math.cos(q) * 7.5); g.lineTo(p.x, p.y); } g.closePath(); g.lineWidth = 9; g.strokeStyle = NOON.ink[0]; g.stroke(); g.setLineDash([16, 12]); g.lineWidth = 5; g.strokeStyle = '#fff3d8'; g.stroke(); g.restore(); }
  hut(s, -5, 0, -5, ROOF[0]); hut(s, 5.5, 0, -7.5, ROOF[2]); hut(s, -14, 0, 3, ROOF[1]); tree(s, 13, 0, -6); tree(s, -13, 0, -8, 0.9); tree(s, -3, 0, 5.5, 0.8); tree(s, 16.5, 0, 2, 0.9);
  big(-1.5, 0.6, -2.1, { c: BLUE, team: -1 });
  big(x, z, Math.atan2(9.6, 4.8), { c: RED, team: -1, stride: t * 10, pace: run > 0 && run < 1 ? 1 : 0 });
  s.paint();
  wall(k, s, 0, 0, r, -Math.PI / 2, Math.PI / 2);
  if (late) { const q = s.at(x, 4.6, z); k.say('!', q.x, q.y, { size: 9, color: PINK }); }
});
/** The great wave comes in and goes over the beach, and someone gets up the hill ahead of it. */
const wave = pic(7, 3.1, (k, s, t) => {
  // How far in it is, along z, how high it stands, and how far up the beach the water is after it has broken.
  const u = ramp(t, 0, 4), z = lerp(-60, -5, u), tall = lerp(2.6, 6.4, u) * (1 - ramp(t, 3.8, 4.8)), up = ramp(t, 3.7, 4.9) * (1 - ramp(t, 5.6, 7)), shore = lerp(-7.5, 3.4, up), run = ramp(t, 1, 3.6);
  s.look(-8.5, 4.4, 12.5, 0.9, 2.1, -4, 47);
  s.layer = 0; s.flat(-200, -260, 200, z, 0, NOON.sea[3]); s.paint();
  s.layer = 0; s.flat(-80, Math.max(z, -16), 80, 40, -0.02, SAND); s.paint();
  // The sea draws back before it.
  s.layer = 0; s.flat(-200, z, 200, Math.max(shore - 4 * ramp(t, 1, 3) * (1 - up), z), 0, SEA); s.paint();
  // The wave itself in sheets, the darkest at the back, with a crest of foam that curls over the one behind.
  if (tall > 0.1) {
    const crest = (x: number, by: number, y: number) => tall * y * (1 + 0.07 * Math.sin(x * 0.42 + t * 2 + by) + 0.05 * Math.sin(x * 0.93 - t * 1.3 + by)), row = Array.from({ length: 85 }, (_, i) => (i - 42) * 1.5);
    const strip = (c: string, y: number, on: number, by: number, foot = 0) => sheet(k, s, c, [...row.map(x => [x, crest(x, by, y), z + on] as const), ...[...row].reverse().map(x => [x, foot ? crest(x, by, y) - foot * (0.7 + 0.45 * Math.abs(Math.sin(x * 0.8 + t * 1.5))) : 0, z + on] as const)]);
    strip(NOON.foam, 1.06, 0, 0); strip(NOON.sea[3], 1, 0, 0); strip(NOON.sea[2], 0.76, 1.2, 1); strip(NOON.sea[1], 0.5, 2.2, 2.2); strip(NOON.sea[0], 0.26, 3, 3.1); strip(NOON.foam, 1.06, 0.3, 0, 0.25 + 0.55 * u); strip(NOON.foam, 0.13 + 0.06 * u, 3.4 + u, 4);
  }
  if (up > 0.05) { const l = Array.from({ length: 61 }, (_, i) => (i - 30) * 1), at = (x: number) => shore + 0.5 * Math.sin(x * 0.7 + t * 2) + 0.25 * Math.sin(x * 1.9); sheet(k, s, NOON.foam, [...l.map(x => [x, 0, at(x) + 0.5] as const), ...l.reverse().map(x => [x, 0, at(x) - 0.4] as const)]); }
  // A hill by the beach, with somewhere to stand on it.
  for (const [i, [w, y]] of ([[11.6, 0], [9, 1], [6.6, 2]] as const).entries()) { s.rig.reset().can(w, 1, w * 0.86, GRASS[i & 1], 5.4, y + 0.5, -1, 0.96, 0.05); s.paint(); }
  tree(s, 3.6, 3, -3, 0.8); s.paint();
  const x = lerp(-3.4, 4.2, run), y = x < -0.1 ? 0 : x < 1.2 ? 1 : x < 2.4 ? 2 : 3, going = run > 0 && run < 1;
  man(s, x, y, 0.9, going ? -Math.PI / 2 : 0.6, { c: RED, team: -1, stride: t * 10, pace: going ? 1 : 0 }); s.paint();
  if (t > 0.3 && t < 1.9) { const q = s.at(-3.2, 3.1, 0.9); k.say('!', q.x, q.y, { size: 9, color: PINK }); }
});
/** A speedboat crosses a bay, a buggy goes along the beach, and someone comes down a zip line over them both. */
const about = pic(6, 2.6, (k, s, t) => {
  s.look(-1, 5.6, 14.5, 0.4, 2.1, -6, 50);
  s.layer = 0; s.flat(-200, -260, 200, 3, 0, NOON.sea[2]); s.paint();
  s.layer = 0; s.flat(-200, -260, 200, -9, 0, NOON.sea[3]); s.paint(); s.layer = 0; s.flat(-200, -0.5, 200, 3, 0, NOON.sea[1]); s.paint(); s.layer = 0; s.flat(-200, 2, 200, 3.4, 0, NOON.foam); s.paint();
  // The far shore, with a hill at one end that the line comes down from and a beach at the other.
  s.layer = 0; s.flat(-90, -60, 90, -17, 0.02, GRASS[0]); s.paint(); s.layer = 0; s.flat(-90, -17, 90, -15, 0.02, SAND); s.paint();
  for (const [i, [w, y]] of ([[15, 0], [12, 1.6], [9, 3.2]] as const).entries()) { s.layer = i; s.rig.reset().can(w * 1.08, 1.6, w * 0.6, GRASS[i & 1], 15.5, y + 0.8, -21, 0.94, 0.05); }
  s.paint();
  hut(s, -4, 0, -22, ROOF[2]); hut(s, -19, 0, -24, ROOF[0]); for (const [x, z, q] of [[-11, -21, 1.3], [2, -24, 1.5], [6, -21, 1.1], [-25, -21, 1.4]] as const) tree(s, x, 0, z, q); s.paint();
  const from = [13, 9, -20], to = [-13, 3.4, -9], on = (u: number) => [lerp(from[0], to[0], u), lerp(from[1], to[1], u) - 3.2 * u * (1 - u), lerp(from[2], to[2], u)] as const, way = Math.atan2(from[0] - to[0], from[2] - to[2]);
  gantry(s.rig.reset().move(13.4, 4.8, -20.2).ry(way)); s.paint();
  s.layer = 0; s.rig.reset().up(6, 0.5, 6, SAND, -14.6, 0, -8.6); s.layer = 1; s.rig.reset().up(0.5, 3.6, 0.5, '#9a6238', -13.3, 0.4, -8.9); s.paint();
  for (let i = 0; i < 16; i++) { const a = on(i / 16), b = on((i + 1) / 16); s.rig.reset().limb(...a, ...b, 0.12, '#2b2f40'); } s.paint();
  // The boat, with its wake behind it.
  const x = lerp(-17, 17, ramp(t, 0.2, 5.6)), y = 0.35 + Math.sin(t * 5) * 0.06;
  for (let i = 0; i < 9; i++) for (const e of [-1, 1]) s.rig.reset().up(1.3, 0.05, 0.3, NOON.foam, x - 3 - i * 1.3, 0.03, -4 + e * (0.5 + i * 0.26)); s.paint();
  const look = { gas: 1, speed: 14, on: 1, t, spin: t * 30, drop: [0, 0, 0, 0], far: 0, manned: true } as const;
  man(s, x + 0.2, y + 0.5, -4, -Math.PI / 2, { c: BLUE, team: -1, sit: true, hands: handsOn('speedboat', 0)! });
  craft(s.rig.reset().move(x, y, -4).ry(-Math.PI / 2).rx(0.09), 'speedboat', { ...look, steer: 0, n: 0 }); s.paint();
  // Whoever is on the line.
  const u = Math.min(0.97, 0.04 + ramp(t, 0.6, 4.4) * 0.93), [zx, zy, zz] = on(u);
  trolley(s.rig.reset().move(zx, zy, zz).ry(way).scale(1.5), t * 20, 0.2, false); s.paint();
  man(s, zx, zy - 2.35, zz, way, { c: RED, team: -1, air: true, hands: [[-0.2, 1.05, -0.05], [0.2, 1.05, -0.05]] }, -0.15); s.paint();
  // The near beach, and a buggy on it the other way.
  s.layer = 0; s.flat(-80, 3, 80, 40, 0.02, SAND); s.paint();
  const bx = lerp(13, -15, ramp(t, 1.6, 6));
  s.layer = 0; for (const e of [-1, 1]) s.flat(bx + 1, 5.2 + e * 0.75, 30, 5.5 + e * 0.75, 0.03, '#d9c48a'); s.paint();
  man(s, bx, 0.55, 5.35, Math.PI / 2, { c: RED, team: -1, sit: true, hands: handsOn('buggy', 0)! });
  craft(s.rig.reset().move(bx, 0.02 + Math.abs(Math.sin(t * 9)) * 0.05, 5.35).ry(Math.PI / 2), 'buggy', { ...look, spin: t * 14, steer: 0, n: 1 }); s.paint();
});
/** One more hit and the last of the others is soaked through, and there is dancing as the plane goes over. */
const last = (alone: boolean) => pic(4.5, 2.6, (k, s, t) => {
  const hit = t > 1, up = (i: number) => t > 1.6 ? Math.abs(Math.sin((t + i * 0.23) * 6)) * 0.55 : 0;
  s.look(-1, 2.2, 7, 0.4, 1.75, -1, 48);
  lawn(s); s.paint();
  plane(s.rig.reset().move(52 - t * 3, 17, -90).ry(1.2), t, 1); s.paint();
  hut(s, -8.5, 0, -10, ROOF[2]); tree(s, -14, 0, -13, 1.4); s.paint();
  if (t < 2.4) man(s, 3, 0, -3.4, 0.7, { c: RED, team: -1, outfit: 2, ...(hit ? { out: t - 1, paint: BLUE } : {}) });
  if (t > 0.75 && !hit) { const u = (t - 0.75) / 0.25; for (let i = 0; i < 6; i++) { const q = u - i * 0.07; if (q > 0) s.rig.reset().box(0.15, 0.13, 0.15, i % 3 ? WATER : GLEAM, lerp(-0.6, 2.9, q), 1.2, lerp(-0.4, -3.2, q)); } }
  s.paint();
  const won = t > 1.6;
  for (const [i, x, z, outfit] of alone ? [[0, -0.8, 0.2, 1]] as const : [[2, -2.9, -1.2, 0], [1, 1, -1.4, 2], [0, -0.9, 0.2, 1]] as const) man(s, x, up(i), z, won ? Math.PI + 0.25 : -0.85, { c: BLUE, team: -1, outfit, bare: won, kick: i ? 0 : t > 0.75 && t < 0.9 ? 1 : 0 });
  s.paint();
  if (won) for (let i = 0; i < 26; i++) { const u = (t - 1.6 + i * 0.13) % 1.8; const { g } = k; g.save(); g.translate((i * 137) % W, u * 340 - 30); g.rotate(i + t * 2); g.fillStyle = [NOON.red[0], NOON.yellow[0], NOON.blue[0], NOON.cream[0], NOON.orange[0]][i % 5]; g.beginPath(); g.roundRect(-9, -5, 18, 10, 3); g.fill(); g.restore(); }
  if (won) k.tag(alone ? 'Last one in!' : 'Last side in!', 400, 70, { size: 6, color: C.yellow });
});
const SOLE = last(true), SIDE = last(false);

/** How anyone goes out. */
const SOAKS = `You have **one life**. Every hit **soaks** you more, and soaked through, you are out. Keep clear for **${DRIPS / 60} seconds** and you start to dry.`;

export function tutorial(s: Settings): Tutorial {
  const solo = s.party === SOLO, take = by('press [G]', 'press [Left]', 'tap [Take]');
  const steps: Step[] = [
    { title: 'Jump when you like', text: 'Walk about in the plane until its **ramp comes down** over the island. Then **run off the back** wherever you like: your **parachute** opens at once.', picture: jump },
    { title: 'Fly your parachute', text: `${by('[A] and [D] bank', 'Left and right on the left stick bank', 'Dragging left and right on the left banks')} you into a turn. ${by('[W]', 'Up', 'Up')} tips your **nose down**, to drop fast and gain speed. ${by('[S]', 'Down', 'Down')} tips your **nose up**: you climb on the speed you have, and slow as you do. Do it just above the ground to land softly.`, picture: steer },
    { title: 'Find guns and water', text: `You land with a Squirter and **${(gunWith(G.PISTOL).ammo + gunWith(G.PISTOL).spare) / gunWith(G.PISTOL).hopper} tanks** of water. Walk over things to pick them up. Guns and whatever there is to throw or set down go in your **${SLOTS} slots**, in any order you like. ${by(`Press [1] to [${SLOTS}], or roll the wheel,`, 'Press [LB]', 'Tap one at the bottom')} to take one in hand, and ${by('hold [Tab] and drag', 'hold [Y] and press [Left] or [Right]', 'hold one and drag it')} to move it. With all of them full, ${take} to swap what is in hand. **Stand in any water** to fill your guns, or find a **water jug**, which does it anywhere.`, picture: loot },
    { title: 'Look for rare finds', text: `**Golden guns** hold twice as much and reload twice as fast. A **raincoat** takes the first of a soaking for you, **wings** fly you once from somewhere high, **spring boots** jump over walls, a **radar** shows who is near on your map, and a **sentry** guards wherever you set it down. **Supply drops** always bring a golden gun: follow the orange smoke, but so will everyone else.`, picture: rare },
    { title: 'Ride something', text: `**Boats, buggies, carts, balloons and a submarine** stand about for anyone: ${take} beside one to get in, and again to get out. **Zip lines**, cable cars and circus cannons go between the hills and over the water. There is plenty to find on the way: **treasure chests**, sunken ruins and wild animals.`, picture: about },
    { title: 'Stay inside the ring', text: `A pink wall closes in across the island. It closes a stage at a time and holds still between, and your map shows **the next circle** as a dashed line. Outside the wall for **${G.RING_OUT / 60} seconds**, you are out.`, picture: ring },
    { title: 'Mind the great wave', text: 'Once in most matches a **great wave** comes in from the sea. Ranger Radio says which shore it is headed for, and you can see it from far off. Get **off the beach and up somewhere high**, or it carries you away. As the sea draws back before it, there is **treasure on the bare sand**.', picture: wave },
    solo ? { title: 'Be the last one in', text: `${SOAKS} The last one still in wins.`, picture: SOLE }
      : { title: 'Be the last side in', text: `${SOAKS} Your side wins if anyone on it is still in at the end.${s.party === TOGETHER && s.fill ? ` With more than **${G.MOST_LARGE / 2} people**, friends are split into two sides.` : ''}`, picture: SIDE },
  ];
  const controls = by<Lessons['controls']>(
    [['Move', '[W] [A] [S] [D] or arrows'], ['Look', 'Move the mouse'], ['Fire', 'Click'], ['Jump', '[Space]'], ['Take in hand', `[1] to [${SLOTS}], or the wheel`]],
    [['Move', 'Left stick'], ['Look', 'Right stick'], ['Fire', '[RT]'], ['Jump', '[A]'], ['Take in hand', '[LB]']],
    [['Move', 'Drag on the left'], ['Look', 'Drag on the right'], ['Fire', 'A crosshair button, on either side'], ['Jump', '[Jump]'], ['Take in hand', 'Tap one at the bottom']]);
  return {
    goal: `Fly over the island, parachute in, gear up, and be the last ${solo ? 'one' : 'side'} still in.`,
    controls, chapters: [{ title: 'The basics', steps }], tips: [],
    more: {
      about: 'Other controls and tips', chapters: [],
      controls: [
        ['Put your slots in order', by('Hold [Tab], then drag', 'Hold [Y], then [Left] or [Right]', 'Hold one, then drag it')],
        ['Swap, ride, open or use', by('[G]', '[Left]', '[Take]')],
        ['Crouch', by('[C] or [Shift]', '[B]', '[Crouch]')],
        ['Reload', by('[R]', '[X]', 'The button with a circling arrow')],
        ['Zoom', by('Right-click, or [F]', '[LT]', '[Zoom]')],
        ['Throw a water balloon', by('Its number, then click', '[LB] until it is out, then [RT]', 'Tap it at the bottom, then [Throw]')],
      ],
      tips: ['Your map names what some places are known for: jump there to be sure of finding it.', 'A red and gold chest needs a golden key, and has the best of what there is.', 'Under water you can hold your breath for a while. A scuba tank lets you stay down.', 'Jump early to pick your spot, and dive with your nose down to be first to the guns.', 'A dive builds speed. Nose up out of it to turn that into height.', 'Each kind of find has its own colour, and anything golden is worth a detour.', 'Another of a gun you carry is more water for it.', 'Every gun is as quick to run with, but the more you carry, the slower you go, by a little.', 'Whoever goes out leaves what they had, and the water in it, where they fell.', `Wings open when you ${by('press [Space]', 'press [A]', 'tap [Jump]')} in the air, off a cliff or a roof.`, `Once you are out, ${by('[A] and [D], or a click,', '[Left] and [Right]', 'the arrows at the bottom')} change who you watch.`],
    },
  };
}
