// The first chapter: whatever goes about on foot, or on its belly.
import { PAGES as RIDDEN } from '../steeds/pages.ts';
import { KINDS, LEADER, YOUNG, type Name } from '../wildlife/kinds.ts';
import { BALL, BOLT, CALM, HIDE, LOOK, SLEEP, WARN } from '../wildlife/way.ts';
import type { Chapter, Page } from './page.ts';
import { all, beast } from './poses.ts';

export const homesOf = (name: Name) => KINDS.find(k => k.name === name)!.homes;
type Draw = (r: Parameters<Page['draw']>[0]) => void;
/** The animal as it mostly is, or as it is at one of the other things there are to find. */
export const either = (as: Draw, by: Record<string, Draw> = {}): Page['draw'] => (r, more) => ((more && by[more]) || as)(r);
/** For those whose eyes give light back after dark. */
export const EYES = { id: 'eyes', name: 'Eyes in the dark', hint: 'After sunset, and it has to be looking at you too.', night: true } as const;

const PAGES: readonly Page[] = [
  {
    id: 'bison', name: 'Bison', latin: 'Bison bison bison', where: 'Open meadow, from Fern Gorge to Granite Valley.', when: 'All day. They are not hiding from anybody.', hint: 'A brown hill that was not there yesterday.',
    line: 'Every sign says to keep twenty-five metres away. The bison has not read the signs, but it agrees with them.', homes: homesOf('bison'), on: 'meadow', turn: 0.42, fill: 1.06,
    draw: either(beast('bison', { act: CALM, at: 7.4, look: LEADER, down: 0.35 }), { calf: all(beast('bison', { at: 2.2, on: true, look: YOUNG, z: -0.7 }), beast('bison', { at: 6, x: 0.4, z: 1, down: 1 })), run: beast('bison', { act: BOLT, at: 1.72, on: true }), white: beast('bison', { act: CALM, at: 7.4, coat: 'bison/white', down: 0.2 }) }),
    more: [{ id: 'calf', name: 'A calf', hint: 'Orange, and always beside somebody large.' }, { id: 'run', name: 'At a run', hint: 'Not something to arrange on purpose.' }, { id: 'white', name: 'A white one', hint: 'One in ten million. The rangers have a bet on.', rare: true }],
  },
  {
    id: 'moose', name: 'Moose', latin: 'Alces alces', where: 'Up to its knees near Harvest Farm, Mirror Lake and Geyser Basin.', when: 'Any time there is a pond to stand in.', hint: 'Very tall. Often damp.',
    line: 'Looks assembled from the parts of three other animals. It knows, and it is cross about it.', homes: homesOf('moose'), on: 'water', turn: 0.5, fill: 1.05,
    draw: either(beast('moose', { act: LOOK, at: 2.4, look: LEADER, wet: 0.3, up: 0.3 }), { swim: beast('moose', { on: true, look: LEADER, wet: 1.1 }), ghost: beast('moose', { act: CALM, at: 2.2, on: true, look: LEADER, wet: 0.2, coat: 'moose/ghost' }), eyes: beast('moose', { act: LOOK, at: 2.4, look: LEADER, wet: 0.3 }) }),
    more: [{ id: 'swim', name: 'In deep water', hint: 'It would rather wade across than go round.' }, EYES, { id: 'ghost', name: 'A ghost moose', hint: 'Pale all over, and no quieter for it.', rare: true }],
  },
  {
    id: 'bear', name: 'Bear', latin: 'Ursus arctos', where: 'Red Canyon, Granite Valley, Fern Gorge and anywhere with a bin.', when: 'All day. Do not check at night.', hint: 'If you can see its claws, that will do.',
    line: 'The rangers advise you to make yourself look large. The bear has been doing it for longer.', homes: homesOf('bear'), on: 'woods', turn: 0.55, fill: 1,
    draw: either(beast('bear', { at: 2.25, on: true, n: 2 }), { cub: all(beast('bear', { at: 2.4, on: true, n: 2, look: YOUNG, x: 0.2, z: -0.55 }), beast('bear', { act: LOOK, at: 2, n: 2, x: -0.3, z: 0.8 })), up: beast('bear', { act: WARN, at: 0.42, n: 2, down: 0 }), black: beast('bear', { at: 2.25, on: true, n: 8 }), spirit: beast('bear', { at: 2.25, on: true, coat: 'bear/spirit' }) }),
    more: [{ id: 'cub', name: 'A cub', hint: 'Lovely. Now find out where its mother is.' }, { id: 'up', name: 'On its hind legs', hint: 'It is only having a better look at you.' }, { id: 'black', name: 'A black one', hint: 'The same bear in evening dress.' }, { id: 'spirit', name: 'A spirit bear', hint: 'The colour of cream, and very seldom seen.', rare: true }],
  },
  {
    id: 'elk', name: 'Elk', latin: 'Cervus canadensis', where: 'Granite Valley, the Giant Grove and the woods by Maple Mill.', when: 'All day, and heard from further off in autumn.', hint: 'Listen for somebody blowing a rusty trumpet.',
    line: 'Grows a coat stand on its head every spring, fights about it all autumn, and drops it in the winter.', homes: homesOf('elk'), on: 'grove', turn: 0.45, fill: 1.08,
    draw: either(beast('elk', { act: LOOK, at: 2.5, up: 0.7 }), { bull: beast('elk', { act: LOOK, at: 2.5, look: LEADER, up: 0.7 }), calf: all(beast('elk', { act: LOOK, at: 2.2, look: YOUNG, z: -0.5 }), beast('elk', { act: CALM, at: 6, x: 0.3, z: 0.8, down: 1 })) }),
    more: [{ id: 'bull', name: 'A bull', hint: 'The one with the antlers. You will know.' }, { id: 'calf', name: 'A calf', hint: 'Spotted, and at the back.' }],
  },
  {
    id: 'deer', name: 'Mule deer', latin: 'Odocoileus hemionus', where: 'Woodland edges, from Mirror Lake to Lighthouse Point.', when: 'All day, until you step on something.', hint: 'Go slowly. Then go more slowly than that.',
    line: 'Has ears like a mule, the nerve of a deer, and an opinion about your footsteps.', homes: homesOf('deer'), on: 'woods', turn: 0.4, fill: 1.05,
    draw: either(beast('deer', { act: LOOK, at: 2.6, look: LEADER, up: 1 }), { fawn: beast('deer', { act: LOOK, at: 2.2, look: YOUNG }), tail: beast('deer', { act: BOLT, at: 1.75, on: true, yaw: 0.7 }), eyes: beast('deer', { act: LOOK, at: 2.6, look: LEADER, up: 1 }), white: beast('deer', { act: LOOK, at: 2.6, look: LEADER, up: 1, coat: 'deer/white' }) }),
    more: [{ id: 'fawn', name: 'A fawn', hint: 'Told to keep still. Mostly does.' }, { id: 'tail', name: 'Going', hint: 'The view most people get.' }, EYES, { id: 'white', name: 'A white hart', hint: 'In the old stories it leads you somewhere. Here it is usually Maple Mill.', rare: true }],
  },
  {
    id: 'goat', name: 'Mountain goat', latin: 'Oreamnos americanus', where: 'Thunder Peaks, and anything else with a drop.', when: 'Whenever you are out of breath.', hint: 'Look up. No, further up.',
    line: 'Not strictly a goat. Not strictly allowed up there either.', homes: homesOf('goat'), on: 'crags', turn: 0.5, fill: 1.02,
    draw: either(beast('goat', { act: LOOK, at: 2.4 }), { kid: all(beast('goat', { act: LOOK, at: 2.4, look: YOUNG, x: -0.1, z: -0.6 }), beast('goat', { act: LOOK, at: 2.4, x: 0.3, z: 0.4 })), leap: beast('goat', { act: BOLT, at: 1.62, on: true }), black: beast('goat', { act: LOOK, at: 2.4, coat: 'goat/black' }) }),
    more: [{ id: 'kid', name: 'A kid', hint: 'Doing the same thing, on shorter legs.' }, { id: 'leap', name: 'In mid leap', hint: 'Come a bit too close, below a ledge.' }, { id: 'black', name: 'A black one', hint: 'Every family has one. This is that one.', rare: true }],
  },
  {
    id: 'cow', name: 'Cow', latin: 'Bos taurus', where: 'Harvest Farm, and the grass this side of the fence.', when: 'All day, and it has nowhere else to be.', hint: 'It will find you before you find it.',
    line: 'The only animal on the island with a job. It is chewing.', homes: homesOf('cow'), on: 'farm', turn: 0.4, fill: 1,
    draw: either(beast('cow', { act: LOOK, at: 2.2, n: 3 }), { calf: all(beast('cow', { act: LOOK, at: 2.2, n: 3, look: YOUNG, z: -0.8 }), beast('cow', { act: LOOK, at: 2.2, n: 3, x: 0.4, z: 0.7 })), lie: beast('cow', { act: SLEEP, at: 5, n: 3 }), roan: beast('cow', { act: LOOK, at: 2.2, n: 3, coat: 'cow/roan' }) }),
    more: [{ id: 'calf', name: 'A calf', hint: 'All knees.' }, { id: 'lie', name: 'Lying down', hint: 'Said to mean rain. It has never been right.' }, { id: 'roan', name: 'A blue roan', hint: 'Blue, if you squint. The farmer always does.', rare: true }],
  },
  ...RIDDEN,
  {
    id: 'fox', name: 'Red fox', latin: 'Vulpes vulpes', where: 'Any wood, and most hedges.', when: 'All hours, but dressed for winter in winter.', hint: 'Orange, busy, and just leaving.',
    line: 'Buries its lunch in forty places and remembers thirty. The rest are now trees.', homes: homesOf('fox'), on: 'woods', turn: 0.4, fill: 1,
    draw: either(beast('fox', { act: LOOK, at: 2.4, n: 0 }), { silver: beast('fox', { act: LOOK, at: 2.4, n: 1 }), pounce: beast('fox', { act: BOLT, at: 1.72, on: true, n: 0 }), eyes: beast('fox', { act: LOOK, at: 2.4, n: 0 }), winter: beast('fox', { act: LOOK, at: 2.4, n: 0, coat: 'fox/winter' }) }),
    more: [{ id: 'pounce', name: 'Pouncing', hint: 'Straight up, then head first. Be patient.' }, { id: 'silver', name: 'A silver one', hint: 'Still called a red fox. It has stopped arguing.' }, EYES, { id: 'winter', name: 'In its winter coat', hint: 'Only when there is snow to match.' }],
  },
  {
    id: 'rabbit', name: 'Cottontail', latin: 'Sylvilagus floridanus', where: 'Meadows with holes in. The Maze, too, where it knows the way.', when: 'All day, a few metres at a time.', hint: 'Watch the grass. The grass is watching back.',
    line: 'Freezes when it is frightened, in the belief that you cannot see it. Be polite.', homes: homesOf('rabbit'), on: 'meadow', turn: 0.45, fill: 0.92,
    draw: either(beast('rabbit', { act: CALM, at: 7, n: 0, down: 0, up: 0 }), { up: beast('rabbit', { act: LOOK, at: 2.4, n: 0 }), hole: beast('rabbit', { act: HIDE, at: 1.6, on: true, n: 0 }), white: beast('rabbit', { act: CALM, at: 7, n: 4, down: 0 }) }),
    more: [{ id: 'up', name: 'Sitting up', hint: 'It does this just before the next one.' }, { id: 'hole', name: 'Off down its hole', hint: 'Late for something, evidently.' }, { id: 'white', name: 'A white one', hint: 'Somebody has lost a magician.' }],
  },
  {
    id: 'marmot', name: 'Marmot', latin: 'Marmota flaviventris', where: 'Among the rocks on Thunder Peaks and in Granite Valley.', when: 'All day. In theory it sleeps for eight months.', hint: 'If something whistles at you, look down.',
    line: 'Whistles when it sees danger. It has decided that you are danger.', homes: homesOf('marmot'), on: 'crags', turn: 0.55, fill: 0.95,
    draw: either(beast('marmot', { act: CALM, at: 7, n: 0, down: 0 }), { up: beast('marmot', { act: LOOK, at: 2.6, n: 0 }), pup: all(beast('marmot', { act: LOOK, at: 2.6, n: 0, look: YOUNG, z: -0.4 }), beast('marmot', { act: LOOK, at: 2.6, n: 0, x: 0.12, z: 0.25 })), black: beast('marmot', { act: LOOK, at: 2.6, n: 0, coat: 'marmot/black' }) }),
    more: [{ id: 'up', name: 'On lookout', hint: 'Upright, with its paws folded, like a butler.' }, { id: 'pup', name: 'A pup', hint: 'Half the size, and the same whistle.' }, { id: 'black', name: 'A black one', hint: 'There are a few in the Tetons, and sometimes there is one here.', rare: true }],
  },
  {
    id: 'raccoon', name: 'Raccoon', latin: 'Procyon lotor', where: 'Anywhere people leave things: farms, mills, the Boardwalk.', when: 'All hours, and never when you are counting your things.', hint: 'Check your bags.',
    line: 'Wears a mask, has very good hands, and was nowhere near your cabin last night.', homes: homesOf('raccoon'), on: 'yard', turn: 0.55, fill: 0.95,
    draw: either(beast('raccoon', { act: LOOK, at: 2.3 }), { loot: beast('raccoon', { act: BOLT, at: 1.8, on: true, load: true }), eyes: beast('raccoon', { act: LOOK, at: 2.3 }), blond: beast('raccoon', { act: LOOK, at: 2.3, coat: 'raccoon/blond' }) }),
    more: [{ id: 'loot', name: 'With something of yours', hint: 'Put something down, and turn your back.' }, EYES, { id: 'blond', name: 'A blond one', hint: 'The mask is harder to see. It is counting on that.', rare: true }],
  },
  {
    id: 'beaver', name: 'Beaver', latin: 'Castor canadensis', where: 'By its lodge, near Harvest Farm, Mirror Lake or Granite Valley.', when: 'All day. It is behind on a dam.', hint: 'Look for a stump with teeth marks, then for the teeth.',
    line: 'Cannot hear running water without wanting to do something about it.', homes: homesOf('beaver'), on: 'water', turn: 0.5, fill: 0.95,
    draw: either(beast('beaver', { act: LOOK, at: 2.2, n: 0 }), { branch: beast('beaver', { at: 2.2, on: true, n: 1, wet: 0.24 }) }),
    more: [{ id: 'branch', name: 'Bringing a branch', hint: 'Out in the water, and going home with it.' }],
  },
  {
    id: 'armadillo', name: 'Armadillo', latin: 'Tolypeutes tricinctus', where: 'The desert, from Red Canyon to Dry Gulch.', when: 'All day, unless it has seen you.', hint: 'It may look like a ball. Do not kick it.',
    line: 'Its whole plan is to become a ball. So far it is winning.', homes: homesOf('armadillo'), on: 'desert', turn: 0.45, fill: 0.92,
    draw: either(beast('armadillo', { at: 2.2, on: true }), { ball: beast('armadillo', { act: BALL, at: 2 }), pink: beast('armadillo', { at: 2.2, on: true, coat: 'armadillo/pink' }) }),
    more: [{ id: 'ball', name: 'Rolled up', hint: 'Say hello, from about five metres.' }, { id: 'pink', name: 'A pink one', hint: 'There is a fairy armadillo, and it is pink, and that is not made up.', rare: true }],
  },
  {
    id: 'crab', name: 'Shore crab', latin: 'Grapsus grapsus', where: 'Every beach.', when: 'All day, a little to one side.', hint: 'Look at the sand for longer than you would like.',
    line: 'Goes everywhere sideways and still gets there before you.', homes: homesOf('crab'), on: 'beach', turn: 1.1, fill: 0.9,
    draw: either(beast('crab', { act: LOOK, at: 2, n: 0 }), { blue: beast('crab', { act: LOOK, at: 2, n: 2 }), sunk: beast('crab', { act: HIDE, at: 0.28, n: 0 }), gold: beast('crab', { act: LOOK, at: 2, n: 0, coat: 'crab/gold' }) }),
    more: [{ id: 'blue', name: 'A blue one', hint: 'About one in three, and they all think they are special.' }, { id: 'sunk', name: 'Going under', hint: 'Walk up to one as if you mean it.' }, { id: 'gold', name: 'A golden one', hint: 'Do not tell the pirates.', rare: true }],
  },
  {
    id: 'seal', name: 'Harbour seal', latin: 'Phoca vitulina', where: 'Quiet beaches: Smugglers’ Cove, and the shore by the Boardwalk.', when: 'All day, lying down.', hint: 'A rock that sighs.',
    line: 'Graceful in the water. On land it is a sofa being moved.', homes: homesOf('seal'), on: 'beach', turn: 0.5, fill: 1,
    draw: either(beast('seal', { act: LOOK, at: 2.2, n: 1 }), { pup: beast('seal', { act: LOOK, at: 2.2, n: 1, look: YOUNG }), back: beast('seal', { act: SLEEP, at: 5, n: 3 }) }),
    more: [{ id: 'pup', name: 'A pup', hint: 'It is fine. Its mother is shopping.' }, { id: 'back', name: 'On its back', hint: 'Asleep in the sun, with nothing to hide.' }],
  },
];
export const LAND: Chapter = { id: 'land', name: 'On foot', about: 'Fur, hooves and a certain amount of shell.', c: '#6aa84a', pages: PAGES };
