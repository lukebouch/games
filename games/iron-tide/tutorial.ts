import type { Tutorial } from '../../shared/client/tutorial.ts';
import { RESPAWN, type Settings } from './rules.ts';
import { plural } from '../../kit/format.ts';

export const tutorial = (s: Settings): Tutorial => ({
  goal: `Sink the most ships in ${plural(s.minutes, 'minute')}.`,
  controls: [
    ['Keyboard', '[A] [D] steer, [W] accelerates, [S] brakes and reverses. Point the mouse to aim; click or hold [Space] to fire. Hold the right button and move the mouse, or use [←] [→], to turn the view round the ship, [↓] puts it back.'],
    ['Controller', 'Steer and change speed with the left stick and aim with the right. Hold [RT] or [A] to fire. The D-pad turns the view.'],
    ['Touch', 'Drag on the left to steer and change speed. Drag on the right to aim and let go to fire, or hold Fire for repeated volleys.'],
  ],
  chapters: [
    {
      title: 'At sea',
      steps: [
        {
          title: 'Train your guns',
          text: 'Put the sight on a rival, a little ahead of where it is going, so the shells meet it. The sight turns gold when it is on target. The guns take a moment to turn, can\'t fire straight astern, and islands block shots.',
          picture: {
            view: [0, 0, 16],
            loop: 2,
            still: 1,
            draw({ g }, t) {
              g.fillStyle = '#185069';
              g.fillRect(0, 0, 16, 9);
              for (const [x, y] of [
                [8, 7],
                [8, 2],
              ]) {
                g.fillStyle = y === 7 ? '#92efdc' : '#ffb668';
                g.beginPath();
                g.moveTo(x, y - 1.45);
                g.lineTo(x + 0.6, y);
                g.lineTo(x + 0.44, y + 1);
                g.lineTo(x - 0.44, y + 1);
                g.lineTo(x - 0.6, y);
                g.fill();
                g.fillStyle = '#374758';
                g.fillRect(x - 0.28, y - 0.48, 0.56, 0.96);
              }
              g.fillStyle = '#fff';
              g.fillRect(7.9, 5.5 - t * 1.5, 0.2, 0.45);
            },
          },
        },
      ],
    },
  ],
  tips: [`Four hits sink a ship. You return after ${RESPAWN} seconds.`, 'Firing ends your brief protection after respawning.'],
});
