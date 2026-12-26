// What goes round without a seam, and never stops while it is about.
import { CALL } from './calls.ts';
import {
  TAU,
  DT,
  type Luck,
  from,
  tape,
  hiss,
  filter,
  shape,
  lay,
  wrap,
  round,
  sing,
  bow,
  along,
  strike,
  bubble,
  echo,
  drift,
  swelled,
  sum,
  brook,
  HZ,
} from './tape.ts';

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

export const LOOP = {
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
