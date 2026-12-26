// Pictures of moving, shooting and staying out of the way of paint, and of what happens when you don't.
import { C } from '../../../engine/look.ts';
import { device } from '../../../kit/input/device.ts';
import { Sketch } from '../../../kit/three/sketch.ts';
import { ramp, type Kit } from '../../../shared/client/tutorial.ts';
import { COLORS } from '../../../shared/protocol.ts';
import { HOPPER } from '../rules.ts';
import {
  BLUE,
  DARK_WOOD,
  EYE,
  H,
  RED,
  W,
  WOOD,
  ammoBar,
  between,
  blot,
  burst,
  caption,
  clipped,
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
  stick,
  tree,
  yard,
  yourHands,
} from './scene.ts';

/** When each way is walked in the picture below. */
const WALKS = { forward: [0.3, 1.4], left: [1.8, 2.8], back: [3.2, 4.3], right: [4.7, 5.7] } as const;
type Way = keyof typeof WALKS;
/** Whether what walks that way is held, which is only while it moves you. */
const held = (t: number, way: Way) => during(t, WALKS[way][0] - 0.05, WALKS[way][1] - 0.1);
/** How far along that walk is, 0 to 1. */
const walked = (t: number, way: Way) => span(t, WALKS[way][0], WALKS[way][1]);
/** How far to either side it looks round at the end, in radians. */
const LOOK = 0.38;

/** What is held to walk and to look round. */
function walkControls(k: Kit, t: number, side: number, yaw: number) {
  if (device() !== 'keys') {
    stick(k, 130, 440, -side, +held(t, 'back') - +held(t, 'forward'));
    stick(k, 870, 440, -yaw / LOOK, 0);
    return;
  }
  k.key('W', 120, 400, held(t, 'forward'));
  k.key('A', 45, 485, held(t, 'left'));
  k.key('S', 120, 485, held(t, 'back'));
  k.key('D', 195, 485, held(t, 'right'));
  if (t > 5.8) k.mouse(880 - yaw * 220, 430);
}

/** Walking each way, with what does it held only while it moves you, then looking around. */
export const walk = picture(8.2, 0.9, (k, t) => {
  const x = -1.4 * walked(t, 'left') + 1.4 * walked(t, 'right');
  const z = 6 - 2 * walked(t, 'forward') + 2 * walked(t, 'back');
  const look = ramp(t, 6, 8);
  const yaw = Math.sin(look * Math.PI * 2) * LOOK;
  const side = +held(t, 'left') - +held(t, 'right');
  const moving = side !== 0 || held(t, 'forward') || held(t, 'back');
  const turning = look > 0 && look < 1;
  field(k, s => {
    s.eye(x, EYE, z, yaw, 0.02, 62);
    ground(s);
    fence(s);
    tree(s, -8, -10, 1.3);
    tree(s, 9, -11, 1.5);
    crate(s, -3.2, -2);
    crate(s, 3.4, -3);
    cover(s, 0.6, -6, [3.4, 0.8], RED);
    man(s, 5, 0, -7, -0.5, { c: RED, team: 0, outfit: 0 });
    yourHands(
      s,
      moving
        ? { bobX: Math.sin(t * 9) * 0.012, bobY: -Math.abs(Math.cos(t * 9)) * 0.012, lagX: side * 0.02 }
        : { lagX: turning ? -Math.cos(look * Math.PI * 2) * 0.03 : 0 },
    );
  });
  crosshair(k, { gap: moving ? 16 : 6 });
  walkControls(k, t, side, yaw);
});

/** How many balls a second the rifle fires here, until when, and which are gone once one has hit. */
const RATE = 6;
const FIRING = 1.5;
const LANDED = 0.9;
export const shoot = picture(2.4, 0.75, (k, t) => {
  const firing = t < FIRING;
  const fired = firing ? Math.floor(t * RATE) : FIRING * RATE;
  const hit = t > LANDED;
  field(k, s => {
    s.eye(0, EYE, 6, 0.02, 0, 62);
    yard(s);
    cover(s, -3.4, -3, [3, 0.8], BLUE);
    blot(s, -3, 0.7, -2.55, RED, 5);
    crate(s, 3.6, -2.6);
    man(s, 0.1, 0, -3.5, 0.2, { c: RED, team: 0, outfit: 2, ...splatted(t, LANDED) });
    for (let i = 0; i < fired; i++) {
      const f = (t - i / RATE) / 0.3;
      if (f <= 0 || f >= 1 || (hit && i > 3)) continue;
      s.rig
        .reset()
        .move(0.3 * (1 - f), 1.35 + f * 0.1 + Math.sin(f * 3) * 0.1, 5.2 - f * 8.4)
        .ry(i + t * 8)
        .box(0.14, 0.14, 0.14, BLUE);
    }
    yourHands(s, { ammo: HOPPER - fired, kick: firing ? 1 - ((t * RATE) % 1) : 0 });
  });
  crosshair(k, { hit: hit && t < 1.4 });
  ammoBar(k, HOPPER - fired);
  press(k, 'fire', { x: 60, y: 395, down: firing });
});

/** When the other side fires in the picture below. */
const VOLLEY = [1.05, 1.35, 1.65, 1.95];
/** Down behind cover as the other side opens up: the paint goes over or hits the wall. */
export const duck = picture(3.8, 1.5, (k, t) => {
  const crouch = between(t, [0.7, 0.9], [3.1, 3.3]);
  field(k, s => {
    s.look(5.2, 2.5, 4.4, 0.3, 0.9, -2.2, 44);
    ground(s);
    fence(s);
    tree(s, -6, -11, 1.3);
    tree(s, 6, -12, 1.2);
    s.layer = 1;
    cover(s, 0, 0, [3, 0.6], BLUE);
    man(s, 0.1, 0, 0.9, 0, { c: BLUE, team: 1, crouch });
    man(s, 0.5, 0, -7.5, Math.PI, { c: RED, team: 0, outfit: 2, kick: kickAt(t, VOLLEY) });
    VOLLEY.forEach((at, i) => {
      const hitsWall = i % 2 === 1;
      const to = hitsWall ? [0.15, 1, -0.32] : [-0.2, 1.65, 4];
      const takes = hitsWall ? 0.32 : 0.5;
      shot(s, t, { at, from: [0.55, 1.4, -6.9], to, c: RED, takes });
      if (hitsWall) burst(s, t, at + takes, to, RED);
    });
    s.paint();
  });
  press(k, 'crouch', { x: 120, y: 480, down: crouch > 0.5 });
});

/** Up a ladder and over the top. */
export const climb = picture(4, 1.3, (k, t) => {
  const y = Math.min(3, Math.max(0, t - 0.4) * 1.5);
  const up = y >= 3;
  const arriving = t < 0.4;
  const z = up ? 0.4 - Math.min(1.6, (t - 2.4) * 2) : 0.4 + 1.6 * (1 - ramp(t, 0, 0.4));
  field(k, s => {
    s.look(6.4, 3.6, 6.4, -0.2, 2.1, -0.6, 44);
    ground(s);
    tree(s, -8, -9, 1.4);
    s.rig.reset().up(4.4, 3, 4, '#f0b8a0', 0, 0, -2.2).up(4.6, 0.25, 4.2, WOOD, 0, 2.85, -2.2);
    s.layer = 2;
    s.rig.reset().up(1, 3, 0.1, DARK_WOOD, 0, 0, -0.05);
    for (let i = 0; i < 6; i++) s.rig.reset().up(1, 0.1, 0.1, C.cream, 0, 0.35 + i * 0.5, 0.04);
    s.layer = 3;
    man(s, 0, y, z, 0, {
      c: BLUE,
      team: 1,
      outfit: 0,
      climb: !up && t > 0.4,
      stride: up || arriving ? t * 9 : y * 5,
      pace: (up && t < 3.2) || arriving ? 0.8 : 0,
    });
    s.paint();
  });
  forward(k, 120, 480, t < 3.2);
});

const hex = (v: number) => Math.round(v).toString(16).padStart(2, '0');
/** Someone ahead of you down a tunnel that gets darker the further it goes. */
export const under = picture(4, 1, (k, t) => {
  k.box(0, 0, W, H, '#6b5230');
  const s = new Sketch(k.g, W, H);
  clipped(k, () => {
    s.eye(0.2, 1.6, 0.5, 0.02, -0.03, 64);
    for (let i = 0; i < 8; i++) tunnel(s, i);
    s.layer = 2;
    man(s, -0.5, 0, -6.5 + t * 0.5, Math.PI + 0.1, { c: RED, team: 0, outfit: 2, stride: t * 8, pace: 0.6 });
    yourHands(s, {});
  });
  crosshair(k);
});
/** The nth two metres of the tunnel, with a frame of timber or a lamp in it by turns. */
function tunnel(s: Sketch, n: number) {
  const shade = (rgb: number[]) => `#${rgb.map(v => hex(v * (1 - n * 0.06))).join('')}`;
  const z = -n * 2;
  s.layer = 0;
  s.flat(-2, z - 2, 2, z + 0.2, 0, shade([200, 162, 96]));
  const wall = shade([178, 140, 86]);
  s.rig
    .reset()
    .up(0.2, 2.7, 2.02, wall, -2.1, 0, z - 1)
    .up(0.2, 2.7, 2.02, wall, 2.1, 0, z - 1)
    .box(4.2, 0.1, 2.02, shade([120, 96, 52]), 0, 2.7, z - 1);
  s.layer = 1;
  if (n % 2) {
    const post = shade([169, 111, 56]);
    s.rig
      .reset()
      .up(0.3, 2.5, 0.3, post, -1.85, 0, z)
      .up(0.3, 2.5, 0.3, post, 1.85, 0, z)
      .box(4, 0.25, 0.35, shade([201, 141, 77]), 0, 2.5, z);
  } else if (n) {
    s.rig.reset().box(0.4, 0.2, 0.4, '#fff0b0', 0, 2.5, z);
  }
}

// ---- Being splatted

type Side = { c: string; team: number };
/** Who is in the picture: you, whoever splats you, and someone who gets them back. */
type Cast = { me: Side; foe: Side; mate: Side };
const castOf = (team: boolean): Cast => ({
  me: team ? { c: BLUE, team: 1 } : { c: COLORS[1], team: -1 },
  foe: team ? { c: RED, team: 0 } : { c: COLORS[0], team: -1 },
  mate: team ? { c: BLUE, team: 1 } : { c: COLORS[2], team: -1 },
});
/** Where each of them stands, along x and z. */
const ME = [-1.3, 0.6] as const;
const FOE = [2.8, -4.4] as const;
const MATE = [-2.2, -6.6] as const;
/** When you are hit, when they are, and how long before each the ball is fired. */
const HIT = 0.75;
const AVENGED = 3.6;
const FLIGHT = 0.35;

/** Back on your feet, in your own base or out in the open, blinking while nothing can hurt you. */
function comeBack(s: Sketch, t: number, inBase: boolean, me: Side) {
  s.look(4, 3, 6.2, 0, 1, -0.6, 40);
  ground(s);
  fence(s);
  tree(s, -7, -9, 1.4);
  if (inBase) {
    s.layer = 0;
    s.flat(-2.5, -2.5, 2.5, 2.5, 0.01, '#9cc0ea');
    s.layer = 1;
    s.rig
      .reset()
      .up(5, 1.6, 0.4, BLUE, 0, 0, -2.5)
      .up(0.4, 1.6, 5, BLUE, -2.5, 0, 0)
      .up(0.4, 1.6, 5, BLUE, 2.5, 0, 0)
      .up(5.1, 0.14, 0.5, C.cream, 0, 1.6, -2.5);
  } else {
    crate(s, -2.6, -2);
    tree(s, 3, -4, 1);
  }
  s.layer = 2;
  if (Math.sin(t * 22) > -0.4) man(s, 0, 0, 0, Math.PI + 0.5, me);
  s.paint();
}
/** Someone hits you from the side, and it turns to watch them: `pan` is how far. With one life each they get theirs. */
function splat(s: Sketch, t: number, pan: number, oneLife: boolean, { me, foe, mate }: Cast) {
  const watch = [lerp(2.2, 5.6, pan), 2.8, lerp(7.4, 1.4, pan)] as const;
  s.look(...watch, lerp(0.6, FOE[0] - 1.4, pan), 0.9, lerp(-1.6, FOE[1] - 1, pan), 46);
  ground(s);
  fence(s);
  tree(s, -7, -10, 1.4);
  tree(s, 7, -11, 1.2);
  crate(s, -3.2, -1.6);
  crate(s, 5.4, -6.4);
  const since = t - HIT;
  if (since < 1.5) man(s, ME[0], 0, ME[1], 0.2, since < 0 ? me : { ...me, out: since, paint: foe.c });
  const down = oneLife && t > AVENGED;
  if (!down || t < AVENGED + 1.5) {
    const about = t > 2.2 ? Math.sin((t - 2.2) * 1.3) * 0.7 : 0;
    const yaw = oneLife && t > 2.6 ? facing(...FOE, ...MATE) : facing(...FOE, ...ME) + about;
    const pose = down ? { out: t - AVENGED, paint: mate.c } : { kick: kickAt(t, [HIT - FLIGHT]) };
    man(s, FOE[0], 0, FOE[1], yaw, { ...foe, outfit: 2, ...pose });
  }
  shot(s, t, {
    at: HIT - FLIGHT,
    from: [FOE[0] - 0.3, 1.4, FOE[1] + 0.3],
    to: [ME[0], 1.25, ME[1]],
    c: foe.c,
    takes: FLIGHT,
  });
  if (oneLife) {
    const kick = kickAt(t, [AVENGED - FLIGHT]);
    man(s, MATE[0], 0, MATE[1], facing(...MATE, ...FOE), { ...mate, outfit: 0, kick });
    shot(s, t, {
      at: AVENGED - FLIGHT,
      from: [MATE[0] + 0.4, 1.4, MATE[1]],
      to: [FOE[0], 1.25, FOE[1]],
      c: mate.c,
      takes: FLIGHT,
    });
  }
  s.paint();
}

const above = (k: Kit, text: string) => caption(k, text, { y: 70, size: 5 });
const below = (k: Kit, text: string, color?: string) => caption(k, text, { y: 505, color });

/** Splatted from the side, then watching whoever did it until you come back, `seconds` later. */
export const splattedFor = (seconds: number, team: boolean, inBase: boolean) =>
  picture(seconds + 3, 1.1, (k, t) => {
    const cast = castOf(team);
    const since = t - HIT;
    const back = since > seconds;
    const pan = back ? 0 : span(t, 1.7, 2.5);
    field(k, s => (back ? comeBack(s, t, inBase, cast.me) : splat(s, t, pan, false, cast)));
    if (back) {
      above(k, inBase ? 'Back in your base' : 'Back, away from everyone');
      below(k, 'Nothing can hurt you for a moment');
    } else if (since >= 0) {
      above(k, `Back in ${Math.max(1, Math.ceil(seconds - since))}`);
      if (pan > 0.5) below(k, 'Watching whoever got you', cast.foe.c);
    }
  });
/** Splatted from the side, then watching everyone else, as you are out for good. */
export const outForGood = (team: boolean) =>
  picture(6.4, 1.1, (k, t) => {
    const cast = castOf(team);
    const pan = span(t, 1.7, 2.5);
    field(k, s => splat(s, t, pan, true, cast));
    if (t >= HIT) above(k, 'Out until the match ends');
    if (pan <= 0.5) return;
    if (team) below(k, 'Watching your team play on', cast.mate.c);
    else below(k, 'Watching the others play on');
  });
