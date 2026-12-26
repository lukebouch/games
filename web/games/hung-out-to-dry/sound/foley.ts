// What the game's sounds are made of: wood, rope, cloth, wicker, soap, water and air, worked out once and kept.
// sounds.ts and engine.ts play them.
import { rng } from '../land.ts';
import { RATE, TAU, Tape, swell, type Shape } from './tape.ts';

// ---- what goes on and on
/** Firings a second as recorded, and how many go into the loop: eight times round seven cylinders. */
export const FIRING = 23;
export const ROUND = 56;
/**
 * The engine twice over, beat for beat: easy, and working hard. Seven cylinders, no two alike, one of them lazy, and
 * never quite on time.
 */
export function engine() {
  const easy = new Tape(ROUND / FIRING, 1, true);
  const hard = new Tape(ROUND / FIRING, 2, true);
  const each = [1, 0.72, 0.9, 0.66, 0.98, 0.78, 0.36];
  const late = [0, 0.05, -0.03, 0.06, -0.02, 0.04, 0.1];
  for (let i = 0; i < ROUND; i++) {
    const at = (i + late[i % 7] + easy.some(-0.045, 0.045)) / FIRING + 0.01;
    const v = each[i % 7] * easy.some(0.84, 1.1);
    easy.puff(at, v, 0.12, 1.06);
    hard.puff(at, v * 0.6 + 0.35, 1);
    // Tappets.
    easy.wood(at + 0.013, easy.some(1700, 2300), 0.028, 1.6);
  }
  // The propeller, going round once for every three and a half of them.
  for (let i = 0; i < (ROUND / 3.5) * 2; i++) {
    for (const [t, v] of [
      [easy, 0.09],
      [hard, 0.16],
    ] as const)
      t.hush((i * 1.75) / FIRING, 2.4 / FIRING, {
        from: 420,
        to: 300,
        q: 0.7,
        vol: v,
        shape: u => Math.sin(Math.PI * u) ** 2,
      });
  }
  return [easy.done(0.2), hard.done(0.2)];
}
/** Air with nothing in it, wide: five seconds, for each ear. More at the bottom than the top. */
export const air = () => [breeze(3), breeze(4)];
function breeze(seed: number) {
  const random = rng(seed * 7919);
  const long = RATE * 5;
  const over = RATE / 2;
  const noise = new Float32Array(long + over);
  let low = 0;
  let middle = 0;
  let high = 0;
  for (let i = 0; i < noise.length; i++) {
    const x = random() * 2 - 1;
    low = 0.997 * low + x * 0.03;
    middle = 0.96 * middle + x * 0.09;
    high = 0.7 * high + x * 0.2;
    noise[i] = (low + middle + high) * 1.4;
  }
  // The end runs into the beginning.
  const loop = noise.slice(0, long);
  for (let i = 0; i < over; i++) {
    const u = i / over;
    loop[i] = noise[i] * Math.sqrt(u) + noise[long + i] * Math.sqrt(1 - u);
  }
  return loop;
}
/** Washing flapping along behind, three seconds of it. */
export function flaps() {
  const t = new Tape(3, 5, true);
  for (let at = 0.02; at < 2.95; at += t.some(0.07, 0.16)) {
    const v = t.some(0.25, 1) ** 1.5;
    t.cloth(at, t.some(0.05, 0.11), v, t.some(0.55, 0.9));
    if (v > 0.6) t.hush(at, 0.012, { from: 2200, to: 1200, q: 0.9, vol: v * 0.3, shape: u => 1 - u });
  }
  return t.done(0.2);
}

// ---- what happens once. Each takes a number, for as many different ones as are wanted
type Make = (seed: number) => Float32Array;
const make =
  (seconds: number, loud: number, f: (t: Tape) => void): Make =>
  seed => {
    const t = new Tape(seconds, seed);
    f(t);
    return t.done(loud);
  };
export const TUNED = 523.25;
/** Tuned ones sound TUNED, and are played quicker or slower to be other notes. */
export const bar = make(1.1, 0.2, t => t.bar(0, TUNED, 1, 0.19));
export const harp = make(1.6, 0.2, t => {
  t.string(0, TUNED, 1.6, { vol: 1, bright: 0.42, hold: 1.5 });
  t.ring(0, TUNED, 0.22, 0.4);
});
export const chime = make(2.4, 0.2, t => {
  t.rings(0, { hz: TUNED, long: 1, vol: 1 }, [
    [1, 0.5, 1],
    [2.76, 0.2, 0.36],
    [5.4, 0.07, 0.16],
  ]);
  t.ring(0, TUNED * 1.003, 0.42, 0.5);
  t.wood(0, 2600, 0.12, 2);
});
/** A squeezebox drawn open and let go: reeds a little sharp and flat of each other. */
export const reeds = make(1.7, 0.2, t => {
  const shape: Shape = u => Math.min(1, u * 9) ** 1.4 * (1 - u) ** 1.3 * (0.8 + 0.2 * Math.sin(u * 5));
  for (const [cents, v] of [
    [0, 1],
    [10, 0.7],
    [-9, 0.7],
  ]) {
    for (let h = 1; h < 9; h++)
      t.slide(0, 1.7, {
        from: TUNED * h * 2 ** (cents / 1200),
        to: TUNED * h * 2 ** (cents / 1200),
        vol: (v / h ** 1.55) * (h % 2 ? 1 : 0.7),
        shape,
      });
  }
});
export const bell = make(4, 0.2, t => t.bell(0, TUNED, 1, 1.1));
/** A handbell, for a word to everybody. */
export const handbell = make(1.6, 0.2, t => {
  t.bell(0, TUNED, 1, 0.42);
  t.wood(0, 1900, 0.25, 2);
});

/** A clothespin lets go: its two jaws, and the cloth coming away. */
export const peg = make(0.22, 0.2, t => {
  t.wood(0, t.some(1080, 1350), 1);
  t.wood(t.some(0.014, 0.024), t.some(1400, 1700), 0.5);
  t.cloth(0.012, 0.15, 0.5, t.some(0.9, 1.2));
});
export const caught = make(0.42, 0.2, t => {
  t.cloth(0, 0.2, 1, 0.8);
  t.hush(0.02, 0.18, { from: 240, to: 130, q: 1.2, vol: 1.2, shape: swell(0.15) });
  t.wicker(0.06, 0.09, 0.16);
  t.cloth(0.13, 0.16, 0.45, 1.2);
});
/** Your line goes: a crack, the rope gone slack, the pegs flying, and the washing away behind. */
export const lost = make(1.25, 0.3, t => {
  t.hush(0, 0.014, { from: 3600, to: 2200, q: 0.7, vol: 2.6, shape: u => (1 - u) ** 2 });
  t.wood(0, 640, 1.5);
  t.wood(0.005, 1500, 1.1);
  t.wood(0.031, 980, 0.8);
  t.string(0.004, 196, 1, { vol: 4.4, bright: 0.75, hold: 1.5, slack: 0.5, quick: 0.2 });
  t.string(0.012, 294, 0.8, { vol: 2.6, bright: 0.8, hold: 1.1, slack: 0.5, quick: 0.17 });
  t.slide(0, 0.2, { from: 170, to: 60, vol: 0.9, shape: swell(0.05, 1.6) });
  for (let i = 0; i < 8; i++) t.wood(0.07 + i * 0.05 + t.some(0, 0.04), t.some(900, 1900), 0.85 * (1 - i / 11));
  t.lash(0.015, 2.2);
  t.flutter(0.12, 1.02, 11, 2.4, 0.95);
});
/** What you cut: one stroke of a blade, the rope parting at the end of it, and lashing away. */
export const snipped = make(0.95, 0.27, t => {
  t.hush(0, 0.085, { from: 1900, to: 6200, q: 1.7, vol: 1.1, shape: swell(0.78, 1) });
  for (const [f, d] of [
    [2950, 0.024],
    [4480, 0.018],
    [6350, 0.012],
  ])
    t.ring(0.072, f * t.some(0.98, 1.02), d, 0.36);
  t.hush(0.075, 0.012, { from: 3800, to: 2400, q: 0.7, vol: 1.8, shape: u => (1 - u) ** 2 });
  t.wood(0.075, 980, 1.1, 1.3);
  t.string(0.077, 392, 0.7, { vol: 2.8, bright: 0.75, hold: 1, slack: 1.25, quick: 0.05 });
  t.lash(0.085, 1.7);
  t.flutter(0.2, 0.72, 13, 1.4, 1.05);
});
/** Somebody else's, somewhere else. */
export const parted = make(0.8, 0.2, t => {
  t.wood(0, 700, 1.2);
  t.string(0.003, 220, 0.6, { vol: 3, bright: 0.6, hold: 0.9, slack: 0.6, quick: 0.12 });
  t.lash(0.01, 1.3);
  t.flutter(0.08, 0.69, 11, 1.5);
});
/** A clothespin sprung off your fingers, and away. */
export const sprung = make(0.3, 0.22, t => {
  t.wood(0, t.some(760, 860), 1.3);
  t.wood(0.017, 1320, 0.8);
  t.hush(0.012, 0.25, { from: 900, to: 3000, q: 1.3, vol: 1, shape: swell(0.2, 2.4) });
});
/** The rubber band it was on, springing back and shaking. A tuned one. */
export const band = make(0.42, 0.2, t => {
  t.cry(0, 0.42, {
    pitch: u => TUNED * (1 + 0.45 * Math.exp(-u * 24)) * (1 + 0.035 * Math.exp(-u * 4) * Math.sin(u * 0.42 * 70)),
    vol: 1,
    over: [1, 0.62, 0.5, 0.3, 0.22, 0.12],
    shape: u => Math.min(1, u * 60) * Math.exp(-u * 6) * (1 - u),
  });
  t.hush(0, 0.006, { from: 2600, to: 1800, q: 0.7, vol: 0.8, shape: u => 1 - u });
});
/** One goes by your ear, end over end. */
export const spun = make(0.36, 0.2, t => {
  t.hush(0, 0.36, {
    from: 2700,
    to: 950,
    q: 2.4,
    vol: 1,
    shape: u => swell(0.4, 1.8)(u) * (0.45 + 0.55 * Math.sin(u * 0.36 * TAU * 34) ** 2),
  });
  t.hush(0, 0.36, { from: 700, to: 380, q: 1.2, vol: 0.5, shape: swell(0.45) });
});
export const none = make(0.2, 0.16, t => {
  t.wood(0, 330, 1, 0.8);
  t.wood(0.075, 295, 0.7, 0.8);
  t.wicker(0.01, 0.05, 0.1);
});
export const clipped = make(0.13, 0.16, t => {
  t.wood(0, 1500, 0.6, 1.2);
  t.wood(0.03, 1150, 1);
});
/** It lights, and pushes. */
export const shove = make(0.95, 0.24, t => {
  t.slide(0, 0.3, { from: 130, to: 62, vol: 0.5, shape: swell(0.08, 1.7) });
  t.hush(0, 0.95, { from: 280, to: 1050, q: 0.9, vol: 1.7, shape: swell(0.24, 1.8) });
  t.hush(0.05, 0.8, { from: 900, to: 2300, q: 0.8, vol: 0.4, shape: swell(0.35, 2) });
  for (let i = 0; i < 5; i++) t.puff(0.02 + i * 0.031, 0.6 - i * 0.06, 1);
});
/** It runs dry: a cough, two more, and air going by. */
export const cough = make(0.8, 0.22, t => {
  for (const [at, v] of [
    [0, 1],
    [0.105, 0.62],
    [0.25, 0.85],
    [0.31, 0.35],
    [0.47, 0.3],
  ])
    t.puff(at, v, 0.8, 1.25);
  t.hush(0, 0.75, { from: 900, to: 260, q: 0.8, vol: 0.55, shape: swell(0.05, 1.7) });
});
/** Right over: canvas and wires, up one side and down the other. */
export const over = make(0.95, 0.22, t => {
  t.hush(0, 0.52, { from: 330, to: 1500, q: 0.9, vol: 1, shape: swell(0.72, 1.3) });
  t.hush(0.36, 0.58, { from: 1500, to: 300, q: 0.9, vol: 1, shape: swell(0.16, 1.8) });
  t.hush(0.05, 0.75, { from: 900, to: 1250, q: 14, vol: 0.13, shape: swell(0.5) });
  t.flutter(0.1, 0.62, 15, 0.42, 0.8);
  t.wood(0.03, 260, 0.35);
  for (let i = 0; i < 4; i++) t.wood(0.24 + i * 0.035, 420 + i * 30, 0.1);
});
/** Wheels through heather. */
export const rasp = make(0.55, 0.22, t => {
  t.slide(0, 0.14, { from: 130, to: 70, vol: 0.5, shape: swell(0.1) });
  t.wood(0, 230, 0.6);
  t.hush(0, 0.5, {
    from: 900,
    to: 420,
    q: 0.7,
    vol: 1.7,
    shape: u => swell(0.06, 1.6)(u) * (0.7 + 0.3 * Math.sin(u * 60)),
  });
  for (let i = 0; i < 9; i++) t.wood(t.some(0.01, 0.34), t.some(500, 1700), t.some(0.1, 0.4), 1.4);
});
/** Into the top of the sea, and the drops coming down after. */
export const splashed = make(1.2, 0.22, t => {
  t.slide(0, 0.12, { from: 200, to: 95, vol: 0.4, shape: swell(0.1) });
  t.hush(0, 0.42, { from: 700, to: 1900, q: 0.7, vol: 1.1, shape: swell(0.08, 2) });
  t.hush(0.06, 0.95, { from: 2600, to: 4200, q: 0.7, vol: 0.42, shape: swell(0.12, 2.2) });
  for (let i = 0; i < 15; i++)
    t.bubble(0.1 + t.some(0, 0.8) ** 1.4, t.some(480, 1500), t.some(0.12, 0.4) * (1 - i / 22));
});
/** A thump, sticks and wicker, and canvas coming down on top. What bounces off is heard as it lands. */
export const wreck = make(1.25, 0.32, t => {
  t.slide(0, 0.36, { from: 140, to: 46, vol: 1.1, shape: swell(0.03, 1.8) });
  t.hush(0, 0.24, { from: 800, to: 240, q: 0.7, vol: 2.4, shape: swell(0.04, 2) });
  for (let i = 0; i < 16; i++) t.wood(t.some(0, 0.42) ** 1.3, t.some(240, 1100), t.some(0.7, 1.7) * (1 - i / 22), 0.8);
  t.wicker(0.05, 0.4, 0.9);
  t.cloth(0.16, 0.45, 2.6, 0.7);
  t.flutter(0.3, 0.8, 9, 1.8, 0.8);
});
/** The pilot, out of the smoke like a cork. */
export const cork = make(0.24, 0.22, t => {
  t.slide(0, 0.075, { from: 290, to: 860, vol: 1, shape: u => Math.min(1, u * 16) * Math.exp(-u * 2.6) * (1 - u) });
  t.ring(0, 430, 0.014, 0.6);
  t.hush(0, 0.03, { from: 1500, to: 900, q: 0.8, vol: 0.7, shape: u => (1 - u) ** 2 });
});
/** A bed sheet fills with air, a quarter of a second after it is let go, and holds. */
export const sheet = make(1.5, 0.2, t => {
  t.hush(0, 0.3, { from: 420, to: 1500, q: 0.9, vol: 0.8, shape: swell(0.8, 1) });
  t.slide(0.25, 0.18, { from: 130, to: 74, vol: 0.7, shape: swell(0.12, 1.8) });
  t.cloth(0.24, 0.34, 2.2, 0.55);
  t.flutter(0.5, 0.95, 8, 0.9, 0.7);
});
/** What comes off a plane, as it lands: a wheel, on its tire, and sticks with canvas on them. */
export const tire = make(0.3, 0.2, t => {
  t.slide(0, 0.16, { from: 205, to: 128, vol: 1, shape: u => Math.min(1, u * 14) * Math.exp(-u * 3) * (1 - u) });
  t.ring(0, 510, 0.034, 0.34);
  t.ring(0, 1260, 0.018, 0.2);
  t.hush(0, 0.03, { from: 700, to: 400, q: 0.8, vol: 0.5, shape: u => 1 - u });
});
export const stick = make(0.3, 0.2, t => {
  t.wood(0, t.some(430, 560), 1, 0.9);
  t.wood(t.some(0.03, 0.05), t.some(620, 800), 0.6);
  t.wood(t.some(0.075, 0.1), t.some(500, 700), 0.3);
  t.cloth(0.004, 0.12, 0.5, 0.8);
});
/** Bound for the basket: everything on the line through the hoop at once. */
export const home = make(1.2, 0.22, t => {
  t.hush(0, 0.8, { from: 320, to: 1500, q: 0.8, vol: 1, shape: swell(0.38, 1.8) });
  t.flutter(0.02, 0.7, 17, 0.7, 1.05);
  t.hush(0.52, 0.26, { from: 230, to: 110, q: 1, vol: 1.5, shape: swell(0.1) });
  t.cloth(0.54, 0.3, 0.8, 0.6);
  t.wicker(0.56, 0.18, 0.3);
});
/** The hoop, struck, wobbling as it is seen to (scene/hoop.ts). Wood and wicker more than bronze. A tuned one. */
export const rim = make(2.2, 0.2, t => {
  t.cry(0, 2.2, {
    pitch: () => TUNED,
    vol: 1,
    over: [1, 0.42, 0.1, 0.06],
    shape: u => Math.min(1, u * 300) * Math.exp(-u * 2.2 * 2.1) * (0.74 + 0.26 * Math.cos(u * 2.2 * 38)) * (1 - u),
  });
  t.ring(0, TUNED * 2.76, 0.12, 0.3);
  t.wood(0, 480, 0.7, 0.8);
  t.wicker(0.01, 0.12, 0.3);
});
/** The hoop spinning itself small, quicker and quicker. */
export const whirl = make(0.75, 0.18, t => {
  t.hush(0, 0.72, {
    from: 380,
    to: 1500,
    q: 1.1,
    vol: 1,
    shape: u => swell(0.72, 1.5)(u) * (0.35 + 0.65 * Math.abs(Math.cos(u * u * Math.PI * 4))),
  });
});
/** An engine on a cold evening: the propeller swung once, a cough, another, and it catches, slow at first. */
export const catching = make(1.75, 0.2, t => {
  t.hush(0, 0.24, { from: 320, to: 760, q: 0.9, vol: 0.7, shape: swell(0.6, 1.4) });
  t.wood(0.02, 300, 0.3);
  t.puff(0.3, 0.8, 0.9, 1.2);
  t.puff(0.55, 0.4, 0.7, 1.2);
  t.puff(0.68, 1, 1, 1.15);
  let gap = 0.12;
  let at = 0.86;
  for (let i = 0; at < 1.7; i++) {
    const lazy = i % 7 === 4;
    t.puff(at, (lazy ? 0.4 : t.some(0.7, 1)) * Math.min(1, (1.75 - at) * 2.6), 0.75, 1.06);
    at += gap * t.some(0.86, 1.14);
    gap = Math.max(0.066, gap * 0.92);
  }
});
/** Another plane, just gone. */
export const gust = make(0.9, 0.2, t => {
  t.hush(0, 0.9, { from: 1100, to: 260, q: 0.8, vol: 1, shape: swell(0.24, 2) });
  t.hush(0, 0.7, { from: 330, to: 150, q: 1, vol: 0.9, shape: swell(0.3, 2) });
  t.flutter(0.1, 0.5, 14, 0.25, 0.8);
});
export const popped = make(0.16, 0.16, t => {
  t.bubble(0, 760, 1);
  t.hush(0, 0.008, { from: 4200, to: 3000, q: 0.7, vol: 0.6, shape: u => 1 - u });
  t.bubble(0.028, 1500, 0.35);
});
export const suds = make(0.7, 0.13, t => {
  for (let i = 0; i < 9; i++) t.bubble(i * 0.06 + t.some(0, 0.05), t.some(480, 1700), t.some(0.3, 1));
});
/** Rope through a block. */
export const pulley = make(0.75, 0.16, t => {
  for (let i = 0, at = 0; i < 9; i++, at += t.some(0.05, 0.085)) {
    t.wood(at, t.some(520, 700), 0.6 + 0.4 * Math.sin(i));
    t.hush(at, 0.06, { from: 900, to: 1200, q: 6, vol: 0.4, shape: swell(0.3) });
  }
  t.hush(0, 0.7, { from: 500, to: 1300, q: 0.8, vol: 0.5, shape: swell(0.4) });
});
/** A block of wood, for counting on. */
export const tock = make(0.16, 0.18, t => {
  t.ring(0, TUNED, 0.022, 1);
  t.ring(0, TUNED * 2.71, 0.008, 0.45);
  t.ring(0, TUNED * 5.1, 0.003, 0.3);
  t.hush(0, 0.004, { from: 3000, to: 2000, q: 0.7, vol: 0.5, shape: u => 1 - u });
});

// ---- the place
/** A little bell of folded iron. */
const jingle = (t: Tape, at: number, hz: number, vol: number) => {
  t.rings(at, { hz, long: 1, vol }, [
    [1, 0.1, 1],
    [1.47, 0.08, 0.75],
    [2.55, 0.03, 0.3],
    [3.7, 0.015, 0.14],
  ]);
  t.wood(at, 800, vol * 0.25);
};
/** Where a mouth rings as it says "eh": how high, how wide about that, and how much. */
const EH = [
  [640, 170, 1],
  [1750, 260, 0.8],
  [2750, 380, 0.4],
] as const;
/** How much there is of each harmonic of `hz` in an open mouth. `small` makes it a smaller one. */
const vowel = (hz: number, small: number) =>
  Array.from({ length: Math.min(24, Math.floor(6500 / hz)) }, (_, i) => {
    let much = 0.05;
    for (const [middle, wide, most] of EH) much += most / (1 + (((i + 1) * hz - middle * small) / wide) ** 2);
    return much / (i + 1) ** 0.35;
  });
/** Gulls, a long way off: a few cries, falling. */
export const gulls = make(3.2, 0.16, t => {
  let at = 0.02;
  // Up quickly, and then falling.
  const bend: Shape = u =>
    u < 0.28 ? 0.8 + 0.34 * Math.sin(((u / 0.28) * Math.PI) / 2) : 1.14 - 0.42 * ((u - 0.28) / 0.72) ** 1.3;
  const cries = 3 + Math.floor(t.luck() * 4);
  let hz = t.some(1050, 1300);
  for (let i = 0; i < cries; i++) {
    const len = t.some(0.2, 0.34) * (i ? 1 : 1.5);
    const from = hz;
    t.cry(at, len, {
      pitch: u => from * bend(u),
      vol: (1 - i / (cries + 3)) * t.some(0.7, 1),
      over: [1, 0.75, 0.4, 0.14],
      shape: u => Math.min(1, u * 9) * (1 - u) ** 0.8,
    });
    at += len + t.some(0.1, 0.24);
    hz *= t.some(0.95, 1.01);
  }
});
/** Gulls that somebody has just flown through: all of them at once, and cross about it. */
export const mobbed = make(1.9, 0.18, t => {
  for (let i = 0; i < 9; i++) {
    const at = 0.02 + i * 0.14 + t.some(0, 0.1);
    const len = t.some(0.1, 0.2);
    const f = t.some(1150, 1750);
    t.cry(at, len, {
      pitch: u => f * (0.86 + 0.3 * Math.sin(Math.min(1, u * 1.5) * Math.PI * 0.8)),
      vol: t.some(0.45, 1) * (1 - i / 14),
      over: [1, 0.7, 0.4, 0.15],
      shape: u => Math.min(1, u * 9) * (1 - u) ** 0.7,
    });
  }
  // Wings.
  t.flutter(0, 1.2, 15, 0.22, 1.5);
});
/** The bells some of the sheep wear, as they graze. */
export const grazing = make(3.4, 0.14, t => {
  const each = [1, 1.19, 0.84].map(m => m * t.some(0.97, 1.03));
  for (let i = 0; i < 10; i++) jingle(t, t.some(0, 2.8), 760 * each[Math.floor(t.luck() * 3)], t.some(0.25, 1));
});
/** The same sheep with a plane coming: they say so, a big one and then a small one, and run with their bells going. */
export const bleat = make(2.1, 0.17, t => {
  const baa = (at: number, len: number, f: number, vol: number) => {
    const shake = t.some(8.5, 10.5) * len * Math.PI;
    const bend = t.some(0.05, 0.12);
    t.cry(at, len, {
      pitch: u => f * (1 + bend * Math.sin(u * Math.PI) - 0.1 * u + 0.022 * Math.sin(u * shake * 2)),
      vol,
      over: vowel(f, f > 300 ? 1.25 : 1),
      shape: u => Math.min(1, u * 12) * Math.min(1, (1 - u) * 5) * (0.62 + 0.38 * Math.cos(u * shake * 2)),
    });
  };
  baa(0.02, t.some(0.6, 0.75), t.some(205, 250), 1);
  baa(t.some(0.5, 0.75), t.some(0.42, 0.55), t.some(360, 430), 0.7);
  for (let i = 0; i < 9; i++)
    jingle(t, 0.1 + i * 0.19 + t.some(0, 0.07), 760 * t.some(0.84, 1.19), t.some(0.2, 0.45) * (1 - i / 12));
});
/** All of them, by name. */
export const LOOPS = { engine, air, flaps };
export const ALL = {
  bar,
  harp,
  chime,
  reeds,
  bell,
  handbell,
  peg,
  caught,
  lost,
  snipped,
  parted,
  sprung,
  band,
  spun,
  none,
  clipped,
  shove,
  cough,
  over,
  rasp,
  splashed,
  wreck,
  cork,
  sheet,
  tire,
  stick,
  home,
  rim,
  whirl,
  catching,
  gust,
  popped,
  suds,
  pulley,
  tock,
  gulls,
  mobbed,
  grazing,
  bleat,
} satisfies Record<string, Make>;
