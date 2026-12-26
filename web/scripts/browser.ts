// What a script needs to look at something in a real browser: a dev server for the source as it is, a browser that draws
// with the graphics card if there is one, and a bare page with only what is asked for on it.
import { mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium, type Browser, type ConsoleMessage, type Locator, type Page } from '@playwright/test';
import { createServer, type InlineConfig, type Plugin } from 'vite';

export const web = fileURLToPath(new URL('..', import.meta.url));
/** Where pictures and sounds of Splashdown go when nobody says. Git doesn't keep it. */
export const cache = join(web, 'node_modules/.cache/splashdown');
/** A folder, which is made if it isn't there. */
export function folder(path: string) {
  const at = resolve(path);
  mkdirSync(at, { recursive: true });
  return at;
}
export type Size = [width: number, height: number];
/** A size as SIZE has it, such as 1280x800. */
export const sizeOf = (text: string) => text.split('x').map(Number) as Size;

export const openBrowser = (...flags: string[]) =>
  chromium.launch({
    args: [
      '--ignore-gpu-blocklist',
      '--enable-unsafe-swiftshader',
      '--mute-audio',
      ...(process.platform === 'darwin' ? ['--use-angle=metal'] : []),
      ...flags,
    ],
  });

export async function startVite(more: InlineConfig = {}) {
  const vite = await createServer({
    configFile: join(web, 'vite.config.ts'),
    logLevel: 'warn',
    ...more,
    server: { port: 0, watch: null, hmr: false, ...more.server },
  });
  await vite.listen();
  return vite;
}

export type Bare = {
  /** What its address ends in, and what the tab says. */
  name: string;
  title?: string;
  /** The modules it loads, from web/. */
  files: string[];
  /** Whether it is to be read or touched on a phone, not only have its picture taken. */
  flows?: boolean;
  /** What else goes on it before the modules. */
  head?: string;
  vite?: InlineConfig;
};
const scriptOf = (file: string) => `<script type="module" src="/@fs${join(web, file)}"></script>`;
/** A dev server with a page of its own that has nothing on it but some modules. */
export async function serveBare({ name, title = name, files, flows, head = '', vite: more }: Bare) {
  const style = flows ? '' : ' style="margin:0;overflow:hidden"';
  const html = `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${title}</title><body${style}>${head}${files.map(scriptOf).join('')}`;
  const page: Plugin = {
    name: 'bare-page',
    configureServer(server) {
      server.middlewares.use(`/${name}`, (_, response) => {
        response.setHeader('content-type', 'text/html; charset=utf-8');
        response.end(html);
      });
    },
  };
  const vite = await startVite({ ...more, plugins: [page] });
  return { url: vite.resolvedUrls!.local[0] + name, close: () => vite.close() };
}

export type Look = Bare & {
  /** What the modules put on `window` once they are ready, and how long that may take, in ms. */
  ready: string | string[];
  patience?: number;
  size: Size;
  flags?: string[];
  /** Whether an error while it loads ends the script at once, rather than when its patience runs out. */
  strict?: boolean;
  /** What to pass on of what the page logs. Its errors, if left out. */
  hears?: (message: ConsoleMessage) => boolean;
  /** What to do to the page before it loads. */
  before?: (page: Page) => Promise<unknown>;
};
const isError = (message: ConsoleMessage) => message.type() === 'error';
/** Shaders that don't compile only say so in the page's log, at length. */
const ENOUGH = 2000;

export async function openPage(browser: Browser, url: string, look: Look) {
  const page = await browser.newPage({ viewport: { width: look.size[0], height: look.size[1] } });
  const hears = look.hears ?? isError;
  page.on('console', message => {
    // The dev server's own page tries to talk to it, which these scripts turn off.
    if (hears(message) && !message.text().includes('WebSocket')) console.error(message.text().slice(0, ENOUGH));
  });
  page.on('pageerror', error => console.error(error));
  await look.before?.(page);
  await load(page, url, look);
  return page;
}
/** Goes to the page, or goes there afresh, and waits until it is ready. */
export async function load(page: Page, url: string, { ready, patience = 120_000, strict }: Look) {
  let broke: (error: Error) => void = () => {};
  const broken = new Promise<never>((_, failed) => {
    broke = failed;
  });
  broken.catch(() => {});
  if (strict) page.on('pageerror', broke);
  await page.goto(url);
  const test = [ready]
    .flat()
    .map(name => `!!window.${name}`)
    .join(' && ');
  await Promise.race([broken, page.waitForFunction(test, null, { timeout: patience })]);
  page.off('pageerror', broke);
}

/** Opens a bare page in a browser of its own, does something with it, and closes everything however that ends. */
export async function onPage(look: Look, work: (page: Page, url: string) => Promise<void>) {
  const served = await serveBare(look);
  const browser = await openBrowser(...(look.flags ?? []));
  try {
    await work(await openPage(browser, served.url, look), served.url);
  } finally {
    await browser.close();
    await served.close();
  }
}

/** Saves a picture, and says where it is, with whatever else there is to say of it. */
export async function shoot(what: Page | Locator, path: string, ...more: unknown[]) {
  await what.screenshot({ path, timeout: 120_000 });
  console.log(path, ...more);
}
/** `{ guitar: 12, bass: 9 }` as `guitar 12, bass 9`. */
export const tally = (counts: Record<string, unknown>) =>
  Object.entries(counts)
    .map(([what, n]) => `${what} ${n}`)
    .join(', ');

/** What an argument such as `lake` or `here=x,y,z,lookX,lookY,lookZ` asks for: a name, and any numbers after it. */
export function named(asked: string): { name: string; numbers?: number[] } {
  const [name, numbers] = asked.split('=');
  return { name, numbers: numbers?.split(',').map(Number) };
}
