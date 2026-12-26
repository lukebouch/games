import * as G from './rules.ts';
import { C } from '../../engine/look.ts';
import { POSE, cloth, fighter, grenade, hands, sentry, banner, type Hold, type Pose } from './models.ts';
import { Sketch } from '../../kit/three/sketch.ts';
import { ROLE, drawGun } from './hud.ts';
import { WOODS } from '../../engine/look.ts';
import { chance } from './chance.ts';
import { ramp, type Kit, type Lessons, type Picture, type Step, type Tutorial } from '../../shared/client/tutorial.ts';
import { device, forDevice } from '../../kit/input/device.ts';
import { COLORS, type Settings } from '../../shared/protocol.ts';

const W = 1000;
const H = 562.5;
const VIEW: Picture['view'] = [0, 0, W];
const [RED, BLUE] = G.TEAM_COLORS;
const WOOD = '#c98d4d';
const DARK = '#a96f38';
const GRASS = ['#78bd4e', '#83c957'];
function field(k: Kit, set: (s: Sketch) => void) {
  const g = k.g;
  const s = new Sketch(g, W, H);
  g.save();
  g.beginPath();
  g.rect(0, 0, W, H);
  g.clip();
  k.box(0, 0, W, H, '#7fd0f2');
  set(s);
  g.restore();
  return s;
}
const ground = (s: Sketch) => {
  s.layer = 0;
  s.flat(-60, -60, 60, 12, 0, GRASS[0]);
  s.paint();
  s.layer = 0;
  for (let x = -15; x < 15; x += 3) {
    for (let z = -15; z < 9; z += 3) {
      if (((x + z) / 3) & 1) s.flat(x, z, x + 3, z + 3, 0, GRASS[1]);
    }
  }
  s.paint();
};
/** In the Pro's outfit unless `p` says otherwise. */
const man = (s: Sketch, x: number, y: number, z: number, yaw: number, p: Partial<Pose>) => {
  s.rig.reset().move(x, y, z).ry(yaw);
  fighter(s.rig, { ...POSE, outfit: 1, ...p });
};
const crate = (s: Sketch, x: number, z: number, w = 1.4) => {
  s.rig
    .reset()
    .up(w, w, w, WOOD, x, 0, z)
    .up(w + 0.1, 0.16, w + 0.1, DARK, x, w - 0.16, z)
    .up(w + 0.1, 0.16, w + 0.1, DARK, x, 0, z);
};
const cover = (s: Sketch, x: number, z: number, w: number, d: number, c: string, h = 1.3) => {
  s.rig
    .reset()
    .up(w, h, d, c, x, 0, z)
    .up(w + 0.12, 0.14, d + 0.12, C.cream, x, h - 0.02, z);
};
const tree = (s: Sketch, x: number, z: number, k = 1) => {
  s.rig
    .reset()
    .up(0.7 * k, 2.4 * k, 0.7 * k, '#8c5a35', x, 0, z)
    .up(3 * k, 1.6 * k, 3 * k, '#3f9148', x, 2 * k, z)
    .up(2.1 * k, 1.3 * k, 2.1 * k, '#4faa52', x, 3.5 * k, z)
    .up(k, 0.8 * k, k, '#66bd5c', x, 4.8 * k, z);
};
const fence = (s: Sketch, z: number) => {
  for (let x = -14; x <= 14; x += 2.5) s.rig.reset().up(0.25, 1.5, 0.25, C.cream, x, 0, z);
  for (const y of [0.5, 1.1]) s.rig.reset().up(28, 0.2, 0.1, C.cream, 0, y, z);
};
const HOLD: Hold = {
  c: BLUE,
  outfit: 1,
  ammo: G.HOPPER,
  reload: -1,
  kick: 0,
  bobX: 0,
  bobY: 0,
  lagX: 0,
  lagY: 0,
  tall: false,
  draw: 0,
  item: G.RIFLE,
  aim: 0,
};
/** Your own hands, drawn over everything painted so far. */
const mine = (s: Sketch, h: Partial<Hold>) => {
  s.paint();
  s.eye(0, 0, 0, 0, 0, 62);
  s.stacked = true;
  s.woods = WOODS;
  hands(s.rig.reset(), { ...HOLD, ...h });
  s.paint();
};
/** The crosshair. `gap` is how far its arms stand from the middle: wider the more a shot can miss. */
const cross = (k: Kit, hit = false, gap = 6) => {
  const x = W / 2;
  const y = H / 2;
  const arms = (c: string, from: number, to: number, w: number) => {
    k.g.fillStyle = c;
    for (const a of [-to, from]) {
      k.g.fillRect(x + a, y - w / 2, to - from, w);
      k.g.fillRect(x - w / 2, y + a, w, to - from);
    }
  };
  arms(C.navy, gap, gap + 14, 10);
  arms('#fff', gap + 2.5, gap + 11.5, 5);
  if (hit) {
    for (const [i, j] of [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ])
      k.line(x + i * 20, y + j * 20, x + i * 32, y + j * 32, '#fff', 6);
  }
};
const blot = (s: Sketch, x: number, y: number, z: number, c: string, seed: number, size = 0.09) => {
  const r = chance(seed);
  for (let i = -4; i <= 4; i++) {
    for (let j = -4; j <= 4; j++) {
      if (Math.hypot(i, j) + r() * 1.8 - 0.9 < 3.2)
        s.rig.reset().box(size, size, 0.02, c, x + i * size, y + j * size, z);
    }
  }
};
const ammoBar = (k: Kit, n: number, c: string) => {
  for (let i = 0; i < 20; i++) {
    k.box(26 + i * 17, 500, 13, 34, C.navy);
    k.box(29 + i * 17, 503, 7, 28, i < Math.ceil((n * 20) / G.HOPPER) ? c : '#ffffff88');
  }
  k.box(374, 494, 66, 46, C.navy);
  k.say(String(n), 407, 518, { size: 3.4, edge: null });
};
/** What the pictures show being pressed, on each device. */
const PRESS = {
  fire: { keys: '', pad: 'RT', touch: 'Fire' },
  zoom: { keys: 'F', pad: 'LT', touch: 'Zoom' },
  reload: { keys: 'R', pad: 'X', touch: 'Reload' },
  crouch: { keys: 'C', pad: 'B', touch: 'Crouch' },
  grenade: { keys: '2', pad: 'LB', touch: 'Grenade' },
  thermal: { keys: '4', pad: 'LB', touch: 'Thermal' },
  light: { keys: 'T', pad: 'Up', touch: 'Light' },
};
/**
 * One of those, with its key or the mouse at `x`, `y`. The names of buttons are longer, so they go in a row: `nth` is
 * the place in it.
 */
const press = (k: Kit, what: keyof typeof PRESS, x: number, y: number, down: boolean, nth = 0) => {
  const d = device();
  if (d !== 'keys') k.key(PRESS[what][d], 120 + nth * (d === 'pad' ? 130 : 200), y > 430 ? 490 : 420, down);
  else if (what === 'fire') k.mouse(x, y, down);
  else k.key(PRESS[what].keys, x, y, down);
};
/** A controller's stick, or a thumb dragging on the screen. */
const stick = (k: Kit, x: number, y: number, dx: number, dy: number) => {
  k.disc(x, y, 64, '#20283a99');
  k.ring(x, y, 64, '#fff', 5);
  k.disc(x + dx * 34, y + dy * 34, 28, dx || dy ? C.yellow : '#fff');
};
/** Walking forward. */
const ahead = (k: Kit, x: number, y: number, down: boolean) => {
  if (device() === 'keys') k.key('W', x, y, down);
  else stick(k, x, y - 20, 0, down ? -1 : 0);
};
const pic = (loop: number, at: number, draw: Picture['draw']): Picture => ({ view: VIEW, loop, still: at, draw });
const ease = (x: number) => x * x * (3 - 2 * x);
/** 0 to 1 from `a` to `b`, starting and stopping gently. */
const span = (t: number, a: number, b: number) => ease(ramp(t, a, b));
const lerp = (a: number, b: number, f: number) => a + (b - a) * f;
/** The yaw that turns someone at one spot to face another. */
const facing = (x0: number, z0: number, x1: number, z1: number) => Math.atan2(x0 - x1, z0 - z1);
/**
 * A paintball fired at `at` seconds from one point to another, taking `fly` seconds, or nothing if it isn't in the air.
 */
const shot = (s: Sketch, t: number, at: number, from: number[], to: number[], c: string, fly = 0.3) => {
  const u = (t - at) / fly;
  if (u > 0 && u < 1)
    s.rig
      .reset()
      .move(lerp(from[0], to[0], u), lerp(from[1], to[1], u) + Math.sin(u * Math.PI) * 0.15, lerp(from[2], to[2], u))
      .ry(t * 9)
      .box(0.15, 0.15, 0.15, c);
};
/** Paint bursting where a ball landed, for a moment after `at`. */
const burst = (s: Sketch, t: number, at: number, x: number, y: number, z: number, c: string) => {
  const b = t - at;
  if (b > 0 && b < 0.25) {
    for (let i = 0; i < 6; i++)
      s.rig.reset().box(0.09, 0.09, 0.09, c, x + Math.cos(i * 1.05) * b * 2.4, y + Math.sin(i * 1.05) * b * 2.4, z);
  }
};
/** How far a gun has kicked back, firing at each of `times`. */
const kickAt = (t: number, times: number[]) =>
  Math.max(0, ...times.map(a => (t >= a && t < a + 0.16 ? 1 - (t - a) / 0.16 : 0)));
/** The scene the first-person pictures share. */
const yard = (s: Sketch) => {
  ground(s);
  fence(s, -13);
  tree(s, -7, -11, 1.4);
  tree(s, 8, -11, 1.2);
};

/** Walking each way, with what does it held only while it moves you, then looking around. */
const walk = pic(8.2, 0.9, (k, t) => {
  const W_ = [0.3, 1.4];
  const A_ = [1.8, 2.8];
  const S_ = [3.2, 4.3];
  const D_ = [4.7, 5.7];
  const held = ([a, b]: number[]) => t > a - 0.05 && t < b - 0.1;
  const x = -1.4 * span(t, A_[0], A_[1]) + 1.4 * span(t, D_[0], D_[1]);
  const z = 6 - 2 * span(t, W_[0], W_[1]) + 2 * span(t, S_[0], S_[1]);
  const look = ramp(t, 6, 8);
  const yaw = Math.sin(look * Math.PI * 2) * 0.38;
  const moving = [W_, A_, S_, D_].some(held);
  const side = held(A_) ? 1 : held(D_) ? -1 : 0;
  field(k, s => {
    s.eye(x, 1.65, z, yaw, 0.02, 62);
    ground(s);
    fence(s, -13);
    tree(s, -8, -10, 1.3);
    tree(s, 9, -11, 1.5);
    crate(s, -3.2, -2);
    crate(s, 3.4, -3);
    cover(s, 0.6, -6, 3.4, 0.8, RED);
    man(s, 5, 0, -7, -0.5, { c: RED, team: 0, outfit: 0 });
    mine(
      s,
      moving
        ? { bobX: Math.sin(t * 9) * 0.012, bobY: -Math.abs(Math.cos(t * 9)) * 0.012, lagX: side * 0.02 }
        : { lagX: -Math.cos(look * Math.PI * 2) * 0.03 * (look > 0 && look < 1 ? 1 : 0) },
    );
  });
  cross(k, false, moving ? 16 : 6);
  if (device() !== 'keys') {
    stick(k, 130, 440, -side, +held(S_) - +held(W_));
    stick(k, 870, 440, -yaw / 0.38, 0);
    return;
  }
  k.key('W', 120, 400, held(W_));
  k.key('A', 45, 485, held(A_));
  k.key('S', 120, 485, held(S_));
  k.key('D', 195, 485, held(D_));
  if (t > 5.8) k.mouse(880 - yaw * 220, 430);
});
/** Elimination's pink wall, as a curtain along a circle around (cx, cz). */
const wall = (k: Kit, s: Sketch, cx: number, cz: number, r: number) => {
  const { g } = k;
  const top: { x: number; y: number }[] = [];
  const foot: { x: number; y: number }[] = [];
  for (let a = -0.9; a <= 0.9; a += 0.02) {
    const x = cx + Math.sin(a) * r;
    const z = cz + Math.cos(a) * r;
    top.push(s.at(x, 9, z));
    foot.push(s.at(x, 0, z));
  }
  g.beginPath();
  for (const p of [...top, ...foot.reverse()]) g.lineTo(p.x, p.y);
  g.closePath();
  g.fillStyle = '#ff3d7f40';
  g.fill();
  g.beginPath();
  for (const p of foot) g.lineTo(p.x, p.y);
  g.strokeStyle = '#ff3d7f';
  g.lineWidth = 4;
  g.stroke();
};
/** Caught outside as the ring closes, then back in before the count runs out. */
const ring = pic(6, 1.4, (k, t) => {
  const r = 26 - t * 0.12;
  const cz = -30;
  const run = ramp(t, 0.7, 3.2);
  const z = 1 - ease(run) * 6.6;
  const inside = Math.hypot(0.4, z - cz) < r;
  field(k, s => {
    const cam = Math.max(z, -2.2);
    s.look(2.6, 2.6, cam + 5.2, 0, 1.1, cam - 3, 50);
    ground(s);
    fence(s, -13);
    tree(s, -7, -11, 1.4);
    tree(s, 7, -9, 1.2);
    crate(s, -3.4, -7);
    const me = () => man(s, 0.4, 0, z, 0, { c: BLUE, team: 1, stride: t * 9, pace: run > 0 && run < 1 ? 0.8 : 0 });
    // The wall is see-through, so what is beyond it is painted first, then the wall, then what is in front of it.
    if (inside) me();
    s.paint();
    wall(k, s, 0, cz, r);
    if (!inside) me();
    s.paint();
  });
  if (inside) k.tag('Inside the ring', 500, 70, { size: 4.6, color: C.navy, ink: '#fff' });
  else
    k.tag(`Get inside the ring! ${Math.max(1, Math.ceil(G.RING_OUT / 60 - t))}`, 500, 70, {
      size: 4.6,
      color: '#ff3d7f',
      ink: '#fff',
    });
});
const shoot = pic(2.4, 0.75, (k, t) => {
  const n = t < 1.5 ? Math.floor(t * 6) : 9;
  const kick = t < 1.5 ? 1 - ((t * 6) % 1) : 0;
  const hit = t > 0.9;
  field(k, s => {
    s.eye(0, 1.65, 6, 0.02, 0.0, 62);
    ground(s);
    fence(s, -13);
    tree(s, -7, -11, 1.4);
    tree(s, 8, -11, 1.2);
    cover(s, -3.4, -3, 3, 0.8, BLUE);
    blot(s, -3, 0.7, -2.55, RED, 5);
    crate(s, 3.6, -2.6);
    man(
      s,
      0.1,
      0,
      -3.5,
      0.2,
      hit ? { c: RED, team: 0, outfit: 2, out: Math.min(1.1, t - 0.9), paint: BLUE } : { c: RED, team: 0, outfit: 2 },
    );
    for (let i = 0; i < n; i++) {
      const u = (t - i / 6) / 0.3;
      if (u > 0 && u < 1 && !(hit && i > 3))
        s.rig
          .reset()
          .move(0.3 * (1 - u), 1.35 + u * 0.1 + Math.sin(u * 3) * 0.1, 5.2 - u * 8.4)
          .ry(i + t * 8)
          .box(0.14, 0.14, 0.14, BLUE);
    }
    mine(s, { ammo: G.HOPPER - n, kick });
  });
  cross(k, hit && t < 1.4);
  ammoBar(k, G.HOPPER - n, BLUE);
  press(k, 'fire', 60, 395, t < 1.5);
});
const reload = pic(3.4, 1.9, (k, t) => {
  const u = t < 0.8 ? -1 : t < 2.8 ? (t - 0.8) / 2 : -1;
  const n = t < 0.8 ? 4 - Math.floor(t * 6) : t < 2.8 ? 0 : G.HOPPER;
  field(k, s => {
    s.eye(0, 1.65, 6, 0, 0, 62);
    ground(s);
    fence(s, -13);
    cover(s, 1, -4, 4, 0.8, BLUE);
    tree(s, -6, -10, 1.3);
    mine(s, { ammo: Math.max(0, n), reload: u, kick: t < 0.66 ? 1 - ((t * 6) % 1) : 0 });
  });
  cross(k);
  ammoBar(k, u >= 0 ? Math.floor(u * G.HOPPER) : Math.max(0, n), BLUE);
  press(k, 'reload', 120, 420, t > 0.7 && t < 1.1);
});
const snipe = pic(4, 2, (k, t) => {
  const up = ramp(t, 1, 1.15) - ramp(t, 3.3, 3.45);
  const n = t < 2.4 ? 5 : 4;
  const hit = t > 2.5;
  field(k, s => {
    s.eye(0, 1.65, 6, 0, 0, up > 0.5 ? 18 : 62);
    ground(s);
    fence(s, -13);
    tree(s, -7, -11, 1.4);
    tree(s, 8, -11, 1.2);
    cover(s, 2.2, -8, 2, 0.8, RED);
    man(
      s,
      0,
      0,
      -11,
      0.2,
      hit ? { c: RED, team: 0, outfit: 0, out: Math.min(1.1, t - 2.5), paint: BLUE } : { c: RED, team: 0, outfit: 0 },
    );
    if (up > 0.5) s.paint();
    else mine(s, { item: G.SNIPER, ammo: n });
  });
  if (up > 0.5) {
    const { g } = k;
    g.fillStyle = '#0b0f18';
    g.beginPath();
    g.rect(0, 0, W, H);
    g.moveTo(W / 2 + H * 0.46, H / 2);
    g.arc(W / 2, H / 2, H * 0.46, 0, Math.PI * 2, true);
    g.fill();
    k.line(W / 2 - H * 0.46, H / 2, W / 2 + H * 0.46, H / 2, '#0b0f18', 3);
    k.line(W / 2, H * 0.04, W / 2, H * 0.96, '#0b0f18', 3);
  } else {
    cross(k);
  }
  press(k, 'zoom', 120, 500, (t > 0.9 && t < 1.2) || (t > 3.2 && t < 3.5));
  press(k, 'fire', 190, 450, t > 2.3 && t < 2.55, 1);
});
const throwing = pic(3.4, 2, (k, t) => {
  const gone = t > 0.9;
  const u = Math.min(1, Math.max(0, t - 0.9) / 1.1);
  const boom = t - 2;
  const item = t < 0.3 || gone ? G.RIFLE : G.GRENADE;
  const draw = t < 0.3 ? span(t, 0.1, 0.3) : gone ? 1 - span(t, 1, 1.3) : 1 - span(t, 0.3, 0.55);
  field(k, s => {
    s.eye(0, 1.65, 6, 0, 0, 62);
    ground(s);
    fence(s, -13);
    tree(s, -7, -11, 1.4);
    cover(s, 0, -1.6, 4, 0.8, RED, 1.1);
    for (const x of [-0.9, 0.9])
      man(s, x, 0, -3.4, 0.2, {
        c: RED,
        team: 0,
        outfit: x < 0 ? 2 : 0,
        ...(boom > 0 ? { out: Math.min(1.1, boom), paint: BLUE } : {}),
      });
    if (gone && boom < 0)
      grenade(
        s.rig
          .reset()
          .move(0.3 * (1 - u), 1.5 + Math.sin(u * 2.6) * 1.2 - u, 5 - u * 8.2)
          .rx(t * 9),
        BLUE,
      );
    if (boom > 0 && boom < 0.4) {
      for (let i = 0; i < 16; i++)
        s.rig
          .reset()
          .box(
            0.2,
            0.2,
            0.2,
            BLUE,
            Math.cos(i * 2.4) * boom * 6,
            0.6 + (i % 4) * boom * 1.6,
            -3 + Math.sin(i * 2.4) * boom * 3,
          );
    }
    mine(s, { item, draw });
  });
  cross(k);
  press(k, 'grenade', 120, 490, t > 0.05 && t < 0.3);
  press(k, 'fire', 190, 450, t > 0.75 && t < 0.95, 1);
});
const guard = pic(4, 1.6, (k, t) => {
  const hit = t > 1.7;
  field(k, s => {
    s.look(5.4, 4.2, 6.4, -0.2, 0.7, -0.8, 42);
    ground(s);
    fence(s, -13);
    tree(s, -8, -8, 1.4);
    s.layer = 1;
    for (const a of [-1, 1])
      s.rig
        .reset()
        .move(0, 0.03, 2.4)
        .ry(a * G.SENTRY_ARC)
        .box(0.1, 0.03, 8, C.yellow, 0, 0, -4);
    const x = Math.min(0.2, -2.4 + t * 1.6);
    const aim = Math.max(-G.SENTRY_ARC, Math.min(G.SENTRY_ARC, facing(0, 2.4, Math.min(x, 0.2), -4)));
    s.layer = 2;
    man(s, x, 0, -4, -Math.PI / 2, {
      c: RED,
      team: 0,
      outfit: 2,
      ...(hit ? { out: Math.min(1.1, t - 1.7), paint: BLUE } : { stride: t * 9, pace: 0.8 }),
    });
    s.layer = 3;
    shot(s, t, 1.45, [0, 0.9, 1.7], [0.2, 1.1, -4], BLUE, 0.25);
    s.layer = 4;
    sentry(s.rig.reset().move(0, 0, 2.4), BLUE, 0, aim, 0);
    s.paint();
  });
});
/** The cards that come up to choose a gun, as the game shows them. */
const CARD = 200;
const CARDS = (W - CARD * 4 - 30) / 2;
const card = (k: Kit, i: number, y: number, on: boolean, hover: boolean) => {
  const { g } = k;
  const x = CARDS + i * (CARD + 10);
  const top = y - (on ? 10 : 0);
  const h = 168;
  const px = x + 12;
  const py = top + 44;
  const pw = CARD - 24;
  const ph = (pw * 5) / 12;
  g.fillStyle = '#20283ae6';
  g.fillRect(x, top, CARD, h);
  g.lineWidth = 5;
  g.strokeStyle = on ? C.yellow : hover ? '#ffcf3f88' : C.navy;
  g.strokeRect(x + 2.5, top + 2.5, CARD - 5, h - 5);
  k.say(String(i + 1), x + 16, top + 18, { size: 1.6, edge: null, color: '#ffffffaa' });
  k.say(G.GUNS[i].name, x + CARD / 2 + 6, top + 24, { size: 2.1, edge: null });
  g.fillStyle = on ? C.yellow : '#e3d8bb';
  g.fillRect(px, py, pw, ph);
  g.lineWidth = 3;
  g.strokeStyle = C.navy;
  g.strokeRect(px, py, pw, ph);
  g.save();
  g.translate(px, py);
  g.beginPath();
  g.rect(0, 0, pw, ph);
  g.clip();
  drawGun(g, pw, ph, i as G.Gun, BLUE);
  g.restore();
  k.say(ROLE[i], x + CARD / 2, py + ph + 18, { size: 1.3, edge: null, color: C.yellow });
  k.say(`Holds ${G.GUNS[i].hopper}`, x + CARD / 2, py + ph + 38, { size: 1.3, edge: null, color: '#ffffffcc' });
};
/** The cards come up, a click takes the sniper, and you have it in your hands. */
const guns = pic(5, 1.5, (k, t) => {
  const picked = t > 1.75;
  const gun = picked ? G.SNIPER : G.RIFLE;
  const rise = span(t, 0, 0.3) - span(t, 2, 2.3);
  const open = rise > 0;
  const mx = lerp(560, CARDS + CARD * 1.5 + 10, span(t, 0.5, 1.4));
  const my = lerp(250, 470, span(t, 0.5, 1.4));
  field(k, s => {
    s.eye(0, 1.65, 6, 0, 0, 62);
    yard(s);
    cover(s, 2.2, -8, 2, 0.8, RED);
    man(s, 0, 0, -11, 0.2, { c: RED, team: 0, outfit: 0 });
    mine(s, { item: gun, ammo: G.GUNS[gun].hopper, draw: picked ? 1 - span(t, 2.1, 2.6) : 0 });
  });
  if (open) {
    for (let i = 0; i < 4; i++) card(k, i, lerp(H + 20, 370, rise), i === gun, i === 1 && t > 1.3);
    const d = device();
    const down = t > 1.6 && t < 1.85;
    if (d === 'keys') k.mouse(mx, my, down);
    else if (d === 'pad') k.key('LB', 120, 300, down);
    else if (down) k.ring(mx, my, 34, '#fff', 8);
  } else {
    cross(k);
  }
});
const DUCK = [1.05, 1.35, 1.65, 1.95];
/** Down behind cover as the other side opens up: the paint goes over or hits the wall. */
const duck = pic(3.8, 1.5, (k, t) => {
  const d = span(t, 0.7, 0.9) - span(t, 3.1, 3.3);
  field(k, s => {
    s.look(5.2, 2.5, 4.4, 0.3, 0.9, -2.2, 44);
    ground(s);
    fence(s, -13);
    tree(s, -6, -11, 1.3);
    tree(s, 6, -12, 1.2);
    s.layer = 1;
    cover(s, 0, 0, 3, 0.6, BLUE);
    man(s, 0.1, 0, 0.9, 0, { c: BLUE, team: 1, crouch: d });
    man(s, 0.5, 0, -7.5, Math.PI, { c: RED, team: 0, outfit: 2, kick: kickAt(t, DUCK) });
    DUCK.forEach((a, i) => {
      const wall = i % 2 === 1;
      const to = wall ? [0.15, 1, -0.32] : [-0.2, 1.65, 4];
      shot(s, t, a, [0.55, 1.4, -6.9], to, RED, wall ? 0.32 : 0.5);
      if (wall) burst(s, t, a + 0.32, to[0], to[1], to[2], RED);
    });
    s.paint();
  });
  press(k, 'crouch', 120, 480, d > 0.5);
});
/** How far a shot can miss: wide on the run, steady standing still. */
const steady = pic(7, 4.3, (k, t) => {
  const gap = 32 - 27 * span(t, 1.6, 2.3);
  const run = t < 1.6;
  const z = 8.5 - 1.4 * Math.min(t, 1.6);
  const shots = [3.7, 3.9, 4.1];
  const fired = shots.filter(a => t > a).length;
  const hit = t > 4;
  field(k, s => {
    const y = 1.65;
    s.eye(0, y, z, 0, 0, 62);
    yard(s);
    cover(s, -3.6, -6, 3, 0.8, RED);
    crate(s, 3.8, -5);
    man(
      s,
      0.15,
      0,
      -4,
      Math.PI - 0.3,
      hit ? { c: RED, team: 0, outfit: 2, out: Math.min(1.1, t - 4), paint: BLUE } : { c: RED, team: 0, outfit: 2 },
    );
    for (const a of shots) shot(s, t, a, [0.25, y - 0.3, z - 0.8], [0.15, 1.2, -4], BLUE);
    mine(s, {
      ammo: G.HOPPER - fired,
      kick: kickAt(t, shots),
      ...(run ? { bobX: Math.sin(t * 12) * 0.02, bobY: -Math.abs(Math.cos(t * 12)) * 0.02 } : {}),
    });
  });
  cross(k, hit && t < 4.4, gap);
  ammoBar(k, G.HOPPER - fired, BLUE);
  ahead(k, 120, 420, run);
  press(k, 'fire', 260, 390, t > 3.65 && t < 4.2, 1);
  k.tag(run ? 'Moving: shots go wide' : 'Standing still: steady', 500, 60, { size: 4.2, color: C.navy, ink: '#fff' });
});
const climb = pic(4, 1.3, (k, t) => {
  const y = Math.min(3, Math.max(0, t - 0.4) * 1.5);
  const up = y >= 3;
  field(k, s => {
    s.look(6.4, 3.6, 6.4, -0.2, 2.1, -0.6, 44);
    ground(s);
    tree(s, -8, -9, 1.4);
    s.rig.reset().up(4.4, 3, 4, '#f0b8a0', 0, 0, -2.2).up(4.6, 0.25, 4.2, WOOD, 0, 2.85, -2.2);
    s.layer = 2;
    s.rig.reset().up(1, 3, 0.1, DARK, 0, 0, -0.05);
    for (let i = 0; i < 6; i++) s.rig.reset().up(1, 0.1, 0.1, C.cream, 0, 0.35 + i * 0.5, 0.04);
    s.layer = 3;
    man(s, 0, y, up ? 0.4 - Math.min(1.6, (t - 2.4) * 2) : 0.4 + 1.6 * (1 - ramp(t, 0, 0.4)), 0, {
      c: BLUE,
      team: 1,
      outfit: 0,
      climb: !up && t > 0.4,
      stride: up || t < 0.4 ? t * 9 : y * 5,
      pace: (up && t < 3.2) || t < 0.4 ? 0.8 : 0,
    });
    s.paint();
  });
  ahead(k, 120, 480, t < 3.2);
});
const under = pic(4, 1, (k, t) => {
  k.box(0, 0, W, H, '#6b5230');
  const s = new Sketch(k.g, W, H);
  k.g.save();
  k.g.beginPath();
  k.g.rect(0, 0, W, H);
  k.g.clip();
  s.eye(0.2, 1.6, 0.5, 0.02, -0.03, 64);
  for (let z = 0; z < 8; z++) {
    const f = (c: number[]) =>
      `#${c
        .map(v =>
          Math.round(v * (1 - z * 0.06))
            .toString(16)
            .padStart(2, '0'),
        )
        .join('')}`;
    const a = -z * 2;
    s.layer = 0;
    s.flat(-2, a - 2, 2, a + 0.2, 0, f([200, 162, 96]));
    s.rig
      .reset()
      .up(0.2, 2.7, 2.02, f([178, 140, 86]), -2.1, 0, a - 1)
      .up(0.2, 2.7, 2.02, f([178, 140, 86]), 2.1, 0, a - 1)
      .box(4.2, 0.1, 2.02, f([120, 96, 52]), 0, 2.7, a - 1);
    s.layer = 1;
    if (z % 2) {
      s.rig
        .reset()
        .up(0.3, 2.5, 0.3, f([169, 111, 56]), -1.85, 0, a)
        .up(0.3, 2.5, 0.3, f([169, 111, 56]), 1.85, 0, a)
        .box(4, 0.25, 0.35, f([201, 141, 77]), 0, 2.5, a);
    } else if (z) s.rig.reset().box(0.4, 0.2, 0.4, '#fff0b0', 0, 2.5, a);
  }
  s.layer = 2;
  man(s, -0.5, 0, -6.5 + t * 0.5, Math.PI + 0.1, { c: RED, team: 0, outfit: 2, stride: t * 8, pace: 0.6 });
  mine(s, {});
  k.g.restore();
  cross(k);
});
/**
 * Splatted from the side, then watching: whoever did it while you wait to come back, or everyone else when you are out
 * for good.
 */
const out = (how: 'base' | 'away' | 'last', team: boolean, seconds: number) =>
  pic(how === 'last' ? 6.4 : seconds + 3, 1.1, (k, t) => {
    const me = team ? BLUE : COLORS[1];
    const foe = team ? RED : COLORS[0];
    const mate = team ? BLUE : COLORS[2];
    const my = team ? 1 : -1;
    const their = team ? 0 : -1;
    const hit = 0.75;
    const d = t - hit;
    const back = how !== 'last' && d > seconds;
    const pan = back ? 0 : span(t, 1.7, 2.5);
    const B = [-1.3, 0.6];
    const R = [2.8, -4.4];
    const M = [-2.2, -6.6];
    const toMe = facing(R[0], R[1], B[0], B[1]);
    const mateHit = 3.6;
    field(k, s => {
      if (back) {
        s.look(4, 3, 6.2, 0, 1, -0.6, 40);
        ground(s);
        fence(s, -13);
        tree(s, -7, -9, 1.4);
        if (how === 'base') {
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
        if (Math.sin(t * 22) > -0.4) man(s, 0, 0, 0, Math.PI + 0.5, { c: me, team: my });
        s.paint();
        return;
      }
      s.look(
        lerp(2.2, 5.6, pan),
        2.8,
        lerp(7.4, 1.4, pan),
        lerp(0.6, R[0] - 1.4, pan),
        0.9,
        lerp(-1.6, R[1] - 1, pan),
        46,
      );
      ground(s);
      fence(s, -13);
      tree(s, -7, -10, 1.4);
      tree(s, 7, -11, 1.2);
      crate(s, -3.2, -1.6);
      crate(s, 5.4, -6.4);
      if (d < 1.5) man(s, B[0], 0, B[1], 0.2, d < 0 ? { c: me, team: my } : { c: me, team: my, out: d, paint: foe });
      const down = how === 'last' && t > mateHit;
      const look = toMe + (t > 2.2 ? Math.sin((t - 2.2) * 1.3) * 0.7 : 0);
      if (!down || t < mateHit + 1.5)
        man(
          s,
          R[0],
          0,
          R[1],
          how === 'last' && t > 2.6 ? facing(R[0], R[1], M[0], M[1]) : look,
          down
            ? { c: foe, team: their, outfit: 2, out: t - mateHit, paint: mate }
            : { c: foe, team: their, outfit: 2, kick: kickAt(t, [hit - 0.35]) },
        );
      shot(s, t, hit - 0.35, [R[0] - 0.3, 1.4, R[1] + 0.3], [B[0], 1.25, B[1]], foe, 0.35);
      if (how === 'last') {
        man(s, M[0], 0, M[1], facing(M[0], M[1], R[0], R[1]), {
          c: mate,
          team: my,
          outfit: 0,
          kick: kickAt(t, [mateHit - 0.35]),
        });
        shot(s, t, mateHit - 0.35, [M[0] + 0.4, 1.4, M[1]], [R[0], 1.25, R[1]], mate, 0.35);
      }
      s.paint();
    });
    const top = (s: string) => k.tag(s, 500, 70, { size: 5, color: C.navy, ink: '#fff' });
    const foot = (s: string, c = foe) => k.tag(s, 500, 505, { size: 4.4, color: c, ink: '#fff' });
    if (how === 'last') {
      if (d >= 0) top('Out until the match ends');
      if (pan > 0.5) foot(team ? 'Watching your team play on' : 'Watching the others play on', team ? mate : C.navy);
      return;
    }
    if (back) {
      top(how === 'base' ? 'Back in your base' : 'Back, away from everyone');
      foot('Nothing can hurt you for a moment', C.navy);
    } else if (d >= 0) {
      top(`Back in ${Math.max(1, Math.ceil(seconds - d))}`);
      if (pan > 0.5) foot('Watching whoever got you');
    }
  });
const teams = pic(6, 1, (k, t) => {
  field(k, s => {
    s.look(0, 1.7, 5.6, 0, 1.05, 0, 40);
    ground(s);
    fence(s, -13);
    tree(s, -7, -11, 1.3);
    tree(s, 7, -11, 1.5);
    const a = Math.sin((t * Math.PI) / 3) * 0.5;
    man(s, -1.3, 0, 0, Math.PI + a, { c: RED, team: 0, outfit: 2 });
    man(s, 1.3, 0, 0, Math.PI + a, { c: BLUE, team: 1 });
    s.paint();
  });
  k.tag('Red: a square', 270, 500, { size: 4.4, color: RED, ink: '#fff' });
  k.tag('Blue: two bars', 730, 500, { size: 4.4, color: BLUE, ink: '#fff' });
});
const everyone = pic(6, 1, (k, t) => {
  field(k, s => {
    s.look(0, 2.2, 8, 0, 1, 0, 42);
    ground(s);
    fence(s, -13);
    for (let i = 0; i < 5; i++)
      man(s, (i - 2) * 1.5, 0, -Math.abs(i - 2) * 0.4, Math.PI + Math.sin(t + i) * 0.4, {
        c: COLORS[i],
        team: -1,
        outfit: (i + 1) % 3,
      });
    s.paint();
  });
  k.tag('Everyone else is a target', 500, 500, { size: 4.4, color: C.navy, ink: '#fff' });
});
const hill = (team: boolean) =>
  pic(7, 1.6, (k, t) => {
    const contested = t > 2.8 && t < 5.2;
    const a = team ? RED : COLORS[0];
    const b = team ? BLUE : COLORS[1];
    const secs = t < 2.8 ? Math.floor(t) : t < 5.2 ? 2 : 2 + Math.floor(t - 5.2);
    field(k, s => {
      s.look(6.4, 5, 8, 0, 1.4, 0, 42);
      ground(s);
      fence(s, -13);
      tree(s, -8, -8, 1.4);
      s.layer = 1;
      s.rig.reset().up(7, 0.7, 6, '#d0b070', 0, 0, 0);
      s.layer = 2;
      for (const i of [-1, 1]) {
        s.flat(-2.8, i * 2.3 - 0.1, 2.8, i * 2.3 + 0.1, 0.72, C.yellow);
        s.flat(i * 2.8 - 0.1, -2.3, i * 2.8 + 0.1, 2.3, 0.72, C.yellow);
      }
      s.layer = 3;
      s.rig.reset().up(0.16, 4.6, 0.16, C.cream, -1.8, 0.7, -1.4);
      cloth(s.rig.reset().move(-1.8, 0.7, -1.4), a, team ? 0 : -1, t);
      const aim = facing(-0.5, 0.5, 1.7, 0.6);
      const turn = span(t, 4.2, 4.6);
      const fire = [4.75, 4.95];
      s.layer = 4;
      man(s, -0.5, 0.7, 0.5, lerp(0.4 + Math.PI, aim + Math.PI * 2, turn), {
        c: a,
        team: team ? 0 : -1,
        kick: kickAt(t, fire),
      });
      for (const f of fire) shot(s, t, f, [-0.1, 2.05, 0.5], [1.7, 1.9, 0.6], a, 0.25);
      if (t > 2.2) {
        const u = ramp(t, 2.2, 3);
        const dead = t > 5.2;
        if (!dead || t < 6.4)
          man(s, 3.9 - u * 2.2, u > 0.4 ? 0.7 : u * 1.7, 0.6, 1.3, {
            c: b,
            team: team ? 1 : -1,
            outfit: 0,
            stride: t * 9,
            pace: u < 1 ? 0.8 : 0,
            ...(dead ? { out: t - 5.2, paint: a } : {}),
          });
      }
      s.paint();
    });
    k.tag(contested ? 'Contested: nobody scores' : `${team ? 'Red holds' : 'Held'}: +${secs}`, 500, 505, {
      size: 5,
      color: contested ? C.yellow : C.navy,
      ink: contested ? C.navy : '#fff',
    });
  });

const flags = pic(6, 1.6, (k, t) => {
  const got = t > 1.4;
  const home = t > 4.4;
  const x = t < 1.4 ? 1.2 + t * 1.4 : Math.max(-3.2, 3.2 - (t - 1.4) * 2.14);
  const run = t < 4.4;
  field(k, s => {
    s.look(0, 4.4, 9, 0, 1.2, 0, 46);
    ground(s);
    fence(s, -13);
    tree(s, -8, -8, 1.4);
    tree(s, 8, -9, 1.2);
    s.layer = 1;
    for (const [a, c] of [
      [-3.2, BLUE],
      [3.2, RED],
    ] as const)
      s.rig.reset().up(1.8, 0.1, 1.8, c, a, 0, 0);
    s.layer = 2;
    banner(s.rig.reset().move(-3.2, 0.1, -0.5), BLUE, 1, t);
    if (!got || home) banner(s.rig.reset().move(3.2, 0.1, -0.5), RED, 0, t);
    else banner(s.rig.reset().move(x + 0.4, 0.6, 0), RED, 0, t);
    s.layer = 3;
    man(s, x, 0, 0.1, got ? Math.PI / 2 : -Math.PI / 2, { c: BLUE, team: 1, stride: t * 9, pace: run ? 0.8 : 0 });
    s.paint();
  });
  k.tag(home ? 'Captured: +1' : got ? 'Bring it to your stand' : 'Take their flag', 500, 505, {
    size: 5,
    color: C.navy,
    ink: '#fff',
  });
});

const night = (s: Sketch) => {
  yard(s);
  crate(s, 3.4, -3);
  man(s, 0.2, 0, -3, 0.2, { c: RED, team: 0, outfit: 2 });
};
/** Dark everywhere but a beam `r` across, as a share of the picture's height. */
const beam = (k: Kit, r: number) => {
  const { g } = k;
  const l = g.createRadialGradient(W / 2, H / 2, H * r * 0.3, W / 2, H / 2, H * r);
  l.addColorStop(0, '#05070e18');
  l.addColorStop(1, '#05070ef0');
  g.fillStyle = l;
  g.fillRect(0, 0, W, H);
};
/** In the dark: what the flashlight shows, and who can see it. */
const dark = pic(5, 1.6, (k, t) => {
  const on = t > 0.8 && t < 4;
  field(k, s => {
    s.eye(0, 1.65, 6, 0, 0, 62);
    night(s);
    s.paint();
  });
  if (on) {
    beam(k, 0.7);
  } else {
    k.g.fillStyle = '#05070ee0';
    k.g.fillRect(0, 0, W, H);
  }
  cross(k);
  press(k, 'light', 120, 490, (t > 0.7 && t < 0.95) || (t > 3.9 && t < 4.15));
  if (on) k.tag('Others see it too', 500, 500, { size: 4.4, color: C.navy, ink: '#fff' });
});
/** Zoomed in, then the light on the gun: narrower and further than the flashlight. */
const aimDark = pic(5.6, 2.6, (k, t) => {
  const zoom = span(t, 0.6, 0.8) - span(t, 4.7, 4.9);
  const lit = t > 1.6 && t < 4.7;
  field(k, s => {
    s.eye(0, 1.65, 6, 0, 0, 62 - zoom * 18);
    night(s);
    mine(s, { aim: zoom, torch: true });
  });
  if (lit) {
    beam(k, 0.42);
  } else {
    k.g.fillStyle = '#05070ee0';
    k.g.fillRect(0, 0, W, H);
  }
  cross(k, false, 6 - zoom * 3);
  press(k, 'zoom', 120, 490, (t > 0.5 && t < 0.75) || (t > 4.6 && t < 4.85));
  press(k, 'light', 200, 490, t > 1.5 && t < 1.75, 1);
  if (lit) k.tag('Others see it too', 500, 500, { size: 4.4, color: C.navy, ink: '#fff' });
});
/** Out come the binoculars, and through them people glow white, whichever side they are on. */
const heat = pic(5.4, 2.4, (k, t) => {
  const up = t > 1.1 && t < 4.6;
  const { g } = k;
  const x = Math.sin(t) * 0.8;
  const item = t < 0.4 ? G.RIFLE : G.THERMAL;
  const draw = t < 0.4 ? span(t, 0.2, 0.4) : 1 - span(t, 0.4, 0.7);
  const scene = (s: Sketch) => {
    yard(s);
    cover(s, 1.6, -2.6, 2, 0.8, BLUE);
  };
  if (!up) {
    field(k, s => {
      s.eye(0, 1.65, 6, 0, 0, 62);
      scene(s);
      man(s, x, 0, -3.4, 0.2, { c: RED, team: 0, stride: t * 7, pace: 0.5 });
      mine(s, { item, draw });
    });
    g.fillStyle = '#05070ee0';
    g.fillRect(0, 0, W, H);
    cross(k);
  } else {
    g.fillStyle = '#020304';
    g.fillRect(0, 0, W, H);
    g.save();
    g.beginPath();
    for (const i of [-1, 1]) {
      g.moveTo(W / 2 + i * H * 0.17 + H * 0.38, H / 2);
      g.arc(W / 2 + i * H * 0.17, H / 2, H * 0.38, 0, Math.PI * 2);
    }
    g.clip();
    field(k, s => {
      s.eye(0, 1.65, 6, 0, 0, 30);
      scene(s);
      s.paint();
    });
    g.fillStyle = '#0b0d10e8';
    g.fillRect(0, 0, W, H);
    const s = new Sketch(g, W, H);
    const put = s.rig.put;
    s.rig.put = (m, w, h, d, c) => put(m, w, h, d, c === C.ink || c === C.lens ? '#b4b8bd' : '#f4f6f8');
    s.eye(0, 1.65, 6, 0, 0, 30);
    man(s, x, 0, -3.4, 0.2, { c: '#ffffff', team: -1, stride: t * 7, pace: 0.5 });
    s.paint();
    g.restore();
  }
  press(k, 'thermal', 120, 490, t > 0.15 && t < 0.4);
  press(k, 'zoom', 200, 490, (t > 0.9 && t < 1.15) || (t > 4.4 && t < 4.65), 1);
});

/** Splat whoever has your flag, then stand over it until it goes home. */
const flagBack = pic(6, 1.2, (k, t) => {
  const hit = 1.3;
  const hx = -1.4 + hit * 1.2;
  const x = Math.min(hx, -1.4 + t * 1.2);
  const walk = ramp(t, 1.9, 3.4);
  const home = walk >= 1;
  const bx = lerp(-3.8, hx - 0.6, ease(walk));
  field(k, s => {
    s.look(0, 4.4, 9, 0, 1.2, 0, 46);
    ground(s);
    fence(s, -13);
    tree(s, -8, -8, 1.4);
    tree(s, 8, -9, 1.2);
    s.layer = 1;
    for (const [a, c] of [
      [-3.2, BLUE],
      [3.2, RED],
    ] as const)
      s.rig.reset().up(1.8, 0.1, 1.8, c, a, 0, 0);
    s.layer = 2;
    banner(s.rig.reset().move(3.2, 0.1, -0.5), RED, 0, t);
    if (home) banner(s.rig.reset().move(-3.2, 0.1, -0.5), BLUE, 1, t);
    else if (t < hit) banner(s.rig.reset().move(x - 0.4, 0.6, 0), BLUE, 1, t);
    else banner(s.rig.reset().move(hx, 0, 0), BLUE, 1, t, 0.3);
    s.layer = 3;
    if (t < hit + 1.5)
      man(
        s,
        x,
        0,
        0.1,
        -Math.PI / 2,
        t < hit
          ? { c: RED, team: 0, outfit: 2, stride: t * 9, pace: 0.8 }
          : { c: RED, team: 0, outfit: 2, out: t - hit, paint: BLUE },
      );
    man(s, bx, 0, 0.9, walk > 0 && !home ? facing(-3.8, 0.9, hx, 0) : facing(-3.8, 0.9, t < hit ? x : hx, 0.1), {
      c: BLUE,
      team: 1,
      stride: t * 9,
      pace: walk > 0 && !home ? 0.8 : 0,
      kick: kickAt(t, [hit - 0.35]),
    });
    shot(s, t, hit - 0.35, [-3.5, 1.4, 0.8], [hx, 1.2, 0.1], BLUE, 0.35);
    s.paint();
  });
  k.tag(home ? 'Home again' : t > hit ? 'Guard it until it goes home' : 'Splat whoever has your flag', 500, 505, {
    size: 5,
    color: C.navy,
    ink: '#fff',
  });
});

/** Picks by the device in use. */
const by = <T>(keys: T, pad: T, touch: T) => forDevice({ keys, pad, touch });
type Controls = Lessons['controls'];
/** What does what, on the device in use: what a first match needs, and the rest. */
function controls(s: G.Settings): { main: Controls; rest: Controls } {
  const night = G.isNight(s);
  const exploring = s.mode === G.EXPLORE;
  const when = exploring
    ? 'in a base'
    : G.isElimination(s.mode)
      ? 'before the match starts'
      : G.isTeams(s.mode)
        ? 'in your base'
        : 'while you are protected';
  const crouch: Controls = [['Crouch', by('[C] or [Shift]', '[B]', '[Crouch]')]];
  const fly = (jump: string) =>
    `Double tap ${jump} to fly where you look until you land. Fire to push yourself the other way: down to rise, ahead to slow.`;
  return {
    main: [
      ...by<Controls>(
        [
          ['Move', '[W] [A] [S] [D] or arrows'],
          ['Look', 'Move the mouse'],
          ['Fire', 'Click'],
          ['Jump', '[Space]'],
        ],
        [
          ['Move', 'Left stick'],
          ['Look', 'Right stick'],
          ['Fire', '[RT]'],
          ['Jump', '[A]'],
        ],
        [
          ['Move', 'Drag on the left'],
          ['Look', 'Drag on the right'],
          ['Fire', 'A crosshair button, on either side'],
          ['Jump', '[Jump]'],
        ],
      ),
      ...(exploring ? crouch : []),
    ],
    rest: [
      ...(exploring ? [] : crouch),
      ['Reload', by('[R]', '[X]', 'The button with a circling arrow')],
      ['Zoom, throw or place', by('Right-click, or [F]', '[LT]', '[Zoom], which changes with what you hold')],
      [
        'Change item',
        by(`[1] to [${night ? 4 : 3}], or [Q] for the next one`, '[LB] for the next one', 'Tap it at the bottom'),
      ],
      ['Change gun', by(`[E] ${when}`, `[LB] ${when}`, `Tap a gun ${when}`)],
      ...(night
        ? ([
            ['Flashlight', by('[T]. Scroll to make it brighter or dimmer.', '[Up]', 'Tap Light at the bottom')],
          ] as Controls)
        : []),
      ...(G.isFlag(s.mode) ? ([['Drop or pick up gun', by('[G]', '[Left]', '[Drop]')]] as Controls) : []),
      ...(s.elytra === 1 ? ([['Fly', fly(by('[Space]', '[A]', '[Jump]'))]] as Controls) : []),
      ['See yourself', `${by('[V]', '[Down]', '[View]')}. Again for the front, and once more to go back.`],
      ...by<Controls>([['Map', '[Y]']], [], []),
      ...(exploring ? [] : ([['Scores', by('Hold [Tab]', 'Hold [Y]', 'Tap the scores at the top')]] as Controls)),
      ['Menu', by('[Esc]', '[Menu]', 'The button with three lines')],
    ],
  };
}

export function tutorial(all: Settings): Tutorial {
  const s = G.played(all as G.Settings);
  const team = G.isTeams(s.mode);
  const hills = G.isHill(s.mode);
  const flag = G.isFlag(s.mode);
  const elim = G.isElimination(s.mode);
  const rounds = s.mode === G.ATTACK_DEFEND;
  const side = team ? 'your team' : 'you';
  const base = team && !elim && !rounds;
  const { main, rest } = controls(s);
  const light = by('Press [T]', 'Press [Up]', 'Tap **Light**');
  const fire = by('click', 'press [RT]', 'tap a crosshair button');
  const move = by(
    'Walk with [W] [A] [S] [D] and look with the mouse. Press [Esc] to get your mouse back.',
    'Walk with the left stick and look with the right.',
    'Drag on the left to walk, and on the right to look.',
  );
  const after: Step[] = [
    {
      title: 'Find your way',
      text: `Lanterns and lamps give only a little light. ${light} for your **flashlight**. Everyone can see its beam, and who is holding it.`,
      picture: dark,
    },
    {
      title: 'Look for heat',
      text: `Everyone carries **thermal binoculars**. ${by('Press [4], then hold the right mouse button or press [F]', 'Press [LB] until they are out, then hold [LT]', 'Tap **Thermal**, then [Zoom]')} to look through them. People show up white, but you can’t tell which side they are on. You can’t shoot while you look. The binoculars make no light, so they don’t give you away.`,
      picture: heat,
    },
    {
      title: 'Aim in the dark',
      text: `Zoomed in, ${by('[T]', '[Up]', '**Light**')} works the light on your gun instead. It is narrower than your flashlight, others can see it too, and it stays as you leave it for the next time you zoom in. ${by('Scroll to make a light brighter or dimmer, or past the dimmest to turn it off. A bright one is narrow and reaches far, a dim one is wide. ', '', '')}The **sniper** has no light: its scope sees in the dark, but its view is the narrowest of all.`,
      picture: aimDark,
    },
    {
      title: 'Robots and sentries',
      text: 'Robots have flashlights too. They only see you if you are close, under a lamp, in someone’s beam, showing a light, firing, or in a sniper’s scope. Sentries find you by your heat, so the dark does not hide you.',
      picture: heat,
    },
  ];
  if (s.mode === G.EXPLORE)
    return {
      goal: `Roam the whole map, including both bases. Everyone is on your side${by(': you see them all on the map and by name', ': you see them all on the map and by name', ' and you see all their names')}, and paint never splats anyone. The round lasts until the last player leaves.`,
      controls: main,
      chapters: [
        {
          title: 'Getting around',
          steps: [
            {
              title: 'Explore',
              text: `${move} ${s.fill ? 'Robots wander the map too, and they won’t shoot.' : 'Go alone or bring friends along.'}`,
              picture: walk,
            },
            {
              title: 'Climb',
              text: 'Hold forward and Jump against a wall to climb. Walk into ladders to go up. Falls never hurt you.',
              picture: climb,
            },
            {
              title: 'Go underground',
              text: 'Look for tunnels and crouch to get through low passages.',
              picture: under,
            },
          ],
        },
      ],
      tips: [],
      more: {
        about: G.isNight(s) ? 'Other controls, night and elevators' : 'Other controls and elevators',
        controls: rest,
        chapters: [{ title: 'At night', steps: G.isNight(s) ? after.slice(0, 2) : [] }],
        tips: ['Jump in an elevator to go up. Crouch to go down.'],
      },
    };
  const splatted: Step = rounds
    ? {
        title: 'One hit splats you',
        text: `Attackers return after **${G.RESPAWN} seconds**. Defenders wait **${G.defenseRespawn(1)} to ${G.defenseRespawn(G.MOST_LARGE / 2)} seconds**, longer on bigger teams. They return outside the stronghold without a shield.`,
        picture: out('away', true, G.RESPAWN),
      }
    : elim
      ? {
          title: 'One hit and you’re out',
          text: `You have **one life**. After that you watch ${team ? 'your team' : 'the others'} play on until the match ends.`,
          picture: out('last', team, G.RESPAWN),
        }
      : {
          title: 'One hit splats you',
          text: `You come back **${G.RESPAWN} seconds** later, ${team ? 'safe in your own base' : 'somewhere away from everyone'}.`,
          picture: out(team ? 'base' : 'away', team, G.RESPAWN),
        };
  const objective: Step = rounds
    ? {
        title: 'Storm the stronghold or defend it',
        text: 'Defenders start inside. Attackers approach from several directions. Follow the marker to the yellow outline. A defender stepping in or the last attacker leaving resets the capture. Switch roles after each round.',
        picture: hill(true),
      }
    : elim
      ? {
          title: 'Stay inside the ring',
          text: `Near the end, a pink wall closes in until nothing is left. Outside it for **${G.RING_OUT / 60} seconds**, you are out. Step back in to start the count again.`,
          picture: ring,
        }
      : flag
        ? {
            title: 'Capture their flag',
            text: 'Walk into the other team’s flag to take it, then carry it to your own stand. It only counts while **your own flag is there**.',
            picture: flags,
          }
        : hills
          ? {
              title: 'Hold the hill',
              text: `Follow the marker and stand inside the yellow outline. Every second ${side} hold it **alone** is a point. If anyone else is inside it too, nobody scores.`,
              picture: hill(team),
            }
          : team
            ? {
                title: 'Splat the other team',
                text: 'Every splat is a point for your team. Red wears a **square**, blue wears **two bars**. Your paint goes straight through your own team.',
                picture: teams,
              }
            : {
                title: 'Splat everyone',
                text: 'It is everyone for themselves, and every splat is a point. You and your paint have your own colour.',
                picture: everyone,
              };
  const modes: Step[] = [
    ...(team && (hills || flag || elim || rounds)
      ? [
          {
            title: 'Red against blue',
            text: 'There are two even teams. Red wears a **square** and blue wears **two bars**, on vests, caps and flags. Your paint goes straight through your own team.',
            picture: teams,
          },
        ]
      : []),
    ...(!team && (hills || elim)
      ? [
          {
            title: 'Everyone for themselves',
            text: 'You wear your own colour. Your paint is that colour too.',
            picture: everyone,
          },
        ]
      : []),
    s.fill
      ? {
          title: 'Robots',
          text: `Robots fill the empty places. They are ${['slow and clumsy', 'fairly good', 'very good'][s.skill]}, and can only see and hear what a player could. One leaves whenever someone joins and there is no room.${G.together(s) ? ' If people would take **more than half the places** on the map, they are split between both teams.' : ''}`,
          picture: everyone,
        }
      : {
          title: 'Practice',
          text: 'Alone with no robots, nobody is against you. Look around the field and shoot at things until time runs out.',
          picture: walk,
        },
    ...(flag
      ? [
          {
            title: 'Win yours back',
            text: `Splat whoever has your flag and they drop it. It lies there for **${G.FLAG_HOME / 60} seconds**, then goes home. Until then the other team can pick it up again, so guard it. Markers show where both flags are.`,
            picture: flagBack,
          },
          {
            title: 'Drop your gun',
            text: `${by('Press [G]', 'Press [Left]', 'Tap [Drop]')} to put your gun down. Without it you run **twice as fast**, but you can’t fire. It stays there until you are splatted. ${by('Press [G]', 'Press [Left]', 'Tap [Pick up]')} beside it to take it back, or get a new one in your base.`,
            picture: flags,
          },
        ]
      : []),
  ];
  return {
    goal: rounds
      ? `First to ${G.ROUNDS_TO_WIN} rounds wins. Attackers must hold the point alone for ${G.CAPTURE_SECONDS} seconds. Defenders win if they hold out for ${G.ROUND_SECONDS / 60} minutes.`
      : elim
        ? `Be the last ${team ? 'team with anyone' : 'one'} still in. You have one life, and the ring closes to nothing after ${s.minutes} minutes. If the last ${team ? 'players' : 'two'} go out together, they share the win.`
        : flag
          ? `Carry the other team’s flag to your own stand. The team with the most captures after ${s.minutes} minutes wins.`
          : hills
            ? `Hold the hill for as many seconds as you can. The ${team ? 'team' : 'player'} with the most points after ${s.minutes} minutes wins.`
            : `Splat ${team ? 'the other team' : 'everyone'} with paintballs. The ${team ? 'team' : 'player'} with the most splats after ${s.minutes} minutes wins.`,
    controls: main,
    chapters: [
      {
        title: 'The basics',
        steps: [
          { title: 'Move and look', text: move, picture: walk },
          {
            title: 'Shoot',
            text: `${by('Hold the mouse button to fire.', 'Hold [RT] to fire.', 'Hold a crosshair button to fire. The one on the right also looks around as you drag.')} Your gun reloads by itself when it runs out.`,
            picture: shoot,
          },
          splatted,
          objective,
        ],
      },
    ],
    tips: [],
    more: {
      about: `Other controls, guns, grenades, climbing${G.isNight(s) ? ', night' : ''} and tips`,
      controls: rest,
      chapters: [
        {
          title: 'Guns and gear',
          steps: [
            {
              title: 'Choose a gun',
              text: `${by('Click a card, or press [1] to [5]', 'Press [LB] for the next one', 'Tap a card')}. The **rifle** does a bit of everything. The **sniper** hits from far away but fires slowly. With the **pistol** you run faster. The **machine gun** fires fastest, but you move slowly. The **RPG** fires from the map: ${fire} to open it, choose a spot up to ${G.ROCKET_REACH} m away, and ${fire} again. Its rocket splats everyone near where it lands, even behind walls. You choose ${rounds ? 'during the countdown or while waiting to come back' : elim ? 'before the match starts' : `while you wait to come back, and can change ${base ? 'whenever you are in your base' : 'until your protection runs out'}`}.`,
              picture: guns,
            },
            {
              title: 'Watch your hopper',
              text: `It holds your paintballs, and shows how many are left. ${by('Press [R]', 'Press [X]', 'Tap the circling arrow')} to fill it, best behind cover.`,
              picture: reload,
            },
            {
              title: 'Steady your aim',
              text: 'Your crosshair shows how far a shot can miss. **Stand still** to aim best. Moving makes it worse, and jumping worst of all.',
              picture: steady,
            },
            {
              title: 'Zoom in and snipe',
              text: `${by('Hold the right mouse button, or press [F]', 'Hold [LT]', 'Tap [Zoom]')} to zoom in. The **sniper** zooms in furthest, and its paint flies straight and far.`,
              picture: snipe,
            },
            {
              title: 'Earn grenades',
              text: `You start with **${G.START_NADES}** grenade. ${flag ? 'Splats, assists and captures' : hills ? 'Splats, assists and time on the hill' : 'Splats and assists'} fill the bar above your items, and each small mark on it earns another. ${by('Press [2] to take it out, then click to throw it.', 'Press [LB] until it is out, then [RT] to throw it.', 'Tap it at the bottom, then tap [Throw].')} It splats enemies near it who aren’t behind something.`,
              picture: throwing,
            },
            {
              title: 'Earn a sentry',
              text: `Fill the bar to reach your next **rank** and earn a sentry. Then the bar starts again. Being splatted takes nothing away. ${by('Press [3], look where it should guard, then click to place it.', 'Press [LB] until it is out, look where it should guard, then press [RT].', 'Tap it at the bottom, look where it should guard, then tap [Place].')} It shoots enemies in front of it until **${G.SENTRY_HP} hits** of paint break it, or a grenade or two. You can have **${G.SENTRY_MOST}** down at once.`,
              picture: guard,
            },
          ],
        },
        {
          title: 'The field',
          steps: [
            {
              title: 'Keep your head down',
              text: `${by('Press [C] or [Shift]', 'Press [B]', 'Tap [Crouch]')} to crouch behind cover. You move slowly.`,
              picture: duck,
            },
            {
              title: 'Climb',
              text: 'Hold forward and Jump against a wall or tall object, and keep going to get on top. For ladders, just walk into them. Falls never hurt you.',
              picture: climb,
            },
            {
              title: 'Go underground',
              text: 'Every field has tunnels. They are a safe way across, unless someone is waiting at the other end.',
              picture: under,
            },
          ],
        },
        { title: 'At night', steps: G.isNight(s) ? after : [] },
        { title: flag ? 'Flags and teams' : 'Other players', steps: modes },
      ],
      tips: [
        ...(base
          ? ['Only your team can go into your base, and no paint gets in or out.']
          : (elim || rounds) && team
            ? ['Bases are open to everyone, and paint goes in and out of them.']
            : []),
        `${rounds ? 'Only attackers get a shield. It protects them for' : (base ? 'After you leave your base' : elim ? 'At first' : 'When you come back') + ', nothing can hurt you for'} ${team ? G.SHIELD : G.SOLO_SHIELD} seconds. This ends early if you shoot, throw a grenade or place a sentry${flag ? ', or take a flag' : ''}.`,
        ...(elim ? ['If you join after the match has begun, you watch until the next one.'] : []),
        ...(elim
          ? [
              `The ring’s middle is somewhere different each match.${by(' The map shows where it is.', ' The map shows where it is.', '')}`,
            ]
          : []),
        ...(flag ? ['You can’t hide a flag in a base. Carry it into one and it goes straight home.'] : []),
        ...(hills
          ? ['The flag on the hill turns the colour of whoever held it last, and the marker shows who holds it now.']
          : []),
        'You can change how fast you look in the menu.',
        'What you wear shows your rank: everyone starts as a Rookie, goes Pro at rank 2 and becomes a Trooper at rank 3.',
        'Paint stays where it lands, so you can see where people have been shooting.',
        'You only see another player’s name when you can see them and aim near them.' +
          (team ? ' You always see the names of your own team.' : ''),
        'You can walk up steps that are about knee high without jumping.',
        ...(s.map < 0 ? ['The map is a surprise each match.'] : []),
      ],
    },
  };
}
