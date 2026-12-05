// Where the songs are. They are only fetched when they are played. How they are made is in music/crumple-zone.
import { record } from '../../shared/client/stems.ts';
import { songOf } from './music.ts';

const files = import.meta.glob<string>('./songs/*.mp3', { eager: true, import: 'default', query: '?url' });
const url = (name: string, part: string | number) => new URL(files[`./songs/${name}-${part}.mp3`], document.baseURI).href;
const GAIN = 1.625, PAD = 0.2;
/** The match, and the last stretch on top of it, which the client brings in by intensity. */
export const LAYERS = [[-1, -1], [0.2, 0.9]];

record('smash', seed => {
  const { name, loop } = songOf(seed);
  return { loop, pad: PAD, gain: GAIN, soon: [url(name, 'end')], layers: LAYERS.map(([from, to], i) => ({ url: url(name, i + 1), from, to })) };
});
record('smashEnd', seed => ({ loop: 0, pad: 0, gain: GAIN, layers: [{ url: url(songOf(seed).name, 'end'), from: -1, to: -1 }] }));
