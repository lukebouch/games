// node scripts/splashdown-band.ts            writes what the instruments about Splashdown's island (band/) sound like
// as .wav files: each of them, two together and four together, over the island's own music, and says how loud each is,
// how much room it leaves, whether every note is in the key and how it sits on the beat.
// After it, name any to write only those. SEED is the match, and OUT where they go: node_modules/.cache/splashdown/band
// if left out.
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Band, LAP } from '../games/splashdown/sound/band.ts';
import { RATE } from '../games/splashdown/sound/bank.ts';
import { MAJOR, barSeconds, tuningOf } from '../games/splashdown/sound/music.ts';
import type { District } from '../games/splashdown/sound/regions.ts';
import { CALM, barOf, chordAt, chordOf, type Note, type Scene } from '../games/splashdown/sound/score.ts';
import {
  ALONE,
  LEVEL,
  PIECES_A_BAR,
  crowd,
  flourish,
  leads,
  piece,
  played,
  type Hand,
} from '../games/splashdown/band/play.ts';
import { KINDS, type Kind } from '../games/splashdown/band/kinds.ts';
import { dB, facts, loud, save, tapes, type Sides } from './splashdown-sound.ts';

const seed = Number(process.env.SEED ?? 7);
const only = process.argv.slice(2);
const out =
  process.env.OUT ?? join(fileURLToPath(new URL('..', import.meta.url)), 'node_modules/.cache/splashdown/band');
/** How loud the island's own music is under them (player.ts LOUD, less GUEST), and they are. */
const MUSIC = 1.6 * 0.7;
const THEM = 1.6;
type One = {
  kind: Kind;
  /** How they play in each bar, or null while they don't. */ how(n: number): Partial<Hand> | null;
  /** Bars they show off in, and the beat it lands on. */ shows?: readonly [bar: number, beat: number][];
  pan?: number;
};

/** So many bars of some people playing, a piece at a time, exactly as heard.ts asks for it. */
function render(
  bring: ReturnType<typeof tapes>,
  bars: number,
  scene: (n: number) => Scene,
  all: readonly One[],
  music: (n: number) => boolean,
  crowded = 0,
) {
  const bar = barSeconds(seed) * RATE;
  const L = new Float32Array(Math.ceil((bars + 1) * bar) + LAP + 2);
  const R = new Float32Array(L.length);
  const notes: { n: number; x: Note; s: Scene }[] = [];
  const base = new Band();
  for (const [name, data] of bring) base.bring(name, data);
  let slowest = 0;
  const lay = ([l, r]: Sides, from: number, g: number, pan = 0) => {
    const a = Math.min(1, 1 - pan);
    const b = Math.min(1, 1 + pan);
    for (let i = 0; i < l.length && from + i < L.length; i++) {
      L[from + i] += l[i] * g * a;
      R[from + i] += r[i] * g * b;
    }
  };
  const edge = (k: number, of: number) => 2 * Math.round((k * bar) / of / 2);
  if (all.length) {
    for (const one of [...all, ...(crowded ? [null] : [])]) {
      const band = base.another();
      for (let n = 0; n < bars; n++) {
        const h = one?.how(n);
        if (one && !h) {
          band.play([], edge(n + 1, 1) - edge(n, 1), bar / 4);
          continue;
        }
        const s = scene(n);
        const all = one ? played(one.kind, seed, n, s, { ...ALONE, ...h }) : crowd(seed, n, s, crowded);
        notes.push(...all.map(x => ({ n, x, s })));
        const shown = one?.shows?.find(q => q[0] === n);
        for (let k = 0; k < PIECES_A_BAR; k++) {
          const at = n * PIECES_A_BAR + k;
          const from = edge(at, PIECES_A_BAR);
          const t = performance.now();
          const mine =
            shown && one!.kind !== 'drums' && k / 2 >= shown[1] - 1 && k / 2 < shown[1] + 1
              ? []
              : piece(all, k, one ? LEVEL[one.kind] : 1);
          lay(band.play(mine, edge(at + 1, PIECES_A_BAR) - from, bar / 4), from, THEM, one?.pan);
          slowest = Math.max(slowest, performance.now() - t);
        }
        if (shown) {
          const lead = 0.75;
          const x = flourish(one!.kind, seed, n, s, { ...ALONE, ...h }, shown[1], lead);
          notes.push(...x.map(x => ({ n, x: { ...x, at: x.at + shown[1] - lead }, s })));
          lay(
            base.another().play(
              x.map(q => ({ ...q, g: q.g * LEVEL[one!.kind] })),
              2 * Math.round(bar / 2),
              bar / 4,
            ),
            2 * Math.round((n * bar + ((shown[1] - lead) * bar) / 4) / 2),
            THEM,
            one!.pan,
          );
        }
      }
    }
  }
  const under = base.another();
  for (let n = 0; n < bars; n++) {
    if (music(n)) lay(under.play(barOf(seed, n, scene(n)), edge(n + 1, 1) - edge(n, 1), bar / 4), edge(n, 1), MUSIC);
  }
  return { sides: [L, R] as Sides, notes, slowest };
}
/**
 * How many of the notes are in the key, how many of those on a beat are in the chord, and how far off the nearest half
 * of a third or quarter of a beat any begins, in milliseconds.
 */
function sits(notes: ReturnType<typeof render>['notes']) {
  const { root, bpm } = tuningOf(seed);
  let key = 0;
  let all = 0;
  let chord = 0;
  let on = 0;
  let off = 0;
  for (const { n, x, s } of notes) {
    if (x.i === 'drums') continue;
    all++;
    const step = MAJOR.indexOf(((((x.n - root) % 12) + 12) % 12) as (typeof MAJOR)[number]);
    if (step >= 0) key++;
    const beat = Math.round(x.at);
    if (Math.abs(x.at - beat) < 0.02 && beat < 4 && x.d >= 0.4) {
      on++;
      const c = chordAt(chordOf(seed, n, s), beat);
      if ([0, 2, 4].includes((((step - c) % 7) + 7) % 7)) chord++;
    }
  }
  for (const { x } of notes) {
    if (x.d > 0.5)
      off = Math.max(off, (Math.min(...[4, 3, 8].map(k => Math.abs(x.at - Math.round(x.at * k) / k))) * 60000) / bpm);
  }
  return `${all ? `${key}/${all} in the key, ${chord}/${on} held on a beat in the chord` : 'nothing with a pitch'}, ${off.toFixed(0)} ms at most off the beat`;
}

mkdirSync(out, { recursive: true });
const bring = tapes();
const wanted = (name: string) => !only.length || only.includes(name);
console.log(`Match ${seed}: keynote ${tuningOf(seed).root}, ${tuningOf(seed).bpm} beats a minute`);
// The game's own limiter sees to whatever is too loud there. A file is only turned down.
const say = (name: string, r: ReturnType<typeof render>) => {
  const f = facts(r.sides);
  if (f.peak > 0.97) {
    for (const side of r.sides) {
      for (let i = 0; i < side.length; i++) side[i] *= 0.97 / f.peak;
    }
  }
  console.log(
    `${name.padEnd(22)} ${loud(save(name, r.sides, out))
      .toFixed(1)
      .padStart(6)} LUFS, ${f.text}, ${sits(r.notes)}, slowest piece ${r.slowest.toFixed(1)} ms`,
  );
};
const WHERE: Record<Kind, District> = {
  guitar: 'lake',
  bass: 'canyon',
  washboard: 'canyon',
  pan: 'fair',
  fiddle: 'farm',
  alphorn: 'peaks',
  organ: 'lake',
  drums: 'temple',
  accordion: 'swamp',
  conch: 'coast',
};
const at =
  (at: District, guest = 0) =>
  () => ({ ...CALM, at, guest });
if (process.env.LEVELS) {
  for (const kind of KINDS) {
    for (const busy of [0, 1, 2])
      say(
        `level-${kind}-${busy}`,
        render(bring, 8, at(WHERE[kind]), [{ kind, how: () => ({ busy }) }], () => false),
      );
  }
} else {
  // By itself: gently, looking up, harder, all out, each with something to show off with; and then the same with the
  // island's music under it.
  for (const kind of KINDS) {
    if (wanted(kind))
      say(
        `band-${kind}`,
        render(
          bring,
          20,
          at(WHERE[kind], leads(kind) ? 1 : 0),
          [
            {
              kind,
              how: n => ({ busy: [0, 0, 1, 2, 1][Math.floor(n / 4)], high: [0, 1, 0, 0, 0][Math.floor(n / 4)] }),
              shows: [
                [7, 3],
                [11, 3],
                [15, 3],
                [19, 3],
              ],
            },
          ],
          n => n >= 8,
        ),
      );
  }
  const LAST = 20;
  const together = (name: string, where: District, who: readonly [Kind, number][], crowded = 0) => {
    if (wanted(name)) {
      const lead = who.filter(q => leads(q[0]));
      say(
        `band-${name}`,
        render(
          bring,
          LAST,
          at(where, lead.length ? 1 : 0),
          who.map(([kind, busy], i) => ({
            kind,
            pan: who.length < 2 ? 0 : (i / (who.length - 1) - 0.5) * 0.9,
            shows: [[7 + i * 4, 3]] as [number, number][],
            how: n =>
              n < i * 2
                ? null
                : {
                    busy: n >= 12 ? Math.min(2, busy + 1) : busy,
                    salt: i + 3,
                    many: who.length,
                    leads: Math.max(1, lead.length),
                    turn: lead.length
                      ? (Math.max(
                          0,
                          lead.findIndex(q => q[0] === kind),
                        ) +
                          Math.floor(n / 4)) %
                        lead.length
                      : 0,
                  },
          })),
          n => n >= 8,
          crowded,
        ),
      );
    }
  };
  together('two-guitar-fiddle', 'lake', [
    ['guitar', 0],
    ['fiddle', 0],
  ]);
  together('two-pan-drums', 'fair', [
    ['pan', 1],
    ['drums', 1],
  ]);
  together(
    'four-gulch',
    'canyon',
    [
      ['bass', 1],
      ['guitar', 1],
      ['washboard', 1],
      ['fiddle', 1],
    ],
    4,
  );
  together(
    'four-coast',
    'coast',
    [
      ['accordion', 1],
      ['drums', 0],
      ['pan', 1],
      ['bass', 0],
    ],
    4,
  );
}
console.log(out, `(${dB(1)} dB is as loud as a file goes)`);
