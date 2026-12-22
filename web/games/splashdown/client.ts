// Splashdown's screen: Paintball's field, with the plane, the way down and the finds drawn into it.
import { field, openField } from '../paintball/open.ts';
import type { Level } from '../paintball/level.ts';
import type { Input } from './wardrobe/wish.ts';
import { favourites } from './wardrobe/favourites.ts';
import { wire } from '../paintball/protocol.ts';
import { Outdated } from '../../shared/client/load.ts';
import type { Context, Screen } from '../../kit/game.ts';
import type { Own, View } from './protocol.ts';
import { asPaintball, GAME, NAME, type Settings } from './rules.ts';
import { step } from './drop.ts';
import { DAYS } from './skies/days.ts';
import { dress } from './skies/dress.ts';
import { ARMS } from './arms/arsenal.ts';
import { picture } from './pictures.ts';
import { ride } from './ride.ts';
import { WATER } from './water.ts';
import { openGuide } from './guide/reader.ts';
import { forDevice } from '../../kit/input/device.ts';
import { painted } from './sound/habitat.ts';
import { MAJOR } from './sound/music.ts';
import './sound/player.ts';
import { cleared } from './visitors/grounds.ts';
import { withDress } from './dress/world.ts';
import { tutorial } from './tutorial.ts';
import art from './art.svg';
import './style.css';


const url = import.meta.glob<string>('./levels/island.json', { eager: true, import: 'default', query: '?url' })['./levels/island.json'];
let got: Promise<Level> | null = null;
/** The island. A fetch that failed can be tried again. */
function level(): Promise<Level> {
  got ??= (async () => {
    const r = await fetch(url, { signal: AbortSignal.timeout(90_000) });
    if (r.status === 404) throw new Outdated(`${url} is gone`);
    if (!r.ok) throw new Error(`${url}: ${r.status}`);
    return cleared(await r.json() as Level);
  })();
  got.catch(() => { got = null; });
  return got;
}
field.prefetch();

function open(ctx: Context<Settings, Input>): Screen<View, Own> {
  void level().catch(() => {});
  const inner = Object.create(ctx, { settings: { get: () => asPaintball(ctx.settings) } }) as Parameters<typeof openField>[0];
  return openField(inner, { name: NAME, scale: MAJOR, coaster: 'Comet', picture, arms: ARMS, water: WATER, level, step, today: v => { const { sky: [n], dress: how = 0 } = v as View; return { key: how * DAYS.length + n, dress: w => painted(dress(withDress(w, how), DAYS[n]), w) }; }, open: ride, book: { says: () => forDevice({ keys: 'Field guide', pad: 'X: Field guide' }), open: openGuide }, ...(ctx.spectating ? {} : { options: favourites(ctx.send) }) }) as Screen<View, Own>;
}
export const splashdown = GAME.client({ art, tutorial, open, wire: wire as never });
