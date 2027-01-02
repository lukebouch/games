import { register } from '../../shared/music.ts';

declare module '../../shared/music.ts' {
  interface Modes {
    tanks: true;
  }
}

/**
 * Keeps the shared songs and fanfares quiet for the whole match. The game has recordings of its own, which each browser
 * picks by which tanks are left, in audio.ts.
 */
register({ tanks: { bpm: () => 120, key: () => ({ scale: [0, 2, 4, 5, 7, 9, 11], root: 45 }), notes: () => [] } });
