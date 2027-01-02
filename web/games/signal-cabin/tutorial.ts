import type { Picture, Tutorial } from '../../shared/client/tutorial.ts';
import { rail } from './island.ts';
import { GOLD, INK, letters, oval } from './paint.ts';
import { badge, highlight, lever, station } from './rolling.ts';
import type { Settings } from './rules.ts';
import { along, approaching } from './tracks.ts';

/** A train for platform two needs A and B. */
const example = (second: boolean): Picture => ({
  view: [485, 0, 550],
  loop: 5,
  still: 3.9,
  draw({ g }, time) {
    g.fillStyle = '#b9d870';
    g.fillRect(485, 0, 550, 310);
    const first = time > 0.8,
      fork = second && time > 2.35;
    for (const n of [0, 1, 2, 8, 9]) {
      rail(g, approaching(n), '#846744', 19);
      rail(g, approaching(n), '#ffe5a4', 10);
    }
    station(g, 0, false);
    station(g, 1, false);
    highlight(g, 0, first && time < 1.8);
    highlight(g, 1, fork);
    lever(g, 0, false, !second, false, '');
    lever(g, 1, false, second, false, '');
    const f = Math.min(1, time / 5) * 3;
    const line = approaching(f < 1 ? 0 : f < 2 || !second ? 1 : 9);
    const p = along(line, line.length * Math.min(1, f - (f < 1 ? 0 : f < 2 || !second ? 1 : 2)));
    g.save();
    g.translate(p.x, p.y);
    badge(g, 1, 31);
    g.restore();
    oval(g, 647, 45, 112, 28, INK);
    letters(g, second ? 'B → 2' : 'A → B', 647, 45, 33, GOLD);
  },
});

export const tutorial = (s: Settings): Tutorial => ({
  goal: `Run the railway together. Deliver at least ${Math.ceil(s.trains * 0.75)} of ${s.trains} trains to their numbered platforms.`,
  controls: [
    ['Turn a switch', 'Tap a gold letter or press its key. The arrow shows where the next train will go.'],
    ['Use a controller', 'Choose with the stick or [LB] and [RB]. Press [A] to turn the switch.'],
    ['Use keys', 'The arrow keys select a switch. Press [Space] to turn it.'],
  ],
  chapters: [
    {
      title: 'A train for platform 2',
      steps: [
        {
          title: 'Take an exit',
          text: 'Trains go clockwise from the red roof. Turn **A** toward **B** to leave the loop. Each exit resets as soon as a train passes it.',
          picture: example(false),
        },
        {
          title: 'Pick a platform',
          text: 'Set **B** toward platform **2** before the train reaches the fork. Forks stay put. The number on the engine tells you which platform to use.',
          picture: example(true),
        },
      ],
    },
  ],
  tips: [
    'Your switches are gold. Call out the letter when you need a teammate to turn one.',
    'An exit takes the very next train. Let earlier trains pass before you turn it.',
    'A train has one lap. If it runs past the last exit, it leaves through the tunnel.',
    'For a quieter shift, try Sunday departures with one or two robot helpers.',
  ],
});
