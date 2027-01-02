import * as pictures from './pictures.ts';
import { MAX_PLAYERS, SHIELD, SHOT_BOUNCES, SHOT_RELOAD, inEffect, robotsFor, type Settings } from './rules.ts';
import type { Step, Tutorial } from '../../shared/client/tutorial.ts';

/** Only what is so with these settings: without bombs, nothing is said of them. */
export function tutorial(all: Settings): Tutorial {
  const s = inEffect(all);
  return {
    goal: s.teams
      ? '**Keep Team Sun or Team Moon standing.** Look for your symbol beside each name. ' +
        'Players split evenly, then robots fill out each side. An odd tank goes to one side at random.'
      : s.boxes
        ? 'You start in a small space with bricks all around you. **Blow up the bricks to get out. Blow up the ' +
          'other tanks. Be the last tank left.**'
        : '**Blow up the other tanks. Be the last tank left.**',
    controls: controls(s),
    chapters: [
      { title: 'Bombs', steps: s.bombs ? bombs(s) : [] },
      { title: 'Shooting', steps: s.turrets ? [shooting(s)] : [] },
      { title: 'How it ends', steps: ending(s) },
      { title: 'Who you’re up against', steps: [opponents(s)] },
    ].filter(chapter => chapter.steps.length),
    tips: tips(s),
  };
}

function controls(s: Settings): Tutorial['controls'] {
  const pad = ['The left stick drives.'];
  const touch = ['Drag on the left to drive.'];
  if (s.bombs) {
    pad.push('[A] or [LT] drops a bomb.');
    touch.push('Tap the bomb to drop it.');
  }
  if (s.turrets) {
    pad.push('The right stick aims. [RT] shoots.');
    touch.push('Drag on the right to aim. Let go to shoot.');
  }
  const rows: Tutorial['controls'] = [['Drive', '[W] [A] [S] [D] or arrows']];
  if (s.bombs) rows.push(['Drop a bomb', '[Space]']);
  if (s.turrets) rows.push(['Shoot', 'Aim with the mouse. Then click or press [F].']);
  if (s.lobs) rows.push(['As a ghost', 'Hold [Space] to aim. Let go to throw.']);
  rows.push(['Controller', pad.join(' ')], ['Touch', touch.join(' ')]);
  return rows;
}

function bombs(s: Settings): Step[] {
  const squares = s.blast === 1 ? '1 square' : `${s.blast} squares`;
  const digging: Step = {
    title: 'Dig yourself out',
    text:
      'Press [Space] to drop a bomb. Then drive away so the blast can’t reach you. The bomb blows up after ' +
      `${s.fuse} seconds and breaks the bricks near it. Steel blocks never break.`,
    picture: pictures.dig(s),
  };
  return [
    ...(s.boxes ? [digging] : []),
    {
      title: 'Blasts turn corners',
      text:
        `A blast spreads ${squares} across open floor in every direction. It also goes around corners. Red ` +
        'stripes show every square that will burn. Hiding behind steel is not enough. You are only safe if ' +
        'the drive from the bomb to you is longer than the blast.',
      picture: pictures.pour(s),
    },
    {
      title: 'Bombs set off bombs',
      text:
        `You can have ${s.bombs === 1 ? '1 bomb' : `${s.bombs} bombs`} on the map at one time. If a blast ` +
        'reaches another bomb, that bomb blows up too. It does not matter who dropped it or how much time it ' +
        'had left.',
      picture: pictures.chain(s),
    },
    {
      title: 'Trap people',
      text:
        'Nobody can drive through a bomb. If you are on top of a bomb, you can still drive off it. Drop a ' +
        'bomb in a dead end, and any tank inside is stuck.',
      picture: pictures.trap(s),
    },
  ];
}

const shooting = (s: Settings): Step => ({
  title: 'Shots bounce',
  text:
    `A shot can bounce off walls up to ${SHOT_BOUNCES} times. It blows up any tank it touches. After you ` +
    `shoot, you wait ${SHOT_RELOAD} seconds before you can shoot again. Shots don’t break bricks.` +
    `${s.friendly ? ' Your own shot can bounce back and hit you.' : ''}`,
  picture: pictures.shoot(s),
});

function ending(s: Settings): Step[] {
  const steps: Step[] = [];
  if (s.lives > 1)
    steps.push({
      title: `${s.lives} lives each`,
      text:
        `If you lose a life, you come back in a safe place. A shield protects you for ${SHIELD} seconds. If ` +
        'you shoot, the shield goes away early.',
      picture: pictures.lives(s),
    });
  if (s.lobs)
    steps.push({
      title: 'Come back as a ghost',
      text:
        'When you’re out, you become a ghost. You ride around the outside edge of the map. Hold [Space] to ' +
        `choose how far to throw. Let go to throw a bomb. You can throw one every ${s.lobs} seconds. When ` +
        'only two tanks are left, ghosts throw half as often. Ghost bombs don’t break bricks.',
      picture: pictures.ghost(s),
    });
  const onTime =
    s.lives > 1
      ? 'If time runs out, the tank with the most lives wins. If lives are tied, the tank with the most kills wins.'
      : 'If time runs out and more than one tank is left, it’s a draw.';
  steps.push({
    title: 'Winning',
    text: s.teams
      ? 'Take out every tank on the other team. Losing both teams together is a draw. When the clock runs out, compare lives left, then enemy kills. Ghosts still score for their side.'
      : `The last tank left wins. If the last tanks blow up at the same time, it’s a draw. ${onTime}`,
    picture: pictures.win(s),
  });
  return steps;
}

function opponents(s: Settings): Step {
  const robots = robotsFor(s, 1);
  const picture = pictures.robots(s);
  if (!robots)
    return {
      title: 'Practice alone',
      text:
        'Robots are off. When you play alone, you have the map to yourself. The match ends when ' +
        `${s.lives > 1 ? 'you lose your last life' : 'you’re out'} or when time runs out.`,
      picture,
    };
  const skill = ['slow and clumsy', 'fairly good', 'very good'][s.skill];
  const withOthers =
    s.robots < 0
      ? 'When two or more people play, the robots don’t play.'
      : 'The robots also play when more people join, if there is room. A match starts with at most ' +
        `${MAX_PLAYERS} tanks.`;
  return {
    title: 'Robots',
    text:
      `When you play alone, you play against **${robots}** ${skill} robot${robots === 1 ? '' : 's'}. ` +
      `${withOthers} Robots follow the same rules as you.${s.lobs ? ' They come back as ghosts too.' : ''}`,
    picture,
  };
}

function tips(s: Settings): string[] {
  const all = ['If you join late, you watch this match. You play in the next one.'];
  if (s.bombs) all.push('Before you drop a bomb, plan where you will drive to get away.');
  if (s.teams)
    all.push(
      s.friendly
        ? 'Friendly fire is on. You can hit yourself and your teammates. Only enemy kills count.'
        : 'Friendly fire is off. Only the other team can hit you.',
    );
  else if (s.friendly) all.push('**Friendly fire is on:** your own bombs and shots can blow you up.');
  else
    all.push(
      '**Friendly fire is off:** your own bombs and shots can’t blow you up. Other players’ bombs and shots can.',
    );
  if (s.turrets && s.bombs) all.push('If you shoot a bomb, it blows up right away. It does not matter who dropped it.');
  if (s.bombs && s.boxes)
    all.push(
      'Bricks only break if they are next to the bomb or one square farther away. This is true even when ' +
        'the blast spreads farther.',
    );
  return all;
}
