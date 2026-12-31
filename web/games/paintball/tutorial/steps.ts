// The steps of the tutorial that depend on the match: its goal, being splatted, the other players and the tips.
import type { Step } from '../../../shared/client/tutorial.ts';
import {
  CAPTURE_SECONDS,
  DEFENDER_LIVES,
  FLAG_HOME,
  FROZEN,
  MOST_LARGE,
  RESPAWN,
  RING_OUT,
  SETS_TO_WIN,
  SHIELD,
  SOLO_SHIELD,
  defenseRespawn,
  together,
} from '../rules.ts';
import { outForGood, splattedFor, walk } from './basics.ts';
import { everyone, flagBack, flags, hill, ring, teams, warmUp } from './goals.ts';
import { by, say, type Facts } from './words.ts';

/** How a match is won, in a line or two. */
export function goalText({ s, goal, team }: Facts) {
  const end = `after ${s.minutes} minutes`;
  const winner = `The ${team ? 'team' : 'player'} with the most`;
  switch (goal) {
    case 'rounds':
      return say(
        `First to win ${SETS_TO_WIN} sets. Each team attacks once a set.`,
        `Attackers must hold the point alone for ${CAPTURE_SECONDS} seconds. The faster capture wins the set.`,
        'If nobody captures it, the longer hold wins.',
      );
    case 'elimination':
      return say(
        `Be the last ${team ? 'team with anyone' : 'one'} still in.`,
        `You have one life, and the ring closes to nothing ${end}.`,
        `If the last ${team ? 'players' : 'two'} go out together, they share the win.`,
      );
    case 'freeze':
      return say(
        'Each frozen opponent earns your team a point per second.',
        `The team with the most points ${end} wins.`,
      );
    case 'flag':
      return say('Carry the other team’s flag to your own stand.', `The team with the most captures ${end} wins.`);
    case 'hill':
      return say('Hold the hill for as many seconds as you can.', `${winner} points ${end} wins.`);
    case 'splats':
      return say(`Splat ${team ? 'the other team' : 'everyone'} with paintballs.`, `${winner} splats ${end} wins.`);
  }
}

/** What happens to whoever is hit. */
export function splattedStep({ goal, team }: Facts): Step {
  if (goal === 'freeze')
    return {
      title: 'One hit freezes you',
      text: say(
        `After **${FROZEN} seconds** you return to base.`,
        'A teammate can bring you back sooner. You rejoin the fight beside them, with a short shield.',
      ),
      picture: splattedFor(FROZEN, team, team),
    };
  if (goal === 'rounds')
    return {
      title: 'One hit splats you',
      text: say(
        `Attackers return after **${RESPAWN} seconds**.`,
        `Each defender has **${DEFENDER_LIVES} lives** per round.`,
        `Defenders wait **${defenseRespawn(1)} to ${defenseRespawn(MOST_LARGE / 2)} seconds**, longer on bigger teams.`,
        'They return outside the stronghold without a shield.',
      ),
      picture: splattedFor(RESPAWN, true, false),
    };
  if (goal === 'elimination')
    return {
      title: 'One hit and you’re out',
      text: say(
        'You have **one life**.',
        `After that you watch ${team ? 'your team' : 'the others'} play on until the match ends.`,
      ),
      picture: outForGood(team),
    };
  const where = team ? 'safe in your own base' : 'somewhere away from everyone';
  return {
    title: 'One hit splats you',
    text: `You come back **${RESPAWN} seconds** later, ${where}.`,
    picture: splattedFor(RESPAWN, team, team),
  };
}

/** What to do to win. */
export function goalStep({ goal, team }: Facts): Step {
  switch (goal) {
    case 'rounds':
      return {
        title: 'Storm the stronghold or defend it',
        text: say(
          'Defenders start inside. Attackers approach from several directions. Follow the marker to the yellow outline.',
          'A defender stepping in or the last attacker leaving resets the capture. Switch roles after each round.',
        ),
        picture: hill(true),
      };
    case 'elimination':
      return {
        title: 'Stay inside the ring',
        text: say(
          'Near the end, a pink wall closes in until nothing is left.',
          `Outside it for **${RING_OUT / 60} seconds**, you are out. Step back in to start the count again.`,
        ),
        picture: ring,
      };
    case 'freeze':
      return {
        title: 'Thaw a teammate',
        text: say(
          'Follow the marker to the ice. Stand close to it for **one second** to rescue your teammate.',
          'Step away or behind a wall and the count starts over.',
        ),
        picture: warmUp,
      };
    case 'flag':
      return {
        title: 'Capture their flag',
        text: say(
          'Walk into the other team’s flag to take it, then carry it to your own stand.',
          'It only counts while **your own flag is there**.',
        ),
        picture: flags,
      };
    case 'hill':
      return {
        title: 'Hold the hill',
        text: say(
          'Follow the marker and stand inside the yellow outline.',
          `Every second ${team ? 'your team' : 'you'} hold it **alone** is a point.`,
          'If anyone else is inside it too, nobody scores.',
        ),
        picture: hill(team),
      };
    case 'splats':
      return team ? splatTheOthers : splatEveryone;
  }
}
const splatTheOthers: Step = {
  title: 'Splat the other team',
  text: say(
    'Every splat is a point for your team. Red wears a **square**, blue wears **two bars**.',
    'Your paint goes straight through your own team.',
  ),
  picture: teams,
};
const splatEveryone: Step = {
  title: 'Splat everyone',
  text: say('It is everyone for themselves, and every splat is a point.', 'You and your paint have your own colour.'),
  picture: everyone,
};

const redAndBlue: Step = {
  title: 'Red against blue',
  text: say(
    'There are two even teams.',
    'Red wears a **square** and blue wears **two bars**, on vests, caps and flags.',
    'Your paint goes straight through your own team.',
  ),
  picture: teams,
};
const themselves: Step = {
  title: 'Everyone for themselves',
  text: 'You wear your own colour. Your paint is that colour too.',
  picture: everyone,
};
const practice: Step = {
  title: 'Practice',
  text: say(
    'Alone with no robots, nobody is against you.',
    'Look around the field and shoot at things until time runs out.',
  ),
  picture: walk,
};
function robots({ s }: Facts): Step {
  const skill = ['slow and clumsy', 'fairly good', 'very good'][s.skill];
  return {
    title: 'Robots',
    text: say(
      `Robots fill the empty places. They are ${skill}, and can only see and hear what a player could.`,
      'One leaves whenever someone joins and there is no room.',
      together(s)
        ? 'If people would take **more than half the places** on the map, they are split between both teams.'
        : '',
    ),
    picture: everyone,
  };
}
const winItBack: Step = {
  title: 'Win yours back',
  text: say(
    'Splat whoever has your flag and they drop it.',
    `It lies there for **${FLAG_HOME / 60} seconds**, then goes home.`,
    'Until then the other team can pick it up again, so guard it. Markers show where both flags are.',
  ),
  picture: flagBack,
};
const dropGun = (): Step => ({
  title: 'Drop your gun',
  text: say(
    `${by('Press [G]', 'Press [Left]', 'Tap [Drop]')} to put your gun down.`,
    'Without it you run **twice as fast**, though only at **normal speed** with a flag, and you can’t fire.',
    'It stays there until you are splatted.',
    `${by('Press [G]', 'Press [Left]', 'Tap [Pick up]')} beside it to take it back, or get a new one in your base.`,
  ),
  picture: flags,
});

/** Who the others are, and what there is between teams. */
export function playerSteps(facts: Facts): Step[] {
  const { s, goal, team } = facts;
  const steps: Step[] = [];
  // Where splats are the goal, the step for that has said so already.
  if (goal !== 'splats') steps.push(team ? redAndBlue : themselves);
  steps.push(s.fill ? robots(facts) : practice);
  if (goal === 'flag') steps.push(winItBack, dropGun());
  return steps;
}

function shieldTip({ goal, team, base }: Facts) {
  let lasts = 'When you come back, nothing can hurt you for';
  if (goal === 'rounds') lasts = 'Only attackers get a shield. It protects them for';
  else if (base) lasts = 'After you leave your base, nothing can hurt you for';
  else if (goal === 'elimination') lasts = 'At first, nothing can hurt you for';
  const flag = goal === 'flag' ? ', or take a flag' : '';
  return say(
    `${lasts} ${team ? SHIELD : SOLO_SHIELD} seconds.`,
    `This ends early if you shoot, throw a grenade or place a sentry${flag}.`,
  );
}
/** Advice for the match, and then for any. */
export function tips(facts: Facts): string[] {
  const { s, goal, team, base } = facts;
  const out: string[] = [];
  if (base) out.push('Only your team can go into your base, and no paint gets in or out.');
  else if (team) out.push('Bases are open to everyone, and paint goes in and out of them.');
  out.push(shieldTip(facts));
  if (goal === 'elimination') {
    out.push('If you join after the match has begun, you watch until the next one.');
    const map = 'The map shows where it is.';
    out.push(say('The ring’s middle is somewhere different each match.', by(map, map, '')));
  }
  if (goal === 'freeze')
    out.push('Two frozen opponents earn you two points a second. Rescue teammates to slow the other team down.');
  if (goal === 'flag') out.push('You can’t hide a flag in a base. Carry it into one and it goes straight home.');
  if (goal === 'hill')
    out.push('The flag on the hill turns the colour of whoever held it last, and the marker shows who holds it now.');
  out.push(
    'You can change how fast you look in the menu.',
    'What you wear shows your rank: everyone starts as a Rookie, goes Pro at rank 2 and becomes a Trooper at rank 3.',
    'Paint stays where it lands, so you can see where people have been shooting.',
    say(
      'You only see another player’s name when you can see them and aim near them.',
      team ? 'You always see the names of your own team.' : '',
    ),
    'You can walk up steps that are about knee high without jumping.',
  );
  if (s.map < 0) out.push('The map is a surprise each match.');
  return out;
}
