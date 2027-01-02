// What the screen says that no one part of the match does: of what was just picked up, of the plane, of water and of
// the ring.
import { mmss } from '../../../kit/format.ts';
import { forDevice } from '../../../kit/input/device.ts';
import { canJump, over } from '../drop.ts';
import { bagOf } from '../fight/guns.ts';
import { ALIVE } from '../fight/messages.ts';
import { aheadOf, circleOf, isClosing, type Ring } from '../fight/ring.ts';
import { GUN_OF, NAMES, ODD_GUNS, inAll, isGold, type Kind } from '../gear.ts';
import type { Mine } from '../parts.ts';
import type { Own, View } from '../protocol.ts';
import { RADAR } from '../rules.ts';
import { DAYS as SKIES } from '../skies/days.ts';
import { DAYS } from '../twists/days.ts';

/** What each find does for whoever has just picked it up, where its name doesn't say. */
function does(kind: Kind): string {
  if (isGold(kind)) return `${NAMES[kind]}! It holds twice as much and reloads twice as fast`;
  const words: Partial<Record<Kind, string>> = {
    paint: 'Water jug: more for every gun you carry',
    smock: 'Raincoat: it takes the first of a soaking for you',
    climbers: `Climbing boots: ${forDevice({ keys: 'hold Space', pad: 'hold A', touch: 'hold Jump' })} and push at a wall or a cliff to climb it`,
    boots: 'Spring boots: you jump more than twice as high',
    radar: `Radar: ${forDevice({
      keys: 'your map (Y)',
      pad: 'your map (View button)',
      touch: 'your map',
    })} shows everyone within ${RADAR} m`,
    scuba: 'Scuba tank: stay under water as long as you like',
    fins: 'Fins: you swim nearly twice as fast',
    key: `Golden key: ${forDevice({
      keys: 'your map (Y) shows what it opens',
      pad: 'your map (View button) shows what it opens',
      touch: 'your map shows what it opens',
    })}`,
    jets: `Jetpack: ${forDevice({ keys: 'hold Space', pad: 'hold A', touch: 'hold Jump' })} in the air to fly`,
    hook: `Grappling hook: ${forDevice({
      keys: 'press E',
      pad: 'press RB',
      touch: 'tap Hook',
    })} to throw it at a wall and be pulled there`,
    blunderbuss: 'Blunderbuss: get close',
    bouncer: 'Bouncer: shoot it round corners',
    bubbles: 'Bubble Blower: leave some where they will walk',
    slingshot: 'Slingshot: nobody hears it',
    smoke: 'Smoke pots: nobody sees through the cloud',
    duck: 'Decoy ducks: robots and radars take one for you',
    pad: 'Bounce pads: they throw whoever steps on them',
    tent: 'Pop-up tent: it stops water for a while',
    sprinkler: 'Sprinkler: set it down and stand back',
    bush: 'Bush: keep still and you are one',
  };
  return words[kind] ?? NAMES[kind];
}
const RARE: readonly Kind[] = [
  'rpg',
  'smock',
  'sentry',
  'climbers',
  'boots',
  'radar',
  'scuba',
  'fins',
  'jets',
  'hook',
  'key',
  ...ODD_GUNS,
  'smoke',
  'duck',
  'pad',
  'tent',
  'sprinkler',
  'bush',
];
/** What to say of something they have just picked up, and whether it is rare. */
export function foundWords({ kind, more }: NonNullable<Own['got']>): [words: string, rare: boolean] {
  if (more && GUN_OF[kind] !== undefined) return [`More water for your ${NAMES[kind]}`, false];
  return [does(kind), isGold(kind) || RARE.includes(kind)];
}

export function aboardWords(phase: View['phase'], aboard: NonNullable<Mine['aboard']>) {
  if (phase !== 'play' || !canJump(aboard)) return 'Walk about: the ramp comes down over the island';
  return over(aboard) ? 'Everybody out!' : 'Run off the ramp at the back to jump';
}
/** What to say to someone whose gun is empty, or null if theirs isn't. */
export function waterWords(m: Mine) {
  if (inAll(m)) return null;
  if (!bagOf(m).some(inAll)) return 'Out of water: stand in some, or find a jug or another gun';
  return forDevice({
    keys: 'Out of water: stand in some, or roll the wheel for another gun',
    pad: 'Out of water: stand in some, or press LB for another gun',
    touch: 'Out of water: stand in some, or tap another gun',
  });
}

/** Each eighth of a turn, from straight ahead round to the right: an arrow for it, and words. */
const WAYS = [
  ['↑', 'straight ahead'],
  ['↗', 'ahead, to your right'],
  ['→', 'to your right'],
  ['↘', 'behind you, to your right'],
  ['↓', 'right behind you'],
  ['↙', 'behind you, to your left'],
  ['←', 'to your left'],
  ['↖', 'ahead, to your left'],
];
/** Which way a place is from the way they look. */
function wayTo(m: Mine, yaw: number, { x, z }: { x: number; z: number }) {
  const dx = x - m.x;
  const dz = z - m.z;
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  return WAYS[(Math.round(Math.atan2(dx * c - dz * s, -dx * s - dz * c) / (Math.PI / 4)) + 8) % 8];
}
/** Which way they are to go, `sec` seconds from the end, for whoever asks. */
export function wayWords(ring: Ring | null | undefined, sec: number, m: Mine | null, yaw: number) {
  const to = ring && (aheadOf(ring, sec) ?? circleOf(ring, sec));
  return m && to ? `It is ${wayTo(m, yaw, to)[1]}` : '';
}
export const readyWords = (v: View) =>
  `${SKIES[v.sky[0]].name} · ${v.day ? `Today: ${DAYS[v.day]?.name}` : 'Pick a place to land'}`;
/** How many are left, what the ring is doing, and how far they are from where it will be. */
export function ringWords(v: View, sec: number, m: Mine | null, yaw: number) {
  const ring = v.ring!;
  const next = aheadOf(ring, sec);
  const final = !next && sec <= ring.s;
  const target = final ? circleOf(ring, sec) : next;
  const go = m && target ? Math.ceil(Math.hypot(m.x - target.x, m.z - target.z) - target.r) : 0;
  const further = go > 0 ? ` · Get ${go} m further in ${wayTo(m!, yaw, target!)[0]}` : '';
  const closing = () => {
    if (v.left === 0) return 'Overtime';
    if (final) return 'Final circle';
    if (isClosing(ring, sec)) return 'The ring is closing';
    return `The ring closes in ${mmss(next ? next.wait : sec - ring.s)}`;
  };
  return `${v.players.filter(p => p.f & ALIVE).length} left · ${closing()}${further}`;
}
