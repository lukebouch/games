import { defineConfig } from '@playwright/test';

// Workers read this file too, and have to agree with the runner.
const port = (process.env.E2E_PORT ??= String(20_000 + Math.floor(Math.random() * 20_000)));

// A CI machine has two cores and no graphics card, so it draws one page at a time, and games that use WebGL take a
// second or more a frame.
const ci = !!process.env.CI;
// Chromium draws without the graphics card unless told otherwise, which made Splashdown's tests ten times slower on a
// Mac.
const metal = process.platform === 'darwin' && !ci;
const args = [
  '--enable-unsafe-swiftshader',
  '--autoplay-policy=no-user-gesture-required',
  '--use-fake-device-for-media-stream',
  '--use-fake-ui-for-media-stream',
];

export default defineConfig({
  testDir: 'e2e',
  outputDir: 'node_modules/.cache/e2e',
  workers: ci ? 1 : 2,
  fullyParallel: true,
  forbidOnly: ci,
  retries: 0,
  timeout: ci ? 420_000 : 180_000,
  expect: { timeout: ci ? 45_000 : 15_000 },
  reporter: [['list']],
  use: {
    baseURL: `http://localhost:${port}`,
    viewport: { width: 1000, height: 700 },
    actionTimeout: ci ? 60_000 : 20_000,
    // Screenshots would have it draw still more.
    trace: ci ? { mode: 'retain-on-failure', screenshots: false, snapshots: true } : 'off',
    launchOptions: { args },
  },
  // Tests tagged @software are about drawing without a graphics card, or need it.
  projects: metal
    ? [
        // One at a time, as two starve each other, and first, so that the quick ones run beside them.
        { name: 'software', grep: /@software/, workers: 1 },
        {
          name: 'metal',
          grepInvert: /@software/,
          use: { launchOptions: { args: [...args, '--ignore-gpu-blocklist', '--use-angle=metal'] } },
        },
      ]
    : [{ name: 'software' }],
  webServer: {
    command: 'npm run start',
    url: `http://localhost:${port}/`,
    reuseExistingServer: false,
    timeout: 120_000,
    stdout: 'ignore',
    stderr: 'pipe',
    gracefulShutdown: { signal: 'SIGTERM', timeout: 2000 },
    // The real limits apply. Each browser says it comes from a house of its own (see `visit` in e2e/kit.ts), as if
    // through a proxy.
    env: { PORT: port, TRUST_PROXY: '1', TUNNEL_HOST: '', ADMIN_PASSWORD: 'e2e', GAME_CODES: 'other, e2e games' },
  },
});
