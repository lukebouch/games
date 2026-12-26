// node scripts/splashdown-sound.ts                  opens a page to hear Splashdown's music and ambience on: every
// district and moment at a click, and a map to walk about on. Ctrl+C closes it.
// node scripts/splashdown-sound.ts files            writes each of them, and every change from one district to another,
// as .wav files, and says how loud each is, how much room it leaves and how long it takes to work out. After it, name
// any to write only those. SEED is the match.
// node scripts/splashdown-sound.ts nature           the same for what nature is made of.
// The files go in node_modules/.cache/splashdown/sound, or OUT.
import { execFileSync, spawn } from 'node:child_process';
import { mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Band, LAP, fromClick } from '../games/splashdown/sound/band.ts';
import { RATE, type Instruments } from '../games/splashdown/sound/bank.ts';
import { MOMENTS } from '../games/splashdown/sound/moments.ts';
import { barSeconds, tuningOf } from '../games/splashdown/sound/music.ts';
import { CALLS, LOOPS, make, takesOf, type Call } from '../games/splashdown/sound/nature.ts';
import { DISTRICTS } from '../games/splashdown/sound/regions.ts';
import { CALM, barOf, type Scene } from '../games/splashdown/sound/score.ts';

const root = fileURLToPath(new URL('..', import.meta.url));
const bank = join(root, 'games/splashdown/sound/bank');
const out = process.env.OUT ?? join(root, 'node_modules/.cache/splashdown/sound');
export type Sides = [Float32Array, Float32Array];

export function tapes() {
  return new Map(
    readdirSync(bank)
      .filter(f => f.endsWith('.mp3'))
      .map(f => {
        const b = execFileSync(
          'ffmpeg',
          ['-v', 'error', '-i', join(bank, f), '-f', 'f32le', '-ac', '1', '-ar', String(RATE), '-'],
          { maxBuffer: 1 << 28 },
        );
        return [
          f.slice(0, -4) as Instruments,
          fromClick(new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength))),
        ];
      }),
  );
}
/** So many bars of a match, `scene` saying what each is of, exactly as the browser plays them. */
export function render(bring: ReturnType<typeof tapes>, seed: number, bars: number, scene: (n: number) => Scene) {
  const band = new Band();
  const long = barSeconds(seed) * RATE;
  const L = new Float32Array(Math.ceil(bars * long) + LAP + 2);
  const R = new Float32Array(L.length);
  for (const [name, data] of bring) band.bring(name, data);
  let slowest = 0;
  let most = 0;
  for (let n = 0; n < bars; n++) {
    const from = 2 * Math.round((n * long) / 2);
    const notes = barOf(seed, n, scene(n));
    const t = performance.now();
    const sides = band.play(notes, 2 * Math.round(((n + 1) * long) / 2) - from, long / 4);
    slowest = Math.max(slowest, performance.now() - t);
    most = Math.max(most, band.sounding);
    for (const [k, on] of [L, R].entries()) {
      for (let i = 0; i < sides[k].length; i++) on[from + i] += sides[k][i];
    }
  }
  return { sides: [L, R] as Sides, slowest, most };
}
export function save(name: string, [L, R]: Sides, to = out) {
  const pcm = new Int16Array(L.length * 2);
  const h = Buffer.alloc(44);
  const file = join(to, `${name}.wav`);
  for (let i = 0; i < L.length; i++) {
    pcm[2 * i] = Math.max(-1, Math.min(1, L[i])) * 32767;
    pcm[2 * i + 1] = Math.max(-1, Math.min(1, R[i])) * 32767;
  }
  h.write('RIFF', 0);
  h.writeUInt32LE(36 + pcm.byteLength, 4);
  h.write('WAVEfmt ', 8);
  h.writeUInt32LE(16, 16);
  h.writeUInt16LE(1, 20);
  h.writeUInt16LE(2, 22);
  h.writeUInt32LE(RATE, 24);
  h.writeUInt32LE(RATE * 4, 28);
  h.writeUInt16LE(4, 32);
  h.writeUInt16LE(16, 34);
  h.write('data', 36);
  h.writeUInt32LE(pcm.byteLength, 40);
  writeFileSync(file, Buffer.concat([h, Buffer.from(pcm.buffer)]));
  return file;
}
/** How loud a file is, as heard (LUFS). */
export function loud(file: string) {
  const r = execFileSync(
    '/bin/sh',
    ['-c', 'ffmpeg -hide_banner -nostats -i "$1" -af ebur128 -f null - 2>&1', '-', file],
    { encoding: 'utf8' },
  );
  return Number(/I:\s+(-?[\d.]+)/.exec(r.slice(r.lastIndexOf('Summary')))![1]);
}
export const dB = (x: number) => (20 * Math.log10(x || 1e-6)).toFixed(1);
/**
 * The highest peak, how much of it is low, middle and high, below 200 Hz and above 2 kHz being the ends, and the
 * biggest jump from one hundredth of a second's loudness to the next's peak.
 */
export function facts([L, R]: Sides) {
  let peak = 0;
  let a = 0;
  let b = 0;
  let low = 0;
  let high = 0;
  let all = 0;
  const ka = 1 - Math.exp((-2 * Math.PI * 200) / RATE);
  const kb = 1 - Math.exp((-2 * Math.PI * 2000) / RATE);
  for (let i = 0; i < L.length; i++) {
    const x = (L[i] + R[i]) / 2;
    peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]));
    a += (x - a) * ka;
    b += (x - b) * kb;
    low += a * a;
    high += (x - b) ** 2;
    all += x * x;
  }
  const share = (x: number) => String(Math.round((100 * x) / (all || 1))).padStart(2);
  return { peak, text: `peak ${dB(peak)} dB, low ${share(low)}% high ${share(high)}%` };
}

if (import.meta.main) {
  const [how, ...only] = process.argv.slice(2);
  const seed = Number(process.env.SEED ?? 7);
  const wanted = (name: string) => !only.length || only.includes(name);
  if (how === 'files') {
    mkdirSync(out, { recursive: true });
    const bring = tapes();
    console.log(`Match ${seed}: keynote ${tuningOf(seed).root}, ${tuningOf(seed).bpm} beats a minute`);
    const say = (name: string, bars: number, scene: (n: number) => Scene) => {
      const { sides, slowest, most } = render(bring, seed, bars, scene);
      console.log(
        `${name.padEnd(16)} ${String(loud(save(name, sides))).padStart(6)} LUFS, ${facts(sides).text}, up to ${most} notes at once, slowest bar ${slowest.toFixed(0)} ms`,
      );
    };
    for (const at of DISTRICTS) {
      if (wanted(at)) {
        say(at, 24, () => ({ ...CALM, at }));
        say(`${at}-far`, 12, () => ({ ...CALM, at, near: 0 }));
      }
    }
    for (const moment of MOMENTS) {
      if (wanted(moment)) {
        for (const level of ['wave', 'beast', 'last'].includes(moment) ? [0.2, 1] : [1])
          say(level < 1 ? `${moment}-begins` : moment, moment === 'won' || moment === 'lost' ? 6 : 12, () => ({
            ...CALM,
            moment,
            level,
          }));
      }
    }
    if (wanted('ring')) say('ring', 12, n => ({ ...CALM, ring: n / 12 }));
    if (wanted('changes')) {
      // From each district to each other one, as it goes when somebody walks: four bars of one, thinning, then the
      // other coming up.
      let worst = 0;
      let name = '';
      let quiet = 0;
      for (const a of DISTRICTS) {
        for (const b of DISTRICTS) {
          if (a === b) continue;
          const { sides } = render(bring, seed, 9, n =>
            n < 4
              ? { ...CALM, at: a, near: n < 3 ? 1 : 0.6 }
              : { ...CALM, at: b, since: 4, near: Math.min(1, 0.5 + 0.35 * (n - 4)) },
          );
          const { peak } = facts(sides);
          if (peak > worst) {
            worst = peak;
            name = `${a} to ${b}`;
          }
          // The longest there is next to nothing, round the change.
          const step = RATE / 20;
          const bar = barSeconds(seed) * RATE;
          let run = 0;
          for (let i = Math.floor(3 * bar); i < 6 * bar; i += step) {
            let top = 0;
            for (let j = i; j < i + step; j++) top = Math.max(top, Math.abs(sides[0][j]), Math.abs(sides[1][j]));
            run = top < 0.002 ? run + 0.05 : 0;
            quiet = Math.max(quiet, run);
          }
          save(`${a}-to-${b}`, sides);
        }
      }
      console.log(
        `Every change: the highest peak is ${dB(worst)} dB, from ${name}, and the longest gap ${quiet.toFixed(2)} s`,
      );
    }
    console.log(out);
  } else if (how === 'nature') {
    mkdirSync(out, { recursive: true });
    for (const what of [...LOOPS, ...CALLS]) {
      if (wanted(what)) {
        for (let take = 0; take < ((LOOPS as string[]).includes(what) ? 1 : takesOf(what as Call)); take++) {
          const t = performance.now();
          const x = make(what, take);
          const ms = performance.now() - t;
          const name = `nature-${what}${take || ''}`;
          save(name, [x, x]);
          console.log(
            `${name.padEnd(20)} ${(x.length / RATE).toFixed(1)} s, ${facts([x, x]).text}, ${ms.toFixed(0)} ms to make`,
          );
        }
      }
    }
    console.log(out);
  } else {
    const { createServer } = await import('vite');
    const vite = await createServer({
      configFile: join(root, 'vite.config.ts'),
      server: { port: Number(process.env.PORT ?? 0), watch: null, hmr: false },
      logLevel: 'warn',
      plugins: [
        {
          name: 'sound-page',
          configureServer(dev) {
            dev.middlewares.use((q, r, next) => {
              if (q.url !== '/splashdown-sound') {
                next();
                return;
              }
              r.setHeader('content-type', 'text/html; charset=utf-8');
              r.end(
                `<!doctype html><meta name="viewport" content="width=device-width"><title>Splashdown’s sound</title><body><script type="module" src="/@fs${join(root, 'games/splashdown/sound/page.ts')}"></script>`,
              );
            });
          },
        },
      ],
    });
    await vite.listen();
    const url = `${vite.resolvedUrls!.local[0]}splashdown-sound`;
    console.log(url);
    if (!process.env.QUIETLY && process.platform === 'darwin') spawn('open', [url]);
  }
}
