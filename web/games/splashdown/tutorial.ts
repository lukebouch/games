import { forDevice } from '../../kit/input/device.ts';
import type { Lessons, Step, Tutorial } from '../../shared/client/tutorial.ts';
import * as G from './fight/numbers.ts';
import { SLOTS, gunWith, inAll } from './gear.ts';
import { SOLO, TOGETHER, infects, type Settings } from './rules.ts';
import { TOWEL, lastsFor } from './rescue/rules.ts';
import { DRIPS } from './soak/rules.ts';
import { about } from './tutorial/bay.ts';
import { loot, rare } from './tutorial/finds.ts';
import { SIDE, SOLE } from './tutorial/last.ts';
import { ring } from './tutorial/ring.ts';
import { jump, steer } from './tutorial/sky.ts';
import { wave } from './tutorial/wave.ts';

const by = <T>(keys: T, pad: T, touch: T) => forDevice({ keys, pad, touch });
/** One paragraph, however many lines it takes here. */
const lines = (...of: string[]) => of.join(' ');

/** Whether whoever is soaked through can be dried off again. */
const helps = (s: Settings) => s.party !== SOLO && !infects(s);
/** How anyone goes out. */
const SOAKS = lines(
  'You have **one life**. Every hit **soaks** you more, and soaked through, you are out. Keep clear for',
  `**${DRIPS / 60} seconds** and you start to dry.`,
);
/** The same on sides, where friends can still help. */
const downed = () =>
  lines(
    'Every hit **soaks** you more. Soaked through, you go **down** and can only crawl, until a friend beside you',
    `${by('holds [E]', 'holds [RB]', 'holds [Dry off]')} for **${TOWEL / 60} seconds** to dry you off. You are out if`,
    `nobody comes within **${lastsFor(1) / 60} seconds**, less each time, or if you are soaked again. Keep clear for`,
    `**${DRIPS / 60} seconds** and you start to dry.`,
  );
const INFECTS = lines(
  'Every hit **soaks** whoever it lands on more. Soak someone through and they **get up again on your side**, and',
  `whoever soaks you has you on theirs. Keep clear for **${DRIPS / 60} seconds** and you start to dry. The ring and the`,
  'sea still put you out for good.',
);
function sidesWin(s: Settings) {
  const wins = infects(s)
    ? 'The side that has everyone wins, or the bigger one when time runs out.'
    : 'Your side wins if anyone on it is still in at the end.';
  if (s.party === SOLO) return `Everyone starts **alone**. ${wins}`;
  if (s.party !== TOGETHER || !s.fill) return wins;
  return `${wins} With more than **${G.MOST / 2} people**, friends are split into two sides.`;
}

const controls = () =>
  by<Lessons['controls']>(
    [
      ['Move', '[W] [A] [S] [D] or arrows'],
      ['Look', 'Move the mouse'],
      ['Fire', 'Click'],
      ['Jump', '[Space]'],
      ['Take in hand', `[1] to [${SLOTS}], or the wheel`],
    ],
    [
      ['Move', 'Left stick'],
      ['Look', 'Right stick'],
      ['Fire', '[RT]'],
      ['Jump', '[A]'],
      ['Take in hand', '[LB]'],
    ],
    [
      ['Move', 'Drag on the left'],
      ['Look', 'Drag on the right'],
      ['Fire', 'A crosshair button, on either side'],
      ['Jump', '[Jump]'],
      ['Take in hand', 'Tap one at the bottom'],
    ],
  );
/** What else there is to press, and to know. */
const more = (s: Settings): Tutorial['more'] => ({
  about: 'Other controls and tips',
  chapters: [],
  controls: [
    ['Drop, or swap', by('[Q]', '[Right]', 'Hold one at the bottom')],
    ['Ride, open or use', by('[G]', '[Left]', '[Take]')],
    ...(helps(s) ? [['Dry off a friend', by('Hold [E]', 'Hold [RB]', 'Hold [Dry off]')] as [string, string]] : []),
    ['Crouch', by('[C] or [Shift]', '[B]', '[Crouch]')],
    ['Reload', by('[R]', '[X]', 'The button with a circling arrow')],
    ['Zoom', by('Right-click, or [F]', '[LT]', '[Zoom]')],
    [
      'Throw a water balloon',
      by('Its number, then click', '[LB] until it is out, then [RT]', 'Tap it at the bottom, then [Throw]'),
    ],
  ],
  tips: [
    ...(helps(s)
      ? ['Friends who are down show on your map, and have a bar over them for how long they have left.']
      : []),
    'Your map names what some places are known for: jump there to be sure of finding it.',
    'A red and gold chest needs a golden key, and has the best of what there is.',
    'Under water you can hold your breath for a while. A scuba tank lets you stay down.',
    'Jump early to pick your spot, and dive with your nose down to be first to the guns.',
    'A dive builds speed. Nose up out of it to turn that into height.',
    'Each kind of find has its own colour, and anything golden is worth a detour.',
    'Another of a gun you carry is more water for it.',
    'Every gun is as quick to run with, but the more you carry, the slower you go, by a little.',
    'Whoever goes out leaves what they had, and the water in it, where they fell.',
    `In climbing boots, ${by('hold [Space]', 'hold [A]', 'hold [Jump]')} and push at a wall or a cliff to go up it.`,
    `Once you are out, ${by('[A] and [D], or a click,', '[Left] and [Right]', 'the arrows at the bottom')} change who you watch.`,
    `Out early? ${by('Press [Space]', 'Press [A]', 'Tap [Gull fry hunt]')} to fly. Collect three helpings of fries together to fill a basket.`,
  ],
});

function lastStep(s: Settings): Step {
  if (s.party === SOLO && !infects(s))
    return { title: 'Be the last one in', text: `${SOAKS} The last one still in wins.`, picture: SOLE };
  if (infects(s)) return { title: 'Win them all over', text: `${INFECTS} ${sidesWin(s)}`, picture: SIDE };
  return { title: 'Be the last side in', text: `${downed()} ${sidesWin(s)}`, picture: SIDE };
}

export function tutorial(s: Settings): Tutorial {
  const last = `be the last ${s.party === SOLO ? 'one' : 'side'} still in`;
  const goal = infects(s) ? 'soak everyone over to your side' : last;
  const take = by('press [G]', 'press [Left]', 'tap [Take]');
  const pistol = gunWith(G.PISTOL);
  const steps: Step[] = [
    {
      title: 'Jump when you like',
      text: lines(
        'Walk about in the plane until its **ramp comes down** over the island. Then **run off the back** wherever you',
        'like: your **parachute** opens at once.',
      ),
      picture: jump,
    },
    {
      title: 'Fly your parachute',
      text: lines(
        by('[A] and [D] bank', 'Left and right on the left stick bank', 'Dragging left and right on the left banks'),
        `you into a turn. ${by('[W]', 'Up', 'Up')} tips your **nose down**, to drop fast and gain speed.`,
        `${by('[S]', 'Down', 'Down')} tips your **nose up**: you climb on the speed you have, and slow as you do. Do it`,
        'just above the ground to land softly.',
      ),
      picture: steer,
    },
    {
      title: 'Find guns and water',
      text: lines(
        `You land with a Squirter and **${inAll(pistol) / pistol.hopper} tanks** of water. Walk over things to pick them`,
        `up. Guns and whatever there is to throw or set down go in your **${SLOTS} slots**, guns first.`,
        by(`Press [1] to [${SLOTS}], or roll the wheel,`, 'Press [LB]', 'Tap one at the bottom'),
        `to take one in hand. ${by('[Q]', '[Right]', 'Holding one')} drops what is in hand, or with all of them full, swaps`,
        'it for what lies there. **Stand in any water** to fill your guns, or find a **water jug**, which does it anywhere.',
      ),
      picture: loot,
    },
    {
      title: 'Look for rare finds',
      text: lines(
        '**Golden guns** hold twice as much and reload twice as fast. A **raincoat** takes the first of a soaking for',
        'you, **climbing boots** take you up walls and cliffs, **spring boots** jump over walls, a **radar** shows who is near',
        'on your map, and a **sentry** guards wherever you set it down. **Supply drops** always bring a golden gun:',
        'follow the orange smoke, but so will everyone else.',
      ),
      picture: rare,
    },
    {
      title: 'Ride something',
      text: lines(
        `**Boats, buggies, carts, balloons and a submarine** stand about for anyone: ${take} beside one to get in, and`,
        'again to get out. **Zip lines**, cable cars and circus cannons go between the hills and over the water. There is',
        'plenty to find on the way: **treasure chests**, sunken ruins, wild animals and, somewhere on the map, one **flying carpet**.',
      ),
      picture: about,
    },
    {
      title: 'Stay inside the ring',
      text: lines(
        'A pink wall closes in across the island. It closes a stage at a time and holds still between, and your map shows',
        `**the next circle** as a dashed line. Outside the wall for **${G.RING_OUT / 60} seconds**, you are out.`,
      ),
      picture: ring,
    },
    {
      title: 'Mind the great wave',
      text: lines(
        'Once in most matches a **great wave** comes in from the sea. Ranger Radio says which shore it is headed for, and',
        'you can see it from far off. Get **off the beach and up somewhere high**, or it carries you away. As the sea',
        'draws back before it, there is **treasure on the bare sand**.',
      ),
      picture: wave,
    },
    lastStep(s),
  ];
  return {
    goal: `Fly over the island, parachute in, gear up, and ${goal}.`,
    controls: controls(),
    chapters: [{ title: 'The basics', steps }],
    tips: [],
    more: more(s),
  };
}
