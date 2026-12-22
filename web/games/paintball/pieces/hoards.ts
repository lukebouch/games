// Treasure, and the places people left it on Splashdown's island.
import { choice, num, piece } from './piece.ts';

/** A chest, its lid to the south. The game draws it, as it opens. */
piece('Gameplay markers', 'ground', 'Pirate chest', { look: choice('wood', 'wood', 'gilded') }, (k, { look }) => { k.off(1.3, 0.8, 0.8, '#8f5642', 0, 0, 0, { hide: true }); k.mark('chest', 0, 0, 0, { is: look }); });
/** Gold spilled over the ground, `r` metres across, to look at. */
piece('Cover and props', 'ground', 'Treasure heap', { r: num(2, 1, 5, 0.5), seed: num(1, 0, 99, 1) }, (k, { r }) => { k.deco(r, 0.3, r, '#ffcf3f', 0, 0, 0); });
/** A hut, a fire and a message in stones, left by somebody who waited for a ship. 12 m by 10. */
piece('Buildings', 'ground', 'Castaway camp', { seed: num(1, 0, 99, 1) }, k => { k.off(4, 2.4, 3, '#b39c7b', -2, 0, -2); k.mark('chest', 2, 0, -2, { is: 'wood' }); });
/** An old stone shrine with a gilded chest under its roof. 9 m by 9, open to the south. */
piece('Landmarks', 'ground', 'Hidden shrine', { look: choice('jungle', 'jungle', 'ice', 'desert') }, k => { k.off(8, 0.6, 8, '#a9adb2', 0, 3.4, 0); for (const x of [-3.6, 3.6]) for (const z of [-3.6, 3.6]) k.off(0.8, 3.4, 0.8, '#8c909a', x, 0, z); k.mark('chest', 0, 0, -1.5, { is: 'gilded' }); });
