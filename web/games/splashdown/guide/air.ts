// The second chapter: whatever has wings, even those that would sooner run.
import { LEADER, YOUNG } from '../wildlife/kinds.ts';
import { BOLT, CALM, FLY, LOOK, PERCH, SOAR } from '../wildlife/way.ts';
import { either, homesOf } from './land.ts';
import type { Chapter, Page } from './page.ts';
import { all, beast, caught, gull } from './poses.ts';

const PAGES: readonly Page[] = [
  {
    id: 'duck', name: 'Mallard', latin: 'Anas platyrhynchos', where: 'Mirror Lake, Harvest Farm and Granite Valley, on the water.', when: 'All day, and delighted when it rains.', hint: 'Follow the laughing.',
    line: 'Half of it is always in the water. Which half depends on lunch.', homes: homesOf('duck'), on: 'water', turn: 0.45, fill: 0.95,
    draw: either(beast('duck', { at: 2.2, on: true, n: 0, wet: 0.12 }), { drake: beast('duck', { at: 2.2, on: true, look: LEADER, wet: 0.12 }), duckling: all(beast('duck', { at: 2.2, on: true, look: YOUNG, wet: 0.12, z: -0.35 }), beast('duck', { at: 2.5, on: true, look: YOUNG, wet: 0.12, x: 0.08, z: 0 }), beast('duck', { at: 2.8, on: true, look: YOUNG, wet: 0.12, z: 0.35 })), dabble: beast('duck', { act: CALM, at: 6.1, n: 0, look: LEADER, wet: 0.02 }) }),
    more: [{ id: 'drake', name: 'A drake', hint: 'The one with the green head and nothing to do.' }, { id: 'duckling', name: 'Ducklings', hint: 'In a line, more or less.' }, { id: 'dabble', name: 'Bottom up', hint: 'Wait. There it goes.' }],
  },
  {
    id: 'goose', name: 'Canada goose', latin: 'Branta canadensis', where: 'Lawns, lakesides and the middle of the path.', when: 'All day, and it was here first.', hint: 'You will hear about it.',
    line: 'Mates for life. Holds grudges for longer.', homes: homesOf('goose'), on: 'meadow', turn: 0.5, fill: 1,
    draw: either(beast('goose', { act: LOOK, at: 2.4 }), { air: beast('goose', { act: FLY, at: 5.1 }) }), more: [{ id: 'air', name: 'On the wing', hint: 'Walk toward several, quickly, and then apologise.', on: 'sky', tip: 0.3 }],
  },
  {
    id: 'crow', name: 'Crow', latin: 'Corvus brachyrhynchos', where: 'Dry Gulch, Harvest Farm, and wherever there is a good view.', when: 'All day. They are taking notes.', hint: 'Black, and discussing you.',
    line: 'Never forgets a face, and tells its friends about yours.', homes: homesOf('crow'), on: 'post', turn: 0.5, fill: 0.95,
    draw: either(beast('crow', { act: LOOK, at: 2.4 }), { air: all(beast('crow', { act: FLY, at: 5.15 }), beast('crow', { act: FLY, at: 5.3, x: 0.7, z: 0.8, k: 0.9 })), white: beast('crow', { act: LOOK, at: 2.4, coat: 'crow/white' }) }),
    more: [{ id: 'air', name: 'All up at once', hint: 'Somebody has to be the one to disturb them.', on: 'sky', tip: 0.3 }, { id: 'white', name: 'A white one', hint: 'The others say nothing, and that says a lot.', rare: true }],
  },
  {
    id: 'pelican', name: 'White pelican', latin: 'Pelecanus erythrorhynchos', where: 'Stilt Town, the Boardwalk, and by the Kelp Forest.', when: 'All day, near anybody holding a fish.', hint: 'Nose to the sea, and what a nose.',
    line: 'Its bill holds more than its belly can. So does the café’s.', homes: homesOf('pelican'), on: 'beach', turn: 0.45, fill: 1,
    draw: either(beast('pelican', { act: LOOK, at: 2.4 }), { air: beast('pelican', { act: FLY, at: 5.1 }), rosy: beast('pelican', { act: LOOK, at: 2.4, coat: 'pelican/rosy' }) }),
    more: [{ id: 'air', name: 'On the wing', hint: 'It looks as though it will not work, and then it does.', on: 'sky', tip: 0.3 }, { id: 'rosy', name: 'A rosy one', hint: 'Either a visitor from abroad, or it has been at the prawns.', rare: true }],
  },
  {
    id: 'macaw', name: 'Macaw', latin: 'Ara macao', where: 'The Lost Temple, and the tallest trees of the Giant Grove.', when: 'All day, loudly.', hint: 'Follow the noise up into the leaves.',
    line: 'Can live for sixty years and say about ten things. Seven are rude.', homes: homesOf('macaw'), on: 'branch', turn: 0.6, fill: 0.95,
    draw: either(beast('macaw', { act: PERCH, at: 2.2, n: 0 }), { blue: beast('macaw', { act: PERCH, at: 2.2, n: 1 }), green: beast('macaw', { act: PERCH, at: 2.2, n: 2 }), hyacinth: beast('macaw', { act: PERCH, at: 2.2, n: 0, coat: 'macaw/hyacinth' }) }),
    more: [{ id: 'blue', name: 'A blue and yellow one', hint: 'They sit together. Count colours, not birds.' }, { id: 'green', name: 'A green one', hint: 'The hard one. It is a parrot in a tree.' }, { id: 'hyacinth', name: 'A hyacinth macaw', hint: 'Blue from end to end, and a long way from home.', rare: true }],
  },
  {
    id: 'eagle', name: 'Bald eagle', latin: 'Haliaeetus leucocephalus', where: 'Over Thunder Peaks, Granite Valley, the Sea Fort and Lighthouse Point.', when: 'All day, going round and round.', hint: 'Look straight up, or borrow a scope.',
    line: 'Not bald. Nobody has dared to put that right.', homes: homesOf('eagle'), on: 'peaks', turn: 0.5, tip: 0.6, fill: 1.12,
    draw: either(beast('eagle', { act: SOAR, at: 3 }), { fish: all(beast('eagle', { act: SOAR, at: 3 }), r => { r.push().move(0, -0.42, 0.1).scale(0.8); caught('trout', 0.3, 0.2)(r); r.pop(); }), gold: beast('eagle', { act: SOAR, at: 3, coat: 'eagle/gold' }) }),
    more: [{ id: 'fish', name: 'With a fish', hint: 'Now and then it has been shopping.', tip: 0.05, fill: 0.95 }, { id: 'gold', name: 'A golden eagle', hint: 'That is a real kind of eagle. This is not what they mean by it.', rare: true }],
  },
  {
    id: 'condor', name: 'California condor', latin: 'Gymnogyps californianus', where: 'Over Red Canyon and Dry Gulch, on the hot air.', when: 'All day, without once flapping.', hint: 'Three metres of wing and no hurry at all.',
    line: 'There were twenty-two left once. There are hundreds now, so please wave.', homes: homesOf('condor'), on: 'sky', turn: 0.5, tip: 0.6, fill: 1.15, draw: either(beast('condor', { act: SOAR, at: 3 })),
  },
  {
    id: 'roadrunner', name: 'Roadrunner', latin: 'Geococcyx californianus', where: 'The desert by Red Canyon, and the road out of it.', when: 'For about a second.', hint: 'You may have seen it already. Check the dust.',
    line: 'Can fly, but has never seen the need. No coyote has ever been in touch.', homes: homesOf('roadrunner'), on: 'desert', turn: 0.4, fill: 0.95,
    draw: either(beast('roadrunner', { act: LOOK, at: 2.4 }), { run: beast('roadrunner', { act: BOLT, at: 1.74, on: true }) }), more: [{ id: 'run', name: 'Flat out', hint: 'Fourteen metres a second. Do try.' }],
  },
  {
    id: 'hen', name: 'Hen', latin: 'Gallus gallus domesticus', where: 'Harvest Farm, and one very lost flock near the Maze.', when: 'All day, underfoot.', hint: 'You are nearly standing on one.',
    line: 'The nearest living relative of Tyrannosaurus rex. It has not forgotten.', homes: homesOf('hen'), on: 'yard', turn: 0.5, fill: 0.92,
    draw: either(beast('hen', { act: LOOK, at: 2.3, n: 1 }), { cock: beast('hen', { act: LOOK, at: 2.3, look: LEADER }), chick: all(beast('hen', { act: LOOK, at: 2.3, look: YOUNG, z: -0.2 }), beast('hen', { act: CALM, at: 7, look: YOUNG, x: 0.1, z: 0.2, down: 1 })), blue: beast('hen', { act: LOOK, at: 2.3, n: 1, coat: 'hen/blue' }) }),
    more: [{ id: 'cock', name: 'The cock', hint: 'He believes the sun comes up because of him.' }, { id: 'chick', name: 'A chick', hint: 'Yellow, and mostly noise.' }, { id: 'blue', name: 'A blue hen', hint: 'A real breed, and one hen in the yard may be it.', rare: true }],
  },
  {
    id: 'bat', name: 'Free-tailed bat', latin: 'Tadarida brasiliensis', where: 'Caves: Smugglers’ Cove, Thunder Peaks, and the mine at Dry Gulch.', when: 'All day inside. Out in a crowd when somebody walks in.', hint: 'Bring a light, and keep your mouth shut.',
    line: 'Eats its own weight in midges every night, and has never been thanked.', homes: homesOf('bat'), on: 'cave', turn: 0.8, fill: 0.95,
    draw: either(beast('bat', { act: FLY, at: 5.1 }), { roost: beast('bat', { act: PERCH, at: 2 }), out: all(...[[0, 0, 0], [0.8, 0.35, 0.7], [-0.75, 0.3, 0.6], [0.35, 0.75, 1.1], [-0.4, -0.35, 0.9]].map(([x, y, z], i) => (r: Parameters<Page['draw']>[0]) => { r.push().move(x, y, z); beast('bat', { act: FLY, at: 5.1 + i * 0.17, k: 0.8, n: i })(r); r.pop(); })), white: beast('bat', { act: FLY, at: 5.1, coat: 'bat/white' }) }),
    more: [{ id: 'roost', name: 'At home', hint: 'The right way up, as far as it is concerned.' }, { id: 'out', name: 'All leaving at once', hint: 'Stand in the way of the door. Duck.' }, { id: 'white', name: 'A white one', hint: 'Like a flying cotton bud. There is a kind in Honduras.', rare: true }],
  },
  {
    id: 'gull', name: 'Gull', latin: 'Larus occidentalis', where: 'The coast, the Deepwater Rig, and wherever fries are sold.', when: 'All day, until the day it isn’t.', hint: 'Have something to eat, outdoors.',
    line: 'There is no such thing as a seagull. There is only a gull, and it has your lunch.', on: 'post', turn: 0.55, fill: 0.9,
    draw: either(gull(0), { hat: all(gull(1, 0.5), r => r.up(0.36, 0.03, 0.36, '#e2452f', 0, 0.42, -0.2).up(0.22, 0.13, 0.22, '#e2452f', 0, 0.42, -0.2)), inland: all(...[[0, 0, 0, 0.6], [0.75, 0.3, 0.7, -0.3], [-0.8, 0.4, 0.8, 0.2], [0.1, 0.8, 1.2, 0.7]].map(([x, y, z, b], i) => gull(1, b, x, y, z, i))) }),
    more: [{ id: 'hat', name: 'In a hat', hint: 'Somebody who was playing until a moment ago.', on: 'sky' }, { id: 'inland', name: 'All going inland', hint: 'If you ever see this one, write it down later. Run now.', on: 'sky', fill: 1.2 }],
  },
];
export const AIR: Chapter = { id: 'air', name: 'With wings', about: 'Most of them will use them if you cough.', c: '#4f9fd0', pages: PAGES };
