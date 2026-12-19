import { register } from '../../shared/music.ts';
import { recorded } from '../../kit/audio/styles.ts';

declare module '../../shared/music.ts' {
  interface Modes { tideSignal: true; tide: true; tideVictory: true; tideDraw: true }
}

// Undertow, in D minor. Each minute is three eight-bar phrases.
const score = recorded(() => ({ bpm: 96, root: 50, scale: [0, 2, 3, 5, 7, 8, 10] }));
register({ tideSignal: score, tide: score, tideVictory: score, tideDraw: score });
