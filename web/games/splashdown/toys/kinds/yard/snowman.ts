// A toy that belongs in gardens, farms and little towns: the snowman.
import {
  ball,
  BLUE,
  both,
  DARK,
  drum,
  ease,
  hop,
  INK,
  IRON,
  ORANGE,
  PARTY,
  RED,
  STEEL,
  sway,
  TAU,
  WET,
  WHITE,
} from '../../craft.ts';
import * as sounds from '../../sounds.ts';
import type { Kind } from '../../toy.ts';

export const snowman: Kind = {
  name: 'snowman',
  where: [{ n: 3, at: ['Thunder Peaks'], room: 0.55, tall: 1.9, ground: ['snow'], ways: 3 }],
  holds: [
    [0, 0.45, 0, 1.05, 0.95, 1.05],
    [0, 1.08, 0, 0.75, 0.55, 0.75],
    [0, 1.62, 0, 0.6, 0.75, 0.6],
  ],
  solid: [[0, 0, 0.42, 1.8]],
  rest: 0.8,
  size: 1,
  shade: 1.3,
  clean: true,
  gives: { odds: 0.6, of: ['paint', 'grenades', 'hook', 'smock'] },
  look(r, s) {
    // The head goes round and up at every splat, and at every third it swaps its hat for another.
    const c = '#f7fbff';
    const c2 = '#dfeaf4';
    const k = sway(s.age, 2.2, 2.4);
    const up = hop(s.age, 0.75, 2) ?? 0;
    const scarf = PARTY[(s.is + s.n) % 8];
    for (const [q, h, y] of [
      [0.44, 0.16, 0],
      [0.55, 0.42, 0.14],
      [0.44, 0.2, 0.52],
    ])
      drum(r, q, h, y ? c : c2, y);
    r.push()
      .move(0, 0.7, 0)
      .rz(k * 0.08);
    for (const [q, h, y] of [
      [0.32, 0.14, 0],
      [0.39, 0.34, 0.12],
      [0.31, 0.18, 0.42],
    ])
      drum(r, q, h, c, y);
    for (let i = 0; i < 3; i++) r.box(0.07, 0.07, 0.04, INK, 0, 0.16 + i * 0.13, 0.37);
    for (const x of both)
      r.push()
        .move(x * 0.34, 0.38, 0)
        .rz(x * -(0.35 + (s.age < 1.2 ? Math.sin(s.age * 16) * 0.5 : 0)))
        .box(0.56, 0.04, 0.04, DARK, x * 0.28, 0, 0)
        .push()
        .move(x * 0.42, 0, 0)
        .rz(x * 0.8)
        .box(0.2, 0.03, 0.03, DARK, x * 0.08, 0, 0)
        .pop()
        .pop();
    r.up(0.52, 0.1, 0.52, scarf, 0, 0.6, 0)
      .box(0.13, 0.36, 0.06, scarf, 0.17, 0.46, 0.31)
      .box(0.13, 0.06, 0.065, WHITE, 0.17, 0.36, 0.312);
    r.push()
      .move(0, 0.68 + up, 0)
      .ry(up || s.age < 1.4 ? ease(s.age, 1.2) * TAU : 0);
    for (const [q, h, y] of [
      [0.24, 0.1, -0.04],
      [0.3, 0.32, 0.04],
      [0.23, 0.12, 0.34],
    ])
      drum(r, q, h, c, y);
    r.box(0.07, 0.07, 0.3, ORANGE, 0, 0.22, 0.34).box(0.05, 0.05, 0.06, ORANGE, 0, 0.22, 0.51);
    for (const x of both) r.box(0.06, 0.07, 0.03, INK, x * 0.1, 0.31, 0.27);
    for (let i = 0; i < 5; i++) r.box(0.035, 0.035, 0.03, INK, (i - 2) * 0.06, 0.1 + Math.abs(i - 2) * 0.018, 0.27);
    const hat = (s.is + Math.floor(s.n / 3)) % 4;
    r.push().move(0, 0.46, 0).rz(-0.1);
    if (hat === 0) {
      drum(r, 0.3, 0.04, INK);
      drum(r, 0.19, 0.3, INK, 0.03);
      drum(r, 0.196, 0.06, RED, 0.05);
    } else if (hat === 1) {
      r.up(0.44, 0.1, 0.44, WHITE).up(0.38, 0.16, 0.38, BLUE, 0, 0.08, 0).up(0.26, 0.08, 0.26, BLUE, 0, 0.22, 0);
      ball(r, 0.09, WHITE, 0, 0.34, 0);
    } else if (hat === 2) {
      r.up(0.3, 0.26, 0.3, STEEL, 0, 0, 0).up(0.34, 0.04, 0.34, IRON, 0, 0, 0);
      r.push().move(0.2, 0.12, 0).rz(-1).box(0.02, 0.24, 0.02, IRON).pop();
    } else {
      drum(r, 0.34, 0.05, '#c89a4a');
      drum(r, 0.2, 0.15, '#d8ab58', 0.03);
    }
    r.pop().pop().pop();
  },
  hear(s, fx) {
    fx.play(sounds.after([0, sounds.poof], [0.05, sounds.boing], [1.05, sounds.thud]), 0.9, 55);
    fx.burst(0, 1.2, 0, '#f7fbff', 16, 1.1);
    fx.burst(0, 1.2, 0, WET, 5, 0.8);
  },
};
