import { record } from '../../shared/client/stems.ts';

const signal = new URL('./songs/signal.mp3', import.meta.url).href;
const theme = new URL('./songs/undertow.mp3', import.meta.url).href;
const swell = new URL('./songs/swell.mp3', import.meta.url).href;
const victory = new URL('./songs/victory.mp3', import.meta.url).href;
const draw = new URL('./songs/draw.mp3', import.meta.url).href;

const gain = 1.625;
const always = (url: string) => ({ url, from: -1, to: -1 });
const once = (url: string) => ({ loop: 0, pad: 0, gain, layers: [always(url)] });

// Fetch both parts during the count-in. The 32 bars and padding match music/iron-tide/undertow.py.
record('tideSignal', () => ({ ...once(signal), soon: [theme, swell] }));
record('tide', () => ({
  loop: 80, pad: 0.2, gain,
  layers: [always(theme), { url: swell, from: 0, to: 1 }],
  soon: [victory, draw],
}));
record('tideVictory', () => once(victory));
record('tideDraw', () => once(draw));
