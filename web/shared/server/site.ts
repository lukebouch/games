// Which version of the page is served. It can change while the server runs, so an update to the page alone disturbs
// nobody.
// The image carries the page it was built with. scripts/deploy.sh puts newer ones in RELEASES_DIR, which the server
// only reads:
//   <build>-<server>/  one built page, never changed once it is there
//   live/<server>      which of them that version of the server shows, replaced whole
// A server only follows the file with its own name, so one that is swapped in or put back always has a page made for
// it.
import { existsSync, readFileSync } from 'node:fs';
import { access, readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PROTOCOL } from '../protocol.ts';

/**
 * What the build says of what it made, in release.json (release.ts). `server` is which server code it was made with.
 */
export type Release = { build: string; server: string; protocol: number };
const ID = /^[a-f0-9]{12}-[a-f0-9]{12}$/;
/** Nothing in development. */
export function releaseOf(dir: string): Partial<Release> {
  try {
    return JSON.parse(readFileSync(join(dir, 'release.json'), 'utf8')) ?? {};
  } catch {
    return {};
  }
}
type Shown = { dir: string; build: string; admin: string | null };

export class Site {
  /** Which version of the server this is, or '' in development. */
  readonly server: string;
  private bundled: Shown;
  private releases: string;
  private now: Shown;
  private pointer = '';
  private failed: (e: unknown) => void;
  constructor(dist: URL, releases = '', failed: (e: unknown) => void = console.error) {
    const dir = fileURLToPath(dist);
    const { build = '', server = '' } = releaseOf(dir);
    this.server = server;
    this.failed = failed;
    this.releases = server && releases;
    this.now = this.bundled = { dir, build, admin: page(dir, 'admin.html') };
    if (this.releases) {
      try {
        this.follow(readFileSync(this.file, 'utf8'));
      } catch (e) {
        this.missing(e);
      }
    }
  }
  /** Which page is served now, as the page knows its own. */
  get build() {
    return this.now.build;
  }
  get dir() {
    return this.now.dir;
  }
  get admin() {
    return this.now.admin;
  }
  private get file() {
    return join(this.releases, 'live', this.server);
  }

  /**
   * Looks for a newer page, and says whether there was one. One that isn't whole or wasn't made for this server is left
   * alone.
   */
  async look() {
    if (!this.releases) return false;
    const was = this.now;
    try {
      this.follow(await readFile(this.file, 'utf8'));
    } catch (e) {
      this.missing(e);
    }
    return this.now !== was;
  }
  private missing(e: unknown) {
    // Only when there is none: a moment's trouble reading it is no reason to go back.
    if ((e as NodeJS.ErrnoException).code === 'ENOENT') {
      this.pointer = '';
      this.now = this.bundled;
    }
  }
  private follow(pointer: string) {
    if (pointer === this.pointer) return;
    this.pointer = pointer; // also if it is no good, so it is only complained of once
    try {
      const id = JSON.parse(pointer)?.release;
      if (typeof id !== 'string' || !ID.test(id)) throw new Error('no release named');
      const dir = join(this.releases, id);
      const { build, server, protocol } = releaseOf(dir);
      const admin = page(dir, 'admin.html');
      if (`${build}-${server}` !== id || server !== this.server || protocol !== PROTOCOL)
        throw new Error(`${id} was not made for this server`);
      if (admin === null || !existsSync(join(dir, 'index.html'))) throw new Error(`${id} is not whole`);
      this.now = { dir, build: build!, admin };
    } catch (e) {
      this.failed(e);
    }
  }
  /** Where a built file is. Pages opened before an update still ask for the parts of their own version. */
  async holding(path: string) {
    const older = this.releases
      ? (await readdir(this.releases).catch(() => []))
          .filter(d => !d.startsWith('.') && d !== 'live')
          .map(d => join(this.releases, d))
      : [];
    for (const dir of new Set([this.now.dir, this.bundled.dir, ...older])) {
      if (
        await access(join(dir, path)).then(
          () => true,
          () => false,
        )
      )
        return dir;
    }
    return this.now.dir;
  }
}
function page(dir: string, name: string) {
  try {
    return readFileSync(join(dir, name), 'utf8');
  } catch {
    return null;
  }
}
