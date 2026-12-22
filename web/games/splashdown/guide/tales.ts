// The last chapter: the legends, one of which is about in each match.
import { LEGENDS } from '../wildlife/legends.ts';
import { LOOK, WARN, YIELD } from '../wildlife/way.ts';
import { either } from './land.ts';
import type { Chapter, Page } from './page.ts';
import { fable } from './poses.ts';

const CROSS = { id: 'cross', name: 'Upset', hint: 'Not recommended.' } as const, DONE = { id: 'done', name: 'Having had enough', hint: 'It takes a good deal of water, and usually company.' } as const;
const tale = (kind: number, p: Omit<Page, 'draw' | 'homes'> & Partial<Pick<Page, 'draw'>>): Page => ({ homes: LEGENDS[kind].homes, draw: either(fable(kind), { cross: fable(kind, WARN, 0.7, { cross: 1, warn: 1 }), done: fable(kind, YIELD, 1.9, { over: true, hurt: 1 }) }), more: [CROSS, DONE], ...p });
const PAGES: readonly Page[] = [
  tale(0, { id: 'mossy', name: 'Old Mossy', latin: 'Truncus dubius', where: 'Mirror Lake.', when: 'On mornings when the lake has one more log than usual.', line: 'Officially, it is a log. The log would like that in writing.', hint: 'Count the logs in the lake. Count them again.', on: 'water', turn: 0.45, fill: 1.02 }),
  tale(1, { id: 'bigfoot', name: 'Bigfoot', latin: 'Pes maximus', where: 'The Giant Grove, behind the tree you are looking at.', when: 'Never when the camera is ready.', line: 'Shy, enormous, and never yet in focus. This picture cost us a camera.', hint: 'Follow the footprints. Bring a tape measure.', on: 'grove', turn: 0.6, fill: 1.08 }),
  tale(2, { id: 'yeti', name: 'The Yeti', latin: 'Homo nivis iratus', where: 'Thunder Peaks, above the snow line.', when: 'When you can hear something rolling.', line: 'Makes snowballs the size of a shed. It only wants somebody to play with.', hint: 'There are very large snowmen up there. Who made them?', on: 'snow', turn: 0.6, fill: 1.08 }),
  tale(3, { id: 'hermit', name: 'The Hermit', latin: 'Pagurus mansionis', where: 'A long beach, looking like a beach hut.', when: 'When there is a hut where there wasn’t one.', line: 'A crab that outgrew every shell it could find and moved into property.', hint: 'Knock before you go in. Better still, do not go in.', on: 'beach', turn: 0.9, fill: 1.05 }),
  tale(4, { id: 'thunderbird', name: 'The Thunderbird', latin: 'Avis tonans', where: 'Over Thunder Peaks, which is why they are called that.', when: 'Thunder on a clear day.', line: 'The weather office has asked it to give notice. It has given them a feather.', hint: 'If that was thunder, where is the cloud?', on: 'peaks', turn: 0.6, tip: 0.5, fill: 1.15 }),
  tale(5, { id: 'jackalope', name: 'The Golden Jackalope', latin: 'Lepus temperamentalus', where: 'The desert round Dry Gulch, a moment ago.', when: 'Then.', line: 'Half hare, half antelope, all gone. It can do any voice it likes, and likes yours.', hint: 'Something gold went by. That was it.', on: 'desert', turn: 0.45, fill: 1, draw: either(fable(5, LOOK, 1.4), { done: fable(5, YIELD, 1.9, { over: true, hurt: 1 }) }), more: [DONE] }),
];
export const TALES: Chapter = { id: 'tales', name: 'Tall stories', about: 'People swear they saw these. So may you.', c: '#8f5fc0', pages: PAGES };
