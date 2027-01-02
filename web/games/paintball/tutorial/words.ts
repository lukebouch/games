// Words for the tutorial, which depend on the settings and on what is being played with.
import { forDevice } from '../../../kit/input/device.ts';
import type { Lessons } from '../../../shared/client/tutorial.ts';
import {
  ATTACK_DEFEND,
  EXPLORE,
  FREEZE_TAG,
  type Settings,
  isElimination,
  isFlag,
  isHill,
  isNight,
  isTeams,
} from '../rules.ts';

/** Picks by the device in use. */
export const by = <T>(keys: T, pad: T, touch: T) => forDevice({ keys, pad, touch });
/** Sentences, one after another. Those with nothing in them are left out. */
export const say = (...sentences: string[]) => sentences.filter(Boolean).join(' ');

/** What a match is won by, which decides most of what is said. */
type Goal = 'splats' | 'hill' | 'freeze' | 'flag' | 'elimination' | 'rounds';
export type Facts = {
  /** With `mode` the one played. */
  s: Settings;
  goal: Goal;
  team: boolean;
  night: boolean;
  /** Whether each team has a base that only it can go into. */
  base: boolean;
};
function goalOf(mode: number): Goal {
  if (mode === ATTACK_DEFEND) return 'rounds';
  if (isElimination(mode)) return 'elimination';
  if (mode === FREEZE_TAG) return 'freeze';
  if (isFlag(mode)) return 'flag';
  return isHill(mode) ? 'hill' : 'splats';
}
export function factsOf(s: Settings): Facts {
  const goal = goalOf(s.mode);
  const team = isTeams(s.mode);
  return { s, goal, team, night: isNight(s), base: team && goal !== 'elimination' && goal !== 'rounds' };
}

type Controls = Lessons['controls'];
/** When another gun may be taken. */
function gunsWhen({ s, goal, team }: Facts) {
  if (s.mode === EXPLORE) return 'in a base';
  if (goal === 'elimination') return 'before the match starts';
  return team ? 'in your base' : 'while you are protected';
}
const basics = () =>
  by<Controls>(
    [
      ['Move', '[W] [A] [S] [D] or arrows'],
      ['Look', 'Move the mouse'],
      ['Fire', 'Click'],
      ['Jump', '[Space]'],
    ],
    [
      ['Move', 'Left stick'],
      ['Look', 'Right stick'],
      ['Fire', '[RT]'],
      ['Jump', '[A]'],
    ],
    [
      ['Move', 'Drag on the left'],
      ['Look', 'Drag on the right'],
      ['Fire', 'A crosshair button, on either side'],
      ['Jump', '[Jump]'],
    ],
  );
const crouch = (): Controls => [['Crouch', by('[C] or [Shift]', '[B]', '[Crouch]')]];
const fly = () =>
  say(
    `Double tap ${by('[Space]', '[A]', '[Jump]')} to fly where you look until you land.`,
    'Fire to push yourself the other way: down to rise, ahead to slow.',
  );

/** What does what, on the device in use: what a first match needs, and the rest. */
export function controls(facts: Facts): { main: Controls; rest: Controls } {
  const { s, goal, night } = facts;
  const exploring = s.mode === EXPLORE;
  const when = gunsWhen(facts);
  const only = (on: boolean, rows: Controls) => (on ? rows : []);
  return {
    main: [...basics(), ...only(exploring, crouch())],
    rest: [
      ...only(!exploring, crouch()),
      s.melee === 1
        ? ['Paintbrush', by('[X]', 'Press the right stick', '[Brush]')]
        : ['Slosh your bucket', by('[X]', 'Click the right stick', '[Slosh]')],
      ['Reload', by('[R]', '[X]', 'The button with a circling arrow')],
      ['Zoom, throw or place', by('Right-click, or [F]', '[LT]', '[Zoom], which changes with what you hold')],
      [
        'Change item',
        by(
          `[1] to [${night ? 4 : 3}], wheel, or [Q] for the next one`,
          '[LB] for the next one',
          'Tap it at the bottom',
        ),
      ],
      ['Change gun', by(`[E] ${when}`, `[LB] ${when}`, `Tap a gun ${when}`)],
      ...only(night, [
        [
          'Flashlight',
          by('[T]. Hold [Alt] and scroll to make it brighter or dimmer.', '[Up]', 'Tap Light at the bottom'),
        ],
      ]),
      ...only(goal === 'flag', [['Drop or pick up gun', by('[G]', '[Left]', '[Drop]')]]),
      ...only(s.elytra === 1, [['Fly', fly()]]),
      ['See yourself', `${by('[V]', '[Down]', '[View]')}. Again for the front, and once more to go back.`],
      ['Map', by('[Y]', 'View button', '[Map]')],
      ...only(!exploring, [['Scores', by('Hold [Tab]', 'Hold [Y]', 'Tap the scores at the top')]]),
      ['Menu', by('[Esc]', '[Menu]', 'The button with three lines')],
    ],
  };
}
