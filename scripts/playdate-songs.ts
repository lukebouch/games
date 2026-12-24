// npm run playdate:songs (npm run playdate runs it first)
// Boom Party's soundtrack for the Playdate, which plays offline. web/shared/music.ts works out every note, and this keeps enough of
// them in playdate/boom-party/source/songs.lua for music.lua to play. Run it again after changing the music.
import { writeFileSync } from 'node:fs';
import { BAR, SECTION, SONGS, chordTone, notes, stepLen, type Cue, type Mode, type Note } from '../web/shared/music.ts';
import { TRACKS } from '../web/shared/songs.ts';

const OUT = new URL('../playdate/boom-party/source/songs.lua', import.meta.url);
// Every written song, then two generated ones: a seed picks its song by its remainder (songOf).
const SEEDS = [...TRACKS.keys(), SONGS - 1, 2 * SONGS - 1];
const LOBBIES = [7, 23];
// Sections kept of songs that go on and on. Past the last, they go round from LOOP: written songs repeat exactly from there,
// and generated ones near enough.
const SECTIONS = 8, LOOP = 4;
const JINGLE = 64; // the most steps a jingle can have

// Characters notes are written in: printable, and never ']' so the strings can go in long brackets.
const ABC = [...Array(92).keys()].map(i => String.fromCharCode(35 + i)).filter(c => c !== ']').join('');
const VOICES: string[] = [], DURS: number[] = [], GAINS: number[] = [];
const round = (v: number) => Math.round(v * 1000) / 1000;
function code(list: number[] | string[], v: never) {
  let i = (list as unknown[]).indexOf(v);
  if (i < 0) { i = list.length; (list as unknown[]).push(v); }
  if (i >= ABC.length) throw new Error(`too many kinds of ${v}`);
  return ABC[i];
}
const midi = (n: number) => {
  if (n < 20 || n - 20 >= ABC.length || Math.round(n) !== n) throw new Error(`note ${n} doesn't fit`);
  return ABC[n - 20];
};
/** Voice, note, length and loudness. The countdown's snare climbs in thirds of a note, which a whole one is near enough. */
const note = (n: Note) => code(VOICES, n.v as never) + midi(Math.round(n.n)) + code(DURS, round(n.d) as never) + code(GAINS, round(n.g) as never);
/** `count` steps from `from`: each is how many notes start on it, then theirs. */
function steps(mode: Mode, seed: number, from: number, count: number) {
  const c: Cue = { mode, seed, start: 0, from: 0 };
  let out = '';
  for (let k = from; k < from + count; k++) { const list = notes(c, k); out += ABC[list.length] + list.map(note).join(''); }
  return out;
}
/** The three notes of the chord at the start of each bar, for sounds to be in tune with (chordTone). */
function chords(mode: Mode, seed: number, bars: number) {
  let out = '';
  for (let bar = 0; bar < bars; bar++) {
    const c: Cue = { mode, seed, start: 0, from: bar * BAR };
    for (let i = 0; i < 3; i++) out += midi(chordTone(c, 0, i));
  }
  return out;
}
/** How long a jingle goes on, in steps, up to the end of its last note. */
function length(mode: Mode, seed: number) {
  const c: Cue = { mode, seed, start: 0, from: 0 };
  let end = 0;
  for (let k = 0; k < JINGLE; k++) for (const n of notes(c, k)) end = Math.max(end, Math.ceil(k + n.d));
  return end;
}
const swingOf = (seed: number) => TRACKS[seed % SONGS]?.swing ?? 0;
/** A mode that goes round. */
const looping = (mode: Mode, seed: number, swing: number) => ({
  step: round(stepLen({ mode, seed })), swing, loop: LOOP, chords: chords(mode, seed, (SECTIONS * SECTION) / BAR),
  sections: [...Array(SECTIONS).keys()].map(i => steps(mode, seed, i * SECTION, SECTION)),
});
/** A mode played once. */
const once = (mode: Mode, seed: number) => {
  const len = length(mode, seed);
  return { step: round(stepLen({ mode, seed })), swing: 0, length: len, chords: chords(mode, seed, 1), sections: [steps(mode, seed, 0, len)] };
};

const songs = SEEDS.map(seed => ({
  name: TRACKS[seed % SONGS]?.name ?? 'Generated',
  battle: looping('battle', seed, swingOf(seed)), duel: looping('duel', seed, swingOf(seed)), hurry: looping('hurry', seed, swingOf(seed)),
  countdown: once('countdown', seed), win: once('win', seed), champ: once('champ', seed), draw: once('draw', seed),
}));
const lobbies = LOBBIES.map(seed => ({ ...looping('lobby', seed, 0.28), loop: 1 })); // its first section is only an intro

const lua = (v: unknown): string =>
  typeof v === 'string' ? `[[${v}]]` : Array.isArray(v) ? `{${v.map(lua).join(',')}}` :
  v && typeof v === 'object' ? `{${Object.entries(v).map(([k, w]) => `${k}=${lua(w)}`).join(',')}}` : String(v);
const text = `-- Made by scripts/playdate-songs.ts from web/shared/music.ts: run npm run playdate:songs rather than edit this.
-- A step is a 16th note: a character for how many notes start on it, then 4 for each, its voice, MIDI note, length in steps
-- and loudness, each a place in ABC (the note counts from 20). Chords are 3 notes a bar. \`step\` is seconds a step.
Songs = ${lua({ ABC, VOICES, DURS, GAINS, BAR, SECTION, songs, lobbies })}
`;
writeFileSync(OUT, text);
console.log(`${OUT.pathname}: ${(text.length / 1024).toFixed(0)} KB, ${songs.length} songs, voices ${VOICES.join(' ')}`);
