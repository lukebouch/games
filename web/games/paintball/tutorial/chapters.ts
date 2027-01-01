// The chapters below the basics: guns and gear, the field, and the dark.
import type { Step } from '../../../shared/client/tutorial.ts';
import { EXPLORE, SENTRY_HP, SENTRY_MOST, SLOSH, START_NADES } from '../rules.ts';
import { TICK } from '../../../shared/protocol.ts';
import { climb, duck, under } from './basics.ts';
import { guard, guns, slap, reload, slosh, snipe, steady, throwing } from './gear.ts';
import { aimDark, dark, heat } from './night.ts';
import { by, say, type Facts } from './words.ts';

function chooseGun({ goal, base }: Facts): Step {
  const until = base ? 'whenever you are in your base' : 'until your protection runs out';
  let when = `while you wait to come back, and can change ${until}`;
  if (goal === 'rounds') when = 'during the countdown or while waiting to come back';
  else if (goal === 'elimination') when = 'before the match starts';
  return {
    title: 'Choose a gun',
    text: say(
      `${by('Click a card, press [1] to [4], or scroll and press [Enter]', 'Press [LB] for the next one', 'Tap a card')}.`,
      'The **rifle** does a bit of everything. The **sniper** hits from far away but fires slowly.',
      'With the **pistol** you run faster. The **machine gun** fires fastest, but you move slowly.',
      `You choose ${when}.`,
    ),
    picture: guns,
  };
}
function earnGrenades({ goal }: Facts): Step {
  let earners = 'Splats and assists';
  if (goal === 'flag') earners = 'Splats, assists and captures';
  else if (goal === 'hill') earners = 'Splats, assists and time on the hill';
  return {
    title: 'Earn grenades',
    text: say(
      `You start with **${START_NADES}** grenade.`,
      `${earners} fill the bar above your items, and each small mark on it earns another.`,
      by(
        'Press [2] to take it out, then click to throw it.',
        'Press [LB] until it is out, then [RT] to throw it.',
        'Tap it at the bottom, then tap [Throw].',
      ),
      'It splats enemies near it who aren’t behind something.',
    ),
    picture: throwing,
  };
}
const earnSentry = (): Step => ({
  title: 'Earn a sentry',
  text: say(
    'Fill the bar to reach your next **rank** and earn a sentry. Then the bar starts again.',
    'Being splatted takes nothing away.',
    by(
      'Press [3], look where it should guard, then click to place it.',
      'Press [LB] until it is out, look where it should guard, then press [RT].',
      'Tap it at the bottom, look where it should guard, then tap [Place].',
    ),
    `It shoots enemies in front of it until **${SENTRY_HP} hits** of paint break it, or a grenade or two.`,
    `You can have **${SENTRY_MOST}** down at once.`,
  ),
  picture: guard,
});
export const gearSteps = (facts: Facts): Step[] => [
  chooseGun(facts),
  {
    title: 'Watch your hopper',
    text: say(
      'It holds your paintballs, and shows how many are left.',
      `${by('Press [R]', 'Press [X]', 'Tap the circling arrow')} to fill it, best behind cover.`,
    ),
    picture: reload,
  },
  {
    title: 'Steady your aim',
    text: say(
      'Your crosshair shows how far a shot can miss. **Stand still** to aim best.',
      'Moving makes it worse, and jumping worst of all.',
    ),
    picture: steady,
  },
  {
    title: 'Zoom in and snipe',
    text: say(
      `${by('Hold the right mouse button, or press [F]', 'Hold [LT]', 'Tap [Zoom]')} to zoom in.`,
      'The **sniper** zooms in furthest, and its paint flies straight and far.',
    ),
    picture: snipe,
  },
  {
    ...(facts.s.melee === 1
      ? {
          title: 'Slap someone with a paintbrush',
          text: say(
            `Up close, ${by('press [X]', 'press the right stick', 'tap [Brush]')} to swipe your **paintbrush**.`,
            'One swipe splats, even while your gun is empty. If you miss, you can’t shoot for a moment.',
            ...(facts.s.mode === EXPLORE ? [] : ['Get someone from behind for extra points.']),
          ),
          picture: slap,
        }
      : {
          title: 'Slosh your bucket',
          text: say(
            'Someone right in front of you?',
            `${by('Press [X]', 'Click the right stick', 'Tap [Slosh]')} to throw a **bucket of paint** over them.`,
            'It splats everyone within a few steps ahead of you, even while your hopper is empty.',
            `You can’t shoot as you swing it, and it takes **${SLOSH.refill * TICK} seconds** to fill again.`,
          ),
          picture: slosh,
        }),
  },
  earnGrenades(facts),
  earnSentry(),
];

export const fieldSteps = (): Step[] => [
  {
    title: 'Keep your head down',
    text: `${by('Press [C] or [Shift]', 'Press [B]', 'Tap [Crouch]')} to crouch behind cover. You move slowly.`,
    picture: duck,
  },
  {
    title: 'Climb',
    text: say(
      'Hold forward and Jump against a wall or tall object, and keep going to get on top.',
      'For ladders, just walk into them. Falls never hurt you.',
    ),
    picture: climb,
  },
  {
    title: 'Go underground',
    text: 'Every field has tunnels. They are a safe way across, unless someone is waiting at the other end.',
    picture: under,
  },
];

/** What a night of any kind needs. */
export const darkSteps = (): Step[] => [
  {
    title: 'Find your way',
    text: say(
      'Lanterns and lamps give only a little light.',
      `${by('Press [T]', 'Press [Up]', 'Tap **Light**')} for your **flashlight**.`,
      'Everyone can see its beam, and who is holding it.',
    ),
    picture: dark,
  },
  {
    title: 'Look for heat',
    text: say(
      'Everyone carries **thermal binoculars**.',
      by(
        'Press [4], then hold the right mouse button or press [F] to look through them.',
        'Press [LB] until they are out, then hold [LT] to look through them.',
        'Tap **Thermal**, then [Zoom] to look through them.',
      ),
      'People show up white, but you can’t tell which side they are on. You can’t shoot while you look.',
      'The binoculars make no light, so they don’t give you away.',
    ),
    picture: heat,
  },
];
/** And what it needs where people shoot at each other. */
export const nightSteps = (): Step[] => [
  ...darkSteps(),
  {
    title: 'Aim in the dark',
    text: say(
      `Zoomed in, ${by('[T]', '[Up]', '**Light**')} works the light on your gun instead.`,
      'It is narrower than your flashlight, others can see it too,',
      'and it stays as you leave it for the next time you zoom in.',
      by('Hold [Alt] and scroll to make a light brighter or dimmer, or past the dimmest to turn it off.', '', ''),
      by('A bright one is narrow and reaches far, a dim one is wide.', '', ''),
      'The **sniper** has no light: its scope sees in the dark, but its view is the narrowest of all.',
    ),
    picture: aimDark,
  },
  {
    title: 'Robots and sentries',
    text: say(
      'Robots have flashlights too. They only see you if you are close, under a lamp, in someone’s beam,',
      'showing a light, firing, or in a sniper’s scope.',
      'Sentries find you by your heat, so the dark does not hide you.',
    ),
    picture: heat,
  },
];
