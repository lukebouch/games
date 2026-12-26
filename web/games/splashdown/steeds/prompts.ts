// What it says on the screen about getting on an animal, riding it and getting off.
import { forDevice } from '../../../kit/input/device.ts';
import type { Mine } from '../parts.ts';
import type { Beasts } from './beasts.ts';
import { SPEC, type Name } from './kinds.ts';
import { BALKS, WILD } from './move.ts';
import { within } from './step.ts';

/** Seconds that how to ride it stays up. */
const TAUGHT = 6;
/** Seconds after it has balked that it still won't have you. */
const SULKS = 2;
/** What there is to know about riding each. */
function tips(kind: Name): string[] {
  const jump = forDevice({ keys: 'Space', pad: 'A', touch: 'Jump' });
  switch (kind) {
    case 'horse':
      return ['It takes low fences by itself', forDevice({ keys: 'Space to jump', pad: 'A to jump', touch: '' })];
    case 'bison':
      return ['Give it room to stop'];
    case 'ostrich':
      return [`Hold ${jump} to come down slowly`];
    case 'tortoise':
      return ['Its shell stops water'];
    case 'moose':
      return ['It swims as fast as it runs'];
    case 'dolphin':
      return [`${jump} to leap`, `${forDevice({ keys: 'C', pad: 'B', touch: 'Crouch' })} to dive`];
  }
}
/** What to tell `m`, who has ridden for `long` seconds, or whom `given` would have on its back. */
export function prompt(m: Mine, { all, time }: Beasts, given: number, long: number): string | null {
  const b = m.mount && all[m.mount.id];
  if (b) {
    if (long > TAUGHT) return null;
    const off = `${forDevice({ keys: 'G', pad: 'Left', touch: 'Take' })} to get off`;
    return [...tips(b.kind), off].filter(Boolean).join(' · ');
  }
  const offered = !m.mount && within(m, m.herd) >= 0 ? all[given] : undefined;
  if (!offered) return null;
  const { name } = SPEC[offered.kind];
  if (offered.on & (BALKS | WILD) || time - offered.since < SULKS) return `The ${name} won’t have you just now`;
  return `${forDevice({ keys: 'Press G', pad: 'Press Left', touch: 'Tap Take' })} to ride the ${name}`;
}
