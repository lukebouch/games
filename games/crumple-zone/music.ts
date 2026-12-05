// The music, on both sides. It is recorded (recordings.ts), so there are no notes, only the key for sounds to be in tune with.
import { register, type Style } from '../../shared/music.ts';

declare module '../../shared/music.ts' { interface Modes { smash: true; smashEnd: true } }

/** The songs a match picks from. The seed of a cue is the song. `loop` is exactly as long as music/crumple-zone made it. */
export const SONGS = [
  { name: 'scrap-heap', bpm: 152, root: 40, loop: 2228211 / 44100, scale: [0, 2, 3, 5, 7, 8, 10] },
  { name: 'junkyard-stomp', bpm: 100, root: 38, loop: 3386880 / 44100, scale: [0, 2, 3, 5, 7, 8, 10] },
  { name: 'pile-up-funk', bpm: 112, root: 45, loop: 3024000 / 44100, scale: [0, 2, 3, 5, 7, 9, 10] },
] as const;
export const songOf = (seed: number) => SONGS[seed] ?? SONGS[0];

const style: Style = { bpm: seed => songOf(seed).bpm, key: seed => ({ root: songOf(seed).root, scale: [...songOf(seed).scale] }), notes: () => [] };
register({ smash: style, smashEnd: style });
