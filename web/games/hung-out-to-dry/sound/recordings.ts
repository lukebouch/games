// Where the songs are. They are only fetched when this game is played, and only the one it plays. How they are made is
// in /music/hung-out-to-dry.
import { record, type Recording } from '../../../shared/client/stems.ts';
import { GAIN, always } from '../../../kit/audio/stems.ts';
import { songOf } from '../music.ts';
import { LAYERS } from './tension.ts';

const files = import.meta.glob<string>('../songs/*.mp3', { eager: true, import: 'default', query: '?url' });
const PAD = 0.2;
const url = (seed: number, part: string | number) =>
  new URL(files[`../songs/${songOf(seed).name}-${part}.mp3`], document.baseURI).href;
/**
 * The song is lower while there is flying to be heard over it, and comes up for the last lap, and again for how it
 * ends.
 */
const FLYING = GAIN * 0.7;
const LAST = GAIN * 0.85;
/** Played once through. `soon` is what may follow it. */
const once =
  (part: string, soon: (string | number)[] = [], gain = GAIN) =>
  (seed: number): Recording => ({
    loop: 0,
    pad: PAD,
    gain,
    soon: soon.map(p => url(seed, p)),
    layers: [always(url(seed, part))],
  });

record(
  'taxi',
  once(
    'ready',
    LAYERS.map((_, i) => i + 1),
  ),
);
record('breeze', seed => ({
  loop: songOf(seed).loop,
  pad: PAD,
  gain: FLYING,
  soon: ['lap', 'home', 'sigh'].map(p => url(seed, p)),
  layers: LAYERS.map(([from, to], i) => ({ url: url(seed, i + 1), from, to })),
}));
record('gale', once('lap', ['home', 'sigh'], LAST));
record('homeward', once('home'));
record('becalmed', once('sigh'));
