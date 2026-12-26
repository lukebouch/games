// In the browser, each map's level is a file of its own, fetched only for a match on it. The server, the map pictures
// and tests have them all at once from index.ts.
import { Outdated } from '../../../shared/client/load.ts';
import type { Level } from '../../../engine/level.ts';
import { FILES } from './files.ts';

const urls = import.meta.glob<string>('../levels/*.json', { eager: true, import: 'default', query: '?url' });
const URLS = FILES.map(f => urls[`../levels/${f}.json`]);
/**
 * Each map's, once asked for. A fetch that failed is forgotten, so that it can be tried again: a browser doesn't
 * remember that one did, as it does an import.
 */
const got = new Map<number, Promise<Level>>();

/** A map's level. Outdated means the server has moved on to newer files, and only reloading the page will help. */
export function levelOf(map: number): Promise<Level> {
  let p = got.get(map);
  if (!p) {
    got.set(
      map,
      (p = (async () => {
        const url = URLS[map];
        if (!url) throw new Error(`no map ${map}`);
        const r = await fetch(url, { signal: AbortSignal.timeout(90_000) });
        if (r.status === 404) throw new Outdated(`${url} is gone`);
        if (!r.ok) throw new Error(`${url}: ${r.status}`);
        return (await r.json()) as Level;
      })()),
    );
    p.catch(() => got.delete(map));
  }
  return p;
}
/**
 * Brings the level of a map a match will probably be on closer. A map that isn't one, such as a surprise (-1), brings
 * nothing.
 */
export const prefetchLevel = (map: number) => void (URLS[map] && levelOf(map).catch(() => {}));
