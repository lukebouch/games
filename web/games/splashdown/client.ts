// Splashdown's screen: Paintball's field, with the plane, the way down and the finds drawn into it.
import { field, openField } from '../paintball/open.ts';
import type { Level } from '../paintball/level.ts';
import type { Input } from './wardrobe/wish.ts';
import { wire } from '../paintball/protocol.ts';
import { Outdated, part } from '../../shared/client/load.ts';
import type { Context, Screen } from '../../kit/game.ts';
import type { Own, View } from './protocol.ts';
import { asPaintball, GAME, MAP, type Settings } from './rules.ts';
import './sound/player.ts';
import { cleared } from './visitors/grounds.ts';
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
/** All that is drawn into the field, which is far more than the lobby needs. */
const drawn = part('games/splashdown/field.ts', () => import('./field.ts'));
field.prefetch(); drawn.prefetch();

/** The lobby shows how to play from when the game is picked, so the island is fetched and built from then on, ready to be lit for whichever day the match has. */
function prepare() { void Promise.all([field(), drawn()]).then(([a, f]) => a.prebuild(MAP, level, f.survey)).catch(() => {}); }

function open(ctx: Context<Settings, Input>): Screen<View, Own> {
  void level().catch(() => {});
  const inner = Object.create(ctx, { settings: { get: () => asPaintball(ctx.settings) } }) as Parameters<typeof openField>[0];
  return openField(inner, async () => (await drawn()).extra(ctx, level)) as Screen<View, Own>;
}
export const splashdown = GAME.client({ art, tutorial: s => { prepare(); return tutorial(s); }, open, wire: wire as never });
