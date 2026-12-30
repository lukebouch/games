// What a browser downloads, read from the built dist: the lobby, then each game when it is picked.
import { existsSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

/** A file as served: its .br if the build made one (js, css, html, svg), else as it is (fonts, images). */
export function served(dist: string, file: string) {
  const br = join(dist, file + '.br');
  return existsSync(br) ? statSync(br).size : statSync(join(dist, file)).size;
}
/** Which file each name that chunks import is of, by the page's import map, as paths from dist. */
export function importMap(html: string): Map<string, string> {
  const map = html.match(/<script type="importmap">(.*?)<\/script>/s);
  const imports: Record<string, string> = map ? JSON.parse(map[1]).imports : {};
  return new Map(Object.entries(imports).map(([name, file]) => [name.slice(2), file.slice(2)]));
}
/** The modules a built file imports statically, as paths from dist. `import(` is left out: that loads later. */
export function staticImports(js: string, from: string, files = new Map<string, string>()): string[] {
  const dir = from.includes('/') ? from.slice(0, from.lastIndexOf('/') + 1) : '';
  return [...js.matchAll(/(?:\bfrom|\bimport)\s*["'](\.\/[^"']+)["']/g)].map(m => {
    const name = dir + m[1].slice(2);
    return files.get(name) ?? name;
  });
}
/**
 * What the page's <head> has fetched before anything is painted: the entry script, stylesheets, preloaded fonts and the
 * manifest.
 */
export function fromHtml(html: string): string[] {
  const out: string[] = [];
  for (const m of html.matchAll(/<(script|link)\b([^>]*)>/g)) {
    const attr = (k: string) => m[2].match(new RegExp(`\\b${k}="([^"]*)"`))?.[1] ?? '';
    const url = m[1] === 'script' ? attr('src') : attr('href');
    const rel = attr('rel');
    if (!url.startsWith('./')) continue;
    if (m[1] === 'script' || ['stylesheet', 'preload', 'modulepreload', 'manifest'].includes(rel))
      out.push(url.slice(2));
  }
  return out;
}

export type Files = { files: Record<string, number>; total: number };
const list = (dist: string, files: Iterable<string>): Files => {
  const sorted = [...new Set(files)].sort();
  const sizes = Object.fromEntries(sorted.map(f => [f, served(dist, f)]));
  return { files: sizes, total: Object.values(sizes).reduce((a, b) => a + b, 0) };
};

/**
 * Files a game fetches itself, outside the chunks list, a match only one of, such as Paintball's levels. `counted` is
 * the one its total counts; each is listed with its size, so that the largest can be seen.
 */
export type OneOf = { files: string[]; counted: string };
/**
 * The lobby, and per game what more picking it and playing a match brings: its client and the parts it loads itself
 * (Paintball's field, say).
 */
export function firstLoad(dist: string, games: string[], oneOf: Record<string, OneOf> = {}) {
  const html = readFileSync(join(dist, 'index.html'), 'utf8');
  const files = importMap(html);
  const lobby = new Set(['index.html']);
  const todo = fromHtml(html);
  for (let f; (f = todo.pop());) {
    if (lobby.has(f)) continue;
    lobby.add(f);
    if (f.endsWith('.js')) todo.push(...staticImports(readFileSync(join(dist, f), 'utf8'), f, files));
  }
  const chunks: Record<string, string[]> = JSON.parse(
    html.match(/<script type="application\/json" id="chunks">(.*?)<\/script>/s)![1],
  );
  const extra = Object.fromEntries(
    games.map(id => {
      const parts = Object.keys(chunks).filter(k => k.startsWith(`games/${id}/`));
      const one = oneOf[id];
      const game = {
        parts: parts.sort(),
        ...list(
          dist,
          [...parts.flatMap(k => chunks[k]), ...(one ? [one.counted] : [])].filter(f => !lobby.has(f)),
        ),
      };
      return [id, one ? { ...game, oneOf: list(dist, one.files).files } : game];
    }),
  );
  return { lobby: list(dist, lobby), games: extra };
}
