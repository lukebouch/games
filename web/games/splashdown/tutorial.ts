import * as G from '../paintball/rules.ts';
import { C } from '../paintball/look.ts';
import { POSE, fighter, type Pose } from '../paintball/models.ts';
import { Sketch } from '../../kit/three/sketch.ts';
import { device, forDevice } from '../../kit/input/device.ts';
import { along, ramp, type Kit, type Lessons, type Picture, type Step, type Tutorial } from '../../shared/client/tutorial.ts';
import { STANDS } from './flight.ts';
import { TINTS, balloon, floating, nearSides, smock } from './models.ts';
import { SOLO, type Settings } from './rules.ts';
import type { Kind } from './gear.ts';

const W = 1000, H = 562.5, [RED, BLUE] = G.TEAM_COLORS, PINK = '#ff3d7f', SEA = '#3aa3dc', SAND = '#ecd9a0', GRASS = ['#78bd4e', '#83c957'];
const by = <T>(keys: T, pad: T, touch: T) => forDevice({ keys, pad, touch });
const pic = (loop: number, still: number, draw: (k: Kit, s: Sketch, t: number) => void): Picture => ({ view: [0, 0, W], loop, still, draw(k, t) {
  const { g } = k;
  g.save(); g.beginPath(); g.rect(0, 0, W, H); g.clip();
  k.box(0, 0, W, H, '#7fd0f2');
  draw(k, new Sketch(g, W, H), t);
  g.restore();
} });
const man = (s: Sketch, x: number, y: number, z: number, yaw: number, p: Partial<Pose>, tip = 0) => { s.rig.reset().move(x, y, z).ry(yaw).rx(tip); fighter(s.rig, { ...POSE, outfit: 1, ...p }); };
const tree = (s: Sketch, x: number, y: number, z: number, k = 1) => { s.rig.reset().up(0.7 * k, 2.4 * k, 0.7 * k, '#8c5a35', x, y, z).up(3 * k, 1.6 * k, 3 * k, '#3f9148', x, y + 2 * k, z).up(2.1 * k, 1.3 * k, 2.1 * k, '#4faa52', x, y + 3.5 * k, z).up(k, 0.8 * k, k, '#66bd5c', x, y + 4.8 * k, z); };
const hut = (s: Sketch, x: number, y: number, z: number, c: string) => { s.rig.reset().up(4, 2.6, 3.4, C.cream, x, y, z).up(4.6, 0.7, 4, c, x, y + 2.6, z).up(3, 0.7, 2.6, c, x, y + 3.3, z); s.layer = 2; s.rig.reset().up(0.9, 1.7, 0.1, '#8c5a35', x, y, z + 1.71); s.layer = 1; };
const lawn = (s: Sketch) => {
  s.layer = 0; s.flat(-60, -60, 60, 14, 0, GRASS[0]); s.paint();
  s.layer = 0; for (let x = -18; x < 18; x += 3) for (let z = -18; z < 12; z += 3) if ((x + z) / 3 & 1) s.flat(x, z, x + 3, z + 3, 0, GRASS[1]); s.paint();
};
/** A button to press on the device in use, low on the left. */
const press = (k: Kit, keys: string, pad: string, touch: string, down: boolean) => k.key({ keys, pad, touch }[device()], 130, 495, down);
const lerp = (a: number, b: number, f: number) => a + (b - a) * f;

/** The balloon drifts over the island, and someone goes over its rim and away on their wings. */
const jump = pic(6, 3.2, (k, s, t) => {
  const go = 1.5, u = t - go, drift = (t - 3) * 0.7;
  s.look(12, 11.4, -17, 1.2, 7.6, 0, 54);
  s.layer = 0; s.flat(-900, -30, 900, 900, -70, SEA); s.paint();
  s.layer = 0; s.flat(-105, 60, 75, 190, -69, SAND); s.paint(); s.layer = 0; s.flat(-95, 70, 65, 180, -68, GRASS[0]); s.paint();
  for (const [x, z, c] of [[-50, 100, RED], [-15, 92, BLUE], [30, 105, C.yellow]] as const) { s.rig.reset().up(14, 9, 11, C.cream, x, -68, z).up(17, 5, 14, c, x, -59, z); }
  for (const [x, z] of [[-75, 90], [-34, 84], [8, 82], [48, 88], [-62, 130], [10, 140]]) tree(s, x, -68, z, 3);
  s.paint();
  s.rig.reset().move(5.5 - drift, 7, 3).ry(0.5); balloon(s.rig, t, 0.35 + 0.65 * ramp(Math.sin(t * 1.5), 0, 0.4)); s.paint();
  const at = (n: number): [number, number, number, number] => { const [x, z, yaw] = STANDS[n], c = Math.cos(0.5), d = Math.sin(0.5); return [5.5 - drift + x * c + z * d, 7, 3 - x * d + z * c, 0.5 + yaw]; };
  for (const [i, n] of [16, 18, 20, 22, 0, 2, 4, 6, 8, 10].entries()) { const [x, y, z, yaw] = at(n); if (n !== 16 || u < 0) man(s, x, y, z, yaw, { c: ['#f0503c', '#8f5be8', '#12b5b0', '#ff8a1f', '#ffcf3f', '#2f7de0'][i % 6], outfit: i % 3, team: -1 }); }
  s.paint(); s.rig.reset().move(5.5 - drift, 7, 3).ry(0.5); s.stacked = true; nearSides(s.rig); s.paint();
  if (u >= 0) {
    const [x, y, z] = at(16), f = Math.min(1, u / 4.2), hop = Math.min(1, u / 0.5);
    man(s, x + u * 1.1 - f * 2, y + Math.sin(hop * Math.PI * 0.75) * 1.7 - f * f * 5.5, z - u * 2.9, 0.15 - f * 0.45, { c: RED, team: -1, air: true, wings: true, bare: true, pitch: 0.4 }, -0.95 * hop);
    s.paint();
  }
  press(k, 'Space', 'A', 'Jump', t > go - 0.2 && t < go + 0.25);
});
/** A find on its pad, which is flat shapes here, as its boxes run through each other. */
const lying = (k: Kit, s: Sketch, x: number, z: number, kind: Kind, t: number) => {
  for (const [r, y, c] of [[0.7, 0, '#cfc6a8'], [0.7, 0.1, C.cream], [0.57, 0.1, '#20283a'], [0.57, 0.22, TINTS[kind]]] as const) {
    k.g.beginPath(); for (let i = 0; i < 8; i++) { const a = (i + 0.5) * Math.PI / 4, p = s.at(x + Math.sin(a) * r, y, z + Math.cos(a) * r); k.g.lineTo(p.x, p.y); }
    k.g.closePath(); k.g.fillStyle = c; k.g.fill();
  }
  floating(s.rig.reset().move(x, 0, z), kind, t); s.paint();
};
/** A rifle and a smock are picked up on the way, then the rifle is swapped for a sniper. */
const loot = pic(6, 1.15, (k, s, t) => {
  const p = along(t, [0, -5.4, 1.4], [1.7, -1.7, 0.2], [2, -1.7, 0.2], [3.4, 1.4, 0.2], [3.7, 1.4, 0.2], [4.9, 4.2, 0.2]), got = { rifle: t > 1.7, smock: t > 3.4, sniper: t > 5.2 };
  s.look(0.5, 3.1, 8.4, 0.4, 0.95, -0.4, 44);
  lawn(s); hut(s, -6, 0, -9, RED); tree(s, 6.5, 0, -9, 1.3); tree(s, -13, 0, -12, 1.6); s.paint();
  const there: [Kind, number, boolean][] = [['rifle', -1.7, got.rifle], ['smock', 1.4, got.smock], ['sniper', 4.4, got.sniper]];
  for (const [kind, x, gone] of there) if (!gone) lying(k, s, x, -0.6, kind, t + 2);
  if (got.sniper) lying(k, s, 4.4, -0.6, 'rifle', t + 2);
  const yaw = -Math.PI / 2 + (p.moving ? 0 : -0.5);
  man(s, p.x, 0, p.y + 0.4, yaw, { c: BLUE, team: -1, stride: t * 9, pace: p.moving ? 0.8 : 0, gun: got.sniper ? G.SNIPER : got.rifle ? G.RIFLE : G.PISTOL });
  if (got.smock) smock(s.rig.reset().move(p.x, 0, p.y + 0.4).ry(yaw));
  s.paint();
  for (const [at, what, x] of [[1.7, 'Rifle', -1.7], [3.4, 'Paint smock', 1.4], [5.2, 'Sniper', 4]] as const) if (t > at && t < at + 0.8) { const q = s.at(x, 2.5, 0); k.tag(what, q.x, q.y - (t - at) * 30, { size: 4.6 }); }
  if (t > 4.6) press(k, 'G', 'Left', 'Take', t > 5.05 && t < 5.4);
});
/** The ring's wall around (`cx`, `cz`), as much of it as is from `a` to `b` round. */
const wall = (k: Kit, s: Sketch, cx: number, cz: number, r: number, a: number, b: number) => {
  const { g } = k, top: { x: number; y: number }[] = [], foot: { x: number; y: number }[] = [], n = 48;
  for (let i = 0; i <= n; i++) { const q = lerp(a, b, i / n), x = cx + Math.sin(q) * r, z = cz + Math.cos(q) * r; top.push(s.at(x, 5, z)); foot.push(s.at(x, 0, z)); }
  g.beginPath(); for (const p of [...top, ...[...foot].reverse()]) g.lineTo(p.x, p.y); g.closePath(); g.fillStyle = PINK + '48'; g.fill();
  g.beginPath(); for (const p of foot) g.lineTo(p.x, p.y); g.strokeStyle = PINK; g.lineWidth = 5; g.stroke();
};
/** The whole island from the air as the ring draws in, with someone running to stay in it. */
const ring = pic(6, 2.6, (k, s, t) => {
  const r = lerp(17, 7.5, ramp(t, 0.6, 5)), run = ramp(t, 1.3, 4), x = lerp(12.6, 3, run), z = lerp(6, 1.2, run), late = Math.hypot(x, z) > r;
  // Larger than life, as they are seen from so high up.
  const big = (x: number, z: number, yaw: number, p: Partial<Pose>) => { s.rig.reset().move(x, 0, z).ry(yaw).scale(1.7); fighter(s.rig, { ...POSE, outfit: 1, ...p }); };
  s.look(0, 19, 25, 0, 0, 1.2, 46);
  s.layer = 0; s.flat(-200, -200, 200, 24, -1, SEA); s.paint();
  s.layer = 0; s.flat(-21, -15, 21, 12, -0.5, SAND); s.paint(); s.layer = 0; s.flat(-19.5, -13.5, 19.5, 10.5, 0, GRASS[0]); s.paint();
  s.layer = 0; for (let i = -18; i < 18; i += 3) for (let j = -12; j < 9; j += 3) if ((i + j) / 3 & 1) s.flat(i, j, i + 3, j + 3, 0, GRASS[1]); s.paint();
  wall(k, s, 0, 0, r, Math.PI / 2, Math.PI * 1.5);
  hut(s, -5, 0, -5, RED); hut(s, 5.5, 0, -7.5, C.yellow); hut(s, -14, 0, 3, BLUE); tree(s, 13, 0, -6); tree(s, -13, 0, -8, 0.9); tree(s, -3, 0, 5.5, 0.8); tree(s, 16.5, 0, 2, 0.9);
  big(-1.5, 0.6, -2.1, { c: BLUE, team: -1 });
  big(x, z, Math.atan2(9.6, 4.8), { c: RED, team: -1, stride: t * 10, pace: run > 0 && run < 1 ? 1 : 0 });
  s.paint();
  wall(k, s, 0, 0, r, -Math.PI / 2, Math.PI / 2);
  if (late) { const q = s.at(x, 4.6, z); k.say('!', q.x, q.y, { size: 9, color: PINK }); }
});
/** One hit and the last of the others is out, and there is dancing under the balloon. */
const last = (alone: boolean) => pic(4.5, 2.6, (k, s, t) => {
  const hit = t > 1, up = (i: number) => t > 1.6 ? Math.abs(Math.sin((t + i * 0.23) * 6)) * 0.55 : 0;
  s.look(-1, 2.2, 7, 0.4, 1.75, -1, 48);
  lawn(s); s.paint();
  s.rig.reset().move(46, 15, -96).ry(0.6); balloon(s.rig, t, 0.6); s.paint();
  hut(s, -8.5, 0, -10, C.yellow); tree(s, -14, 0, -13, 1.4); s.paint();
  if (t < 2.4) man(s, 3, 0, -3.4, 0.7, { c: RED, team: -1, outfit: 2, ...(hit ? { out: t - 1, paint: BLUE } : {}) });
  if (t > 0.75 && !hit) { const u = (t - 0.75) / 0.25; s.rig.reset().box(0.15, 0.15, 0.15, BLUE, lerp(-0.6, 2.9, u), 1.2, lerp(-0.4, -3.2, u)); }
  s.paint();
  const won = t > 1.6;
  for (const [i, x, z, outfit] of alone ? [[0, -0.8, 0.2, 1]] as const : [[2, -2.9, -1.2, 0], [1, 1, -1.4, 2], [0, -0.9, 0.2, 1]] as const) man(s, x, up(i), z, won ? Math.PI + 0.25 : -0.85, { c: BLUE, team: -1, outfit, bare: won, kick: i ? 0 : t > 0.75 && t < 0.9 ? 1 : 0 });
  s.paint();
  if (won) for (let i = 0; i < 26; i++) { const u = (t - 1.6 + i * 0.13) % 1.8; k.box((i * 137) % W, u * 340 - 30, 13, 13, [RED, C.yellow, BLUE, '#12b5b0', '#ff8a1f'][i % 5]); }
  if (won) k.tag(alone ? 'Last one in!' : 'Last side in!', 400, 70, { size: 6, color: C.yellow });
});
const SOLE = last(true), SIDE = last(false);

export function tutorial(s: Settings): Tutorial {
  const solo = s.party === SOLO, take = by('press [G]', 'press [Left]', 'tap [Take]');
  const steps: Step[] = [
    { title: 'Jump when you like', text: `${by('Press [Space]', 'Press [A]', 'Tap [Jump]')} to leave the balloon anywhere over the island. Your wings open by themselves, and you glide **where you look**.`, picture: jump },
    { title: 'Find your gear', text: `You land with only a pistol. Walk over guns, grenades and smocks to pick them up. To swap a gun you found for another, stand by it and ${take}. A **paint smock** takes one hit for you, and a rare **sentry** guards wherever you set it down.`, picture: loot },
    { title: 'Stay inside the ring', text: `A pink wall closes in across the island. Outside it for **${G.RING_OUT / 60} seconds**, you are out.`, picture: ring },
    solo ? { title: 'Be the last one in', text: 'You have **one life**, and one hit puts you out. The last one still in wins.', picture: SOLE }
      : { title: 'Be the last side in', text: 'You have **one life**, and one hit puts you out. Your side wins if anyone on it is still in at the end.', picture: SIDE },
  ];
  const controls = by<Lessons['controls']>(
    [['Move', '[W] [A] [S] [D] or arrows'], ['Look', 'Move the mouse'], ['Fire', 'Click'], ['Jump', '[Space]'], ['Swap guns', '[G]']],
    [['Move', 'Left stick'], ['Look', 'Right stick'], ['Fire', '[RT]'], ['Jump', '[A]'], ['Swap guns', '[Left]']],
    [['Move', 'Drag on the left'], ['Look', 'Drag on the right'], ['Fire', 'A crosshair button, on either side'], ['Jump', '[Jump]'], ['Swap guns', '[Take]']]);
  return {
    goal: `Ride the balloon over the island, jump, gear up, and be the last ${solo ? 'one' : 'side'} still in.`,
    controls, chapters: [{ title: 'The basics', steps }], tips: [],
    more: {
      about: 'Other controls and tips', chapters: [],
      controls: [
        ['Crouch', by('[C] or [Shift]', '[B]', '[Crouch]')],
        ['Reload', by('[R]', '[X]', 'The button with a circling arrow')],
        ['Zoom', by('Right-click, or [F]', '[LT]', '[Zoom]')],
        ['Throw a grenade', by('[2], then click', '[LB] until it is out, then [RT]', 'Tap it at the bottom, then [Throw]')],
      ],
      tips: ['Look down to drop fast, or ahead to glide far.', 'Each kind of find has its own colour, so you can tell them apart from afar.', 'Whoever goes out leaves what they had where they fell.', `Once you are out, ${by('[A] and [D], or a click,', '[Left] and [Right]', 'the arrows at the bottom')} change who you watch.`],
    },
  };
}
