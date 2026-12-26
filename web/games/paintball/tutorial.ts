// How to play, below the game's description: what a first match needs, and the rest folded away. Its words and moving
// pictures are in tutorial/.
import type { Tutorial } from '../../shared/client/tutorial.ts';
import type { Settings as AnySettings } from '../../shared/protocol.ts';
import { EXPLORE, type Settings, played } from './rules.ts';
import { climb, shoot, under, walk } from './tutorial/basics.ts';
import { darkSteps, fieldSteps, gearSteps, nightSteps } from './tutorial/chapters.ts';
import { goalStep, goalText, playerSteps, splattedStep, tips } from './tutorial/steps.ts';
import { by, controls, factsOf, say, type Facts } from './tutorial/words.ts';

const moveText = () =>
  by(
    'Walk with [W] [A] [S] [D] and look with the mouse. Press [Esc] to get your mouse back.',
    'Walk with the left stick and look with the right.',
    'Drag on the left to walk, and on the right to look.',
  );

export function tutorial(all: AnySettings): Tutorial {
  const facts = factsOf(played(all as Settings));
  return facts.s.mode === EXPLORE ? exploring(facts) : playing(facts);
}

function exploring(facts: Facts): Tutorial {
  const { s, night } = facts;
  const { main, rest } = controls(facts);
  const onMap = ': you see them all on the map and by name';
  return {
    goal: say(
      'Roam the whole map, including both bases.',
      `Everyone is on your side${by(onMap, onMap, ' and you see all their names')}, and paint never splats anyone.`,
      'The round lasts until the last player leaves.',
    ),
    controls: main,
    chapters: [
      {
        title: 'Getting around',
        steps: [
          {
            title: 'Explore',
            text: say(
              moveText(),
              s.fill ? 'Robots wander the map too, and they won’t shoot.' : 'Go alone or bring friends along.',
            ),
            picture: walk,
          },
          {
            title: 'Climb',
            text: say(
              'Hold forward and Jump against a wall to climb. Walk into ladders to go up.',
              'Falls never hurt you.',
            ),
            picture: climb,
          },
          {
            title: 'Go underground',
            text: 'Look for tunnels and crouch to get through low passages.',
            picture: under,
          },
        ],
      },
    ],
    tips: [],
    more: {
      about: night ? 'Other controls, night and elevators' : 'Other controls and elevators',
      controls: rest,
      chapters: [{ title: 'At night', steps: night ? darkSteps() : [] }],
      tips: ['Jump in an elevator to go up. Crouch to go down.'],
    },
  };
}

function playing(facts: Facts): Tutorial {
  const { goal, night } = facts;
  const { main, rest } = controls(facts);
  return {
    goal: goalText(facts),
    controls: main,
    chapters: [
      {
        title: 'The basics',
        steps: [
          { title: 'Move and look', text: moveText(), picture: walk },
          {
            title: 'Shoot',
            text: say(
              by(
                'Hold the mouse button to fire.',
                'Hold [RT] to fire.',
                'Hold a crosshair button to fire. The one on the right also looks around as you drag.',
              ),
              'Your gun reloads by itself when it runs out.',
            ),
            picture: shoot,
          },
          splattedStep(facts),
          goalStep(facts),
        ],
      },
    ],
    tips: [],
    more: {
      about: `Other controls, guns, grenades, climbing${night ? ', night' : ''} and tips`,
      controls: rest,
      chapters: [
        { title: 'Guns and gear', steps: gearSteps(facts) },
        { title: 'The field', steps: fieldSteps() },
        { title: 'At night', steps: night ? nightSteps() : [] },
        { title: goal === 'flag' ? 'Flags and teams' : 'Other players', steps: playerSteps(facts) },
      ],
      tips: tips(facts),
    },
  };
}
