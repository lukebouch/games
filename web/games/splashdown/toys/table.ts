// Every toy there is. To add one, write its entry in kinds/ and name it here: where it goes, what it looks like, what it does and how it sounds are all in it.
// The server and browsers call each by its place in this list, so both must have the same one.
import { balloons, billboard, buoy, gumballs, jack, kettle, lights, pinata, rocket, tubeman } from './kinds/fair.ts';
import { bell, chimes, cuckoo, gong, jukebox, mushrooms, piano, weathercock } from './kinds/music.ts';
import { beehive, face, flamingo, frog, gnome, hydrant, lamp, mailbox, outhouse, phone, scarecrow, snowman, sunflower, television, vending } from './kinds/yard.ts';
import type { Kind } from './toy.ts';

export const KINDS: readonly Kind[] = [
  bell, gong, chimes, piano, mushrooms, jukebox, weathercock, cuckoo,
  gnome, scarecrow, vending, hydrant, lamp, beehive, snowman, outhouse, mailbox, phone, frog, flamingo, face, sunflower, television,
  balloons, pinata, buoy, billboard, gumballs, tubeman, jack, kettle, rocket, lights,
];
