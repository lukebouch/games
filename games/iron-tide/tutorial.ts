import type { Tutorial } from '../../shared/client/tutorial.ts';
import type { Settings } from './rules.ts';
import { plural } from '../../kit/format.ts';

export const tutorial = (s: Settings): Tutorial => ({
  goal: `Sink the most ships in ${plural(s.minutes, 'minute')}.`,
  controls: [
    ['Keyboard', '[A] [D] steer, [W] accelerates, [S] brakes and reverses. Hold [Space] or click to fire.'],
    ['Controller', 'Steer and change speed with the left stick. Hold [RT] or [A] to fire.'],
    ['Touch', 'Drag on the left to steer and change speed. Hold Fire for repeated volleys.'],
  ],
  chapters: [
    {
      title: 'At sea',
      steps: [
        {
          title: 'Line up a rival',
          text: 'Bring a red contact ahead until its marker turns gold. Your crew aims at the marked ship. Islands block shots.',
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
  tips: ['Four hits sink a ship. You return after four seconds.', 'Firing ends your brief protection after respawning.'],
});
