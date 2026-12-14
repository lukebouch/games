import { record } from '../../shared/client/stems.ts';
import { GAIN, always, once } from '../../kit/audio/stems.ts';

const signal = new URL('./songs/signal.mp3', import.meta.url).href;
const theme = new URL('./songs/undertow.mp3', import.meta.url).href;
const swell = new URL('./songs/swell.mp3', import.meta.url).href;
const victory = new URL('./songs/victory.mp3', import.meta.url).href;
const draw = new URL('./songs/draw.mp3', import.meta.url).href;

// Fetch both parts during the count-in. The 32 bars and padding match music/iron-tide/undertow.py.
record('tideSignal', () => ({ ...once(signal), soon: [theme, swell] }));
record('tide', () => ({
  loop: 80, pad: 0.2, gain: GAIN,
  layers: [always(theme), { url: swell, from: 0, to: 1 }],
  soon: [victory, draw],
}));
record('tideVictory', () => once(victory));
record('tideDraw', () => once(draw));
