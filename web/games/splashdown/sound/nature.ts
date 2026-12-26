// What the island is heard to do of itself: water, insects, birds and beasts, a fair. All of it made here from noise
// and a few tones, as plain sums over arrays with no page and no Web Audio, so that the worker makes it out of the way
// of the game and a script can hear it.
// LOOPS go round without a seam and never stop while they are about. CALLS are heard once, now and then, each in a few
// takes so that no two are quite alike. How loud any of them is belongs to ambience.ts: here each comes out as loud as
// the next.
import { random } from '../../../shared/music.ts';

/** Samples a second. */
export const HZ = 32000;
const TAU = Math.PI * 2;
const DT = 1 / HZ;
type Luck = () => number;
/** From `low` to `high`, by chance. */
const from = (r: Luck, low: number, high: number) => low + (high - low) * r();
const tape = (seconds: number) => new Float32Array(Math.round(seconds * HZ));
/** White noise. */
function hiss(r: Luck, n: number) {
  const x = new Float32Array(n);
  for (let i = 0; i < n; i++) x[i] = r() * 2 - 1;
  return x;
}
/**
 * Lets through what is around `hz`, which may change as it goes: 'low' all below it, 'high' all above, and 'band' only
 * near it, the more narrowly the higher `q`.
 */
function filter(x: Float32Array, kind: 'low' | 'high' | 'band', hz: number | ((t: number) => number), q = 0.7) {
  const out = new Float32Array(x.length);
  let a = 0;
  let b = 0;
  let g = 0;
  let k = 1 / q;
  let d = 0;
  for (let i = 0; i < x.length; i++) {
    // The dearest part is worked out only now and then.
    if (i % 32 === 0) {
      g = Math.tan(Math.PI * Math.min(0.45, (typeof hz === 'number' ? hz : hz(i * DT)) / HZ));
      k = 1 / q;
      d = 1 / (1 + g * (g + k));
    }
    const high = (x[i] - (g + k) * a - b) * d;
    const band = g * high + a;
    const low = g * band + b;
    a = g * high + band;
    b = g * band + low;
    out[i] = kind === 'low' ? low : kind === 'high' ? high : band * k;
  }
  return out;
}
/** How loud something is as it goes, by points of [seconds, level] in straight lines. Outside them it is silent. */
function shape(x: Float32Array, points: readonly (readonly [at: number, level: number])[]) {
  let p = 0;
  for (let i = 0; i < x.length; i++) {
    const t = i * DT;
    while (p + 1 < points.length && t >= points[p + 1][0]) p++;
    const [t0, a] = points[p];
    const next = points[p + 1];
    x[i] *= t < t0 || !next ? 0 : a + ((next[1] - a) * (t - t0)) / (next[0] - t0);
  }
  return x;
}
/** Lays one sound over another from `at` seconds. */
function lay(on: Float32Array, x: Float32Array, at = 0, g = 1) {
  const o = Math.round(at * HZ);
  for (let i = Math.max(0, -o); i < x.length && i + o < on.length; i++) on[i + o] += x[i] * g;
  return on;
}
/** The same, but what goes past the end comes in again at the beginning. */
function wrap(on: Float32Array, x: Float32Array, at: number, g = 1) {
  const o = Math.round(at * HZ);
  for (let i = 0; i < x.length; i++) on[(i + o) % on.length] += x[i] * g;
  return on;
}
/** Laps the last `lap` seconds of a noise over its start, so that it can go round. */
function round(x: Float32Array, lap: number) {
  const l = Math.round(lap * HZ);
  const n = x.length - l;
  const out = x.slice(0, n);
  for (let i = 0; i < l; i++) {
    const u = i / l;
    out[i] = x[i] * Math.sqrt(u) + x[n + i] * Math.sqrt(1 - u);
  }
  return out;
}
/**
 * A voice: overtones of a pitch that moves by `hz`, each as loud as `tones` says, and as loud altogether as `loud`
 * says, both by how far along it is, 0 to 1.
 */
function sing(long: number, hz: (u: number) => number, tones: readonly number[], loud: (u: number) => number) {
  const x = tape(long);
  let turn = 0;
  for (let i = 0; i < x.length; i++) {
    const u = i / x.length;
    turn += hz(u) * DT;
    if (turn > 1) turn -= 1;
    let v = 0;
    for (let k = 0; k < tones.length; k++) {
      if (tones[k]) v += tones[k] * Math.sin(TAU * turn * (k + 1));
    }
    x[i] = v * loud(u);
  }
  return x;
}
/** Up quickly and down slowly, by how far along it is. */
const bow = (up: number) => (u: number) => (u < up ? u / up : (1 - u) / (1 - up));
/** Hands over from one number to the next through `points`, by how far along it is. */
const along =
  (...points: number[]) =>
  (u: number) => {
    const k = Math.min(points.length - 1.0001, u * (points.length - 1));
    const i = Math.floor(k);
    const f = k - i;
    const e = f * f * (3 - 2 * f);
    return points[i] + (points[i + 1] - points[i]) * e;
  };
/** Something struck: tones that die away, each [hertz, how loud, seconds until it is nearly gone]. */
function strike(long: number, tones: readonly (readonly [hz: number, g: number, die: number])[]) {
  const x = tape(long);
  for (const [hz, g, die] of tones) {
    for (let i = 0; i < x.length; i++) x[i] += g * Math.sin(TAU * hz * i * DT) * Math.exp((-4.6 * i * DT) / die);
  }
  for (let i = 0; i < 24; i++) x[i] *= i / 24;
  return x;
}
/** A bubble: a note that rises as it dies. */
function bubble(hz: number, long: number, rise = 0.5) {
  const x = tape(long);
  let turn = 0;
  for (let i = 0; i < x.length; i++) {
    const u = i / x.length;
    turn += hz * (1 + rise * u) * DT;
    x[i] = Math.sin(TAU * turn) * Math.exp(-5 * u) * Math.min(1, i / 40) * (1 - u);
  }
  return x;
}
/** The same somewhere that gives it back: each of [seconds later, how much of it], a little duller. */
function echo(x: Float32Array, long: number, backs: readonly (readonly [late: number, g: number])[], dull = 1800) {
  const out = lay(tape(long), x);
  const soft = filter(x, 'low', dull);
  for (const [late, g] of backs) lay(out, soft, late, g);
  return out;
}
/** A noise that comes and goes: its own slow wandering between 0 and 1, going round in `long` seconds. */
function drift(r: Luck, long: number, every: number) {
  const n = Math.max(2, Math.round(long / every));
  const at = Array.from({ length: n }, () => r());
  return (t: number) => {
    const k = ((t / long) * n) % n;
    const i = Math.floor(k);
    const f = k - i;
    const e = f * f * (3 - 2 * f);
    return at[i] + (at[(i + 1) % n] - at[i]) * e;
  };
}
const swelled = (x: Float32Array, by: (t: number) => number) => {
  for (let i = 0; i < x.length; i++) x[i] *= by(i * DT);
  return x;
};
const sum = (n: number, ...parts: readonly (readonly [Float32Array, number])[]) => {
  const out = new Float32Array(n);
  for (const [x, g] of parts) lay(out, x, 0, g);
  return out;
};

/** Water over stones: a great many bubbles, high and low, over a little hush. */
function brook(r: Luck, long: number, often: number, low: number, high: number) {
  const x = tape(long);
  for (let i = 0; i < often * long; i++) {
    const hz = low * (high / low) ** r();
    wrap(
      x,
      bubble(hz, from(r, 0.02, 0.07) * Math.sqrt(900 / hz), from(r, 0.1, 0.6)),
      r() * long,
      from(r, 0.05, 1) ** 2,
    );
  }
  return x;
}
/**
 * People talking a way off, too many to make out: each a buzz through a mouth that changes shape with every syllable.
 */
function murmur(r: Luck, long: number, people: number) {
  const x = tape(long);
  for (let p = 0; p < people; p++) {
    const f0 = p % 5 === 0 ? from(r, 260, 340) : from(r, 100, 230);
    const g = from(r, 0.3, 1);
    for (let at = r() * 2; at < long;) {
      for (let words = 3 + Math.floor(r() * 9), k = 0; k < words; k++) {
        const l = from(r, 0.09, 0.24);
        const top = f0 * from(r, 0.9, 1.35);
        const mouth = from(r, 380, 760);
        const front = from(r, 1000, 2200);
        const buzz = sing(
          l,
          along(top, top * from(r, 0.8, 1.05)),
          [1, 0.8, 0.65, 0.55, 0.45, 0.4, 0.34, 0.3, 0.26, 0.22],
          bow(0.25),
        );
        const s = sum(buzz.length, [filter(buzz, 'band', mouth, 3), 1], [filter(buzz, 'band', front, 5), 0.5]);
        wrap(x, s, at % long, g);
        at += l * from(r, 0.9, 1.4);
      }
      at += from(r, 0.4, 2.6);
    }
  }
  return x;
}
/** Insects that rub their wings: `beats` strokes to a chirp, `rate` a second, at `hz`. */
function chirps(r: Luck, long: number, hz: number, beats: number, rate: number, every: number) {
  const x = tape(long);
  const many = Math.round(long / every);
  for (let i = 0; i < many; i++) {
    for (let b = 0; b < beats; b++)
      wrap(
        x,
        sing(0.62 / rate, along(hz * 0.99, hz * 1.01), [1, 0.12], u => Math.sin(Math.PI * u) ** 2),
        (i * long) / many + b / rate + from(r, 0, 0.004),
        0.7 + (0.3 * b) / beats,
      );
  }
  return x;
}

const LOOP = {
  /** Waves coming in on a beach, three to a turn: each gathers, falls, and draws back over the sand. */
  surf(r: Luck) {
    const long = 15;
    const x = tape(long);
    for (const [at, g] of [
      [0.4, 1],
      [5.6, 0.72],
      [10.2, 0.9],
    ]) {
      const l = 6.4;
      const white = hiss(r, l * HZ);
      const low = shape(
        filter(white, 'low', t => 180 + 420 * Math.min(1, t / 1.7), 0.8),
        [
          [0, 0],
          [1.6, 1],
          [2.3, 0.7],
          [4, 0.12],
          [6.4, 0],
        ],
      );
      const fall = shape(
        filter(white, 'band', t => (t < 2 ? 500 + 500 * t : Math.max(700, 1700 - 260 * (t - 2))), 0.5),
        [
          [0.8, 0],
          [1.9, 1],
          [2.6, 0.62],
          [4.2, 0.2],
          [6.4, 0],
        ],
      );
      const sand = shape(filter(hiss(r, l * HZ), 'high', 3600), [
        [1.9, 0],
        [2.7, 0.2],
        [3.9, 0.13],
        [6.4, 0],
      ]);
      wrap(x, sum(white.length, [low, 1.5], [fall, 1], [sand, 0.8]), at, g);
    }
    return lay(x, round(filter(hiss(r, (long + 1) * HZ), 'band', 480, 0.5), 1), 0, 0.12);
  },
  /** Small water against a bank: slaps and a bubble or two. */
  lapping(r: Luck) {
    const long = 11;
    const x = tape(long);
    for (let i = 0; i < 15; i++) {
      const at = ((i + from(r, -0.25, 0.25)) * long) / 15 + long;
      const l = from(r, 0.25, 0.5);
      wrap(
        x,
        shape(filter(hiss(r, l * HZ), 'band', from(r, 320, 620), 1.1), [
          [0, 0],
          [l * 0.3, 1],
          [l, 0],
        ]),
        at % long,
        from(r, 0.4, 1),
      );
      if (r() < 0.6) {
        for (let k = 0; k < 3; k++)
          wrap(
            x,
            bubble(from(r, 380, 900), from(r, 0.05, 0.1)),
            (at + 0.1 + k * from(r, 0.05, 0.13)) % long,
            from(r, 0.15, 0.4),
          );
      }
    }
    return x;
  },
  brook: (r: Luck) => {
    const x = brook(r, 9, 46, 420, 2600);
    return lay(x, round(filter(hiss(r, 10 * HZ), 'band', 1100, 0.6), 1), 0, 0.16);
  },
  /** A waterfall: a weight of water below, and spray above. */
  falls(r: Luck) {
    const n = 10 * HZ;
    const by = drift(r, 9, 0.7);
    const low = filter(hiss(r, n), 'low', 160);
    const mid = swelled(filter(hiss(r, n), 'low', 750, 0.6), t => 0.8 + 0.4 * by(t % 9));
    const high = filter(hiss(r, n), 'band', 2300, 0.5);
    return round(sum(n, [low, 1.6], [mid, 1], [high, 0.32]), 1);
  },
  /** Hot ground: a rumble that rolls, steam that sighs, and mud that thinks about it. */
  geyser(r: Luck) {
    const long = 13;
    const roll = drift(r, long, 0.45);
    const sigh = drift(r, long, 1.6);
    const n = (long + 1) * HZ;
    const x = round(
      sum(
        n,
        [swelled(filter(filter(hiss(r, n), 'low', 85, 1.4), 'low', 130), t => 0.35 + 1.3 * roll(t % long)), 5],
        [swelled(filter(hiss(r, n), 'band', 4200, 0.6), t => 0.02 + 0.22 * sigh(t % long) ** 2), 1],
      ),
      1,
    );
    for (let i = 0; i < 26; i++)
      wrap(
        x,
        sum(
          Math.round(0.22 * HZ),
          [bubble(from(r, 90, 190), 0.2, 0.9), 0.5],
          [bubble(from(r, 260, 420), 0.05, 0.7), 0.16],
        ),
        r() * long,
        from(r, 0.3, 1),
      );
    return x;
  },
  /** A fair in full swing, heard over the rooftops: talk, and now and then a laugh or a child calling out. */
  crowd(r: Luck) {
    const long = 14;
    const x = filter(murmur(r, long, 15), 'low', 2100);
    for (let k = 0; k < 4; k++) {
      const f = from(r, 210, 420);
      const at = r() * long;
      for (let h = 0; h < 5 + 3 * r(); h++)
        wrap(
          x,
          filter(sing(0.09, along(f * 1.25, f), [1, 0.7, 0.5, 0.3, 0.2], bow(0.2)), 'band', 900, 1.4),
          (at + h * from(r, 0.13, 0.17)) % long,
          0.9 - h * 0.1,
        );
    }
    for (let k = 0; k < 2; k++)
      wrap(x, sing(0.7, along(520, 900, 780, 620), [1, 0.4, 0.2], bow(0.3)), r() * long, 0.22);
    return x;
  },
  /**
   * Birds a good way off, all through the trees and over the meadows: none to be picked out, but the place is never
   * dead.
   */
  chorus(r: Luck) {
    const long = 17;
    const x = tape(long);
    for (let i = 0; i < 17; i++) wrap(x, CALL.bird(r, Math.floor(r() * 6)), i + r(), from(r, 0.12, 1) ** 2);
    return filter(x, 'low', 3000);
  },
  /** Crickets in the grass by night, each keeping its own time. */
  crickets(r: Luck) {
    const long = 12;
    const x = tape(long);
    for (const [hz, beats, rate, every, g] of [
      [4300, 3, 27, 0.6, 1],
      [4650, 3, 31, 0.75, 0.6],
      [3900, 4, 25, 1, 0.7],
      [5050, 2, 33, 0.48, 0.3],
    ])
      lay(x, chirps(r, long, hz, beats, rate, every), 0, g);
    return x;
  },
  /** Cicadas in the heat: a rattle that swells until it is all there is, and gives up. */
  cicadas(r: Luck) {
    const long = 14;
    const n = (long + 1) * HZ;
    const white = hiss(r, n);
    const a = filter(white, 'band', 5200, 5);
    const b = filter(white, 'band', 6400, 7);
    const up = drift(r, long, 2.4);
    const x = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const t = i * DT;
      x[i] =
        (a[i] * (0.5 + 0.5 * Math.sin(TAU * 172 * t)) + 0.6 * b[i] * (0.5 + 0.5 * Math.sin(TAU * 121 * t))) *
        (0.12 + 0.9 * up(t % long) ** 2);
    }
    return round(x, 1);
  },
  /** Under a lot of rock: drips into still water, near and far, each given back by the walls. */
  drips(r: Luck) {
    const long = 13;
    const x = tape(long);
    for (let i = 0; i < 9; i++) {
      const f = from(r, 780, 1900);
      const near = r();
      wrap(
        x,
        echo(sum(Math.round(0.12 * HZ), [bubble(f, 0.11, 0.35), 1], [strike(0.03, [[f * 2.6, 0.25, 0.02]]), 1]), 1.5, [
          [0.09, 0.42],
          [0.17, 0.33],
          [0.29, 0.24],
          [0.44, 0.17],
          [0.63, 0.11],
          [0.88, 0.07],
        ]),
        ((i + r() * 0.8) * long) / 9,
        0.25 + 0.75 * near * near,
      );
    }
    return lay(x, round(filter(filter(hiss(r, (long + 1) * HZ), 'low', 140), 'low', 200), 1), 0, 0.5);
  },
  /** With their head under: everything a long way off, and bubbles going by. */
  below(r: Luck) {
    const long = 12;
    const n = (long + 1) * HZ;
    const roll = drift(r, long, 1.3);
    const x = round(
      swelled(filter(filter(hiss(r, n), 'low', 230, 0.9), 'low', 300), t => 0.55 + 0.6 * roll(t % long)),
      1,
    );
    for (let k = 0; k < 7; k++) {
      const at = r() * long;
      for (let i = 0; i < 4 + r() * 9; i++)
        wrap(
          x,
          bubble(from(r, 190, 620), from(r, 0.06, 0.12), 0.8),
          (at + i * from(r, 0.05, 0.11)) % long,
          from(r, 0.04, 0.14),
        );
    }
    return x;
  },
  /** A fire: it flutters, and spits. */
  fire(r: Luck) {
    const long = 8;
    const n = 9 * HZ;
    const by = drift(r, long, 0.12);
    const x = round(
      swelled(filter(hiss(r, n), 'low', 300), t => 0.3 + 0.7 * by(t % long)),
      1,
    );
    for (let i = 0; i < 90; i++) {
      const l = from(r, 0.004, 0.02);
      const g = r() ** 4;
      wrap(
        x,
        shape(filter(hiss(r, Math.max(64, l * HZ)), 'band', from(r, 1400, 5200), 1.2), [
          [0, 1],
          [l, 0],
        ]),
        r() * long,
        0.3 + 3 * g,
      );
    }
    return x;
  },
  /** A mill's wheel going round in its race: the paddles one after another, and wood that complains once a turn. */
  mill(r: Luck) {
    const long = 9.6;
    const x = lay(brook(r, long, 30, 300, 1600), round(filter(hiss(r, (long + 1) * HZ), 'band', 700, 0.6), 1), 0, 0.2);
    for (let i = 0; i < 16; i++)
      wrap(
        x,
        shape(filter(hiss(r, 0.5 * HZ), 'low', from(r, 420, 620)), [
          [0, 0],
          [0.12, 1],
          [0.5, 0],
        ]),
        (i * long) / 16,
        1.1,
      );
    for (const at of [1.1, 5.9])
      wrap(
        x,
        filter(sing(0.7, along(92, 128, 104), [1, 0.9, 0.8, 0.7, 0.6, 0.5, 0.45, 0.4], bow(0.3)), 'band', 720, 4),
        at,
        0.6,
      );
    return x;
  },
};

/** A whistled note: nearly pure, wavering by `shake` of its pitch `rate` times a second. */
const whistle = (long: number, hz: (u: number) => number, shake = 0, rate = 0, over = 0.06) =>
  sing(long, u => hz(u) * (1 + shake * Math.sin(TAU * rate * u * long)), [1, over], bow(0.18));
/** Notes one after another: each [seconds in, its sound, how loud]. */
const phrase = (long: number, notes: readonly (readonly [at: number, x: Float32Array, g?: number])[]) => {
  const x = tape(long);
  for (const [at, n, g] of notes) lay(x, n, at, g ?? 1);
  return x;
};
const FOREST: readonly (readonly [number, number])[] = [
  [0.11, 0.2],
  [0.19, 0.14],
  [0.31, 0.09],
  [0.46, 0.05],
];
/** Rough, as a throat is: the buzz itself shakes. */
function croak(
  long: number,
  hz: (u: number) => number,
  mouth: number,
  q: number,
  rough: number,
  depth: number,
  loud = bow(0.15),
) {
  const x = sing(long, hz, [1, 0.95, 0.9, 0.8, 0.72, 0.64, 0.56, 0.5, 0.43, 0.38, 0.32, 0.27], loud);
  for (let i = 0; i < x.length; i++) x[i] *= 1 - depth * (0.5 + 0.5 * Math.sin(TAU * rough * i * DT));
  return sum(x.length, [filter(x, 'band', mouth, q), 1], [filter(x, 'band', mouth * 2.3, q), 0.35]);
}

const CALL = {
  /** Six small birds of the woods and meadows, a take each. */
  bird(r: Luck, take: number) {
    const f = from(r, 0.95, 1.06);
    switch (take % 6) {
      // Two clear notes, the second lower: a chickadee in spring.
      case 0:
        return echo(
          phrase(1.1, [
            [0, whistle(0.38, along(3950 * f, 3900 * f))],
            [0.45, whistle(0.24, along(3380 * f, 3360 * f)), 0.85],
            [0.71, whistle(0.3, along(3360 * f, 3330 * f)), 0.8],
          ]),
          1.6,
          FOREST,
          3200,
        );
      // A thrush: a flute with a shiver at the end of it.
      case 1:
        return echo(
          phrase(1.3, [
            [0, whistle(0.13, along(2100 * f, 2150 * f))],
            [0.17, whistle(0.22, along(2750 * f, 2720 * f))],
            [0.42, whistle(0.2, along(2350 * f, 2380 * f))],
            [0.64, whistle(0.55, along(3500 * f, 3300 * f), 0.045, 34), 0.5],
          ]),
          2,
          FOREST,
          3200,
        );
      // A robin: up and down in twos and threes, cheerfully.
      case 2:
        return echo(
          phrase(
            2,
            [2500, 2900, 2350, 2800, 2450, 3050, 2600].map(
              (hz, i) =>
                [
                  i * 0.25 + (i > 3 ? 0.18 : 0),
                  whistle(0.19, along(hz * f * 0.92, hz * f * 1.08, hz * f * 0.96)),
                  0.7 + 0.3 * (i % 2),
                ] as const,
            ),
          ),
          2.5,
          FOREST,
          3200,
        );
      // A warbler: thin and quick, and quicker.
      case 3:
        return echo(
          phrase(
            1.5,
            Array.from(
              { length: 11 },
              (_, i) =>
                [
                  i * 0.12 - i * i * 0.0025,
                  whistle(0.075, along((4700 - i * 60) * f, (3900 - i * 40) * f)),
                  0.4 + 0.06 * i,
                ] as const,
            ),
          ),
          1.9,
          FOREST,
          3600,
        );
      // A sparrow: three sweet notes and a buzz.
      case 4:
        return echo(
          phrase(1.7, [
            [0, whistle(0.16, along(3300 * f, 3300 * f))],
            [0.26, whistle(0.16, along(3300 * f, 3320 * f))],
            [0.52, whistle(0.16, along(3300 * f, 3300 * f))],
            [0.8, whistle(0.5, along(4300 * f, 4250 * f), 0.06, 58), 0.55],
            [1.36, whistle(0.12, along(2900 * f, 2600 * f)), 0.7],
          ]),
          2.1,
          FOREST,
          3200,
        );
      // A meadowlark: a slide, a tumble.
      default:
        return echo(
          phrase(1.6, [
            [0, whistle(0.34, along(3100 * f, 2550 * f))],
            [0.4, whistle(0.3, along(3500 * f, 3000 * f))],
            [0.76, whistle(0.1, along(2600 * f, 2900 * f))],
            [0.88, whistle(0.1, along(3100 * f, 2500 * f))],
            [1, whistle(0.3, along(2700 * f, 2050 * f))],
          ]),
          2,
          FOREST,
          3200,
        );
    }
  },
  /** A woodpecker: a roll on a hollow trunk, slackening at the end. */
  woodpecker(r: Luck) {
    const many = 12 + Math.floor(r() * 8);
    const pitch = from(r, 760, 980);
    const x = tape(1.6);
    let at = 0.02;
    for (let i = 0; i < many; i++) {
      lay(
        x,
        strike(0.06, [
          [pitch, 1, 0.035],
          [pitch * 1.9, 0.5, 0.02],
          [pitch * 3.3, 0.3, 0.01],
        ]),
        at,
        Math.min(1, 0.4 + i * 0.12) * (1 - (0.5 * i) / many),
      );
      at += 0.044 + 0.012 * (i / many) ** 2;
    }
    return echo(
      x,
      2,
      [
        [0.13, 0.3],
        [0.24, 0.2],
        [0.41, 0.11],
      ],
      1400,
    );
  },
  /**
   * A loon on the lake: a wail that climbs, holds and falls, and the far shore giving it back. The third take is its
   * laugh.
   */
  loon(r: Luck, take: number) {
    const f = from(r, 0.96, 1.05);
    const tones = [1, 0.22, 0.09, 0.03];
    const x =
      take % 3 === 2
        ? phrase(
            1.8,
            Array.from(
              { length: 9 },
              (_, i) =>
                [
                  i * 0.17,
                  sing(0.16, along(880 * f, 1230 * f, 900 * f), tones, bow(0.4)),
                  0.6 + 0.4 * Math.sin(i * 0.35),
                ] as const,
            ),
          )
        : phrase(2.4, [
            [
              0,
              sing(
                take % 3 ? 2.2 : 1.9,
                take % 3
                  ? along(640 * f, 660 * f, 980 * f, 1000 * f, 990 * f, 700 * f)
                  : along(690 * f, 1010 * f, 1020 * f, 1000 * f, 760 * f),
                tones,
                u => bow(0.25)(u) ** 0.6,
              ),
            ],
          ]);
    return echo(
      x,
      4.4,
      [
        [0.42, 0.24],
        [0.71, 0.17],
        [1.15, 0.1],
        [1.7, 0.06],
      ],
      1500,
    );
  },
  /** Gulls: one crying over and over, or a squabble. */
  gull(r: Luck, take: number) {
    const x = tape(3);
    const many = [3, 5, 1, 4][take % 4];
    const f = from(r, 0.92, 1.1);
    for (let i = 0; i < many; i++) {
      const l = take % 4 === 1 ? 0.2 : from(r, 0.34, 0.5);
      const p = 1100 * f * from(r, 0.96, 1.05);
      lay(
        x,
        filter(
          sing(l, along(p * 0.75, p * 1.12, p, p * 0.72), [1, 0.85, 0.6, 0.42, 0.25, 0.12], bow(0.15)),
          'band',
          1900,
          0.8,
        ),
        0.05 + i * (take % 4 === 1 ? 0.25 : 0.54),
        1 - 0.12 * i,
      );
    }
    return x;
  },
  /** A raven: two or three croaks from the back of the throat. */
  raven(r: Luck, take: number) {
    const x = tape(2.2);
    const p = from(r, 250, 300);
    for (let i = 0; i < 2 + (take % 2); i++)
      lay(
        x,
        croak(0.36, along(p, p * 1.06, p * 0.84), 1250, 2.4, 74, 0.75),
        0.03 + i * from(r, 0.52, 0.6),
        1 - 0.15 * i,
      );
    return echo(
      x,
      2.8,
      [
        [0.27, 0.2],
        [0.46, 0.12],
      ],
      1500,
    );
  },
  /** A cock crowing. */
  rooster(r: Luck) {
    const p = 520 * from(r, 0.95, 1.08);
    const tones = [1, 0.9, 0.7, 0.5, 0.35, 0.2];
    return filter(
      phrase(2.2, [
        [0, sing(0.2, along(p * 0.8, p), tones, bow(0.2))],
        [0.26, sing(0.17, along(p * 1.2, p * 1.3), tones, bow(0.2))],
        [0.48, sing(0.3, along(p * 1.25, p * 1.55, p * 1.4), tones, bow(0.2))],
        [0.82, sing(1.05, along(p * 1.5, p * 1.62, p * 1.5, p * 0.95), tones, bow(0.12))],
      ]),
      'band',
      1350,
      0.8,
    );
  },
  /** A cow with something on her mind. */
  cow(r: Luck, take: number) {
    const p = from(r, 98, 122);
    const l = from(r, 1.3, 1.9);
    const x = sing(
      l,
      take % 2 ? along(p, p * 1.32, p * 1.28, p * 0.9) : along(p * 0.92, p * 1.12, p * 1.05, p * 0.82),
      [1, 0.9, 0.85, 0.7, 0.6, 0.5, 0.4, 0.32, 0.25, 0.2],
      bow(0.25),
    );
    return sum(
      x.length,
      [filter(x, 'low', t => 300 + 520 * Math.min(1, t / (l * 0.4)), 1.6), 1],
      [filter(x, 'band', 1050, 4), 0.25],
    );
  },
  /** Frogs, of three sorts: a bullfrog's two low notes, a run of croaks, and a peeper. */
  frog(r: Luck, take: number) {
    const x = tape(1.9);
    const k = take % 3;
    if (k === 0) {
      for (const [at, l] of [
        [0, 0.32],
        [0.42, 0.55],
      ])
        lay(x, croak(l, along(98, 112, 92), 310, 2.2, 31, 0.5, bow(0.3)), at + 0.02);
    } else if (k === 1) {
      for (let i = 0; i < 4 + r() * 3; i++)
        lay(x, croak(0.15, along(180, 235), 720, 2, 62, 0.85), 0.02 + i * from(r, 0.24, 0.28), 0.8);
    } else {
      for (let i = 0; i < 3 + r() * 3; i++)
        lay(x, whistle(0.11, along(2650, 2950), 0, 0, 0.15), 0.02 + i * from(r, 0.28, 0.36), 0.6);
    }
    return x;
  },
  /** A length of bamboo that fills, tips and knocks on its stone, in a temple's garden. */
  bamboo(r: Luck) {
    const p = from(r, 560, 680);
    const x = phrase(1.6, [
      [
        0.55,
        strike(0.4, [
          [p, 1, 0.16],
          [p * 2.7, 0.5, 0.07],
          [p * 5.1, 0.2, 0.03],
        ]),
      ],
      [0.74, strike(0.2, [[p * 1.02, 0.25, 0.09]])],
    ]);
    lay(x, brook(r, 0.55, 60, 600, 2200), 0, 0.12);
    return echo(
      x,
      2.2,
      [
        [0.12, 0.24],
        [0.21, 0.17],
        [0.37, 0.1],
      ],
      2200,
    );
  },
  /** Something in the trees round the temple that nobody has seen: whoops that climb, or a long fluting slide. */
  whoop(r: Luck, take: number) {
    const f = from(r, 0.95, 1.08);
    const x =
      take % 2
        ? phrase(2, [
            [0, whistle(0.7, along(1250 * f, 1290 * f, 1900 * f), 0, 0, 0.12)],
            [0.8, whistle(0.9, along(1900 * f, 1850 * f, 1050 * f), 0, 0, 0.12)],
          ])
        : phrase(
            2.4,
            Array.from(
              { length: 8 },
              (_, i) =>
                [
                  i * 0.27 - i * i * 0.006,
                  sing(0.19, along((520 + i * 62) * f, (840 + i * 85) * f), [1, 0.18, 0.05], bow(0.4)),
                  0.4 + 0.08 * i,
                ] as const,
            ),
          );
    return echo(x, 3, FOREST, 2400);
  },
  /** A parrot: one or two hard squawks. */
  parrot(r: Luck, take: number) {
    const x = tape(1.2);
    for (let i = 0; i < 1 + (take % 3); i++) {
      const p = from(r, 620, 760);
      lay(x, croak(0.24, along(p, p * 1.25, p * 0.8), 2300, 1.6, 96, 0.55), 0.02 + i * 0.33);
    }
    return x;
  },
  /** Stones that let go somewhere up a slope, and come to rest. */
  stones(r: Luck) {
    const x = tape(3);
    const many = 16 + Math.floor(r() * 12);
    let at = 0.02;
    for (let i = 0; i < many; i++) {
      const p = from(r, 700, 2300);
      lay(
        x,
        strike(0.08, [
          [p, 1, 0.03],
          [p * 1.62, 0.6, 0.02],
          [p * 2.4, 0.4, 0.012],
        ]),
        at,
        (0.25 + 0.75 * r()) * Math.sin(Math.PI * Math.min(1, 0.15 + i / many)),
      );
      at += from(r, 0.03, 0.15) * (1 + (1.4 * i) / many);
      if (at > 2.4) break;
    }
    return echo(
      x,
      3.4,
      [
        [0.21, 0.28],
        [0.37, 0.19],
        [0.6, 0.1],
      ],
      1600,
    );
  },
  /** Everyone on a ride as it drops: up, and all the way down. */
  whee(r: Luck) {
    const x = tape(2.4);
    for (let i = 0; i < 9; i++) {
      const p = from(r, 520, 980);
      const l = from(r, 1.3, 1.9);
      lay(
        x,
        filter(
          sing(l, along(p, p * from(r, 1.3, 1.6), p * 1.35, p * 0.8), [1, 0.7, 0.5, 0.3, 0.2, 0.1], bow(0.22)),
          'band',
          from(r, 1100, 1700),
          1,
        ),
        from(r, 0, 0.35),
        from(r, 0.4, 1),
      );
    }
    return filter(x, 'low', 3200);
  },
};
export type Loop = keyof typeof LOOP;
export type Call = keyof typeof CALL;
export const LOOPS = Object.keys(LOOP) as Loop[];
export const CALLS = Object.keys(CALL) as Call[];
/** How many takes there are of a call. */
export const takesOf = (c: Call) => (c === 'bird' ? 6 : 3);

/**
 * Takes the very bottom out, and brings it to the same loudness as the rest: a loop by how much there is of it all
 * through, and a call by its loudest tenth of a second, neither ever past 1.
 */
function level(x: Float32Array, call: boolean) {
  // A loop goes through the filter twice, and it is the second time that is kept, which begins as the first ended.
  const y = call
    ? filter(x, 'high', 45)
    : filter(lay(lay(new Float32Array(2 * x.length), x), x, x.length / HZ), 'high', 45).slice(x.length);
  const step = HZ / 10;
  let most = 0;
  let all = 0;
  let top = 0;
  for (let i = 0; i < y.length; i += step) {
    let s = 0;
    let n = 0;
    for (let j = i; j < Math.min(y.length, i + step); j++, n++) {
      s += y[j] * y[j];
      const a = Math.abs(y[j]);
      if (a > top) top = a;
    }
    all += s;
    if (n === step) most = Math.max(most, s / n);
  }
  const g = Math.min(0.95 / (top || 1), (call ? 0.18 : 0.1) / Math.sqrt((call ? most : all / y.length) || 1));
  for (let i = 0; i < y.length; i++) y[i] *= g;
  return y;
}
/** Makes one of them, the same each time for the same take. */
export function make(what: Loop | Call, take = 0): Float32Array<ArrayBuffer> {
  const r = random(Math.imul(take + 1, 7919) ^ (what.length * 131 + what.charCodeAt(0) * 17 + what.charCodeAt(1)));
  return (
    what in LOOP ? level(LOOP[what as Loop](r), false) : level(CALL[what as Call](r, take), true)
  ) as Float32Array<ArrayBuffer>;
}
