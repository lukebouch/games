import * as pictures from './pictures.ts';
import {
  CAMERA_TIME,
  COOP,
  PRACTICE,
  GRAB_STATUE,
  GRAB_THIEF,
  GUARD_SPEED,
  guardSpeed,
  JAM,
  LEDGER_DELAY,
  LIGHTS,
  LIGHTS_COOL,
  RESCUE_TIME,
  STEAL_TIME,
  STUN,
  alarmDelay,
  type Settings,
} from './rules.ts';
import type { Step, Tutorial } from '../../shared/client/tutorial.ts';

export const tutorial = (s: Settings): Tutorial => ({
  goal:
    (s.guard === PRACTICE
      ? 'Practice with the flashlight. Play alone as the guard against three robot raccoons, or take turns guarding with friends. '
      : s.guard === COOP
        ? 'You’re all raccoons. A robot badger guards the museum. '
        : 'One badger guards a dark museum with a flashlight. Everyone else is a raccoon. ') +
    '**The raccoons win if they carry enough treasure out. The guard wins by locking up every raccoon at the ' +
    `same time, or by lasting ${s.time / 60} minutes until dawn.**`,
  controls: controls(s),
  chapters: [
    { title: 'Two sides', steps: twoSides(s) },
    { title: 'Being a raccoon', steps: raccoon(s) },
    { title: 'Being the guard', steps: guard(s) },
  ],
  tips: [
    'Raccoons: work at opposite ends of the museum. One flashlight can’t be in two places at once.',
    'Raccoons: before you start to steal, choose the plinth you will pose on.',
    'Guard: the cell is the best place to catch raccoons who come to rescue others. But the raccoons who ' +
      'are stealing are never there.',
    'Guard: every raccoon has to be locked up **at the same time**. Protect the cell once it starts to fill up.',
    'Raccoons can see each other’s names on statues and decoys. The guard never sees these names.',
  ],
});

const REPLAY = 'If the guard walks right past, watch for yourself in the replay after the match.';

function controls(s: Settings): Tutorial['controls'] {
  const rows: Tutorial['controls'] = [
    ['Move', '[W] [A] [S] [D] or arrows.'],
    ['Raccoon: steal or rescue', 'Stand still and hold [Space].'],
    ['Raccoon: pose, hop down', `Press [E] next to an empty plinth. Press [E] again to hop down. ${REPLAY}`],
  ];
  if (s.decoys)
    rows.push(['Raccoon: leave a decoy', 'Press [Q] while posing, or hold [Q] beside a case to swap in a fake.']);
  rows.push(['Guard: aim and grab', 'Aim with the mouse. Click or press [Space] to grab.']);
  if (s.lights)
    rows.push([
      'Guard: room lights and cameras',
      'Press [E] or right click for lights. Press [Q] at the CCTV post to scan all galleries.',
    ]);
  rows.push(
    [
      'Controller',
      `The left stick moves you. [A] steals, rescues or grabs. [X] poses${s.lights ? ' or turns on the lights' : ''}.` +
        `${s.decoys ? ' [Y] leaves a decoy or swaps a fake.' : ''} ` +
        `The guard aims with the right stick.${s.lights ? ' [Y] at the post checks CCTV.' : ''}`,
    ],
    [
      'Touch',
      'Your left thumb moves you. The buttons on the right do everything else. The guard aims with a stick ' +
        'above the buttons.',
    ],
  );
  return rows;
}

function chaseTip(s: Settings) {
  const speed = guardSpeed(s);
  if (speed < GUARD_SPEED) return 'You can outrun the slow night manager even with loot.';
  if (speed > GUARD_SPEED) return 'The fast night manager gains on you quickly. Turn a corner and pose as a statue.';
  return 'The night manager runs a little faster than you. Hide before the flashlight catches you.';
}

const twoSides = (s: Settings): Step[] => [
  {
    title: 'Who’s who',
    text:
      s.guard === PRACTICE
        ? 'You guard alone against three robot raccoons. With friends, take turns guarding. Robots fill in until three raccoons are playing.'
        : s.guard === COOP
          ? 'You all play on the same side. Every treasure counts toward one goal. ' + chaseTip(s)
          : s.guard
            ? 'A random player is the guard in each match. Everyone else is a raccoon.'
            : 'Players take turns being the guard, one match at a time, so everyone gets a turn. If you play alone, ' +
              'a robot is the guard.',
    picture: pictures.sides,
  },
  {
    title: 'How much to steal',
    text:
      'The number of treasures you need depends on how many raccoons there are. It is never every treasure ' +
      'in the museum. You can skip the ones that are hard to get.',
    picture: pictures.haul(s),
  },
];

function raccoon(s: Settings): Step[] {
  const leaveDecoy: Step = {
    title: 'Leave a decoy',
    text:
      'While you pose, press [Q] instead of [E]. You hop down and leave a fake statue behind. You have ' +
      `${s.decoys} of these. You can also spend one by holding [Q] at a case. The fake looks real to the guard and ` +
      'keeps the alarm quiet. If the guard grabs one, the guard is stunned, the same as for grabbing real art.',
    picture: pictures.decoy,
  };
  const jailbreaks = s.rescue
    ? `Another raccoon can hold [Space] outside the gate for ${RESCUE_TIME} seconds. That frees ` +
      '**everyone** inside. If you are the only raccoon, you are let out for free one time.'
    : 'Jailbreaks are turned off, so you stay in the cell for the rest of the night.';
  return [
    {
      title: 'Steal',
      text:
        `Stand next to a display case and hold [Space] for ${STEAL_TIME} seconds without moving. You can ` +
        'always see the whole museum. You can also always see the guard and the guard’s beam of light.',
      picture: pictures.steal,
    },
    {
      title: 'Carry it out',
      text:
        'You can carry one treasure at a time. You are slower while you carry it. You are even slower if you ' +
        `are the only raccoon. Take it to any green exit. **That exit then jams for ${JAM} seconds**, so you ` +
        'can’t use the same exit again right away.',
      picture: pictures.carry,
    },
    {
      title: 'Two sets of paws',
      text:
        'The Trashosaurus is worth two if you get it out together. Stay within a step and a half of the carrier ' +
        'with empty paws to hold up the tail. After three squares without help the bones fall off. The skull still ' +
        'counts for one, even playing alone.',
      picture: pictures.fossil,
    },
    {
      title: 'Pose as a statue',
      text:
        'When the light comes toward you, press [E] next to an empty plinth. A plinth is the block that a ' +
        'statue stands on. You turn to marble and look just like a real statue. You can pose while you carry ' +
        `treasure. Press [E] again to hop down. ${REPLAY}`,
      picture: pictures.pose,
    },
    ...(s.decoys ? [leaveDecoy] : []),
    {
      title: 'Getting caught',
      text:
        'If you are caught, you go to the cell. The treasure you were carrying goes back in its case. ' +
        `${jailbreaks}`,
      picture: s.rescue ? pictures.rescue : pictures.grab,
    },
  ];
}

function guard(s: Settings): Step[] {
  const roomLights: Step = {
    title: 'Room lights',
    text:
      `Press [E] or right click to light up the whole room you are in for ${LIGHTS} seconds. You can do ` +
      `this once every ${LIGHTS_COOL} seconds. Twice a night, press [Q] at the CCTV post to see all galleries for ` +
      `${CAMERA_TIME} seconds. Statues still look like statues.`,
    picture: pictures.lights,
  };
  return [
    {
      title: 'You see only what’s lit',
      text:
        'Aim the flashlight with the mouse. Your flashlight reveals raccoons in the beam and in the small glow ' +
        'around you. The museum’s walls block the light.',
      picture: pictures.beam(s.beam),
    },
    {
      title: 'Grab',
      text:
        'Click or press [Space] when a raccoon is right in front of you. You are only a little faster than ' +
        `the raccoons, so try to get in front of them and block their way. You can reach ${GRAB_THIEF} ` +
        `squares to grab a raccoon. You can reach ${GRAB_STATUE} squares to grab something on a plinth.`,
      picture: pictures.grab,
    },
    {
      title: 'Which statue is breathing?',
      text:
        'Real statues never move or change. Remember which plinths were empty. Remember which way each statue ' +
        'was facing. A new statue could be a raccoon or a decoy.',
      picture: pictures.lookout,
    },
    {
      title: 'Don’t grab real art',
      text:
        `If you grab a real statue${s.decoys ? ' or a decoy' : ''}, you are stunned for ${STUN} seconds and ` +
        'your light goes out. Everyone hears it happen.',
      picture: pictures.fooled,
    },
    ...(s.lights ? [roomLights] : []),
    {
      title: 'Alarms come late',
      text:
        'A regular theft makes the room flash. A swap leaves a fake and skips the alarm. ' +
        `But the flash comes ${alarmDelay(2)} seconds after the ` +
        `theft. It comes ${alarmDelay(1)} after if there is only one raccoon. Think about which exit the ` +
        `raccoon will go to. Your count of the treasure carried out is also ${LEDGER_DELAY} seconds late.`,
      picture: pictures.alarm,
    },
  ];
}
