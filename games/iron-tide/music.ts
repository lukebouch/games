import { register, type Style } from '../../shared/music.ts';

declare module '../../shared/music.ts' {
  interface Modes { tideSignal: true; tide: true; tideVictory: true; tideDraw: true }
}

// Undertow, in D minor. Each minute is three eight-bar phrases.
const score: Style = { bpm: () => 96, key: () => ({ root: 50, scale: [0, 2, 3, 5, 7, 8, 10] }), notes: () => [] };
register({ tideSignal: score, tide: score, tideVictory: score, tideDraw: score });
