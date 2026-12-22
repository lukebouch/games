// The chapter of the field guide for what grows wild: a page for each of plants.ts, which says what it is and never what it does. That is on the page as something more to find, by eating it.
import type { Rig } from '../../../kit/three/rig.ts';
import type { Ground } from '../guide/grounds.ts';
import type { Chapter, Page } from '../guide/page.ts';
import { OUTFITS, POSE, fighter } from '../../paintball/models.ts';
import { hash } from '../toys/craft.ts';
import { GREEN, PICKED, RIPE, plant, type State } from './models.ts';
import { FROG, FROST, GLOW, HEAD, HONK, HOP, HOT, ITCH, LIGHT, LUNGS, REEK, SLIP, STUCK, numberOf, type Effect, type Id } from './plants.ts';
import { altered } from './worn.ts';

/** What `glimpse` is given for a plant, and for having eaten it, or trodden on it. */
export const pageOf = (id: Id) => `plant:${id}`, eatenOf = (id: Id) => `plant:${id}/${id === 'puffball' ? 'burst' : 'eaten'}`;
/** What spores look like. */
export const SPORES = '#a37a3a';
const PUFFS = ['#cfae74', '#b98f50', SPORES];

const dull = () => {};
const one = (r: Rig, id: Id, state: State, x: number, z: number, k: number, n: number) => { r.push().move(x, 0, z).scale(k); plant(r, numberOf(id), { n, state, far: false, when: id === 'ice' ? 3 : 1, white: false, shine: dull }); r.pop(); };
/** One ready to pick, with one that isn't behind it. */
const patch = (id: Id, tall: number) => (r: Rig) => {
  // Honey is on a tree, which has to be there for it to be on.
  if (id === 'honey') { r.push().move(0, -0.95, 0).up(0.84, 1.5, 0.7, '#6f4d33', 0, 0.75, -0.37).up(0.7, 1.5, 0.84, '#7d5838', 0, 0.75, -0.45); one(r, id, RIPE, 0, 0, 1, 3); r.pop(); return; }
  one(r, id, RIPE, 0, 0, 1, 3); one(r, id, GREEN, -0.62 * tall, -0.42 * tall, 0.8, 8);
};
/** Somebody who has had one, a while into it. */
const diner = (k: Effect, more: Partial<typeof POSE> = {}, up = 0) => (r: Rig) => {
  const wear = altered(OUTFITS[1], { k, id: 1, on: 1, t: 2.3, air: !!more.air, jolt: 0.6, shine: dull });
  r.push().move(0, up, 0).ry(-0.45); fighter(r, { ...POSE, c: '#2f7de0', team: -1, bare: true, stride: 0.2, pace: 0.5, ...more, wear }); r.pop();
};
/** What is left of one, and what was in it. */
const burst = (r: Rig) => {
  one(r, 'puffball', PICKED, 0, 0, 1, 3);
  for (let i = 0; i < 110; i++) { const h = Math.sqrt(hash(i, 5)), a = i * 2.4, d = (0.1 + 0.95 * h * h) * Math.sqrt(hash(i, 9)), w = 0.26 - 0.13 * h * hash(i, 4); r.push().move(Math.cos(a) * d, 0.3 + 1.25 * h - 0.35 * d, Math.sin(a) * d).ry(a).rx(h * 2).box(w, w, w, PUFFS[i % 3]).pop(); }
};

type About = Omit<Page, 'id' | 'draw' | 'more'> & { eaten: string; ask: string; does: (r: Rig) => void; /** How tall it is in its picture. */ tall?: number; night?: true; over?: Ground };
const of = (id: Id, { eaten, ask, does, tall = 1, night, over, ...p }: About): Page => {
  const plain = patch(id, tall);
  return { turn: -0.9, ...p, id: pageOf(id), draw: (r, more) => (more ? does : plain)(r), more: [{ id: id === 'puffball' ? 'burst' : 'eaten', name: eaten, hint: ask, fill: 1, ...(night ? { night } : {}), ...(over ? { on: over } : {}) }] };
};
const PAGES: readonly Page[] = [
  of('pepper', { name: 'Dragon pepper', latin: 'Capsicum draconis', where: 'The desert, wherever there is least shade.', when: 'Spring to autumn.', line: 'Sold in one shop, from behind glass. The shop has moved twice.', hint: 'Something red, in the desert, minding its own business.', on: 'desert', eaten: 'On fire, and in a hurry', ask: 'It is only a pepper. What is the worst it could do?', does: diner(HOT, { pace: 1, stride: 0.25 }) }),
  of('lantern', { name: 'Lantern cap', latin: 'Mycena lucerna', where: 'The floors of caves and old mines.', when: 'All year. Nobody has told it which month it is.', line: 'Miners used to read by it. Mostly letters asking when they were coming up.', hint: 'Go somewhere dark and see what is not.', on: 'crags', tall: 0.8, eaten: 'Easily found in the dark', ask: 'Somebody has to try it.', does: diner(GLOW), night: true }),
  of('clock', { name: 'Dandelion clock', latin: 'Taraxacum horologium', where: 'Open meadows.', when: 'Spring and summer, and the odd one in autumn.', line: 'Blow on it to tell the time. It is usually about four.', hint: 'Round, white, and gone if you sneeze.', on: 'meadow', eaten: 'Not entirely on the ground', ask: 'Nobody has ever eaten one twice by accident.', does: diner(LIGHT, { air: true }, 0.55) }),
  of('garlic', { name: 'Wild garlic', latin: 'Allium ursinum', where: 'Under the trees, all over the floor.', when: 'Spring, and what is left of it in summer.', line: 'Named after bears, who dig it up in March and never bring enough for everyone.', hint: 'White stars, in the woods, in spring.', on: 'grove', tall: 0.6, eaten: 'Dining alone', ask: 'Lovely in a soup. Has anybody tried it without the soup?', does: diner(REEK) }),
  of('honey', { name: 'Wild honey', latin: 'Mel sine permissu', where: 'High on the trunks of the older trees.', when: 'Spring to autumn, and best in summer.', line: 'Made by forty thousand bees, none of whom were asked. Not strictly a plant. Nor are they.', hint: 'One of these trees is humming.', on: 'branch', turn: -1.2, eaten: 'Attached to the place', ask: 'The bees have said nothing, but they are watching.', does: diner(STUCK), over: 'woods' }),
  of('grape', { name: 'Sea grapes', latin: 'Caulerpa vinifera', where: 'The bed of the sea, in the shallows.', when: 'All year.', line: 'Not a grape. It has been made into a wine, once, by a man who now makes rope.', hint: 'There is a vineyard down there, of a sort.', on: 'bed', under: true, eaten: 'A very large breath', ask: 'Best eaten where they grow, which is the difficulty.', does: diner(LUNGS) }),
  of('puffball', { name: 'Giant puffball', latin: 'Calvatia gigantea', where: 'Where the woods stop and the grass starts.', when: 'Summer and autumn.', line: 'Holds seven million million spores, and is being very careful with them.', hint: 'Somebody has left a football by the wood.', on: 'meadow', tall: 0.7, eaten: 'All seven million million', ask: 'Whatever you do, look where you are going.', does: burst }),
  of('bean', { name: 'Jumping bean', latin: 'Phaseolus impatiens', where: 'Stony ground in the desert.', when: 'Spring to autumn.', line: 'It taps on the inside of the pod. Tap back and it stops, and you can tell it is thinking.', hint: 'Something is knocking, in the desert, to be let out.', on: 'desert', eaten: 'No longer able to stand still', ask: 'It wants to be let out. It does not say where.', does: diner(HOP, { air: true }, 0.35) }),
  of('jack', { name: 'Slippery Jack', latin: 'Suillus luteus', where: 'Needles, under the tall pines.', when: 'Autumn, and the end of summer.', line: 'Always looks as if somebody has just licked it. Nobody will say who.', hint: 'Brown, shiny, and under a pine.', on: 'woods', tall: 0.6, eaten: 'Unable to stop', ask: 'Good fried, they say. They do not say what happened next.', does: diner(SLIP, { pace: 1, stride: 0.55 }) }),
  of('ice', { name: 'Iceberry', latin: 'Rubus glacialis', where: 'Snow. On the peaks, or anywhere in winter.', when: 'Winter, and all year up at the top.', line: 'Stays fresh for four hundred years. Then it is best before the Tuesday.', hint: 'Blue, in all that white.', on: 'snow', tall: 0.7, eaten: 'Bad news for puddles', ask: 'Go on. Mind your teeth.', does: diner(FROST) }),
  of('frogbit', { name: 'Frogbit', latin: 'Hydrocharis morsus-ranae', where: 'Ponds, and any water that has stopped for a rest.', when: 'Spring to autumn.', line: 'A water lily that never grew up. There is usually somebody living under it.', hint: 'Small, round, and floating where nothing is going anywhere.', on: 'water', tall: 0.6, eaten: 'Something of the frog', ask: 'It means bitten by frogs. They seem all right.', does: diner(FROG, { crouch: 0.5 }) }),
  of('goosegrass', { name: 'Goosegrass', latin: 'Galium aparine', where: 'Along walls, hedges and fences.', when: 'Spring and summer, and hanging on in autumn.', line: 'Sticks to socks, to dogs and, in one well-known case, to a mayor.', hint: 'Look along a hedge, and then at your socks.', on: 'farm', eaten: 'A bit of a goose', ask: 'Geese swear by it.', does: diner(HONK) }),
  of('rosehip', { name: 'Rosehip', latin: 'Rosa canina', where: 'Dunes, and the backs of beaches.', when: 'Autumn and winter, when the roses have gone home.', line: 'Full of vitamin C, and picked every year by children with brothers.', hint: 'Whatever becomes of a rose in the winter?', on: 'beach', tall: 1.2, eaten: 'Itching, all over', ask: 'Very good for you. That is all anyone will say.', does: diner(ITCH) }),
  of('nameless', { name: 'The berry nobody has named', latin: 'Bacca sine nomine', where: 'As far from everybody as it can get.', when: 'It varies.', line: 'Discovered eleven times. Each letter about it stops halfway down the page.', hint: 'Go where there is nothing on the map.', on: 'peaks', eaten: 'Different every time', ask: 'You might be the first to finish the sentence.', does: diner(HEAD) }),
];
export const ROOTED: Chapter = { id: 'plants', name: 'Rooted to the spot', about: 'They will not run away. Whether you do afterwards is another matter.', c: '#c2566e', pages: PAGES };
