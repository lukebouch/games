import { register } from '../../shared/music.ts';

declare module '../../shared/music.ts' {
  interface Modes {
    wizards: true;
  }
}

/** Keeps the shared songs quiet for the whole match, as every map has a recording of its own (play/code/music.js). */
register({ wizards: { bpm: () => 120, key: () => ({ scale: [0, 2, 4, 5, 7, 9, 11], root: 45 }), notes: () => [] } });
