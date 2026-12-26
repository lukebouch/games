// Ways for a game's recordings.ts to say where its recorded songs are. Browser only.
import { record, type Layer, type Recording } from '../../shared/client/stems.ts';
import type { Mode } from '../../shared/music.ts';

/** How loud recorded songs are played. */
export const GAIN = 1.625;

/** A layer heard however things are going. */
export const always = (url: string): Layer => ({ url, from: -1, to: -1 });
/** A file played once through, as a fanfare is. */
export const once = (url: string, gain = GAIN): Recording => ({ loop: 0, pad: 0, gain, layers: [always(url)] });

/**
 * A recorded song for each seed: `play` loops it, its layers brought in by intensity, and `end` is the fanfare after.
 * `files`
 * is what `import.meta.glob` found in the game's songs folder: `<name>-1.mp3` and on for the layers, and
 * `<name>-end.mp3`.
 * `layers` gives each layer's [from, to], by the song's name. Only what is played is fetched.
 */
export function songs(
  files: Record<string, string>,
  of: (seed: number) => { name: string; loop: number },
  layers: (name: string) => readonly (readonly number[])[],
  play: Mode,
  end: Mode,
  { gain = GAIN, pad = 0.2 } = {},
) {
  const url = (name: string, part: string | number) =>
    new URL(files[`./songs/${name}-${part}.mp3`], document.baseURI).href;
  record(play, seed => {
    const { name, loop } = of(seed);
    return {
      loop,
      pad,
      gain,
      soon: [url(name, 'end')],
      layers: layers(name).map(([from, to], i) => ({ url: url(name, i + 1), from, to })),
    };
  });
  record(end, seed => once(url(of(seed).name, 'end'), gain));
}
