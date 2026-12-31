import { felt, guide, sew, tag } from './board.ts';
import { button, flick, points, step, trace } from './physics.ts';
import type { Settings } from './rules.ts';
import { film, ramp, type Picture, type Tutorial } from '../../shared/client/tutorial.ts';

const view: Picture['view'] = [-45, -25.31, 90];
const start = { ...button(2), color: 0 };
const aim: Picture = {
  view,
  loop: 3.5,
  still: 1.6,
  draw({ g, mouse }, t) {
    felt(g);
    const f = ramp(t, 0.4, 1.9);
    const path = trace(start, { angle: 0, power: 0.24 + 0.34 * f }, []);
    guide(g, path, t >= 2.25);
    sew(g, start, true);
    tag(g, t >= 2.25 ? 'Locked in' : 'You', -35, -8, true);
    mouse(-32 + f * 22, 9, t > 0.4 && t < 2.25);
  },
};

const run = film(3.5, () => {
  const red = { ...start };
  const blue = { ...button(0), color: 1, x: 1, y: -0.8 };
  const buttons = [red, blue];
  flick(red, { angle: 0, power: 0.69 });
  return t => {
    if (t > 0.5) step(buttons, []);
    return buttons.map(b => ({ ...b }));
  };
});
const bonk: Picture = {
  view,
  loop: 3.5,
  still: 2.5,
  draw({ g }, t) {
    felt(g);
    const [red, blue] = run(t);
    sew(g, blue);
    sew(g, red, true);
    if (t > 2.2) {
      for (const b of [red, blue]) tag(g, '+' + points(b), b.x, b.y - 7, b === red);
    }
  },
};

export const tutorial = (settings: Settings): Tutorial => ({
  goal: 'Score the most points in ' + settings.rounds + ' rounds. You get one flick per round.',
  controls: [
    ['Mouse or touch', 'Drag anywhere toward your target. Release to lock in.'],
    ['Keyboard', '[←] [→] turn, [↑] [↓] change power, [Space] locks in'],
    ['Controller', 'Left stick or D-pad to turn and set power, [A] to lock in'],
  ],
  chapters: [
    {
      title: 'At the table',
      steps: [
        {
          title: 'Line up a flick',
          text:
            'Drag farther to hit harder. Only you see the dotted line. Change your shot until everyone locks in or **' +
            settings.seconds +
            ' seconds** pass.',
          picture: aim,
        },
        {
          title: 'Bonk them out',
          text: 'Everyone goes at once. Once the buttons stop, the **center of your button** decides your score. Aim for **5**, settle for 3 or 1, or knock a rival off the target.',
          picture: bonk,
        },
      ],
    },
  ],
  tips: [
    'The line includes bounces but can’t predict other players. Bank off the edge for a late hit.',
    'If time runs out before you choose, your button stays put unless somebody hits it.',
  ],
});
