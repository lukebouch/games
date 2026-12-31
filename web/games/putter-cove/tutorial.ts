// Each lesson plays a real putt on one of the holes.
import type { Picture, Tutorial } from '../../shared/client/tutorial.ts';
import { ball, flag, green } from './green.ts';
import { courseOf, COURSES, numberAt } from './courses.ts';
import { aimAt, ballAt, putt, move } from './roll.ts';
import { CREAM, disc } from './brush.ts';
import type { Settings } from './rules.ts';

function shot(s: Settings, n: number): Picture {
  const course = n === 0 ? courseOf(s) : (COURSES[s.course] ?? COURSES[0]);
  const hole = course.holes[n];
  const b = ballAt(hole.tee);
  putt(b, aimAt(b, hole.pipes?.[0] ?? hole.cup));
  const roll = [{ ...b }];
  for (let i = 0; i < 170; i++) {
    move(hole, b);
    roll.push({ ...b });
  }
  return {
    view: [0, 0, 960],
    loop: 4.2,
    still: 1.45,
    draw({ g }, t) {
      g.fillStyle = course.night ? '#293061' : '#0999a9';
      g.fillRect(0, 0, 960, 540);
      green(g, hole, false, course.night);
      flag(g, hole, false, numberAt(course, n), t);
      const end = Math.min(roll.length - 1, Math.max(0, Math.floor((t - 0.72) * 60)));
      for (let i = 0; i < end; i += 5) disc(g, roll[i].x, roll[i].y, 4, CREAM);
      const p = roll[end];
      if (!p.in) ball(g, p.x, p.y, '#ef5341', true);
    },
  };
}

export const tutorial = (s: Settings): Tutorial => ({
  goal:
    s.holes === 1
      ? `Play ${courseOf(s).holes[0].name} at ${courseOf(s).name} in the fewest strokes. You have ${s.seconds} seconds. Choose Rematch to try the same green again.`
      : `Play ${s.holes} holes at ${courseOf(s).name}, starting at ${courseOf(s).holes[0].name}. Take the fewest strokes to win. You have ${s.seconds} seconds per hole.`,
  controls: [
    [
      'Putt',
      'Tap or click where you want the ball to stop on flat grass. For a bank shot, drag back anywhere and let go.',
    ],
    ['Scorecard', 'Tap the hole name, press [C] or use [X] on a controller. The clock keeps going.'],
    ['Keys', '[←] and [→] turn. [↑] and [↓] set power. [Shift] adjusts finely. [F] faces the flag. [Space] putts.'],
    [
      'Controller',
      'Turn with the stick or D-pad and push up or down for power. Hold [LB] to fine-tune. [Y] faces the flag. [A] putts.',
    ],
  ],
  chapters: [
    {
      title: 'Read the green',
      steps: [
        {
          title: 'Follow your ball',
          text: 'Look for the **gold arrow**. Everyone plays at once. Balls pass through one another, so putt as soon as yours stops.',
          picture: shot(s, 0),
        },
        {
          title: 'Bank it',
          text: 'The red and white buoys bounce the ball back. Aim for a gap, or try the wooden rail. Sand slows a ball faster than grass.',
          picture: shot(s, courseOf(s).night ? 2 : 1),
        },
        {
          title: 'Take a shortcut',
          text: 'Go in one **blue tunnel** and roll out of the other in the same direction. The dotted line is just for you.',
          picture: shot(s, 3),
        },
      ],
    },
  ],
  tips: [
    'A ball going too fast can roll straight over the cup.',
    'Drag back to where you started before letting go to cancel a putt.',
    'Six shots per hole. Leaving a hole unfinished costs seven strokes. A ball in motion gets to finish after time runs out.',
  ],
});
