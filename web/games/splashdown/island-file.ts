// The island as it was drawn up, fetched once.
import { Outdated } from '../../shared/client/load.ts';
import type { Level } from '../../engine/level.ts';
import { cleared } from './visitors/grounds.ts';

const url = import.meta.glob<string>('./levels/island.json', { eager: true, import: 'default', query: '?url' })[
  './levels/island.json'
];
let got: Promise<Level> | null = null;
/** A fetch that failed can be tried again. */
export function island(): Promise<Level> {
  got ??= (async () => {
    const r = await fetch(url, { signal: AbortSignal.timeout(90_000) });
    if (r.status === 404) throw new Outdated(`${url} is gone`);
    if (!r.ok) throw new Error(`${url}: ${r.status}`);
    return cleared((await r.json()) as Level);
  })();
  got.catch(() => {
    got = null;
  });
  return got;
}
