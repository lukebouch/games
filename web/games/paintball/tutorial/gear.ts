// Pictures of the guns, and of what is earned with match points.
import { C } from '../../../engine/look.ts';
import { TICK } from '../../../shared/protocol.ts';
import { device } from '../../../kit/input/device.ts';
import { ramp, type Kit } from '../../../shared/client/tutorial.ts';
import { ROLE, drawGun } from '../hud.ts';
import { type Hold, grenade, sentry } from '../models.ts';
import { GRENADE, GUNS, HOPPER, type Gun, RIFLE, SENTRY_ARC, SLOSH, SNIPER } from '../rules.ts';
import {
  BLUE,
  EYE,
  H,
  RED,
  W,
  WHITE,
  ammoBar,
  between,
  caption,
  cover,
  crate,
  crosshair,
  during,
  facing,
  fence,
  field,
  forward,
  ground,
  kickAt,
  lerp,
  man,
  picture,
  press,
  shot,
  span,
  splatted,
  stand,
  tree,
  yard,
  yourHands,
} from './scene.ts';

/** The last four balls go, then the hopper fills over two seconds. */
export const reload = picture(3.4, 1.9, (k, t) => {
  const empty = 0.8;
  const full = 2.8;
  const filling = t >= empty && t < full;
  const done = filling ? (t - empty) / 2 : -1;
  let ammo = HOPPER;
  if (t < empty) ammo = Math.max(0, 4 - Math.floor(t * 6));
  else if (filling) ammo = 0;
  field(k, s => {
    stand(s);
    ground(s);
    fence(s);
    cover(s, 1, -4, [4, 0.8], BLUE);
    tree(s, -6, -10, 1.3);
    yourHands(s, { ammo, reload: done, kick: t < 0.66 ? 1 - ((t * 6) % 1) : 0 });
  });
  crosshair(k);
  ammoBar(k, filling ? Math.floor(done * HOPPER) : ammo);
  press(k, 'reload', { x: 120, y: 420, down: during(t, 0.7, 1.1) });
});

/** The sniper's scope: a round window with a line each way across it. */
function scope({ g, line }: Kit) {
  const c = '#0b0f18';
  const r = H * 0.46;
  g.fillStyle = c;
  g.beginPath();
  g.rect(0, 0, W, H);
  g.moveTo(W / 2 + r, H / 2);
  g.arc(W / 2, H / 2, r, 0, Math.PI * 2, true);
  g.fill();
  line(W / 2 - r, H / 2, W / 2 + r, H / 2, c, 3);
  line(W / 2, H * 0.04, W / 2, H * 0.96, c, 3);
}
/** Zooming in on someone far off, and hitting them. */
export const snipe = picture(4, 2, (k, t) => {
  const zoomed = ramp(t, 1, 1.15) - ramp(t, 3.3, 3.45) > 0.5;
  field(k, s => {
    stand(s, zoomed ? 18 : 62);
    yard(s);
    cover(s, 2.2, -8, [2, 0.8], RED);
    man(s, 0, 0, -11, 0.2, { c: RED, team: 0, outfit: 0, ...splatted(t, 2.5) });
    if (zoomed) s.paint();
    else yourHands(s, { item: SNIPER, ammo: t < 2.4 ? 5 : 4 });
  });
  if (zoomed) scope(k);
  else crosshair(k);
  press(k, 'zoom', { x: 120, y: 500, down: during(t, 0.9, 1.2) || during(t, 3.2, 3.5) });
  press(k, 'fire', { x: 190, y: 450, down: during(t, 2.3, 2.55), nth: 1 });
});

/** Two who came too close, and a bucket of paint over both. */
export const slosh = picture(3.2, 1.35, (k, t) => {
  const from = 0.9;
  const u = (t - from) / (SLOSH.busy * TICK);
  const out = from + SLOSH.wind * TICK;
  const hit = out + 0.15;
  field(k, s => {
    stand(s);
    yard(s);
    for (const x of [-0.9, 0.9]) {
      const run = t < hit ? { stride: t * 9, pace: t < from ? 0.8 : 0.2 } : splatted(t, hit);
      man(s, x, 0, lerp(-3, 2.2, span(t, 0, from)), Math.PI, { c: RED, team: 0, outfit: x < 0 ? 2 : 0, ...run });
    }
    const f = (t - out) / 0.3;
    for (let i = 0; f > 0 && f < 1 && i < 14; i++) {
      const a = i * 2.4;
      const wide = (0.2 + (i % 4) * 0.22) * f * 2.4;
      const size = 0.12 + (i % 3) * 0.06;
      s.rig
        .reset()
        .box(size, size, size, BLUE, Math.cos(a) * wide, 1.45 + Math.sin(a) * wide * 0.6 - f * f, 5 - f * 3.4);
    }
    yourHands(s, u >= 0 && u < 1 ? { slosh: u } : { draw: u >= 1 ? 1 - span(t, from + 0.7, from + 1) : 0 });
  });
  crosshair(k);
  press(k, 'slosh', { x: 120, y: 490, down: during(t, from - 0.1, from + 0.15) });
});

/** Someone who hasn't noticed you, and a swipe across their back. */
export const slap = picture(3, 1.62, (k, t) => {
  const lands = 1.6;
  const since = t - lands;
  field(k, s => {
    s.eye(0, EYE, 1 - 2.6 * span(t, 0, 1.3), 0, 0, 62);
    yard(s);
    cover(s, -3.6, -6, [3, 0.8], RED);
    man(s, 0, 0, -3.1, 0.15, { c: RED, team: 0, outfit: 2, ...splatted(t, lands) });
    yourHands(s, since > -0.16 && since < 0.4 ? { swipe: since } : {});
  });
  crosshair(k, { hit: during(t, lands, 2) });
  forward(k, 120, 420, t < 1.1);
  press(k, 'brush', { x: 220, y: 420, down: during(t, 1.4, 1.65), nth: 1 });
});

/** When the grenade leaves your hand, and when it bursts. */
const THROWN = 0.9;
const BURST = 2;
/** What is in your hands as you throw one, and how far it is still down out of sight. */
function throwingHands(t: number): Partial<Hold> {
  if (t < 0.3) return { item: RIFLE, draw: span(t, 0.1, 0.3) };
  if (t > THROWN) return { item: RIFLE, draw: 1 - span(t, 1, 1.3) };
  return { item: GRENADE, draw: 1 - span(t, 0.3, 0.55) };
}
/** A grenade lobbed over a wall, onto two who thought they were safe behind it. */
export const throwing = picture(3.4, 2, (k, t) => {
  const f = Math.min(1, Math.max(0, t - THROWN) / 1.1);
  const since = t - BURST;
  field(k, s => {
    stand(s);
    ground(s);
    fence(s);
    tree(s, -7, -11, 1.4);
    cover(s, 0, -1.6, [4, 0.8, 1.1], RED);
    for (const x of [-0.9, 0.9])
      man(s, x, 0, -3.4, 0.2, { c: RED, team: 0, outfit: x < 0 ? 2 : 0, ...splatted(t, BURST) });
    if (t > THROWN && since < 0) {
      s.rig
        .reset()
        .move(0.3 * (1 - f), 1.5 + Math.sin(f * 2.6) * 1.2 - f, 5 - f * 8.2)
        .rx(t * 9);
      grenade(s.rig, BLUE);
    }
    if (since > 0 && since < 0.4) {
      for (let i = 0; i < 16; i++) {
        const a = i * 2.4;
        const y = 0.6 + (i % 4) * since * 1.6;
        s.rig.reset().box(0.2, 0.2, 0.2, BLUE, Math.cos(a) * since * 6, y, -3 + Math.sin(a) * since * 3);
      }
    }
    yourHands(s, throwingHands(t));
  });
  crosshair(k);
  press(k, 'grenade', { x: 120, y: 490, down: during(t, 0.05, 0.3) });
  press(k, 'fire', { x: 190, y: 450, down: during(t, 0.75, 0.95), nth: 1 });
});

/** A sentry turning to follow someone into the wedge it guards. */
export const guard = picture(4, 1.6, (k, t) => {
  const hit = 1.7;
  field(k, s => {
    s.look(5.4, 4.2, 6.4, -0.2, 0.7, -0.8, 42);
    ground(s);
    fence(s);
    tree(s, -8, -8, 1.4);
    s.layer = 1;
    for (const a of [-1, 1])
      s.rig
        .reset()
        .move(0, 0.03, 2.4)
        .ry(a * SENTRY_ARC)
        .box(0.1, 0.03, 8, C.yellow, 0, 0, -4);
    const x = Math.min(0.2, -2.4 + t * 1.6);
    const aim = Math.max(-SENTRY_ARC, Math.min(SENTRY_ARC, facing(0, 2.4, x, -4)));
    s.layer = 2;
    const pose = t > hit ? splatted(t, hit) : { stride: t * 9, pace: 0.8 };
    man(s, x, 0, -4, -Math.PI / 2, { c: RED, team: 0, outfit: 2, ...pose });
    s.layer = 3;
    shot(s, t, { at: 1.45, from: [0, 0.9, 1.7], to: [0.2, 1.1, -4], c: BLUE, takes: 0.25 });
    s.layer = 4;
    sentry(s.rig.reset().move(0, 0, 2.4), BLUE, 0, aim, 0);
    s.paint();
  });
});

/** The cards that come up to choose a gun, as the game shows them: how many, how big, and where the first is. */
const CARDS = 4;
const CARD_W = 200;
const CARD_H = 168;
const GAP = 10;
const LEFT = (W - CARD_W * CARDS - GAP * (CARDS - 1)) / 2;
function card(k: Kit, gun: Gun, y: number, chosen: boolean, hover: boolean) {
  const { g } = k;
  const { name, hopper } = GUNS[gun];
  const x = LEFT + gun * (CARD_W + GAP);
  const top = y - (chosen ? 10 : 0);
  let edge: string = C.navy;
  if (chosen) edge = C.yellow;
  else if (hover) edge = '#ffcf3f88';
  g.fillStyle = '#20283ae6';
  g.fillRect(x, top, CARD_W, CARD_H);
  g.lineWidth = 5;
  g.strokeStyle = edge;
  g.strokeRect(x + 2.5, top + 2.5, CARD_W - 5, CARD_H - 5);
  k.say(String(gun + 1), x + 16, top + 18, { size: 1.6, edge: null, color: '#ffffffaa' });
  k.say(name, x + CARD_W / 2 + 6, top + 24, { size: 2.1, edge: null });

  // The gun itself, in a frame of its own.
  const w = CARD_W - 24;
  const h = (w * 5) / 12;
  const left = x + 12;
  const up = top + 44;
  g.fillStyle = chosen ? C.yellow : '#e3d8bb';
  g.fillRect(left, up, w, h);
  g.lineWidth = 3;
  g.strokeStyle = C.navy;
  g.strokeRect(left, up, w, h);
  g.save();
  g.translate(left, up);
  g.beginPath();
  g.rect(0, 0, w, h);
  g.clip();
  drawGun(g, w, h, gun, BLUE);
  g.restore();

  k.say(ROLE[gun], x + CARD_W / 2, up + h + 18, { size: 1.3, edge: null, color: C.yellow });
  k.say(`Holds ${hopper}`, x + CARD_W / 2, up + h + 38, { size: 1.3, edge: null, color: '#ffffffcc' });
}
/** The cards come up, a click takes the sniper, and you have it in your hands. */
export const guns = picture(5, 1.5, (k, t) => {
  const picked = t > 1.75;
  const gun = picked ? SNIPER : RIFLE;
  const rise = between(t, [0, 0.3], [2, 2.3]);
  field(k, s => {
    stand(s);
    yard(s);
    cover(s, 2.2, -8, [2, 0.8], RED);
    man(s, 0, 0, -11, 0.2, { c: RED, team: 0, outfit: 0 });
    yourHands(s, { item: gun, ammo: GUNS[gun].hopper, draw: picked ? 1 - span(t, 2.1, 2.6) : 0 });
  });
  if (rise <= 0) return crosshair(k);
  const y = lerp(H + 20, 370, rise);
  for (const n of [0, 1, 2, 3] as const) card(k, n, y, n === gun, n === SNIPER && t > 1.3);
  const reached = span(t, 0.5, 1.4);
  const mx = lerp(560, LEFT + CARD_W * 1.5 + GAP, reached);
  const my = lerp(250, 470, reached);
  const down = during(t, 1.6, 1.85);
  const on = device();
  if (on === 'keys') k.mouse(mx, my, down);
  else if (on === 'pad') k.key('LB', 120, 300, down);
  else if (down) k.ring(mx, my, 34, WHITE, 8);
});

/** How far a shot can miss: wide on the run, steady standing still. */
export const steady = picture(7, 4.3, (k, t) => {
  const stops = 1.6;
  const lands = 4;
  const shots = [3.7, 3.9, 4.1];
  const run = t < stops;
  const z = 8.5 - 1.4 * Math.min(t, stops);
  const ammo = HOPPER - shots.filter(a => t > a).length;
  field(k, s => {
    s.eye(0, EYE, z, 0, 0, 62);
    yard(s);
    cover(s, -3.6, -6, [3, 0.8], RED);
    crate(s, 3.8, -5);
    man(s, 0.15, 0, -4, Math.PI - 0.3, { c: RED, team: 0, outfit: 2, ...splatted(t, lands) });
    for (const at of shots) shot(s, t, { at, from: [0.25, EYE - 0.3, z - 0.8], to: [0.15, 1.2, -4], c: BLUE });
    const bob = run ? { bobX: Math.sin(t * 12) * 0.02, bobY: -Math.abs(Math.cos(t * 12)) * 0.02 } : {};
    yourHands(s, { ammo, kick: kickAt(t, shots), ...bob });
  });
  crosshair(k, { hit: during(t, lands, 4.4), gap: 32 - 27 * span(t, stops, 2.3) });
  ammoBar(k, ammo);
  forward(k, 120, 420, run);
  press(k, 'fire', { x: 260, y: 390, down: during(t, 3.65, 4.2), nth: 1 });
  caption(k, run ? 'Moving: shots go wide' : 'Standing still: steady', { y: 60, size: 4.2 });
});
