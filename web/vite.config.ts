import { createHash, randomUUID } from 'node:crypto';
import { mkdir, readFile, readdir, rename, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { basename, join, relative } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { promisify } from 'node:util';
import * as zlib from 'node:zlib';
import preact from '@preact/preset-vite';
import { defineConfig, type Plugin, type Rolldown } from 'vite';
import { filesIn, serverId, short } from './release.ts';
import { PROTOCOL } from './shared/protocol.ts';
import type { Release } from './shared/server/site.ts';

const brotli = promisify<Buffer, Buffer>(zlib.brotliCompress);
const unbrotli = promisify<Buffer, Buffer>(zlib.brotliDecompress);
const gzip = promisify<Buffer, zlib.ZlibOptions, Buffer>(zlib.gzip);

const root = fileURLToPath(new URL('.', import.meta.url));

/** An SVG is imported as text, to go straight into the page. */
const svgText: Plugin = {
  name: 'svg-text',
  enforce: 'pre',
  async load(id) {
    if (id.endsWith('.svg'))
      return { code: `export default ${JSON.stringify(await readFile(id, 'utf8'))}`, moduleType: 'js' };
  },
};

/**
 * `./rules.ts?info` is a game's INFO written out, so that the shelf doesn't bring every game's rules, levels and tracks
 * with it.
 */
const gameInfo: Plugin = {
  name: 'game-info',
  enforce: 'pre',
  async load(id) {
    if (!id.endsWith('?info')) return;
    const file = id.slice(0, -5);
    if (this.environment.mode === 'dev')
      return { code: `export { INFO as default } from ${JSON.stringify(file)}`, moduleType: 'js' };
    const { INFO } = await import(pathToFileURL(file).href);
    return { code: `export default ${JSON.stringify(INFO)}`, moduleType: 'js' };
  },
};

/** Every browser that can play knows woff2. */
const onlyWoff2: Plugin = {
  name: 'only-woff2',
  apply: 'build',
  enforce: 'post',
  generateBundle(_o, bundle) {
    for (const [name, f] of Object.entries(bundle)) {
      if (name.endsWith('.woff')) delete bundle[name];
      else if (f.type === 'asset' && name.endsWith('.css'))
        f.source = String(f.source).replace(/,\s*url\([^)]*\.woff\)\s*format\(['"]?woff['"]?\)/g, '');
    }
  },
};

/**
 * Tells the page which files each part that loads later is made of, so it can fetch them first (shared/client/load.ts).
 * Also has the lobby's fonts fetched along with the page.
 */
const chunkList: Plugin = {
  name: 'chunk-list',
  apply: 'build',
  transformIndexHtml: {
    order: 'post',
    handler(html, { bundle, path }) {
      // Admin links work at any depth under /admin. It has neither the lobby nor its game preloads.
      if (path === '/admin.html') return html;
      const chunks = Object.values(bundle!).filter(c => c.type === 'chunk');
      const by = new Map(chunks.map(c => [c.fileName, c]));
      const meta = (c: Rolldown.OutputChunk) =>
        (c as any).viteMetadata as { importedCss: Set<string>; importedAssets: Set<string> };
      const all = (c: Rolldown.OutputChunk, found = new Set<Rolldown.OutputChunk>()) => {
        if (!found.has(c)) {
          found.add(c);
          for (const i of c.imports) {
            if (by.has(i)) all(by.get(i)!, found);
          }
        }
        return found;
      };
      const entry = all(chunks.find(c => c.isEntry && c.facadeModuleId?.endsWith('/index.html'))!);
      const assets = [...entry].flatMap(c => [...meta(c).importedAssets]);
      const list = Object.fromEntries(
        chunks
          .filter(c => c.isDynamicEntry && c.facadeModuleId && !c.facadeModuleId.includes('/client/admin/'))
          .map(c => {
            const files = [...all(c)]
              .filter(d => !entry.has(d))
              .flatMap(d => [d.fileName, ...meta(d).importedCss, ...meta(d).importedAssets]);
            // Songs and data a game fetches itself, when it wants them.
            return [
              relative(root, c.facadeModuleId!),
              [...new Set(files)].filter(f => !assets.includes(f) && !/\.(woff|mp3|json|webp)$/.test(f)),
            ];
          }),
      );
      return [
        ...assets
          .filter(a => a.endsWith('.woff2'))
          .map(href => ({
            tag: 'link',
            attrs: { rel: 'preload', as: 'font', type: 'font/woff2', crossorigin: '', href: './' + href },
            injectTo: 'head' as const,
          })),
        {
          tag: 'script',
          attrs: { type: 'application/json', id: 'chunks' },
          children: JSON.stringify(list),
          injectTo: 'body' as const,
        },
      ];
    },
  },
};

/**
 * Chunks import each other, and their CSS, by names that stay the same from build to build. A map in each page says
 * which file each name is now (`chunkImportMap` below), so a change renames only the files it is in, and browsers still
 * have the rest. Vite calls that experimental. This stops a build where it no longer holds, as after an update of Vite:
 * nothing else would tell, but for everyone downloading everything again, or for games that don't load. Without
 * `chunkImportMap`, all of this is off, and chunks name each other's files as ever.
 *
 * Browsers that can't go by the map (before Safari 16.4, Chrome 105 and Firefox 108) get every script under another
 * name, in which the others are named by their files. Nothing else differs, but that they fetch all of it again after
 * an update.
 */
const steadyNames: Plugin = {
  name: 'steady-names',
  apply: (config, { command }) => command === 'build' && !!config.build?.chunkImportMap,
  enforce: 'post',
  generateBundle: {
    order: 'post', // Vite's own last touches to the chunks go by the map too.
    handler(_o, bundle) {
      const made = Object.values(bundle);
      const chunks = made.filter(f => f.type === 'chunk');
      const pages = made.flatMap(f => (f.type === 'asset' && f.fileName.endsWith('.html') ? [f] : []));
      const files = new Map<string, string>();
      for (const page of pages) {
        const html = String(page.source);
        const map = html.match(/<script type="importmap">(.*?)<\/script>/s);
        if (!map || map.index! > html.search(/<script[^>]*type="module"|<link[^>]*rel="modulepreload"/))
          this.error(`${page.fileName} needs an import map before its first module.`);
        for (const [name, file] of Object.entries<string>(JSON.parse(map[1]).imports)) {
          if (!bundle[file.slice(2)]) {
            // Vite drops a chunk that held only CSS, and what imports it, but leaves it in the map.
            if (!chunks.some(c => c.code.includes(basename(name)))) continue;
            this.error(`${page.fileName} maps ${name} to ${file}, which isn't there.`);
          }
          files.set(basename(name), basename(file));
        }
      }
      const names = new Map([...files].map(([name, file]) => [file, name]));
      const mapped = [...chunks.map(c => c.fileName), ...made.map(f => f.fileName).filter(f => f.endsWith('.css'))];
      for (const c of chunks) {
        const other = mapped.find(f => f !== c.fileName && c.code.includes(basename(f)));
        if (other) this.error(`${c.fileName} names ${other}, so it would change whenever that does.`);
        for (const later of c.dynamicImports) {
          for (const css of (bundle[later] as any).viteMetadata.importedCss as Set<string>) {
            const name = names.get(basename(css));
            if (!name || !c.code.includes(name)) this.error(`${c.fileName} loads ${later} without its ${css}.`);
          }
        }
      }

      const scripts = new Map(
        made
          .filter(f => f.fileName.endsWith('.js'))
          .map(f => [basename(f.fileName), f.type === 'chunk' ? f.code : String(f.source)]),
      );
      const own = (file: string, set: string) => file.replace(/\.js$/, `.${set}.js`);
      const plain = (code: string, set: string) =>
        code.replace(/[\w-]+(?:\.[\w-]+)*\.(?:js|css)\b/g, name => {
          const file = files.get(name) ?? name;
          return scripts.has(file) ? own(file, set) : file;
        });
      // Named after all that is in it, as any of it may name any other.
      const set = short([...scripts].sort(([a], [b]) => (a < b ? -1 : 1)).flatMap(([f, code]) => [f, plain(code, '')]));
      for (const [file, code] of scripts) {
        const source = plain(code, set);
        const left = [...files.keys(), ...scripts.keys()].find(name => source.includes(name));
        if (left) this.error(`${own(file, set)} names ${left}, which older browsers don't have or would run twice.`);
        this.emitFile({ type: 'asset', fileName: `assets/${own(file, set)}`, source });
      }

      for (const page of pages) {
        page.source = String(page.source).replace(
          /<script type="module"[^>]* src="\.\/assets\/([^"]+)"/,
          (tag, file) => {
            return `<script type="module">${startPlain(names.get(file)!, file, own(file, set), set)}</script>\n${tag}`;
          },
        );
        if (!page.source.includes(own('.js', set))) this.error(`${page.fileName} has no start for older browsers.`);
        // Admin links work at any depth under /admin.
        if (page.fileName === 'admin.html') page.source = page.source.replaceAll('"./assets/', '"/assets/');
      }
      // The pages hold it.
      delete bundle['importmap.json'];
    },
  },
};
/**
 * Runs before the page's own script. Where the map isn't gone by, it takes that one out, so that it can't run as well,
 * and starts the one for older browsers.
 */
const startPlain = (name: string, file: string, own: string, set: string) => `
if (import.meta.resolve?.("./assets/${name}") !== new URL("./assets/${file}", document.baseURI).href) {
  document.implementation.createHTMLDocument().body.append(document.querySelector("script[type=module][src]"));
  const parts = document.getElementById("chunks");
  if (parts) parts.textContent = parts.textContent.replaceAll('.js"', '.${set}.js"');
  import("./assets/${own}");
}
`;

/**
 * Where brotli's work is kept from one build to the next, for every checkout on this computer. It can be deleted at any
 * time.
 */
const PACKED = join(tmpdir(), 'bonus-room-brotli');
/**
 * What brotli makes of a file. At its hardest it takes 20 seconds over a build, nearly all of it on maps' daylight that
 * hasn't changed since the last one, so what it made is kept. What was kept is only used if it unpacks to the very same
 * file, so a damaged one is made again.
 */
async function brotliOf(raw: Buffer): Promise<Buffer> {
  const at = join(PACKED, `${createHash('sha256').update(raw).digest('hex')}-${process.versions.brotli}.br`);
  try {
    const kept = await readFile(at);
    if (raw.equals(await unbrotli(kept))) return kept;
  } catch {
    // Not made yet, or damaged.
  }
  const made = await brotli(raw);
  const part = `${at}.${randomUUID()}`;
  // Whole or not at all, as other builds may be reading it. A build that can't keep it is still a build.
  try {
    await mkdir(PACKED, { recursive: true });
    await writeFile(part, made);
    await rename(part, at);
  } catch {
    await rm(part, { force: true }).catch(() => {});
  }
  return made;
}

/** Compressed once here, hard, rather than by the server every time. */
const precompress: Plugin = {
  name: 'precompress',
  apply: 'build',
  async writeBundle({ dir }) {
    await Promise.all(
      (await readdir(dir!, { recursive: true }))
        .filter(f => /\.(js|css|html|svg|json)$/.test(f) && f !== 'release.json')
        .map(async f => {
          const at = join(dir!, f);
          const raw = await readFile(at);
          await Promise.all([
            brotliOf(raw).then(b => writeFile(at + '.br', b)),
            gzip(raw, { level: 9 }).then(b => writeFile(at + '.gz', b)),
          ]);
        }),
    );
  },
};

const ID = '%BUILD_ID%';
/**
 * Tells the page which build it is, and release.json beside it, which the server and scripts/deploy.sh read. Nobody is
 * served that file. The build is named after what is in it: the same files are the same build, so a rebuild or a
 * restart without changes reloads nobody. Also when it was built, which the lobby shows as when the games were last
 * updated. BUILT_AT pins that time, so that two builds of the same files are the same to the byte (scripts/bytes.ts).
 */
const release: Plugin = {
  name: 'release',
  apply: 'build',
  enforce: 'post',
  transformIndexHtml: () => [
    { tag: 'meta', attrs: { name: 'build', content: ID }, injectTo: 'head' },
    { tag: 'meta', attrs: { name: 'built', content: process.env.BUILT_AT || String(Date.now()) }, injectTo: 'head' },
  ],
  // Last, as the pages and chunks are done only then (steadyNames).
  generateBundle: {
    order: 'post',
    async handler(_o, bundle) {
      const files = Object.entries(bundle).sort(([a], [b]) => (a < b ? -1 : 1));
      const pages = files.flatMap(([name, f]) => (name.endsWith('.html') && f.type === 'asset' ? [f] : []));
      if (pages.length !== 2) this.error('The pages must be made before they can be named.');
      const all = files.flatMap(([name, f]) => [
        name,
        f.type === 'chunk'
          ? f.code
          : name.endsWith('.html')
            ? String(f.source).replace(/(name="built" content=")\d+/, '$1')
            : f.source,
      ]);
      for (const f of await filesIn(join(root, 'shared/client/public'))) all.push(relative(root, f), await readFile(f));
      const build = short(all);
      for (const f of pages) f.source = String(f.source).replace(ID, build);
      this.emitFile({
        type: 'asset',
        fileName: 'release.json',
        source: JSON.stringify({ build, server: await serverId(), protocol: PROTOCOL } satisfies Release),
      });
    },
  },
};

/** In development, /privacy is the page the server would send for it (shared/server/web.ts). */
const privacy: Plugin = {
  name: 'privacy',
  apply: 'serve',
  configureServer(dev) {
    dev.middlewares.use((req, _res, next) => {
      if (req.url?.split('?')[0] === '/privacy') req.url = '/privacy.html';
      next();
    });
  },
};

const server = `http://localhost:${process.env.PORT ?? 3000}`;
export default defineConfig({
  root: join(root, 'shared/client'),
  base: './', // works wherever the page is served from
  plugins: [svgText, gameInfo, preact(), chunkList, onlyWoff2, steadyNames, precompress, release, privacy],
  build: {
    outDir: join(root, 'dist'),
    emptyOutDir: true,
    target: 'esnext',
    assetsInlineLimit: 0,
    chunkSizeWarningLimit: 800,
    // A part's files are fetched before it is imported (shared/client/load.ts), so Vite need not preload them. Its CSS
    // is still put in the page before the part runs.
    modulePreload: false,
    chunkImportMap: true, // see steadyNames. `false` turns it off, and nothing else needs to change.
    // Named after the game it is for.
    rolldownOptions: {
      input: { index: join(root, 'shared/client/index.html'), admin: join(root, 'shared/client/admin.html') },
      output: {
        chunkFileNames: c =>
          `assets/${c.name === 'client' ? (c.facadeModuleId?.split('/').at(-2) ?? c.name) : c.name}-[hash].js`,
      },
    },
  },
  // Pre-bundling gives three/webgpu and three/tsl a copy of three each, and WebGPU can't find its own lights in the
  // other copy (engine/ultra).
  optimizeDeps: { exclude: ['three'] },
  server: {
    fs: { allow: [root] },
    proxy: {
      '/assets/': { target: server },
      '^/admin($|[/?])': { target: server },
      '/quick': { target: server },
      '^/ws($|[?])': { target: server, ws: true },
      '/journals': { target: server },
      '^/deploy($|[/?])': { target: server },
    },
  },
});
