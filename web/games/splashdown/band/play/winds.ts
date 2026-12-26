// What those with wind in them play: the alphorn, the organ, the accordion and the conch.
import { clamp } from '../../../../kit/math.ts';
import { BEATS } from '../../sound/music.ts';
import { PART } from '../../sound/score.ts';
import { beside, feel, onto, stepOf, tune, within, type Write } from './tune.ts';

/** Nothing but the notes there are in a pipe that long, and the hills giving them back. */
export const alphorn: Write = (p, h, c, s) => {
  const per = feel(s);
  const floor = 46 + clamp(h.high, -1, 2) * 4;
  const blow = (i: number, at: number, d: number, g: number, from?: number) => {
    const n = within(p.tone(i, floor, at), 43, 79);
    p.put('horn', n, at, p.ring(at, d), g, 0, from);
    if (at + 1 < BEATS && p.ring(at, 9) > 2) p.put('horn', n, at + 1, d * 0.8, g * 0.22);
  };
  const k = (Math.floor(p.n / PART) + h.salt) % 3;
  if (h.busy === 0) {
    if (p.bar % 2 === 0) {
      blow([0, 2, 1][k], 0, 3.4, 0.56, -2);
    } else {
      blow([2, 1, 3][k], 0, 1.7, 0.5);
      blow([1, 0, 2][k], 2, 1.9, 0.52);
    }
    return;
  }
  if (h.busy === 1) {
    const way = [
      [0, 2, 3],
      [2, 3, 4],
      [1, 2, 0],
    ][(k + p.bar) % 3];
    blow(way[0], 0, 0.95, 0.52);
    blow(way[1], 1, 0.9, 0.48);
    blow(way[2], 2, p.bar === 3 ? 1.6 : 1.8, 0.56);
    return;
  }
  const way = [
    [0, 2, 3, 2, 4, 3, 2, 0],
    [3, 2, 3, 4, 3, 2, 0, 2],
    [0, 2, 0, 3, 2, 4, 3, 2],
  ][k];
  const on = per === 3 ? [0, 2, 3, 5, 6, 8, 9] : [0, 1, 2, 4, 6, 8, 10, 12];
  on.forEach((q, j) =>
    blow(
      way[j % 8],
      q / per,
      j === on.length - 1 ? 0.95 : ((on[j + 1] - q) / per) * 0.95,
      j % 2 ? 0.46 : 0.54,
      j ? undefined : -2,
    ),
  );
};

/** Four voices with their feet under them; then the tune on top; then both hands running. */
export const organ: Write = (p, h, c, s) => {
  const per = feel(s);
  const floor = 55 + h.high * 3;
  const two = p.ring(0, 9) < 4;
  const foot = (at: number, d: number, g: number) => {
    p.put('pipes', p.low(36, at), at, d, g);
    if (h.busy) p.put('pipes', p.low(48, at), at, d, g * 0.6);
  };
  if (two || h.busy) {
    foot(0, 1.97, 0.3);
    foot(2, 1.97, 0.28);
  } else {
    foot(0, 3.97, 0.3);
  }
  if (h.busy < 2) {
    p.hold('pipes', floor, h.busy ? 0.15 : 0.18, 3);
    if (h.busy === 0) {
      // One voice moves where the others stay.
      const top = stepOf(p, p.tone(3, floor));
      p.put('pipes', p.deg(top), 0, 1.95, 0.2);
      p.put('pipes', p.deg(onto(c, 3, top + 1)), 2, 0.95, 0.19);
      p.put('pipes', p.deg(onto(c, 3, top) + (p.bar === 3 ? 0 : 1)), 3, 0.95, 0.17);
    } else {
      for (const x of tune(p, { ...h, busy: 0, leads: 1, turn: 0 }, c, s, stepOf(p, 76)))
        p.put('pipes', within(p.deg(x.deg), 60, 91), x.at, x.d * 0.97, 0.3);
    }
    return;
  }
  const ways =
    per === 3
      ? [
          [4, 3, 2, 3, 2, 1],
          [0, 2, 1, 3, 2, 4],
        ]
      : [
          [4, 3, 2, 3],
          [5, 4, 3, 2],
          [2, 4, 3, 5],
        ];
  const way = ways[(Math.floor(p.n / 2) + h.salt) % ways.length];
  for (let k = 0; k < 4 * per; k++)
    p.put(
      'pipes',
      p.tone(way[k % way.length] + (Math.floor(k / way.length) % 2), floor + 4, k / per),
      k / per,
      0.96 / per,
      k % per ? 0.22 : 0.29,
    );
  p.hold('pipes', floor - 3, 0.12, 2);
};

/** Left hand on the buttons, right hand on the tune. */
export const accordion: Write = (p, h, c, s) => {
  const per = feel(s);
  const lead = tune(p, h, c, s, stepOf(p, 71));
  if (h.busy === 0) {
    p.put('concertina', p.low(45), 0, p.ring(0, 3.9), 0.18);
    p.put('concertina', p.low(45, 0, true), 0, p.ring(0, 3.9), 0.12);
  } else {
    for (const half of [0, 2]) {
      p.put('concertina', within(p.low(45, half, half === 2), 45, 57), half, 0.5, 0.26);
      for (const q of per === 3 && s.at === 'fair' ? [2 / 3, 4 / 3] : [1])
        p.strum('concertina', 57, half + q, 0.28, 0.15, 0, 3, 0);
      if (h.busy === 2) p.strum('concertina', 57, half + (per === 3 ? 5 / 3 : 1.5), 0.2, 0.11, 0, 3, 0);
    }
  }
  for (const x of lead) {
    p.put('concertina', within(p.deg(x.deg), 57, 85), x.at, x.d * 0.94, x.at % 1 ? 0.4 : 0.46);
    if (x.d >= 1) p.put('concertina', within(p.deg(beside(c, x.at, x.deg, -1)), 55, 84), x.at, x.d * 0.94, 0.2);
  }
};

/** Something very large, a long way out, and in no hurry to be understood. */
export const conch: Write = (p, h, _, s) => {
  const per = feel(s);
  const floor = 43 + clamp(h.high, -1, 2) * 5;
  const call = (i: number, at: number, d: number, g: number, from?: number) => {
    const n = within(p.tone(i, floor, at), 43, 72);
    p.put('horn', n, at, p.ring(at, d), g, 0, from);
    p.put('trombone', within(n - 12, 34, 60), at, p.ring(at, d) * 0.9, g * 0.5, 0, from);
  };
  const k = (Math.floor(p.n / PART) + h.salt) % 3;
  if (h.busy === 0) {
    if (p.bar % 2 === 0) call([0, 2, 0][k], 0, 3.6, 0.52, -7);
    else if (p.bar === 3) call([2, 0, 3][k], 1, 2.4, 0.4, -5);
    return;
  }
  if (h.busy === 1) {
    call([0, 0, 2][k], 0, 0.7, 0.44, -3);
    call([2, 3, 0][k], 1, 2.4, 0.54, -7);
    return;
  }
  call(0, 0, 0.5, 0.46, -4);
  call(2, 2 / per, 1.1, 0.5, -5);
  call([3, 4, 2][k], 2, 0.6, 0.46, -7);
  call([2, 2, 3][k], 2 + 3 / per, 1, 0.54, 5);
};
