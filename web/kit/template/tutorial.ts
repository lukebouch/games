import { IDLE, MOST, newBody, step, type Body } from './physics.ts';
import type { Settings } from './rules.ts';
import { paintAcorn, paintField, paintHome, paintSquirrel } from './board.ts';
import { plural } from '../../kit/format.ts';
import { along, film, type Kit, type Picture, type Tutorial } from '../../shared/client/tutorial.ts';

const VIEW: Picture['view'] = [0, 0, 16];
const GOLD = '#ffd75a';
/** Us, in orange. */
const ME = 1;
const draw = (k: Kit, all: (Body & { color: number })[], t: number) => {
  paintField(k.g);
  for (const s of all) paintHome(k.g, s.slot, s.color);
  for (const s of all) paintSquirrel(k.g, s, Math.atan2(s.vy, s.vx), t, s.id === ME);
};
/** Seconds into the picture that the acorn is picked up, and is home. */
const PICKED = 1.4;
const HOME = 3.3;
const gather: Picture = {
  view: VIEW,
  loop: 4,
  still: 1,
  draw(k, t) {
    const at = along(t, [0, 3, 2], [PICKED, 8, 5], [3.4, 1.2, 1.2]);
    const carry = t > PICKED && t <= HOME ? 1 : 0;
    draw(k, [{ ...newBody(ME, 0), color: 1, x: at.x, y: at.y, vx: at.dx, vy: at.dy, carry }], t);
    if (t < PICKED) paintAcorn(k.g, 8, 5);
    if (t > HOME) k.say('+1', 3, 1.4, { color: GOLD, size: 6 });
  },
};
// Played by the game's own physics.
const run = film(2, () => {
  const all = [
    { ...newBody(ME, 0), color: 1, x: 4, y: 4.5 },
    { ...newBody(2, 1), color: 0, x: 9, y: 4.5, carry: 2 },
  ];
  let hit = false;
  return t => {
    for (const event of step(all, id => (id === ME ? { dx: 1, dy: 0, dash: t > 0.6 } : IDLE), 1 / 60)) {
      if (event.e === 'bump' && !hit) {
        hit = true;
        all[1].carry--;
      }
    }
    return { all: all.map(s => ({ ...s })), hit };
  };
});
const bump: Picture = {
  view: VIEW,
  loop: 2,
  still: 1.2,
  draw(k, t) {
    const { all, hit } = run(t);
    draw(k, all, t);
    if (hit) paintAcorn(k.g, 8.4, 5.6);
    k.key('Space', 4, 7.4, t > 0.6 && t < 0.9);
  },
};

export const tutorial = (s: Settings): Tutorial => ({
  goal: `Take home the most acorns in ${plural(s.minutes, 'minute')}.`,
  controls: [
    ['Keyboard', '[W] [A] [S] [D] or arrows to run, [Space] to dash'],
    ['Controller', 'Left stick or D-pad to run, [A] or [RT] to dash'],
    ['Touch', 'Drag on the left to run, tap Dash to dash'],
  ],
  chapters: [
    {
      title: 'How it works',
      steps: [
        {
          title: 'Gather',
          text:
            `Run over an acorn to pick it up. Up to ${MOST} fit, and each one slows you down. ` +
            'They count once they are at **your stump**.',
          picture: gather,
        },
        {
          title: 'Dash',
          text: 'Dash into someone and they drop an acorn. Then you need a moment to get your breath back.',
          picture: bump,
        },
      ],
    },
  ],
  tips: ['Two acorns and a short way home beat three and a long one.', 'Dashing also gets you away.'],
});
