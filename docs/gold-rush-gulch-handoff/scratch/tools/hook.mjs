// Lets the repo's own per-map tests run on a level that is not in the repo's lists, without touching the repo:
// every import of games/paintball/maps/index.ts is answered with tools/maps-index.ts, which is the real list with one map swapped.
// Used by tools/tests.sh.
import { registerHooks } from 'node:module';
import { pathToFileURL } from 'node:url';
const mine = pathToFileURL(new URL('./maps-index.ts', import.meta.url).pathname).href;
registerHooks({
  resolve(specifier, context, next) {
    const r = next(specifier, context);
    return r.url.endsWith('/games/paintball/maps/index.ts') && context.parentURL !== mine ? { ...r, url: mine } : r;
  },
});
