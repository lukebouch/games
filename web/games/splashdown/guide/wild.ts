// What of the island's animals there is to see at any moment: which of the things on its page each is showing, as it is drawn, and the few that are dressed for the occasion.
import type { Light } from '../../../kit/three/boxes.ts';
import type { Rig } from '../../../kit/three/rig.ts';
import { TICK } from '../../../shared/protocol.ts';
import { CATCHES, catchOf } from '../parklife/fish.ts';
import { catching } from '../parklife/fishes.ts';
import type { Hour, Season } from '../skies/today.ts';
import { nowAndThen, type Pose } from '../wildlife/bones.ts';
import { KINDS, LEADER, YOUNG, type Name } from '../wildlife/kinds.ts';
import { animal } from '../wildlife/models.ts';
import { BALL, BOLT, CALM, CHARGE, FLY, HIDE, LEAP, PERCH, SLEEP, SWARM, WARN } from '../wildlife/way.ts';
import { IDS, pageOf } from './book.ts';
import { bare, deal, dull, shine, wear, type Coat } from './coats.ts';
import { facing, glimpse } from './glimpse.ts';

type Told = readonly [id: string, when: (p: Pose) => boolean];
const young = (p: Pose) => p.look === YOUNG, grown = (p: Pose) => p.look !== YOUNG, flies = (p: Pose) => p.act === FLY && p.spread > 0.5, runs = (p: Pose) => (p.act === BOLT || p.act === CHARGE) && p.go > 0.6 && p.look !== YOUNG;
/** The things there are to find on each page, and when an animal is showing one. They go by the same numbers as the models do (beasts.ts, small.ts, fowl.ts), and guide.test.ts holds the two together. */
export const SHOWS: Partial<Record<Name, readonly Told[]>> = {
  bison: [['bison/calf', young], ['bison/run', runs]],
  moose: [['moose/swim', p => p.wet > 0.5]],
  bear: [['bear/cub', young], ['bear/up', p => p.act === WARN && p.rest > 0.15 && p.rest < 0.75], ['bear/black', p => (p.n * 7 >> 2) % 3 === 2]],
  elk: [['elk/bull', p => p.look === LEADER], ['elk/calf', young]],
  deer: [['deer/fawn', young], ['deer/tail', runs]],
  goat: [['goat/kid', young], ['goat/leap', p => p.act === LEAP && p.off > 0]],
  cow: [['cow/calf', young], ['cow/lie', p => p.act === SLEEP && p.lie > 0.6 && grown(p)]],
  fox: [['fox/silver', p => (p.n * 5 >> 1) % 3 === 2], ['fox/pounce', p => p.go < 0.05 && p.act === CALM && nowAndThen(p, 11, 0.7) > 0]],
  rabbit: [['rabbit/up', p => p.go < 0.05 && (p.alert > 0.5 || nowAndThen(p, 9, 1.6) > 0.5)], ['rabbit/hole', p => p.act === HIDE], ['rabbit/white', p => (p.n * 3 >> 1) % 4 === 2]],
  marmot: [['marmot/up', p => p.go < 0.05 && (p.alert > 0.5 || nowAndThen(p, 8, 2.4) > 0.5)], ['marmot/pup', young]],
  raccoon: [['raccoon/loot', p => !!p.load]],
  beaver: [['beaver/branch', p => p.wet > 0 && p.go > 0.3 && (p.n & 1) === 1]],
  armadillo: [['armadillo/ball', p => p.act === BALL || p.act === BOLT && p.go > 0.5]],
  crab: [['crab/blue', p => p.n % 3 === 2], ['crab/sunk', p => p.act === HIDE]],
  seal: [['seal/pup', young], ['seal/back', p => p.act === SLEEP && p.lie > 0.5 && p.n % 3 === 0 && grown(p)]],
  duck: [['duck/drake', p => p.look === LEADER || p.look !== YOUNG && p.n % 3 === 1], ['duck/duckling', young], ['duck/dabble', p => p.wet > 0 && p.go < 0.1 && grown(p) && nowAndThen(p, 9, 2.2) > 0.4]],
  goose: [['goose/air', flies]], crow: [['crow/air', flies]], pelican: [['pelican/air', flies]],
  macaw: [['macaw/blue', p => p.n % 3 === 1], ['macaw/green', p => p.n % 3 === 2]],
  roadrunner: [['roadrunner/run', p => p.act === BOLT && p.go > 0.6]],
  hen: [['hen/cock', p => p.look === LEADER], ['hen/chick', young]],
  bat: [['bat/roost', p => p.act === PERCH], ['bat/out', p => p.act === SWARM]],
};
/** Those whose eyes give light back after dark, and the thing on their page that that is. */
export const EYES: Partial<Record<Name, string>> = { moose: 'moose/eyes', deer: 'deer/eyes', fox: 'fox/eyes', raccoon: 'raccoon/eyes' };
/** How big one counts as being, where that isn't how long it is: things on the wing are known by their wings. */
const SPAN: Partial<Record<Name, number>> = { eagle: 3, condor: 3.6, bat: 1.1, goose: 1.4, pelican: 1.5 };
const SIZES = Object.fromEntries(KINDS.map(k => [k.name, SPAN[k.name] ?? Math.max(...k.size)])) as Record<Name, number>, TALL = Object.fromEntries(KINDS.map(k => [k.name, k.size[2] / 2])) as Record<Name, number>;

let coats: ReadonlyMap<number, Coat> = new Map(), dark = false;
/** The day, and the coats that go with this match: `kinds` is as `wild.kinds` has it, and `seed` any number of the match's own. */
export function dress(kinds: readonly number[], seed: number, season: Season, hour: Hour) { coats = deal(kinds, seed, season === 'winter'); dark = hour === 'night' || hour === 'dusk'; }
export const worn = () => coats;

const TROUT = catchOf('trout');
/** Every now and then an eagle comes by with its shopping, the same for everyone. Seconds between one and the next, and with it. */
const OUT = 105, HOME = 38;
export const shops = (n: number, tick: number) => (tick * TICK + n * 47) % OUT < HOME;

/** Draws one of the animals where the rig is, as wildlife/show.ts has it, and lets the guide know what there is to see of it. `x`, `y` and `z` are its feet. */
export function wildly(boxes: { rig: Rig; light: Light }, name: Name, p: Pose, x: number, y: number, z: number, tick: number) {
  const r = boxes.rig, coat = p.look === YOUNG ? undefined : coats.get(p.n), eyes = dark && p.far < 2 ? EYES[name] : undefined, at = !!eyes && facing(x, z, -r.m[6], -r.m[8]) > 0.5;
  if (coat) wear(r, coat); else if (eyes) shine(r, boxes);
  animal(r, name, p);
  if (coat) bare(r); else if (eyes) dull(r);
  const small = p.look === YOUNG ? 0.65 : 1, size = SIZES[name] * small, mid = y + TALL[name] * small;
  if (name === 'eagle' && p.far < 2 && shops(p.n, tick)) { r.push().move(0, -0.42, 0.1).scale(0.8); catching(r, TROUT, 0.3, Math.sin(p.t * 9) * 0.2); r.pop(); if (glimpse(name, x, mid, z, size)) glimpse('eagle/fish', x, mid, z, size); }
  else if (!glimpse(name, x, mid, z, size)) return;
  const all = SHOWS[name];
  if (all) for (let i = 0; i < all.length; i++) if (all[i][1](p)) glimpse(all[i][0], x, mid, z, size);
  if (coat) glimpse(coat, x, mid, z, size);
  // Only when it looks this way, with its head up.
  if (eyes && at && !coat && p.lie < 0.5 && p.down < 0.5) glimpse(eyes, x, mid, z, size);
}

// ---- Everybody else, each with a line where they are drawn
export const isDark = () => dark;
const TALES = ['mossy', 'bigfoot', 'yeti', 'hermit', 'thunderbird', 'jackalope'] as const, found = (what: string) => TALES.map(t => (IDS.has(`${t}/${what}`) ? `${t}/${what}` : null)), CROSS = found('cross'), DONE = found('done');
/** One of the legends, by its number, `size` metres over all. It has to be come a good deal nearer to than it could be made out from. */
export function legendary(kind: number, x: number, y: number, z: number, size: number, cross: boolean, over: boolean) {
  const near = Math.max(2, size * 0.45);
  const more = over ? DONE[kind] : cross ? CROSS[kind] : null; if (glimpse(TALES[kind], x, y, z, near) && more) glimpse(more, x, y, z, near);
}
/** What each of parklife/fish.ts CATCHES is in the book, and a big one of it. Some live in the sea as well, and have a page there. */
const LINED = CATCHES.map(c => ({ bottle: null, box: null, gun: null, crab: 'reef-crab/line', octopus: 'octopus/line', puffer: 'puffer/line', lantern: 'angler/line' } as Record<string, string | null>)[c.id]).map((id, i) => id === undefined ? `line:${CATCHES[i].id}` : id), BIG = LINED.map(id => id && !id.includes('/') && pageOf(id)?.more?.some(m => m.id === 'big') ? `${id}/big` : null);
/** Something on somebody's line, or held up over their head, where the rig is. `size` is from 0 to 1. Their own they needn't look for. */
export function landed(r: Rig, i: number, size: number, mine: boolean) {
  const id = LINED[i], x = r.m[9], y = r.m[10], z = r.m[11]; if (!id) return;
  glimpse(id, x, y, z, 1.2, mine); if (BIG[i] && size > 0.42) glimpse(BIG[i], x, y, z, 1.2, mine);
}
