import { execFileSync } from 'node:child_process';
import { mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Band, LAP, fromClick } from '../games/splashdown/sound/band.ts';
import { RATE, type Instruments } from '../games/splashdown/sound/bank.ts';
import { barOf, CALM, type Scene } from '../games/splashdown/sound/score.ts';
import { barSeconds, tuningOf } from '../games/splashdown/sound/music.ts';
import { DISTRICTS } from '../games/splashdown/sound/regions.ts';
import { MOMENTS } from '../games/splashdown/sound/moments.ts';

const root = fileURLToPath(new URL('..', import.meta.url)), bank = join(root, 'games/splashdown/sound/bank'), out = process.env.OUT ?? join(root, 'node_modules/.cache/splashdown/sound');
mkdirSync(out, { recursive: true });
const files = readdirSync(bank).filter(f => f.endsWith('.mp3'));
export const tapes = new Map(files.map(f => { const b = execFileSync('ffmpeg', ['-v', 'error', '-i', join(bank, f), '-f', 'f32le', '-ac', '1', '-ar', String(RATE), '-'], { maxBuffer: 1 << 28 }); return [f.slice(0, -4) as Instruments, fromClick(new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)))]; }));
export function render(seed: number, bars: number, scene: (n: number) => Scene, first = 0) {
  const band = new Band(); for (const [n, d] of tapes) band.bring(n, d);
  const long = barSeconds(seed) * RATE, L = new Float32Array(Math.ceil(bars * long) + LAP + 2), R = new Float32Array(L.length); let ms = 0, slow = 0, most = 0;
  for (let k = 0; k < bars; k++) {
    const n = first + k, from = 2 * Math.round(k * long / 2), notes = barOf(seed, n, scene(n)), t = performance.now(), [l, r] = band.play(notes, 2 * Math.round((k + 1) * long / 2) - from, long / 4), took = performance.now() - t;
    ms += took; slow = Math.max(slow, took); most = Math.max(most, band.sounding);
    for (let i = 0; i < l.length; i++) { L[from + i] += l[i]; R[from + i] += r[i]; }
  }
  return { L, R, ms: ms / bars, slow, most };
}
export function save(name: string, L: Float32Array, R: Float32Array) {
  const pcm = new Int16Array(L.length * 2); for (let i = 0; i < L.length; i++) { pcm[2 * i] = Math.max(-1, Math.min(1, L[i])) * 32767; pcm[2 * i + 1] = Math.max(-1, Math.min(1, R[i])) * 32767; }
  const h = Buffer.alloc(44); h.write('RIFF', 0); h.writeUInt32LE(36 + pcm.byteLength, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(2, 22); h.writeUInt32LE(RATE, 24); h.writeUInt32LE(RATE * 4, 28); h.writeUInt16LE(4, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(pcm.byteLength, 40);
  const file = join(out, name + '.wav'); writeFileSync(file, Buffer.concat([h, Buffer.from(pcm.buffer)])); return file;
}
/** How loud a file is, as heard (LUFS), and its highest peak. */
export function loud(file: string) {
  const r = execFileSync('/bin/sh', ['-c', `ffmpeg -hide_banner -nostats -i "$1" -af ebur128=peak=sample -f null - 2>&1`, '-', file], { encoding: 'utf8' }), all = r.slice(r.lastIndexOf('Summary'));
  return { I: Number(/I:\s+(-?[\d.]+)/.exec(all)![1]), LRA: Number(/LRA:\s+(-?[\d.]+)/.exec(all)![1]), peak: Number(/Peak:\s+(-?[\d.]+|-inf)/.exec(all)![1]) };
}
const seed = Number(process.env.SEED ?? 7), only = process.argv.slice(2);
console.log('seed', seed, tuningOf(seed));
for (const at of DISTRICTS) if (!only.length || only.includes(at)) for (const near of [1, 0]) {
  const { L, R, ms, slow, most } = render(seed, 12, () => ({ ...CALM, at, near, since: 0 })), l = loud(save(near ? at : at + '-far', L, R));
  console.log(`${(at + (near ? '' : ' far')).padEnd(14)} ${l.I} LUFS, range ${l.LRA}, peak ${l.peak} dB, ${most} voices, ${ms.toFixed(1)} ms a bar (${slow.toFixed(1)})`);
}
for (const m of MOMENTS) if (!only.length || only.includes(m)) for (const level of ['wave', 'beast', 'last'].includes(m) ? [0.2, 1] : [1]) {
  const { L, R, ms, most } = render(seed, m === 'won' || m === 'lost' ? 6 : 8, () => ({ ...CALM, moment: m, level, began: 0 })), l = loud(save(`${m}${level < 1 ? '-low' : ''}`, L, R));
  console.log(`${(m + ' ' + level).padEnd(14)} ${l.I} LUFS, range ${l.LRA}, peak ${l.peak} dB, ${most} voices, ${ms.toFixed(1)} ms a bar`);
}
