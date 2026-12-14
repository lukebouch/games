// Renders paintball sounds offline through the game's own audio path (shared/client/audio.ts, kit/three/sound.ts) and measures them.
//   node /tmp/gold-rush-gulch/tools/listen.ts [--wav DIR] CASE...
// CASE is name[@metres][:loud][#seed]: with metres it is played at a place that far in front (as arena.ts `sound`), without in the ears (`tell`).
// name+other plays two at once (for masking checks). The key is A minor at 126, as Fistful of Paint.
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const REPO = process.env.REPO ?? '/Users/lukebouch/.t3/worktrees/games/t3-6df4333a-e9bc95fd5e4a8f64';
const need = createRequire(join(REPO, 'package.json'));
const { chromium } = need('@playwright/test');
const { createServer } = await import(pathToFileURL(need.resolve('vite')).href);
const args = process.argv.slice(2);
const wavAt = args.indexOf('--wav'), wav = wavAt < 0 ? null : resolve(args.splice(wavAt, 2)[1]);
if (wav) mkdirSync(wav, { recursive: true });
const SECONDS = 9, RATE = 48000;

const g = (p: string) => `/${p}`;
const PAGE = `<!doctype html><body><script type="module">
const q = new URLSearchParams(location.search), seed0 = +q.get('seed') || 1;
let seed = seed0 * 2654435761 >>> 0;
Math.random = () => { seed = seed + 0x6d2b79f5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const off = new OfflineAudioContext(2, ${SECONDS * RATE}, ${RATE});
Object.defineProperty(off, 'state', { get: () => 'running' });
off.resume = () => Promise.resolve();
window.AudioContext = function () { return off; };
const A = await import('${g('shared/client/audio.ts')}');
const M = await import('${g('shared/music.ts')}');
await import('${g('games/paintball/music.ts')}');
const S = await import('${g('games/paintball/sounds.ts')}');
const { arenaAudio } = await import('${g('games/paintball/spatial.ts')}');
const { Kit } = await import('${g('games/paintball/kit.ts')}');
M.register({ skirmish: { bpm: () => 126, key: () => ({ root: 45, scale: [0, 2, 3, 5, 7, 8, 10] }), notes: () => [] } });
A.startAudio();
if (q.get('key') !== 'none') A.setCues([{ mode: 'skirmish', seed: 0, start: -1000, from: 0 }]);
const k = new Kit({ name: 't', w: 120, d: 120 }); k.zone(50, 0, 50, 3, 3);
const world = k.done(), cam = { x: 0, y: 1.65, z: 0, yaw: 0, pitch: 0 }, audio = arenaAudio(cam);
let heard = 0;
for (const part of q.get('play').split('+')) {
  const [, name, metres, loud] = part.match(/^([a-z]+)(?:@([\\d.]+))?(?::([\\d.]+))?$/i);
  const sound = name === 'reload' ? S.reload(2) : name === 'hill' ? S.hill(true) : S[name];
  if (metres) { const route = audio.source(world, { x: 0, y: 1.65, z: -metres }, +(loud ?? 1)); if (route) { A.effect(sound, 0, route); heard++; } }
  else { A.effect(sound, 0, audio.local(0, +(loud ?? 1))); heard++; }
}
const buf = await off.startRendering(), L = buf.getChannelData(0), R = buf.getChannelData(1), n = L.length, rate = buf.sampleRate;
const mono = new Float32Array(n); let peak = 0;
for (let i = 0; i < n; i++) { mono[i] = (L[i] + R[i]) / 2; peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i])); }
const db = v => 20 * Math.log10(Math.max(v, 1e-9));
// Loudness as the root mean square of 50 ms windows: the loudest 400 ms, and when it first and last passes 40 dB under its loudest.
const W = rate * 0.05 | 0, rms = [];
for (let i = 0; i + W <= n; i += W) { let s = 0; for (let j = i; j < i + W; j++) s += (L[j] * L[j] + R[j] * R[j]) / 2; rms.push(Math.sqrt(s / W)); }
let loudest = 0, at = 0;
for (let i = 0; i + 8 <= rms.length; i++) { let s = 0; for (let j = i; j < i + 8; j++) s += rms[j] * rms[j]; s = Math.sqrt(s / 8); if (s > loudest) { loudest = s; at = i; } }
const top = Math.max(...rms), first = rms.findIndex(v => v > top / 100), last = rms.findLastIndex(v => v > top / 100), half = rms.findLastIndex(v => v > top / 10);
// Spectrum of a stretch, by a plain FFT with a Hann window.
function spectrum(from, size) {
  const re = new Float64Array(size), im = new Float64Array(size);
  for (let i = 0; i < size; i++) re[i] = (mono[from + i] ?? 0) * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / size));
  for (let i = 1, j = 0; i < size; i++) { let bit = size >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; } }
  for (let len = 2; len <= size; len <<= 1) { const a = -2 * Math.PI / len; for (let i = 0; i < size; i += len) for (let j = 0; j < len / 2; j++) { const c = Math.cos(a * j), s = Math.sin(a * j), u = i + j, v = u + len / 2, x = re[v] * c - im[v] * s, y = re[v] * s + im[v] * c; re[v] = re[u] - x; im[v] = im[u] - y; re[u] += x; im[u] += y; } }
  const mag = new Float64Array(size / 2); for (let i = 0; i < size / 2; i++) mag[i] = Math.hypot(re[i], im[i]) / (size / 4);
  return mag;
}
function peaks(from, size, count) {
  const mag = spectrum(from, size), out = [], hz = rate / size;
  for (let i = 2; i < mag.length - 2; i++) if (mag[i] > mag[i - 1] && mag[i] >= mag[i + 1] && mag[i] > mag[i - 2] && mag[i] >= mag[i + 2]) {
    const a = Math.log(mag[i - 1] + 1e-12), b = Math.log(mag[i] + 1e-12), c = Math.log(mag[i + 1] + 1e-12), d = 0.5 * (a - c) / (a - 2 * b + c);
    out.push([(i + d) * hz, mag[i]]);
  }
  let sum = 0, weighted = 0, low = 0, mid = 0, high = 0;
  for (let i = 1; i < mag.length; i++) { const p = mag[i] * mag[i], f = i * hz; sum += p; weighted += p * f; if (f < 300) low += p; else if (f < 2000) mid += p; else high += p; }
  return { peaks: out.sort((a, b) => b[1] - a[1]).slice(0, count).map(([f, m]) => [Math.round(f * 10) / 10, Math.round(db(m) * 10) / 10]), centroid: Math.round(weighted / sum), bands: [low, mid, high].map(v => Math.round(1000 * v / sum) / 10) };
}
const start = Math.max(0, first) * W;
window.result = {
  heard, peak: db(peak), loudest: db(loudest), loudestAt: at * 0.05, first: first * 0.05, long: (last - first + 1) * 0.05, to20: (half - first + 1) * 0.05,
  early: peaks(start, 16384, 14), whole: peaks(start, 262144, 16),
  wav: q.get('wav') ? Array.from(mono.subarray(0, Math.min(n, (last + 12) * W)), v => Math.round(v * 32767)) : null,
};
</script>`;

const vite = await createServer({ configFile: join(REPO, 'vite.config.ts'), root: REPO, server: { port: 0, hmr: false }, logLevel: 'warn' });
await vite.listen();
const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  page.on('pageerror', (e: Error) => console.error('page error:', e.message));
  page.on('console', (m: { type(): string; text(): string }) => { if (m.type() === 'error') console.error('console:', m.text()); });
  const base = vite.resolvedUrls!.local[0];
  await page.route(u => u.pathname === '/listen', (r: any) => r.fulfill({ contentType: 'text/html', body: PAGE }));
  for (const arg of args) {
    const [rest, seed = '1'] = arg.split('#'), none = rest.endsWith('!'), play = none ? rest.slice(0, -1) : rest;
    await page.goto(`${base}listen?play=${encodeURIComponent(play)}&seed=${seed}${none ? '&key=none' : ''}${wav ? '&wav=1' : ''}`);
    await page.waitForFunction('window.result', null, { timeout: 120_000 });
    const r: any = await page.evaluate('window.result');
    const f = (v: number) => v.toFixed(1);
    console.log(`\n${arg}${r.heard ? '' : '  (NOT HEARD: out of earshot)'}`);
    if (!r.heard) continue;
    console.log(`  peak ${f(r.peak)} dBFS   loudest 400 ms ${f(r.loudest)} dBFS rms (at ${f(r.loudestAt)} s)   starts ${r.first.toFixed(2)} s   to -20 dB ${r.to20.toFixed(2)} s   to -40 dB ${r.long.toFixed(2)} s`);
    console.log(`  first third of a second: centroid ${r.early.centroid} Hz; under 300 / 300 to 2k / over 2k: ${r.early.bands.join(' / ')} %`);
    console.log(`    peaks ${r.early.peaks.map(([hz, d]: number[]) => `${hz}(${d})`).join(' ')}`);
    console.log(`  whole: centroid ${r.whole.centroid} Hz; bands ${r.whole.bands.join(' / ')} %`);
    console.log(`    peaks ${r.whole.peaks.map(([hz, d]: number[]) => `${hz}(${d})`).join(' ')}`);
    if (wav && r.wav) {
      const data = Int16Array.from(r.wav), head = Buffer.alloc(44);
      head.write('RIFF', 0); head.writeUInt32LE(36 + data.length * 2, 4); head.write('WAVEfmt ', 8); head.writeUInt32LE(16, 16); head.writeUInt16LE(1, 20); head.writeUInt16LE(1, 22);
      head.writeUInt32LE(RATE, 24); head.writeUInt32LE(RATE * 2, 28); head.writeUInt16LE(2, 32); head.writeUInt16LE(16, 34); head.write('data', 36); head.writeUInt32LE(data.length * 2, 40);
      writeFileSync(join(wav, arg.replace(/[^a-z0-9.]+/gi, '-') + '.wav'), Buffer.concat([head, Buffer.from(data.buffer)]));
    }
  }
} finally {
  await browser.close();
  await vite.close();
}
