// The field guide's pages for those of the animals people ride that aren't about by themselves: a horse, an ostrich and a giant tortoise. The bison, the moose and the dolphin are on the pages they have already.
import type { Page } from '../guide/page.ts';
import { strideOf } from '../wildlife/bones.ts';
import { LIVES, RAIL, SPEC, type Name } from './kinds.ts';
import { steed, type Look } from './models.ts';

const LOOK: Look = { n: 1, look: 0, act: 0, rest: 2, v: 0, s: 0, off: 0, t: 7.3, gait: 0, go: 0, down: 0, lie: 0, alert: 0, warn: 0, spread: 0, turn: 0, lean: 0, climb: 0, wet: 0, coat: [], paint: () => '#ffffff', load: null, far: 0, tilt: 0, fur: 0, tucked: 0, ridden: false, flex: 0, floor: () => 0 };
/** Held still, doing whatever `d` says, or that for one of the other things to find on its page. */
const held = (kind: Name, d: Partial<Look>, by: Record<string, Partial<Look>>): Page['draw'] => (r, more) => { r.push(); steed(r, kind, { ...LOOK, ...((more && by[more]) || d) }); r.pop(); };
/** Going as fast as `v`, and so far through a stride. */
const runs = (kind: Name, v: number, through: number): Partial<Look> => ({ v, go: 1, gait: 2, s: through * strideOf(SPEC[kind].hip, v, 2) });

/** Which coat each of those with a line of its own has. */
export const PINTO = 5, HEN = 1, RUSSET = 1;
export const PAGES: readonly Page[] = [
  {
    id: 'horse', name: 'Horse', latin: 'Equus caballus', where: 'Harvest Farm, the meadows, and the hitching rail in Dry Gulch.', when: 'All day, saddled, waiting for somebody.', hint: 'It has a saddle on. That is an invitation.',
    line: 'Has carried people for five thousand years, and still jumps at a paper bag.', homes: [...LIVES.horse.homes, [RAIL.x, RAIL.z, 10]], on: 'farm', turn: 0.42, fill: 1.04,
    draw: held('horse', { alert: 0.5, turn: 0.25 }, { run: runs('horse', 13, 0.35), pinto: { fur: PINTO, alert: 0.5, turn: 0.25 } }),
    more: [{ id: 'run', name: 'At a gallop', hint: 'All four feet off the ground at once. People used to bet on it.' }, { id: 'pinto', name: 'A pinto', hint: 'Somebody began painting it white, and was called away.' }],
  },
  {
    id: 'ostrich', name: 'Ostrich', latin: 'Struthio camelus', where: 'Dry country, from Red Canyon to Dry Gulch.', when: 'All day. It saw you first.', hint: 'From a distance, a bush on two sticks.',
    line: 'Gave up flying in order to concentrate on running, and has never looked back. It would fall over.', homes: LIVES.ostrich.homes, on: 'desert', turn: 0.42, fill: 1.02,
    draw: held('ostrich', { alert: 0.8 }, { run: { ...runs('ostrich', 15, 0.35), spread: 0.6 }, hen: { fur: HEN, alert: 0.8, turn: 0.4 } }),
    more: [{ id: 'run', name: 'At a run', hint: 'Look a little ahead of where you heard it.' }, { id: 'hen', name: 'A hen', hint: 'Brown, and the sensible one.' }],
  },
  {
    id: 'tortoise', name: 'Giant tortoise', latin: 'Chelonoidis niger', where: 'Quiet corners near the sea, and it was there first.', when: 'All day, every day, for the last hundred and sixty years.', hint: 'A boulder, somewhere else than it was this morning.',
    line: 'Has outlived everybody who ever told it to hurry.', homes: LIVES.tortoise.homes, on: 'beach', turn: 0.45, fill: 1,
    draw: held('tortoise', { turn: 0.2 }, { shut: { tucked: 1 }, russet: { fur: RUSSET, turn: 0.2 } }),
    more: [{ id: 'shut', name: 'Shut', hint: 'Water makes it go indoors. It is always near a door.' }, { id: 'russet', name: 'A russet one', hint: 'The colour of an old suitcase, and about as quick.' }],
  },
];
