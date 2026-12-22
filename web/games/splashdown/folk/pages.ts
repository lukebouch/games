// The island's people in the field guide (guide/): a page for each, with a picture of them as they are, dancing, and after dark.
import type { Rig } from '../../../kit/three/rig.ts';
import type { Ground } from '../guide/grounds.ts';
import type { Chapter, More, Page } from '../guide/page.ts';
import { DANCE, IDLE, NAP } from './act.ts';
import { doll, newPose, strike } from './doll.ts';
import { LOOKS } from './looks.ts';
import { FINCHES, FOLK, OTTERS } from './people.ts';
import { bed, lie, type Setting } from './props.ts';

const DANCING: More = { id: 'dance', name: 'Dancing', hint: 'Splat something with a tune in it, near them.' };
const ASLEEP: More = { id: 'night', name: 'Asleep', hint: 'After dark. Do not wake them. All right, wake them.' }, LANTERN: More = { id: 'night', name: 'By lantern', hint: 'After dark, when sensible people are in bed.', night: true };
const setting: Setting = { far: 0, t: 1.2, turn: 0, busy: false, dark: false, less: '', glow() {} };
/** Everyone there is of one of them, as they stand about, or as `more` has them. */
function draw(who: number, r: Rig, more?: string) {
  const { night, with: crew, beside } = FOLK[who], asleep = more === 'night' && night === 'bed';
  r.push();
  if (asleep) bed(r, who, setting, true, !!beside);
  LOOKS[who].forEach((k, n) => {
    const p = Object.assign(newPose(), { act: asleep ? NAP : more === 'dance' ? DANCE : IDLE, t: 1.3 + n * 0.2, rest: 2, n, shut: asleep, less: asleep ? 'hat' : '', dark: more === 'night' });
    strike(k, p, p.j);
    r.push();
    if (asleep) lie(r, n); else if (n) r.move(beside ? crew![n - 1] : 0, 0, beside ? 0 : crew![n - 1]);
    doll(r, k, p);
    r.pop();
  });
  r.pop();
}
type Said = { on: Ground } & Pick<Page, 'id' | 'latin' | 'where' | 'when' | 'hint'>;
/** In the order of FOLK. What is said of each there is their line here. */
const SAID: readonly Said[] = [
  { id: 'plum', latin: 'Homo fessus', where: 'By the visitor centre, or wherever you have just been.', when: 'After you. Always after you.', hint: 'Somebody keeps this place tidy. Follow the broom.', on: 'woods' },
  { id: 'wick', latin: 'Homo lucernarius', where: 'The lighthouse, and other places with a view of the weather.', when: 'Before a storm, saying so.', hint: 'That telescope did not put itself there.', on: 'beach' },
  { id: 'dolly', latin: 'Homo panifex', where: 'Main Street, the farm and the fair, behind the buns.', when: 'From four in the morning.', hint: 'Follow your nose. It is the pink cart.', on: 'yard' },
  { id: 'finches', latin: 'Homo ornithologus, a pair', where: 'Under a tree, looking at a different tree.', when: 'When it is quiet, so not often.', hint: 'Two pairs of binoculars, both pointing at you.', on: 'grove' },
  { id: 'ottoline', latin: 'Homo pingens', where: 'Anywhere worth a picture.', when: 'While the light lasts. She will tell you about the light.', hint: 'An easel in the open. Somebody must be brave.', on: 'meadow' },
  { id: 'nell', latin: 'Homo hamatus', where: 'At the edge of the water, with her back to you.', when: 'Tides permitting. She permits the tides.', hint: 'Yellow coat, long rod, no conversation.', on: 'beach' },
  { id: 'gus', latin: 'Homo aurifer, he says', where: 'The mine, the gulch, and every hole near either.', when: 'Any minute now.', hint: 'Listen for a pickaxe, and then for somebody being hopeful.', on: 'desert' },
  { id: 'norman', latin: 'Homo erraticus', where: 'Not where he thinks.', when: 'Since Tuesday.', hint: 'Teal suitcase, loud shirt, map the wrong way up.', on: 'meadow' },
  { id: 'otters', latin: 'Homo minor, in a line', where: 'Camp, and in single file to and from it.', when: 'Rain or shine. There is a badge for both.', hint: 'Count them. Then count them again, for the leader.', on: 'woods' },
  { id: 'hetty', latin: 'Homo rusticus', where: 'The farm, or wherever the hens have gone.', when: 'Up with the hens. They insist.', hint: 'Where there is a hen with opinions, there is a farmer.', on: 'farm' },
  { id: 'oompah', latin: 'Homo fortissimo', where: 'The fair, Main Street, and most of the way to either.', when: 'You will hear.', hint: 'It sounds like a whole band falling down some stairs.', on: 'yard' },
];
export const LOCALS: Chapter = {
  id: 'locals', name: 'Locals', about: 'They were here first. Try not to get any on them.', c: '#c9553f',
  pages: SAID.map((said, who): Page => ({
    ...said, name: FOLK[who].name, line: FOLK[who].about, homes: FOLK[who].homes, more: [DANCING, FOLK[who].night === 'bed' ? ASLEEP : LANTERN],
    turn: who === OTTERS ? 0.45 : who === FINCHES ? 1.3 : 1.1, draw: (r, more) => draw(who, r, more),
  })),
};
/** What `glimpse` is given for each of them, and for each of them dancing and after dark. */
export const IDS = SAID.map(({ id }) => ({ id, dance: `${id}/dance`, night: `${id}/night` }));
