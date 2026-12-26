// What is on the billboards, a letter for each dot of colour.
import { letters } from '../../../../../engine/pieces/parts.ts';

/** Two lines of up to six letters, as rows of dots. */
const sign = (a: string, b: string, ink = 'r') =>
  [a, b].flatMap(text => [
    ...Array.from({ length: 5 }, (_, j) => {
      const row = [...text]
        .map(l => {
          const n = +(letters[l] ?? (l === '!' ? '22202' : l === '?' ? '71202' : '00000'))[j];
          return (n & 4 ? ink : '.') + (n & 2 ? ink : '.') + (n & 1 ? ink : '.');
        })
        .join('.');
      const left = Math.floor((24 - row.length) / 2);
      return '.'.repeat(left) + row + '.'.repeat(24 - row.length - left);
    }),
  ]);

export const POSTERS: readonly (readonly string[])[] = [
  sign('KEEP', 'DRY!'),
  sign('NICE', 'SHOT!', 'b'),
  sign('MIND', 'DUCKS', 'g'),
  sign('LOOK', 'UP!', 'p'),
  // A duck, and somebody very pleased with themselves.
  [
    'ssssssssssssssssssssssss',
    'sssssssssyyyysssssssssss',
    'ssssssssyyykyyssssssssss',
    'ssssssssyyyyyooossssssss',
    'ssssssssyyyyyoosssssssss',
    'ysssssssyyyyssssssssssss',
    'yyyyyyyyyyyyysssssssssss',
    'syyyyddddyyyysssssssssss',
    'bbyyyyyyyyyybbbbbbbbbbbb',
    'bbbwwbbbbbbbbbbwwwbbbbbb',
  ],
  [
    'oooooooyyyyyyyyyyooooooo',
    'ooooooyyyyyyyyyyyyoooooo',
    'oooooyyykyyyyyykyyyooooo',
    'oooooyyykyyyyyykyyyooooo',
    'oooooyyyyyyyyyyyyyyooooo',
    'oooooykyyyyyyyyyykyooooo',
    'oooooykwwwwwwwwwwkyooooo',
    'ooooooykwwwwwwwwkyoooooo',
    'oooooooykkkkkkkkyooooooo',
    'oooooooooyyyyyyooooooooo',
  ], // The backs of them, which know something about the secrets (secrets.ts).
  // Five lights over a door.
  [
    'kkkkkkkkkkkkkkkkkkkkkkkk',
    'kkkookkbbkkllkkyykkppkkk',
    'kkkookkbbkkllkkyykkppkkk',
    'kkkkkkkkkkkkkkkkkkkkkkkk',
    'kkkkkkkttttttttttkkkkkkk',
    'kkkkkkkttyyyyyyttkkkkkkk',
    'kkkkkkkttyyyyyyttkkkkkkk',
    'kkkkkkkttyyyyyyttkkkkkkk',
    'kkkkkkkttyyyyyyttkkkkkkk',
    'nnnnnnnnnnnnnnnnnnnnnnnn',
  ],
  // A bottle, a way to go and a cross.
  [
    'cccccccccccccccccccccccc',
    'cccccccccccccccrrcccrrcc',
    'ccchhccccccccchcrrcrrccc',
    'cccllcccchchcccccrrrcccc',
    'ccllllhcccccccccrrcrrccc',
    'ccllllcccccccccrrcccrrcc',
    'ccllllcccccccccccccccccc',
    'ccllllcccccccccccccccccc',
    'ccllllcccccccccccccccccc',
    'cccccccccccccccccccccccc',
  ],
  // A bird, and what it sings, in the colours of the tubes that play it.
  [
    'ssssssssssssssssssssssss',
    'ssssssssssssrrssssssssss',
    'sssbbsssssssrrssyyssbbss',
    'ssbkbbssssssssssyyssbbss',
    'yybbbbbsssssssssssssssss',
    'ssoobbbbbsssssllssssssss',
    'ssoooobbbbbsssllssssssss',
    'sssooobbbsssssssssssssss',
    'hhhhhhhhhhhhhsssssssssss',
    'ssssssssssssssssssssssss',
  ],
  // Something red on a door, and a red lamp over it.
  [
    'llllllllllkkkkllllllllll',
    'llllllllllkrrkllllllllll',
    'llllllllllkkkkllllllllll',
    'lllllllbbbbbbbbbblllllll',
    'lllllllbccccccccblllllll',
    'lllllllbccclccccblllllll',
    'lllllllbccrrrrccblllllll',
    'lllllllbccrrrrccblllllll',
    'lllllllbccccccccblllllll',
    'gggggggggggggggggggggggg',
  ],
  // Something round and dark on its way down a well.
  [
    'ssssssssssskyyssssssssss',
    'sssssssssskkkkssssssssss',
    'ssssssssskkkkkksssssssss',
    'ssssssssskkkkkksssssssss',
    'sssssssssskkkkssssssssss',
    'ssssssssssssssssssssssss',
    'sssssttttttttttttttsssss',
    'sssssttbbbbbbbbbbttsssss',
    'sssssttttttttttttttsssss',
    'gggggggggggggggggggggggg',
  ],
  // Three stone faces, and what they are all looking at.
  [
    'oooooooooottttoooooooooo',
    'oooooooooottttoooooooooo',
    'ooooooooookttkoooooooooo',
    'oottttoooottttoooottttoo',
    'oottktoooottttooootkttoo',
    'ootttttooooooooootttttoo',
    'oottttooohhhhhhooottttoo',
    'oottttooohyyyyhooottttoo',
    'oottttooohhhhhhooottttoo',
    'nnnnnnnnnnnnnnnnnnnnnnnn',
  ],
];
