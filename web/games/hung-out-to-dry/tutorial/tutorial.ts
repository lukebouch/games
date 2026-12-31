// How to play: the words. The pictures are drawn with the island, planes and laundry of the game.
import * as rules from '../rules.ts';
import { kept } from '../flying/steer.ts';
import * as pictures from './pictures.ts';
import { plural } from '../../../kit/format.ts';
import { forDevice } from '../../../kit/input/device.ts';
import type { Tutorial } from '../../../shared/client/tutorial.ts';

type Controls = Tutorial['controls'];
type Steps = Tutorial['chapters'][number]['steps'];
const by = <T>(keys: T, pad: T, touch: T) => forDevice({ keys, pad, touch });

function steering() {
  const { pull, invert } = kept.get();
  return by(
    '[W] [A] [S] [D] or the arrow keys. ' +
      (pull ? '[S] goes up and [W] goes down.' : '[W] goes up and [S] goes down.'),
    'The left stick. ' +
      (invert ? 'Pull it down to climb and push it up to dive.' : 'Push it up to climb and pull it down to dive.'),
    'Drag on the left. ' + (invert ? 'Drag down to climb and up to dive.' : 'Drag up to climb and down to dive.'),
  );
}
const controls = (racing = false): Controls => [
  ['Steer', steering()],
  ['Boost', by('Hold [Shift]', 'Hold [A] or [RT]', 'Hold [Boost]')],
  [racing ? 'Retry from the last gate' : 'Fire a clothespin', by('[Space]', '[X]', racing ? '[Retry]' : '[Fire]')],
  ['Barrel roll', by('[Q] or [E]', '[LB], [RB] or [B]', '[Roll]')],
];
const moreControls = (racing = false): Controls => [
  ...by<Controls>(
    [
      [
        'Look around',
        'Hold right-click and move the mouse. The game holds the mouse while you fly. [Esc] lets it go, and a click ' +
          'takes it again.',
      ],
      [
        'Steer with the mouse',
        '[T] turns it on and off. Move the crosshair to steer' + (racing ? '.' : ', and click to fire.'),
      ],
    ],
    [],
    [],
  ),
  ['Swap up and down', by('[I], or in Settings', 'The [Menu] button, or in Settings', 'In Settings')],
];
/** `whose` line it is that you cut. */
const basics = (whose: string): Steps => [
  {
    title: 'Fill your line',
    text: 'Fly along a washing line to take what hangs on it. It joins the clothesline behind your plane.',
    picture: pictures.fill,
  },
  {
    title: 'Deliver',
    text: 'Fly through the **hoop** to deliver everything on your line. Each piece counts as one.',
    picture: pictures.deliver,
  },
  {
    title: 'Cut with your wing',
    text: `Fly your wing through ${whose} line. Everything **behind** the cut falls off, so cut close to their plane.`,
    picture: pictures.cut,
  },
  {
    title: 'Catch it',
    text: 'Anyone can catch falling laundry by flying into it. Be quick. Soon after it lands, it is gone.',
    picture: pictures.grab,
  },
];
const inTheAir = (whose: string): Steps => [
  {
    title: 'Fire a clothespin',
    text:
      `It cuts ${whose} line from further away. ` +
      `You have ${rules.PINS}, and a new one comes every ${rules.REPIN} seconds.`,
    picture: pictures.shoot,
  },
  {
    title: 'Barrel roll',
    text: 'Clothespins miss you while you roll. You also slide a little to the side.',
    picture: pictures.roll,
  },
  {
    title: 'Don’t crash',
    text:
      'If you hit a mountain, a house or the bridge, you drop your whole line. ' +
      `You come back after ${rules.OUT} seconds, and nobody can cut your line for the next ${rules.SHIELD}. ` +
      'You can skim the sea, and slide over gentle hills.',
    picture: pictures.crash,
  },
  {
    title: 'Heavier and slower',
    text:
      'Each piece makes you a little slower, and your turns a little wider. ' + `You can carry up to ${rules.FULL}.`,
    picture: pictures.heavy,
  },
  {
    title: 'The hoop moves',
    text:
      `It moves every ${rules.STAY} seconds. ` +
      `For the last ${rules.WARN}, a ring runs down and you can see where it goes next.`,
    picture: pictures.moving,
  },
];
const TEAMS: Steps[number] = {
  title: 'Red and Blue',
  text:
    'Planes are painted in their team’s color. You can’t cut your own team’s lines. ' +
    'Everything your team delivers counts together. ' +
    'If the teams would be uneven, a robot joins the smaller one.',
  picture: pictures.sides,
};
const TIPS = [
  'Your line always hangs to your right. Turn left to keep it away from someone on that side.',
  'A short trip to the hoop with a few pieces is safer than a long one with many.',
  'A washing line fills up again after a while.',
  `After a cut, a line can’t be cut again for ${rules.CUT_REST} seconds.`,
  'Diving makes you faster. Climbing makes you slower.',
];
export const tutorial = ({ mode, minutes, robots }: rules.Settings): Tutorial => {
  if (mode === rules.RALLY)
    return {
      goal: `Fly through the most gates in ${plural(minutes, 'minute')}. If you tie, the pilot who reached the last gate first wins.`,
      controls: controls(true),
      chapters: [
        {
          title: 'Fjord Rally',
          steps: [
            {
              title: 'Follow the gold marker',
              text: 'Fly through the middle of the hoop. The pale outline shows the next gate. Each gate tells you how far ahead of or behind your best lap on this device you are. Laps flown with robot help don’t count toward that best. A pale blue plane replays your record. Turn it off in Settings.',
              picture: pictures.gate,
            },
            {
              title: 'Missed a gate?',
              text: `Turn back or press **Retry**. After a crash or a retry you return to your last gate in ${rules.OUT} seconds. The clock keeps running.`,
              picture: pictures.crash,
            },
          ],
        },
      ],
      tips: [
        'Eleven gates make a lap. Keep flying to beat your best time.',
        'Save boost for the straights. You can fly straight through other planes.',
      ],
      more: { about: 'More controls', controls: moreControls(true), chapters: [], tips: [] },
    };
  const teams = mode === 1;
  const whose = teams ? 'a rival’s' : 'someone’s';
  return {
    goal:
      'Your plane trails a clothesline. Fill it with laundry and fly it through the hoop. ' +
      `${teams ? 'The team' : 'The player'} who delivers the most in ${plural(minutes, 'minute')} wins.`,
    controls: controls(),
    chapters: [{ title: 'The basics', steps: basics(whose) }],
    tips: [],
    more: {
      about: `Clothespins, barrel rolls, crashing${teams ? ', teams' : ''} and tips`,
      controls: moreControls(),
      chapters: [{ title: 'In the air', steps: teams ? [...inTheAir(whose), TEAMS] : inTheAir(whose) }],
      tips: robots ? [...TIPS, 'Robots give up their planes to people who join.'] : TIPS,
    },
  };
};
