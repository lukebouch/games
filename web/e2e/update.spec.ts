// A new page goes live while people play. The server is one of its own, as every other page here would reload too.
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { constants, cpSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { create, endMatch, expect, pick, screen, start, test, told, type Guest } from './kit.ts';

const dist = fileURLToPath(new URL('../dist', import.meta.url));
const NEW = 'eeeeeeeeeeee';
const buildOf = (g: Guest) =>
  g.page
    .locator('meta[name="build"]')
    .getAttribute('content')
    .catch(() => null);

test('a new page reaches idle browsers at once, and one in a match only after it', async ({ visit }) => {
  const top = mkdtempSync(join(tmpdir(), 'update-'));
  const port = 41_000 + Math.floor(Math.random() * 9000);
  const baseURL = `http://localhost:${port}`;
  const { build, server } = JSON.parse(readFileSync(join(dist, 'release.json'), 'utf8'));
  const id = `${NEW}-${server}`;
  const next = join(top, id);
  cpSync(dist, next, { recursive: true, mode: constants.COPYFILE_FICLONE });
  for (const f of ['index.html', 'admin.html', 'release.json'])
    writeFileSync(join(next, f), readFileSync(join(next, f), 'utf8').replace(build, NEW));
  for (const f of ['index.html.br', 'index.html.gz', 'admin.html.br', 'admin.html.gz']) rmSync(join(next, f));
  mkdirSync(join(top, 'live'));
  const child = spawn(process.execPath, [fileURLToPath(new URL('../shared/server/main.ts', import.meta.url))], {
    env: { ...process.env, PORT: String(port), TRUST_PROXY: '1', LOG_DIR: '', RELEASES_DIR: top },
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  try {
    await once(child.stdout!, 'data');
    child.stdout!.resume();
    const player = await visit('Player', { baseURL });
    const idle = await visit('Idle', { baseURL });
    await create(player);
    await pick(player, 'Boom Party');
    await start(player);
    await idle.page.goto('/');
    await idle.page.locator('#name').fill('Half typed');
    expect([await buildOf(player), await buildOf(idle)]).toEqual([build, build]);
    let loads = 0;
    player.page.on('load', () => loads++);
    const { sock, code, id: seat } = player;

    writeFileSync(join(top, 'live/.new'), JSON.stringify({ release: id }));
    renameSync(join(top, 'live/.new'), join(top, 'live', server));
    await expect.poll(() => buildOf(idle)).toBe(NEW);
    await expect(idle.page.locator('#name')).toHaveValue('Half typed');
    await expect(player.page.locator('#update')).toContainText('You can keep playing');
    const views = player.views;
    await told(player, g => g.views > views + 60, 'still playing');
    expect([loads, await buildOf(player), player.sock === sock, player.room!.phase]).toEqual([0, build, true, 'match']);

    await endMatch(player);
    await expect.poll(() => buildOf(player)).toBe(NEW);
    await told(player, g => g.sock !== sock && g.code === code && g.id === seat, 'back in the same seat');
    await expect(screen(player)).toHaveAttribute('data-screen', 'lobby');
    expect(loads).toBe(1);
    expect(child.exitCode).toBe(null);
  } finally {
    child.kill();
    rmSync(top, { recursive: true, force: true });
  }
});
