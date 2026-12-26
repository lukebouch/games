import { register, writtenStyle } from '../../shared/music.ts';
import type { Track } from '../../shared/songs.ts';

declare module '../../shared/music.ts' { interface Modes { haul: true; scramble: true } }

// The left hand alternates low notes and clipped chords. Every other chord comes a sixteenth early.
const stride = {
  voice: 'bell', bass: 'X.......x.......', comp: '....X......x....',
  kick: 'x...............', snare: '............x...', hat: '..x...x...x...x.',
} as const;
const trio = { ...stride, voice: 'lead', octave: -1, comp: '....X.......X...', hat: '......x.......x.' } as const;
const stop = { ...stride, bass: 'X...............', comp: '...x............', hat: '................', snare: '................' };
const band = { bassVoice: 'bass', compVoice: 'stab', bounce: false, order: [0, 1, 0, 2, 1, 3] } as const;
export const SONGS: Track[] = [
  {
    ...band, order: [...band.order], name: 'Pivot', bpm: 115, swing: .24, root: 41, scale: [0, 2, 4, 5, 7, 9, 11],
    parts: [
      { ...stride, chords: [0, 0, 1, 4, 0, 5, 4, 0], lead: [
        '__2_4..7__4_2.1_', '0..2__4.5_4_____', '__3_5..8__5_3.2_', '1..4__6.8_6_4___',
        '__2_4..7__9_8.7_', '5..7__2.0_2_5___', '4_6__8..6_4_1.2_', '0.....____4_1___'] },
      { ...trio, chords: [3, 3, 2, 5, 1, 1, 4, 4], lead: [
        'a.....9_7..5__7_', '9..a__c.....a___', 'b.....a_9..6__4_', '5..7__9.....7___',
        '8.....5_3..1__3_', '5..8__a.....9___', '8..6__4.8..6__4_', '6...____1_2_3_4_'] },
      { ...stop, chords: [0, 0, 3, 3, 5, 1, 4, 4], lead: [
        '________4_2_0___', '_______24_2_0___', '________7_5_3___', '_______57_5_3___',
        '2..5__7_________', '3..5__8_________', '4..6__8.9_8_6___', '4_______________'] },
      { ...stride, harmony: -2, chords: [0, 2, 3, 4, 5, 1, 4, 0], lead: [
        '7..4__2_4..7__9_', 'b_9_6..4____2___', '3..5__7_9..a__9_', '8_6_4..1____4___',
        '5..7__9_7..5__2_', '3..5__8_5..3__1_', '4_6_8..b__8_6___', '7.....____0_1___'] },
    ],
  },
  {
    ...band, order: [...band.order], name: 'Mind the Banister', bpm: 123, swing: .18, root: 45, scale: [0, 2, 3, 5, 7, 8, 11],
    parts: [
      { ...stride, chords: [0, 3, 4, 0, 5, 3, 4, 4], lead: [
        '7_7__6.74...2___', '3..5_3__0...____', '6_6__5.61...4___', '2..4_2__0...____',
        '5_5__4.57...9___', 'a..9_7__5...3___', '4..1_4__6..4_6__', '8...6...4___1_4_'] },
      { ...trio, chords: [5, 5, 3, 0, 1, 3, 4, 0], lead: [
        '__9...7.5...._7_', '9...c..a9...____', '__a...9.7...._5_', '4...7..92...____',
        '__3...5.8...._7_', '5...a..97...5___', '6..8__b.8..6__4_', '7.......________'] },
      { ...stop, chords: [0, 4, 0, 4, 3, 1, 4, 4], lead: [
        '0_________2_4___', '1_________4_6___', '2_________4_7___', '4_________6_8___',
        '5..3_0__________', '5..3_1__________', '6__4__1_6__4__1_', '4...____6_______'] },
      { ...stride, harmony: -2, chords: [0, 3, 4, 0, 5, 1, 4, 0], lead: [
        '7_7__6.74...9___', 'a..9_7__5..3_5__', '8_8__7.86...4___', '7..6_4__2..0_2__',
        '5_7__9..c...9___', 'a_8__5..3...1___', '4..6_8__b..8_6__', '7...4..20_______'] },
    ],
  },
];
const fast = SONGS.map(s => ({ ...s, root: s.root + 2, bpm: s.bpm + 24 }));
register({
  haul: writtenStyle('haul', seed => SONGS[seed % SONGS.length]),
  scramble: writtenStyle('scramble', seed => fast[seed % fast.length]),
});
