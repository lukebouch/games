// Each map is a separate download. A fetch that failed can be tried again.
import { Outdated, part } from '../../shared/client/load.ts';
import type { IslandLevel } from './chart.ts';
import { ISLAND, CINDER, PARROT, MAPS } from './maps.ts';
import { cleared } from './visitors/grounds.ts';

const files = import.meta.glob<string>('./levels/*.json', { eager: true, import: 'default', query: '?url' });
const cinder = part('games/splashdown/pieces/cinder.ts', () => import('./pieces/cinder.ts'));
const parrot = part('games/splashdown/pieces/parrot.ts', () => import('./pieces/parrot.ts'));
let pending: { map: number; got: Promise<IslandLevel> } | null = null;

export function island(map = ISLAND): Promise<IslandLevel> {
  if (pending?.map === map) return pending.got;
  const pieces = map === CINDER ? cinder() : map === PARROT ? parrot() : undefined;
  const got = Promise.all([fetchLevel(map), pieces]).then(([level]) => level);
  pending = { map, got };
  got.catch(() => {
    if (pending?.got === got) pending = null;
  });
  return got;
}

async function fetchLevel(map: number) {
  const url = files[`./levels/${MAPS[map].file}.json`];
  const r = await fetch(url, { signal: AbortSignal.timeout(90_000) });
  if (r.status === 404) throw new Outdated(`${url} is gone`);
  if (!r.ok) throw new Error(`${url}: ${r.status}`);
  const level = (await r.json()) as IslandLevel;
  return map === ISLAND ? cleared(level) : level;
}
