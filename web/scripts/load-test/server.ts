// The server under test: the real one, in a process of its own, with nothing shared with whatever else runs here.
import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import type { FromServer, Reading } from './probe.ts';

/** The JavaScript heap it may have, in MB, as compose.yaml gives the real one. */
export const HEAP = 1024;
const MAIN = fileURLToPath(new URL('../../shared/server/main.ts', import.meta.url));
const PROBE = new URL('./probe.ts', import.meta.url).href;

export type Logged = { at: number; level: string; event: string; dropped?: number; [field: string]: unknown };
export type ServerUnderTest = {
  port: number;
  pid: number;
  /** One a second from each of its threads, for as long as it runs. */
  readings: Reading[];
  /** Warnings and errors it wrote down. */
  trouble: Logged[];
  /** Why it stopped by itself, once it has. */
  died: () => string | null;
  stop: () => Promise<void>;
};

/** Opens the locked games on it. */
export const GAME_CODE = 'LOADTEST';
/** Only this runner's logs. Other load tests may share the temporary directory. */
export const LOG_PREFIX = 'load-test-' + process.pid + '-';

/** `threads` are those it runs rooms on, or 0 for the one with the connections. */
export async function serve(threads = 0): Promise<ServerUnderTest> {
  const logs = mkdtempSync(join(tmpdir(), LOG_PREFIX));
  // Only what it needs: a TURN key or a real log folder in this shell is nothing to do with it.
  const child = spawn(process.execPath, [`--max-old-space-size=${HEAP}`, '--import', PROBE, MAIN], {
    env: {
      PATH: process.env.PATH,
      HOME: process.env.HOME,
      TMPDIR: process.env.TMPDIR,
      PORT: '0',
      LOG_DIR: logs,
      TRUST_PROXY: '1',
      ADMIN_PASSWORD: randomUUID(),
      GAME_CODES: GAME_CODE,
      ROOM_WORKERS: String(threads),
      MOST_COMPRESSED: process.env.MOST_COMPRESSED,
    },
    stdio: ['ignore', 'pipe', 'pipe', 'ipc'],
  });
  /** However this process ends, short of being killed outright. Then the probe notices. */
  const drop = () => {
    child.kill('SIGKILL');
    rmSync(logs, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 });
  };
  process.on('exit', drop);
  const readings: Reading[] = [];
  const trouble: Logged[] = [];
  let said = '';
  let stopping = false;
  let dead: string | null = null;
  child.stderr!.on('data', d => {
    said = (said + d).slice(-4000);
  });
  createInterface({ input: child.stdout! }).on('line', line => {
    try {
      const { t, ...rest } = JSON.parse(line);
      if (rest.level !== 'info') trouble.push({ ...rest, at: Date.parse(t) });
    } catch {
      said = (said + line + '\n').slice(-4000);
    }
  });
  const gone = once(child, 'exit').then(([code, signal]) => {
    if (!stopping)
      dead = `The server stopped by itself (${signal ?? `code ${code}`}).${said ? `\n${said.trim()}` : ''}`;
  });
  try {
    const port = await new Promise<number>((ready, failed) => {
      const late = setTimeout(() => failed(new Error('The server took more than 30 seconds to start.')), 30_000);
      child.on('message', (m: FromServer) => {
        if (m.t === 'reading') {
          readings.push(m.reading);
        } else {
          clearTimeout(late);
          ready(m.port);
        }
      });
      child.on('error', failed);
      void gone.then(() => {
        clearTimeout(late);
        failed(new Error(dead ?? 'The server stopped.'));
      });
    });
    return {
      port,
      pid: child.pid!,
      readings,
      trouble,
      died: () => dead,
      async stop() {
        stopping = true;
        child.kill('SIGTERM');
        const late = setTimeout(() => child.kill('SIGKILL'), 7000);
        await gone;
        clearTimeout(late);
        process.off('exit', drop);
        drop();
      },
    };
  } catch (e) {
    process.off('exit', drop);
    drop();
    throw e;
  }
}
