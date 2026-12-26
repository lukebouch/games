// What the five totems share with the vault they open.
import type { Rig } from '../../../../../kit/three/rig.ts';
import { BLUE, GREEN, ORANGE, PURPLE, YELLOW } from '../../craft.ts';

/** Light standing on end over a spot, wide at the foot and gone at the top. */
export const pillar = (m: Rig, y: number, wide: number, long: number, c: string) => {
  m.push()
    .move(0, y, 0)
    .rx(-Math.PI / 2)
    .box(wide, wide, long, c, 0, 0, long / 2)
    .pop();
};

/**
 * Bear, eagle, frog, fish and snake: the colour each has once it is awake, and its sign, that is on the totem and over
 * the vault's door.
 */
export const BEASTS: readonly { c: string; sign: readonly string[] }[] = [
  { c: ORANGE, sign: ['aa   aa', 'aaaaaaa', 'a aaa a', 'aaaaaaa', 'aa   aa', 'aaa aaa', ' aaaaa '] },
  { c: BLUE, sign: ['a     a', 'aa a aa', 'aaaaaaa', ' aaaaa ', '  aaa  ', ' aaaaa ', ' a a a '] },
  { c: GREEN, sign: ['aa   aa', 'a aaa a', 'aaaaaaa', 'a     a', 'aaaaaaa', ' aaaaa ', 'aa   aa'] },
  { c: YELLOW, sign: ['       ', '  aaa a', ' a aaaa', 'aaaaaa ', ' aaaaaa', '  aaa a', '       '] },
  { c: PURPLE, sign: [' aaaa  ', ' a  aa ', '   aaa ', '  aaa  ', ' aaa   ', ' aa  a ', '  aaaa '] },
];

/** `n` on the vault has a bit for each that is awake: all of them. */
export const AWAKE = 2 ** BEASTS.length - 1;
/** Seconds that the vault's door takes to open. */
export const SWINGS = 1.6;
/**
 * What `on` is on the vault as the first beast's place over its door lights up, the next being one more, and as it
 * opens.
 */
export const LIGHTS = 10;
export const OPENS = 20;
