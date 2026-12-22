import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { cueAt, chordTone } from '../../../shared/music.ts';
import { PLACES } from '../places.ts';
import { Band, LAP } from './band.ts';
import { BANK, RATE } from './bank.ts';
import { Conductor, PATIENCE, type Now } from './conductor.ts';
import { FINE, type Day } from './day.ts';
import { MOMENTS, unask, want, wanted } from './moments.ts';
import { barSeconds, sayChords, tuningOf } from './music.ts';
import { CALLS, HZ, LOOPS, make, takesOf } from './nature.ts';
import { DISTRICTS, REGIONS, SLACK, distance, districtAt, nearness, type District } from './regions.ts';
import { CALM, barOf, type Note } from './score.ts';
import { closeness } from './closeness.ts';
import { HABITS, LOOPING, Wilds, outdoors, type Around, type Habitual } from './wilds.ts';

// ---- where

test('every place named on the map is well inside a district, and every district has somewhere', () => {
  for (const p of PLACES) assert.ok(nearness(districtAt(p.x, p.z), p.x, p.z) > 0.9, p.name);
  assert.deepEqual([...new Set(REGIONS.map(q => q.is))].sort(), [...DISTRICTS].sort());
});

test('walking about on a border never flips the music, and walking on turns it once', () => {
  // From Mirror Lake to the canyon by way of the line where the two are as near.
  const at = (u: number) => [-73 + (-98 + 73) * u, -52.5 + (54 + 52.5) * u] as const;
  let edge = 0; while (distance('lake', ...at(edge)) < distance('canyon', ...at(edge))) edge += 0.001;
  let d: District = 'lake', turns = 0;
  for (let i = 0; i < 400; i++) { const [x, z] = at(edge + Math.sin(i) * 0.03), to = districtAt(x, z, d); if (to !== d) turns++; d = to; }
  assert.equal(turns, 0);
  for (let u = 0; u <= 1; u += 0.01) { const to = districtAt(...at(u), d); if (to !== d) turns++; d = to; }
  assert.deepEqual([d, turns], ['canyon', 1]);
  assert.ok(SLACK > 0);
});

// ---- what plays

const now = (x: number, z: number, more: Partial<Now> = {}): Now => ({ x, z, moment: null, ring: 0, fight: 0, ...more });
const LAKE = [-73, -52.5] as const, FARM = [8, -21] as const, PEAKS = [-173, -161] as const;

test('it stays with a district a few bars, comes in softly and grows', () => {
  const c = new Conductor();
  assert.equal(c.next(0, now(...LAKE)).at, 'lake');
  // Just over the border.
  assert.equal(c.next(1, now(-13, -30)).at, 'lake', 'too soon to turn');
  const turned = [2, 3, 4, 5, 6, 7].map(n => c.next(n, now(...FARM)));
  assert.equal(turned.at(-1)!.at, 'farm'); assert.equal(turned.at(-1)!.near, 1);
  const first = turned.find(s => s.at === 'farm')!;
  assert.ok(first.near <= 0.5 && first.since > 0);
});

test('a moment takes over at the next bar, counts from when it began, and gives way to where they are now', () => {
  const c = new Conductor();
  c.next(0, now(0, 0, { moment: { moment: 'plane', level: 1 } }));
  const fall = c.next(5, now(...PEAKS, { moment: { moment: 'fall', level: 1 } }));
  assert.deepEqual([fall.moment, fall.began], ['fall', 5]);
  for (let n = 6; n < 12; n++) assert.equal(c.next(n, now(...PEAKS, { moment: { moment: 'canopy', level: 1 } })).began, 6);
  const down = c.next(12, now(...PEAKS));
  assert.deepEqual([down.moment, down.at, down.since], [null, 'peaks', 12], 'met by the tune of where they landed');
});

test('it waits for instruments that haven’t come, though not for ever', () => {
  const c = new Conductor(), missing = () => false;
  c.next(0, now(...LAKE));
  const bars = Array.from({ length: PATIENCE + 1 }, (_, i) => c.next(8 + i, now(...PEAKS), missing).at);
  assert.deepEqual(bars, [...Array(PATIENCE).fill('lake'), 'peaks']);
});

test('the least usual of what is asked for plays, for as long as it is asked for', () => {
  unask();
  assert.equal(wanted(10), null);
  want('canopy', 1, 10); want('surprise', 0.4, 10);
  const first = [...MOMENTS].reverse().find(m => m === 'canopy' || m === 'surprise');
  assert.equal(wanted(10.1)!.moment, first);
  want(first === 'canopy' ? 'surprise' : 'canopy', 0.7, 10.6);
  assert.equal(wanted(10.7)!.level, 0.7);
  assert.equal(wanted(12), null);
});

test('effects are in tune with whatever chord is playing', () => {
  let chord = 0;
  sayChords(() => chord);
  const cue = { mode: 'island', seed: 42, start: 0, from: 0 } as const, root = tuningOf(42).root, pitch = (n: number) => (((n - root) % 12) + 12) % 12;
  assert.equal(cueAt([cue], 5), cue);
  assert.equal(pitch(chordTone(cue, 1, 0)), 0);
  chord = 3;
  assert.equal(pitch(chordTone(cue, 1, 0)), 5);
  sayChords(null);
});

test('the ring is felt as it closes in, and is all there is once it has them', () => {
  const ring = { x: 0, z: 0, r: 100, s: 60, stages: [{ x: 0, z: 0, r: 100, from: 999, to: 999 }, { x: 0, z: 0, r: 50, from: 60, to: 30 }, { x: 0, z: 0, r: 0, from: 10, to: 0 }] };
  assert.equal(closeness(ring, 90, 90, 0), 0, 'it holds still');
  assert.equal(closeness(ring, 90, 130, 0), 1);
  const near = closeness(ring, 45, 70, 0), nearer = closeness(ring, 45, 74, 0);
  assert.ok(near > 0 && nearer > near && nearer < 1);
  assert.equal(closeness(ring, 45, 5, 0), 0);
});

// ---- the band

/** An instrument that plays one long sine, which its loop is a whole number of turns of, so that any step or gap shows. */
const tone = () => { const [, , long, loop] = BANK.strings.notes, zones = BANK.strings.notes, x = new Int16Array(zones.at(-3)! + zones.at(-2)! + 8), w = 2 * Math.PI * Math.round((long - loop) / 125) / (long - loop); for (let i = 0; i < x.length; i++) x[i] = 12000 * Math.sin(i * w); return x; };
test('bars run into each other without a gap, a step or a click, however long each is', () => {
  const band = new Band(), held: Note[] = [{ i: 'strings', n: BANK.strings.notes[0], at: 0, d: 40, g: 0.4, pan: 0 }];
  band.bring('strings', tone());
  const long = [7000, 7014, 6990, 7002], all = new Float32Array(long.reduce((a, b) => a + b) + LAP), seams: number[] = []; let at = 0;
  long.forEach((n, k) => { const [l] = band.play(k ? [] : held, n, n / 4); assert.equal(l.length, n + LAP); for (let i = 0; i < l.length; i++) all[at + i] += l[i]; seams.push(at); at += n; });
  let step = 0, usual = 0;
  for (let i = 2000; i < at; i++) { const d = Math.abs(all[i] - all[i - 1]); if (seams.some(s => i >= s - 1 && i <= s + LAP + 1)) step = Math.max(step, d); else usual = Math.max(usual, d); }
  assert.ok(step < usual * 1.05, `${step} where ${usual} is usual`);
  for (let i = 2000; i < at - 400; i += 200) { let top = 0; for (let j = 0; j < 200; j++) top = Math.max(top, Math.abs(all[i + j])); assert.ok(top > 0.02, `silent at ${i}`); }
});

test('it never clips, however much is played at once', () => {
  const band = new Band(); band.bring('strings', tone());
  const notes: Note[] = Array.from({ length: 60 }, (_, k) => ({ i: 'strings', n: BANK.strings.notes[0] + (k % 12), at: 0, d: 4, g: 0.6, pan: 0 }));
  const [l, r] = band.play(notes, RATE, RATE / 4);
  for (const x of [l, r]) for (const v of x) assert.ok(Math.abs(v) < 1);
});

test('every instrument that is written for is in the bank, as a file', () => {
  const files = readdirSync(new URL('./bank', import.meta.url)), used = new Set(DISTRICTS.flatMap(at => Array.from({ length: 40 }, (_, n) => barOf(3, n, { ...CALM, at }).map(x => x.i)).flat()));
  for (const i of [...used, ...Object.keys(BANK)]) assert.ok(files.includes(`${i}.mp3`), i);
  assert.ok(barSeconds(3) > 2 && barSeconds(3) < 3);
});

// ---- outdoors

const NOWHERE: Around = { woods: 0, open: 0, dry: 0, rock: 0, marsh: 0, sea: 999, still: 999, running: 999, falls: 999, geyser: 999, fire: 999, mill: 999, fair: 999, up: 0, under: 0, cave: false, in: () => 0, cape: 999, parrots: 999, fight: 0, day: FINE };
const night: Day = { ...FINE, hour: 'night' };
/** What calls there in ten minutes. */
function calls(a: Partial<Around>) {
  let n = 1; const chance = () => (n = n * 16807 % 2147483647) / 2147483647, wilds = new Wilds(chance), heard = new Map<Habitual, number>();
  for (let t = 0; t < 600; t += 0.05) wilds.tick(0.05, { ...NOWHERE, ...a }, h => heard.set(h, (heard.get(h) ?? 0) + 1));
  return heard;
}

test('a waterfall, the sea and the fair grow as they near, and are gone well before the far side of the island', () => {
  for (const [loop, of] of [['falls', 'falls'], ['surf', 'sea'], ['crowd', 'fair'], ['geyser', 'geyser'], ['brook', 'running']] as const) {
    const at = (d: number) => LOOPING[loop]({ ...NOWHERE, [of]: d });
    assert.ok(at(2) > at(10) && at(10) > at(20) && at(120) === 0, loop);
  }
  assert.ok(LOOPING.falls({ ...NOWHERE, falls: 60 }) > 0, 'heard from a way off');
});

test('each sort of country has its own voices, and the night has others', () => {
  const wood = calls({ woods: 1 }), dark = calls({ woods: 1, day: night });
  assert.ok(wood.get('bird')! > 30 && wood.get('woodpecker')! > 5 && !wood.has('owl') && !wood.has('gull'));
  assert.ok(dark.get('owl')! > 8 && !dark.has('bird') && LOOPING.crickets({ ...NOWHERE, open: 1, day: night }) > 0 && LOOPING.crickets({ ...NOWHERE, open: 1 }) === 0);
  assert.ok(calls({ sea: 5 }).get('gull')! > 15);
  const temple = calls({ in: d => (d === 'temple' ? 1 : 0) }), peaks = calls({ in: d => (d === 'peaks' ? 1 : 0), rock: 0.4 });
  assert.ok(temple.has('bamboo') && temple.has('whoop') && temple.has('parrot') && peaks.has('eagle') && peaks.has('stones') && peaks.has('raven'));
  assert.ok(calls({ in: d => (d === 'swamp' ? 1 : 0), sea: 3 }).has('creak') && calls({ cape: 20, day: night }).has('foghorn') && !calls({ cape: 20 }).has('foghorn'));
});

test('birds hush in the rain and while there is shooting, and nothing is heard from up in the plane or, much, under water', () => {
  const n = (a: Partial<Around>) => calls({ woods: 1, ...a }).get('bird') ?? 0;
  assert.ok(n({ day: { ...FINE, weather: 'rain', rain: 1 } }) < n({}) / 3 && n({ fight: 1 }) === 0 && n({ up: 200 }) === 0);
  assert.ok(outdoors({ ...NOWHERE, under: 1 }) < 0.1 && outdoors({ ...NOWHERE, cave: true }) < 0.3 && outdoors(NOWHERE) === 1);
  for (const h of Object.values(HABITS)) assert.ok(h.every[0] < h.every[1] && h.loud > 0);
});

test('what nature is made of is sound: as loud as the rest, never past full, and the loops go round without a step', () => {
  for (const what of [...LOOPS, ...CALLS]) {
    const x = make(what), step = Math.abs(x[0] - x[x.length - 1]); let top = 0, usual = 0, sum = 0;
    for (let i = 1; i < x.length; i++) { top = Math.max(top, Math.abs(x[i])); usual = Math.max(usual, Math.abs(x[i] - x[i - 1])); sum += x[i] * x[i]; }
    assert.ok(top <= 0.96 && Math.sqrt(sum / x.length) > 0.01 && x.length > HZ / 2, what);
    if ((LOOPS as string[]).includes(what)) assert.ok(step <= usual, `${what} steps by ${step} as it goes round`);
    else assert.ok(Math.abs(x[0]) < 0.02 && Math.abs(x[x.length - 1]) < 0.02, `${what} begins or ends with a click`);
  }
  assert.notDeepEqual(make('bird', 0).slice(0, 4000), make('bird', takesOf('bird') - 1).slice(0, 4000));
});
