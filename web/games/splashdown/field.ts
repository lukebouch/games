// The heavy half of Splashdown's screen: everything it draws into Paintball's field, and three.js with it. client.ts fetches it along with the field, so that choosing the game in the lobby waits for none of it.
import type { Context } from '../../kit/game.ts';
import { forDevice } from '../../kit/input/device.ts';
import type { Extra } from '../paintball/arena.ts';
import type { Level } from '../paintball/level.ts';
import type { World } from '../paintball/world.ts';
import { ARMS } from './arms/arsenal.ts';
import { withDress } from './dress/world.ts';
import { step } from './drop.ts';
import { openGuide } from './guide/reader.ts';
import { picture } from './pictures.ts';
import type { View } from './protocol.ts';
import { ride } from './ride.ts';
import { NAME, type Settings } from './rules.ts';
import { DAYS } from './skies/days.ts';
import { dress } from './skies/dress.ts';
import { painted } from './sound/habitat.ts';
import { MAJOR } from './sound/music.ts';
import { favourites } from './wardrobe/favourites.ts';
import type { Input } from './wardrobe/wish.ts';
import { WATER } from './water.ts';
import { landOf } from './wildlife/land.ts';

/** Works out ahead of a match what can be told from the island before it is known which day it is. What a day adds to it is then only patched in. */
export const survey = (w: World) => { landOf(w); };
export const extra = (ctx: Context<Settings, Input>, level: () => Promise<Level>): Extra => ({
  name: NAME, scale: MAJOR, coaster: 'Comet', picture, arms: ARMS, water: WATER, level, step, today: v => { const { sky: [n], dress: how = 0 } = v as View; return { key: how * DAYS.length + n, dress: w => painted(dress(withDress(w, how), DAYS[n]), w) }; }, open: ride,
  book: { says: () => forDevice({ keys: 'Field guide', pad: 'X: Field guide' }), open: openGuide }, ...(ctx.spectating ? {} : { options: favourites(ctx.send) }),
});
