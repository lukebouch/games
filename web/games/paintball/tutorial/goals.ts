// Pictures of what each mode is won by, and of who is on whose side.
import { C } from '../../../engine/look.ts';
import type { Sketch } from '../../../kit/three/sketch.ts';
import { ramp, type Kit } from '../../../shared/client/tutorial.ts';
import { COLORS } from '../../../shared/protocol.ts';
import { iceModel } from '../ice-model.ts';
import { banner, cloth } from '../models.ts';
import { RING_OUT } from '../rules.ts';
import {
  BLUE,
  RED,
  caption,
  crate,
  ease,
  facing,
  fence,
  field,
  ground,
  kickAt,
  lerp,
  man,
  picture,
  shot,
  span,
  tree,
} from './scene.ts';

const PINK = '#ff3d7f';
/** What a mode's picture is saying, below it. */
const say = (k: Kit, text: string, color?: string, ink?: string) => caption(k, text, { y: 505, size: 5, color, ink });

/** Close the gap, warm up a teammate for a second, then run on together. */
export const warmUp = picture(5.5, 2.4, (k, t) => {
  const run = ease(ramp(t, 0.3, 2.3));
  const warm = ramp(t, 2.3, 3.3);
  const off = ease(ramp(t, 3.6, 5.5));
  const x = lerp(-4, -0.75, run) + off * 3;
  field(k, s => {
    s.look(0, 2.5, 6, 0, 1, 0, 43);
    ground(s);
    s.layer = 1;
    crate(s, -3, -2);
    s.layer = 2;
    man(s, x, 0, 0, -Math.PI / 2, { c: BLUE, team: 1, stride: t * 10, pace: run < 1 || off > 0 ? 1 : 0 });
    if (warm < 1) iceModel(s.rig.reset().move(0.95, 0, 0), 1, 0, warm);
    else man(s, 0.95 + off * 3, 0, 0, -Math.PI / 2, { c: BLUE, team: 1, outfit: 2, stride: t * 10, pace: off ? 1 : 0 });
    s.paint();
  });
  say(k, run < 1 ? 'Move close to the ice' : warm < 1 ? 'Stay for one second' : 'Back in the game!');
});

// ---- Elimination

/** Elimination's pink wall, as a curtain along a circle around (cx, cz). */
function wall({ g }: Kit, s: Sketch, cx: number, cz: number, r: number) {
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
  g.fillStyle = `${PINK}40`;
  g.fill();
  g.beginPath();
  for (const p of foot) g.lineTo(p.x, p.y);
  g.strokeStyle = PINK;
  g.lineWidth = 4;
  g.stroke();
}
/** Caught outside as the ring closes, then back in before the count runs out. */
export const ring = picture(6, 1.4, (k, t) => {
  const r = 26 - t * 0.12;
  const middle = -30;
  const run = ramp(t, 0.7, 3.2);
  const z = 1 - ease(run) * 6.6;
  const inside = Math.hypot(0.4, z - middle) < r;
  field(k, s => {
    const camera = Math.max(z, -2.2);
    s.look(2.6, 2.6, camera + 5.2, 0, 1.1, camera - 3, 50);
    ground(s);
    fence(s);
    tree(s, -7, -11, 1.4);
    tree(s, 7, -9, 1.2);
    crate(s, -3.4, -7);
    const you = () => man(s, 0.4, 0, z, 0, { c: BLUE, team: 1, stride: t * 9, pace: run > 0 && run < 1 ? 0.8 : 0 });
    // The wall is see-through, so what is beyond it is painted first, then the wall, then what is in front of it.
    if (inside) you();
    s.paint();
    wall(k, s, 0, middle, r);
    if (!inside) you();
    s.paint();
  });
  const left = Math.max(1, Math.ceil(RING_OUT / 60 - t));
  if (inside) caption(k, 'Inside the ring', { y: 70, size: 4.6 });
  else caption(k, `Get inside the ring! ${left}`, { y: 70, size: 4.6, color: PINK });
});

// ---- Sides

export const teams = picture(6, 1, (k, t) => {
  field(k, s => {
    s.look(0, 1.7, 5.6, 0, 1.05, 0, 40);
    ground(s);
    fence(s);
    tree(s, -7, -11, 1.3);
    tree(s, 7, -11, 1.5);
    const a = Math.sin((t * Math.PI) / 3) * 0.5;
    man(s, -1.3, 0, 0, Math.PI + a, { c: RED, team: 0, outfit: 2 });
    man(s, 1.3, 0, 0, Math.PI + a, { c: BLUE, team: 1 });
    s.paint();
  });
  caption(k, 'Red: a square', { x: 270, color: RED });
  caption(k, 'Blue: two bars', { x: 730, color: BLUE });
});
export const everyone = picture(6, 1, (k, t) => {
  field(k, s => {
    s.look(0, 2.2, 8, 0, 1, 0, 42);
    ground(s);
    fence(s);
    for (let i = 0; i < 5; i++)
      man(s, (i - 2) * 1.5, 0, -Math.abs(i - 2) * 0.4, Math.PI + Math.sin(t + i) * 0.4, {
        c: COLORS[i],
        team: -1,
        outfit: (i + 1) % 3,
      });
    s.paint();
  });
  caption(k, 'Everyone else is a target');
});

// ---- The hill

/** While someone else is on it nobody scores, and when they are splatted. */
const CONTESTED = 2.8;
const CLEARED = 5.2;
/** The hill, its yellow outline and its flag. */
function mound(s: Sketch, t: number, c: string, team: number) {
  s.layer = 1;
  s.rig.reset().up(7, 0.7, 6, '#d0b070', 0, 0, 0);
  s.layer = 2;
  for (const i of [-1, 1]) {
    s.flat(-2.8, i * 2.3 - 0.1, 2.8, i * 2.3 + 0.1, 0.72, C.yellow);
    s.flat(i * 2.8 - 0.1, -2.3, i * 2.8 + 0.1, 2.3, 0.72, C.yellow);
  }
  s.layer = 3;
  s.rig.reset().up(0.16, 4.6, 0.16, C.cream, -1.8, 0.7, -1.4);
  cloth(s.rig.reset().move(-1.8, 0.7, -1.4), c, team, t);
}
/** The points for holding it so far. */
function heldFor(t: number) {
  if (t < CONTESTED) return Math.floor(t);
  return t < CLEARED ? 2 : 2 + Math.floor(t - CLEARED);
}
/** Someone holds the hill until someone else steps onto it, and again once they have splatted them. */
export const hill = (team: boolean) =>
  picture(7, 1.6, (k, t) => {
    const holder = team ? { c: RED, team: 0 } : { c: COLORS[0], team: -1 };
    const rival = team ? { c: BLUE, team: 1 } : { c: COLORS[1], team: -1 };
    field(k, s => {
      s.look(6.4, 5, 8, 0, 1.4, 0, 42);
      ground(s);
      fence(s);
      tree(s, -8, -8, 1.4);
      mound(s, t, holder.c, holder.team);
      const fires = [4.75, 4.95];
      const aim = facing(-0.5, 0.5, 1.7, 0.6);
      const yaw = lerp(0.4 + Math.PI, aim + Math.PI * 2, span(t, 4.2, 4.6));
      s.layer = 4;
      man(s, -0.5, 0.7, 0.5, yaw, { ...holder, kick: kickAt(t, fires) });
      for (const at of fires)
        shot(s, t, { at, from: [-0.1, 2.05, 0.5], to: [1.7, 1.9, 0.6], c: holder.c, takes: 0.25 });
      if (t > 2.2 && t < 6.4) {
        const f = ramp(t, 2.2, 3);
        man(s, 3.9 - f * 2.2, f > 0.4 ? 0.7 : f * 1.7, 0.6, 1.3, {
          ...rival,
          outfit: 0,
          stride: t * 9,
          pace: f < 1 ? 0.8 : 0,
          ...(t > CLEARED ? { out: t - CLEARED, paint: holder.c } : {}),
        });
      }
      s.paint();
    });
    if (t > CONTESTED && t < CLEARED) say(k, 'Contested: nobody scores', C.yellow, C.navy);
    else say(k, `${team ? 'Red holds' : 'Held'}: +${heldFor(t)}`);
  });

// ---- Flags

/** How far either side of the middle each team's stand is. */
const STAND = 3.2;
function stands(s: Sketch) {
  s.look(0, 4.4, 9, 0, 1.2, 0, 46);
  ground(s);
  fence(s);
  tree(s, -8, -8, 1.4);
  tree(s, 8, -9, 1.2);
  s.layer = 1;
  s.rig.reset().up(1.8, 0.1, 1.8, BLUE, -STAND, 0, 0);
  s.rig.reset().up(1.8, 0.1, 1.8, RED, STAND, 0, 0);
}
type Flag = [c: string, team: number];
const RED_FLAG: Flag = [RED, 0];
const BLUE_FLAG: Flag = [BLUE, 1];
/** A flag on the stand at `x`, or in the hands of whoever is there. */
const flagOn = (s: Sketch, t: number, x: number, flag: Flag) => banner(s.rig.reset().move(x, 0.1, -0.5), ...flag, t);
const flagWith = (s: Sketch, t: number, x: number, flag: Flag) => banner(s.rig.reset().move(x, 0.6, 0), ...flag, t);

/** Taking their flag and running it home. */
export const flags = picture(6, 1.6, (k, t) => {
  const taken = 1.4;
  const got = t > taken;
  const home = t > 4.4;
  const x = t < taken ? 1.2 + t * 1.4 : Math.max(-STAND, STAND - (t - taken) * 2.14);
  field(k, s => {
    stands(s);
    s.layer = 2;
    flagOn(s, t, -STAND, BLUE_FLAG);
    if (got && !home) flagWith(s, t, x + 0.4, RED_FLAG);
    else flagOn(s, t, STAND, RED_FLAG);
    s.layer = 3;
    man(s, x, 0, 0.1, got ? Math.PI / 2 : -Math.PI / 2, {
      c: BLUE,
      team: 1,
      stride: t * 9,
      pace: t < 4.4 ? 0.8 : 0,
    });
    s.paint();
  });
  if (home) say(k, 'Captured: +1');
  else say(k, got ? 'Bring it to your stand' : 'Take their flag');
});

/** Splat whoever has your flag, then stand over it until it goes home. */
export const flagBack = picture(6, 1.2, (k, t) => {
  const hit = 1.3;
  const fired = hit - 0.35;
  const dropped = -1.4 + hit * 1.2;
  const thief = Math.min(dropped, -1.4 + t * 1.2);
  const walked = ramp(t, 1.9, 3.4);
  const home = walked >= 1;
  const walking = walked > 0 && !home;
  const you = lerp(-3.8, dropped - 0.6, ease(walked));
  field(k, s => {
    stands(s);
    s.layer = 2;
    flagOn(s, t, STAND, RED_FLAG);
    if (home) flagOn(s, t, -STAND, BLUE_FLAG);
    else if (t < hit) flagWith(s, t, thief - 0.4, BLUE_FLAG);
    else banner(s.rig.reset().move(dropped, 0, 0), ...BLUE_FLAG, t, 0.3);
    s.layer = 3;
    if (t < hit + 1.5) {
      const pose = t < hit ? { stride: t * 9, pace: 0.8 } : { out: t - hit, paint: BLUE };
      man(s, thief, 0, 0.1, -Math.PI / 2, { c: RED, team: 0, outfit: 2, ...pose });
    }
    man(s, you, 0, 0.9, walking ? facing(-3.8, 0.9, dropped, 0) : facing(-3.8, 0.9, thief, 0.1), {
      c: BLUE,
      team: 1,
      stride: t * 9,
      pace: walking ? 0.8 : 0,
      kick: kickAt(t, [fired]),
    });
    shot(s, t, { at: fired, from: [-3.5, 1.4, 0.8], to: [dropped, 1.2, 0.1], c: BLUE, takes: 0.35 });
    s.paint();
  });
  if (home) say(k, 'Home again');
  else say(k, t > hit ? 'Guard it until it goes home' : 'Splat whoever has your flag');
});
