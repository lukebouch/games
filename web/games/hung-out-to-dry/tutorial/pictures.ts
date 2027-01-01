// The tutorial's pictures, one for each thing there is to learn.
import * as land from '../land.ts';
import * as rules from '../rules.ts';
import { clipped, falling } from '../line/line.ts';
import { SLOW, actor, draw, drop, fly, pieceAt, spill, still, type Actor } from './actors.ts';
import { Pen, type Eye } from './pen.ts';
import { scenery } from './scenery.ts';
import { hoop, pin, strung } from './things.ts';
import { forDevice } from '../../../kit/input/device.ts';
import { film, type Kit, type Picture } from '../../../shared/client/tutorial.ts';

/** Up the fjord to the bridge, and across it to the village. */
const UP: Eye = { x: 12, y: 64, z: 452, yaw: 0, pitch: -0.1 };
const ACROSS: Eye = { x: land.fjord(300) - 52, y: 34, z: 312, yaw: -1.45, pitch: -0.2 };
/** Planes are shown from closer than the scenery behind them. */
const NEAR: Eye = { ...UP, y: 61, z: 428 };
const DARK = '#2b1a30';
const GOLD = '#ffe27a';
const CREAM = '#fff0d2';

const SHARP = 4;
const backdrops = new Map<Eye, HTMLCanvasElement>();
/** The scenery as `eye` sees it. It is drawn once, as there is a lot of it. */
function backdrop(eye: Eye) {
  let canvas = backdrops.get(eye);
  if (!canvas) {
    canvas = document.createElement('canvas');
    canvas.width = 160 * SHARP;
    canvas.height = 90 * SHARP;
    const g = canvas.getContext('2d')!;
    g.scale(SHARP, SHARP);
    scenery(new Pen(g, eye));
    backdrops.set(eye, canvas);
  }
  return canvas;
}
/** A pen for whatever goes in front of it. */
function before(k: Kit, eye: Eye, near = eye) {
  k.g.drawImage(backdrop(eye), 0, 0, 160, 90);
  return new Pen(k.g, near);
}
const close = (k: Kit) => before(k, UP, NEAR);
/** `loop` is how many seconds it is, and `shown` the one to stop at for whoever wants no motion. */
const picture = (loop: number, shown: number, drawing: (k: Kit, t: number) => void): Picture => ({
  view: [0, 0, 160],
  loop,
  still: shown,
  draw: drawing,
});
const foot = (k: Kit, words: string) => k.tag(words, 80, 84, { size: 3.8 });
/** What you did, as the game itself says it. */
const done = (k: Kit, words: string) => k.tag(words, 80, 13, { size: 5, color: GOLD });
type Spot = { x: number; y: number; z: number };
const apart = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

const LINE = land.strung()[10];
const filling = film(3.4, () => {
  const near = LINE.pegs[4];
  const far = LINE.pegs[0];
  const yaw = Math.atan2(near.x - far.x, near.z - far.z);
  const me = actor({
    x: near.x + Math.sin(yaw) * 14,
    y: near.y + 1,
    z: near.z + Math.cos(yaw) * 14,
    yaw,
    color: 0,
    many: 2,
  });
  const took = new Set<number>();
  return () => {
    fly(me);
    LINE.pegs.forEach((peg, i) => {
      if (took.has(i) || apart(peg, me.body) >= 4) return;
      took.add(i);
      me.kinds.push(peg.kind);
    });
    return { me: still(me), took: new Set(took) };
  };
});
export const fill = picture(3.4, 1.5, (k, t) => {
  const pen = before(k, ACROSS);
  const { me, took } = filling(t);
  strung(pen, LINE, i => !took.has(i));
  draw(pen, me, t);
  foot(k, `${me.kinds.length} on your line`);
});

const cutting = film(3.2, () => {
  const you = actor({ x: 0, y: 58.5, z: 401, yaw: -1.4, color: 1, many: 8 });
  const me = actor({ x: 10, y: 57.6, z: 419.5, yaw: 0.5, color: 0 });
  const loose: rules.Loose[] = [];
  let at = -1;
  return t => {
    fly(you);
    fly(me, { y: at < 0 ? 0 : 0.5 });
    const from = at < 0 ? clipped(you.hang, you.kinds.length, me.body) : -1;
    if (from >= 0) {
      at = t;
      loose.push(...spill(you, from, t));
    }
    return { you: still(you), me: still(me), loose: [...loose], at };
  };
});
export const cut = picture(3.2, 1.5, (k, t) => {
  const pen = close(k);
  const { you, me, loose, at } = cutting(t);
  draw(pen, you, t);
  for (const piece of loose) drop(pen, piece, t);
  draw(pen, me, t);
  if (at >= 0 && t < at + 1.3) done(k, `You cut ${loose.length} off`);
});

type Shot = Spot & { vx: number; vy: number; vz: number };
/** From one to where the third piece of the other will be once it is there. */
function aimed({ body: { x, y, z } }: Actor, you: Actor): Shot {
  const third = pieceAt(you, 2);
  const lead = (you.body.v * apart(third, { x, y, z })) / rules.PIN_SPEED;
  const dx = third.x - x - Math.sin(you.body.yaw) * lead;
  const dy = third.y - y;
  const dz = third.z - z - Math.cos(you.body.yaw) * lead;
  const long = Math.hypot(dx, dy, dz) / rules.PIN_SPEED;
  return { x, y, z, vx: dx / long, vy: dy / long, vz: dz / long };
}
const shooting = film(2.8, () => {
  const you = actor({ x: 13, y: 60.5, z: 396, yaw: -1.0, color: 2, many: 5 });
  const me = actor({ x: -13, y: 57.5, z: 413, yaw: -0.95, color: 0 });
  const loose: rules.Loose[] = [];
  let at = -1;
  let shot: Shot | null = null;
  return t => {
    fly(you);
    fly(me);
    if (t > 0.4 && !shot && at < 0) shot = aimed(me, you);
    // Twice a frame, or it might go by between two of them.
    for (let half = 0; half < 2 && shot; half++) {
      const dt = (SLOW / 120) * 0.6;
      const now: Shot = shot;
      now.x += now.vx * dt;
      now.y += now.vy * dt;
      now.z += now.vz * dt;
      const hit = you.kinds.findIndex((_, i) => apart(pieceAt(you, i), now) < 2.2);
      if (hit < 0) continue;
      loose.push(...spill(you, hit, t, 20));
      shot = null;
      at = t;
    }
    return { you: still(you), me: still(me), loose: [...loose], shot: shot && { ...shot } };
  };
});
export const shoot = picture(2.8, 0.7, (k, t) => {
  const pen = close(k);
  const { you, me, loose, shot } = shooting(t);
  draw(pen, you, t);
  for (const piece of loose) drop(pen, piece, t);
  draw(pen, me, t);
  if (shot) pin(pen, shot.x, shot.y, shot.z);
  k.key(forDevice({ keys: 'Space', pad: 'X', touch: 'Fire' }), 24, 81, t > 0.35 && t < 0.7);
});

const catching = film(3.2, () => {
  const me = actor({ x: -10, y: 57, z: 402, yaw: -1.4, color: 0, many: 1 });
  const loose: rules.Loose[] = Array.from({ length: 5 }, (_, i) => ({
    id: i + 3,
    kind: i + 1,
    x: -1 + i * 7,
    y: 62.5 + (i % 2) * 2.5 - i * 0.2,
    z: 402 - i * 1.2,
    vx: 0,
    vz: 0,
    t: -0.5,
  }));
  return t => {
    fly(me);
    for (let i = loose.length - 1; i >= 0; i--) {
      const at = falling(loose[i], t * SLOW);
      if (Math.hypot(at.x - me.body.x, (at.y - me.body.y) * 0.5, at.z - me.body.z) < 4)
        me.kinds.push(...loose.splice(i, 1).map(piece => piece.kind));
    }
    return { me: still(me), loose: [...loose] };
  };
});
export const grab = picture(3.2, 1.1, (k, t) => {
  const pen = close(k);
  const { me, loose } = catching(t);
  for (const piece of loose) drop(pen, piece, t);
  draw(pen, me, t);
  foot(k, `${me.kinds.length} on your line`);
});

const HOOP: land.Spot = { x: 15, y: 58, z: 386, yaw: 0.75 };
const approach = (many: number) =>
  film(3, () => {
    const { x, z, yaw } = HOOP;
    const me = actor({ x: x + Math.sin(yaw) * 20, y: 57, z: z + Math.cos(yaw) * 20, yaw, color: 0, many });
    let at = -1;
    return t => {
      fly(me);
      if (at < 0 && t > 1.25) {
        at = t;
        me.kinds = [];
      }
      return { me: still(me), at };
    };
  });
/** They are behind the hoop until they are through it. */
function crossing(race: boolean) {
  const delivering = approach(race ? 0 : 7);
  return picture(3, 0.7, (k, t) => {
    const pen = close(k);
    const { me, at } = delivering(t);
    const through = at >= 0;
    if (through) draw(pen, me, t);
    hoop(pen, HOOP);
    if (!through) draw(pen, me, t);
    else if (t < at + 1.4) done(k, race ? '+1' : '+7');
  });
}
export const deliver = crossing(false);
export const gate = crossing(true);

/** What is left of 3 seconds, as a ring that runs down. */
function clock(k: Kit, x: number, y: number, t: number) {
  const { g } = k;
  k.disc(x, y, 4.6, DARK);
  k.disc(x, y, 4.1, GOLD);
  g.beginPath();
  g.arc(x, y, 3.4, -Math.PI / 2, -Math.PI / 2 + (1 - t / 3) * Math.PI * 2);
  g.lineWidth = 0.9;
  g.strokeStyle = DARK;
  g.stroke();
  k.say(`${Math.ceil(3 - t)}`, x, y + 0.1, { size: 2.9, color: DARK, edge: null });
}
export const moving = picture(4, 1, (k, t) => {
  const pen = before(k, UP);
  const from: land.Spot = { x: -14, y: 58, z: 366, yaw: 0.3 };
  const to: land.Spot = { x: 46, y: 62, z: 348, yaw: -0.4 };
  const above = ({ x, y, z }: land.Spot) => pen.at(x, y + land.HOOP, z);
  if (t > 3) {
    const [x, y] = above(to);
    hoop(pen, to);
    k.tag('Hoop', x, y - 4, { color: GOLD, size: 3.6 });
    return;
  }
  const next = Array.from({ length: 40 }, (_, i) => {
    const a = (i / 39) * 6.283;
    return pen.at(to.x + Math.cos(a) * Math.cos(to.yaw) * land.HOOP, to.y + Math.sin(a) * land.HOOP, to.z);
  });
  pen.path(next, CREAM, 0.9);
  hoop(pen, from);
  const [x, y] = above(from);
  clock(k, x, y - 5, t);
  const [nextX, nextY] = above(to);
  k.tag('Next hoop', nextX, nextY - 4, { size: 3.6 });
});

const rolling = film(2.8, () => {
  const you = actor({ x: 4, y: 59, z: 403, yaw: -1.1, color: 1, many: 5 });
  return t => {
    fly(you, { roll: t > 0.7 && t < 0.75, x: 0.4 });
    return still(you);
  };
});
export const roll = picture(2.8, 1.15, (k, t) => {
  const pen = close(k);
  const you = rolling(t);
  const { x, y, z } = you.body;
  draw(pen, you, t);
  if (t > 0.6 && t < 1.7) pin(pen, x - 26 + (t - 0.6) * 44, y - 0.6, z + 3);
  k.key(forDevice({ keys: 'E', pad: 'RB', touch: 'Roll' }), 24, 81, t > 0.65 && t < 1);
});

const racing = film(3.2, () => {
  const light = actor({ x: -6, y: 64, z: 401, yaw: -1.45, color: 2 });
  const heavy = actor({ x: -6, y: 55.5, z: 403, yaw: -1.45, color: 0, many: 12 });
  return () => {
    fly(light);
    fly(heavy);
    return [still(heavy), still(light)];
  };
});
export const heavy = picture(3.2, 1.3, (k, t) => {
  const pen = close(k);
  for (const one of racing(t)) {
    draw(pen, one, t);
    const { x, y, z } = one.body;
    const [left, up] = pen.at(x, y + 2.4, z);
    if (Math.abs(left - 80) < 64) k.tag(one.kinds.length ? '12 pieces' : 'Empty', left, up - 2, { size: 3.4 });
  }
});

const crashing = film(2.6, () => {
  const me = actor({ x: -4, y: 60, z: 408, yaw: -0.9, color: 0, many: 5 });
  const loose: rules.Loose[] = [];
  let at = -1;
  return t => {
    if (at < 0) {
      fly(me, { y: t < 0.8 ? -0.4 : 0.1 });
      if (t > 1.1) {
        at = t;
        loose.push(...spill(me, 0, t, 30));
      }
    }
    return { me: still(me), loose: [...loose], at };
  };
});
export const crash = picture(2.6, 1.5, (k, t) => {
  const pen = close(k);
  const { me, loose, at } = crashing(t);
  for (const piece of loose) drop(pen, piece, t);
  if (at < 0) {
    draw(pen, me, t);
    return;
  }
  const [x, y] = pen.at(me.body.x, me.body.y, me.body.z);
  const since = t - at;
  for (let i = 0; i < 16; i++) {
    const a = i * 2.4;
    const out = 3 + since * (12 + (i % 5) * 6);
    k.box(x + Math.cos(a) * out, y + Math.sin(a) * out + since ** 2 * 14, 2.2, 1.2, i % 2 ? '#6b4a30' : CREAM);
  }
  if (t < at + 1.2) k.tag(`Back in ${rules.OUT}`, 80, 15, { size: 5 });
});

const together = film(3.2, () => {
  const all = [
    actor({ x: 0, y: 64, z: 398, yaw: -0.5, color: 0, many: 4, team: 0 }),
    actor({ x: -2, y: 57, z: 405, yaw: -0.45, color: 4, many: 3, team: 0 }),
    actor({ x: 26, y: 63, z: 398, yaw: 0.5, color: 1, many: 4, team: 1 }),
    actor({ x: 27, y: 56.5, z: 405, yaw: 0.45, color: 5, many: 3, team: 1 }),
  ];
  return () => {
    for (const one of all) fly(one);
    return all.map(still);
  };
});
export const sides = picture(3.2, 0.5, (k, t) => {
  const pen = close(k);
  for (const one of [...together(t)].sort((a, b) => a.body.z - b.body.z)) draw(pen, one, t);
  k.tag('Red 24', 30, 9, { color: rules.TEAM_COLORS[0], ink: '#fff' });
  k.tag('Blue 31', 130, 9, { color: rules.TEAM_COLORS[1], ink: '#fff' });
});
