// A secret, noticed first and worked out second: five totems, which open the vault.
import type { Rig } from '../../../../../kit/three/rig.ts';
import {
  both,
  clamp,
  disc,
  hash,
  INK,
  MOSS,
  picture,
  RED,
  spring,
  STONE,
  STONE2,
  sway,
  TAU,
  WHITE,
} from '../../craft.ts';
import * as sounds from '../../sounds.ts';
import type { Kind } from '../../toy.ts';
import { AWAKE, BEASTS, LIGHTS, OPENS, pillar, SWINGS } from './beasts.ts';
import { vault } from './vault.ts';

/** Seconds that what woke takes to fly to the vault. */
const FLIES = 4.5;

/** Draws an eye by its middle, `size` across. */
type Eye = (x: number, y: number, z: number, size?: number) => void;
/** What each beast's head has, in one colour and another once it is awake and in stone before that. */
type Head = (r: Rig, main: string, eye: Eye, second: string) => void;
const bear: Head = (r, main, eye) => {
  for (const x of both) {
    r.up(0.3, 0.26, 0.2, main, x * 0.36, 0.84, -0.05).up(0.16, 0.14, 0.06, STONE2, x * 0.36, 0.88, 0.07);
    eye(x * 0.25, 0.58, 0.46);
  }
  r.up(0.52, 0.36, 0.26, main, 0, 0.1, 0.52)
    .up(0.24, 0.13, 0.08, INK, 0, 0.36, 0.63)
    .box(0.05, 0.12, 0.04, INK, 0, 0.27, 0.66);
};
const eagle: Head = (r, main, eye, second) => {
  r.up(1.06, 0.2, 0.5, main, 0, 0.7, 0.24);
  for (const x of both) {
    r.push()
      .move(x * 0.62, 0.4, -0.05)
      .rz(x * -0.2)
      .box(0.14, 0.9, 0.7, main)
      .box(0.1, 0.6, 0.5, second, x * 0.08, -0.12, 0)
      .pop();
    eye(x * 0.26, 0.56, 0.46);
  }
  r.up(0.26, 0.3, 0.36, '#e8b23c', 0, 0.26, 0.58).up(0.2, 0.18, 0.14, '#c88f24', 0, 0.14, 0.7);
};
const frog: Head = (r, main, eye) => {
  for (const x of both) {
    r.up(0.36, 0.36, 0.36, main, x * 0.3, 0.76, 0.2);
    eye(x * 0.3, 0.96, 0.39, 0.18);
    r.up(0.2, 0.14, 0.4, main, x * 0.48, 0, 0.4);
  }
  r.box(0.98, 0.07, 0.06, INK, 0, 0.36, 0.46).box(0.9, 0.24, 0.1, main, 0, 0.2, 0.46);
};
const fish: Head = (r, main, eye) => {
  r.up(0.16, 0.4, 0.8, main, 0, 0.84, -0.1);
  for (const x of both) {
    r.push()
      .move(x * 0.6, 0.3, 0)
      .ry(x * 0.5)
      .box(0.1, 0.4, 0.5, main)
      .pop();
    eye(x * 0.28, 0.6, 0.46);
  }
  r.push().move(0, 0.26, 0.5);
  disc(r, 0.26, 0.12, main);
  disc(r, 0.15, 0.16, INK);
  r.pop();
};
const snake: Head = (r, main, eye) => {
  r.up(1.2, 0.16, 1.1, main, 0, 0, 0).up(1.1, 0.12, 1, STONE2, 0, 0.16, 0);
  for (const x of both) {
    eye(x * 0.24, 0.62, 0.48);
    r.up(0.07, 0.18, 0.07, WHITE, x * 0.16, 0.2, 0.62);
    r.push()
      .move(x * 0.56, 0.5, 0.1)
      .ry(x * 0.4)
      .box(0.12, 0.6, 0.6, main)
      .pop();
  }
  r.up(0.6, 0.2, 0.3, main, 0, 0.36, 0.52).box(0.06, 0.03, 0.4, RED, 0, 0.24, 0.72);
};
const HEADS: readonly Head[] = [bear, eagle, frog, fish, snake];

/** The beast's head, about a metre each way, its front to +z. */
function beast(r: Rig, i: number, awake: boolean, c: string, lit: (on: boolean) => Rig) {
  const eye: Eye = (x, y, z, size = 0.15) => {
    lit(awake).box(size, size, 0.06, awake ? '#fffbe0' : '#6b6f64', x, y, z);
    lit(false);
  };
  r.up(1, 0.86, 0.9, STONE, 0, 0, 0);
  HEADS[i](r, awake ? c : STONE, eye, awake ? c : STONE2);
}

export const totem: Kind = {
  name: 'totem',
  big: true,
  where: [
    {
      n: 5,
      at: [
        'Thunder Peaks',
        'Granite Valley',
        'Mirror Lake',
        'Giant Grove',
        'Harvest Farm',
        'Fern Gorge',
        'Geyser Basin',
        'Red Canyon',
        'Maple Mill',
        'Lighthouse Point',
        'Smugglers’ Cove',
        'The Maze',
      ],
      room: 0.8,
      tall: 3.4,
    },
  ],
  holds: [[0, 1.45, 0, 1.15, 2.9, 1.15]],
  solid: [[0, 0, 0.6, 3]],
  rest: 0.7,
  size: 1.1,
  tall: 3.4,
  shade: 1.6,
  seen: 150,
  clean: true,
  start(t, w) {
    t.is = w.toys.filter(o => o.k === totem).indexOf(t);
  },
  does(t, by, _, w) {
    if (t.n) {
      t.on = 1;
      return;
    }
    t.n = 1;
    const v = w.toys.find(o => o.k === vault);
    if (!v) return;
    // Whoever woke any of them has a part in it, whichever side they are on.
    if (!v.mind.includes(by.id)) v.mind.push(by.id);
    w.later(FLIES, () => {
      v.n |= 1 << t.is;
      v.t = w.host.ticks;
      v.by = by.id;
      v.on = LIGHTS + t.is;
      if (v.n === AWAKE) {
        v.on = OPENS;
        w.later(SWINGS, () => {
          w.pay(v, w.pick(['goldRifle', 'goldSniper', 'goldMachine'] as const), 'jets', 'smock');
          for (const id of v.mind) {
            const p = w.host.find(id);
            if (p) w.learnt(p, 'vault');
          }
        });
      }
      w.tell(v);
    });
  },
  look(r, s) {
    const { c, sign } = BEASTS[s.is % 5];
    const on = !!s.n;
    const a = s.since(0);
    const up = on ? spring(a, 1.6, 4) : 0;
    r.up(1.5, 0.22, 1.5, STONE2).up(1.24, 0.16, 1.24, STONE, 0, 0.22, 0).up(0.98, 1.3, 0.98, STONE, 0, 0.36, 0);
    for (const y of [0.5, 1.42]) {
      s.lit(on && a > 0.3).up(1.04, 0.1, 1.04, on ? c : STONE2, 0, y, 0);
      s.lit(false);
    }
    // Its sign on each side, so that it can be told from anywhere.
    for (let i = 0; i < 4; i++) {
      r.push().ry((i * TAU) / 4);
      s.lit(on);
      picture(r, sign, { a: on ? c : '#73776a' }, 0, 1.02, 0.49, 0.095);
      s.lit(false).pop();
    }
    r.box(0.4, 0.16, 0.05, MOSS, -0.3, 0.42, 0.5)
      .box(0.05, 0.4, 0.3, MOSS, 0.5, 0.6, -0.2)
      .box(0.5, 0.06, 0.4, MOSS, 0.2, 0.4, 0.3);
    r.push()
      .move(0, 1.62 + Math.sin(Math.min(1, a / 0.5) * Math.PI) * (on ? 0.16 : 0), 0)
      .ry(on ? sway(a, 2.2, 3) * 0.2 : 0)
      .scale(1.04 + up * 0.03);
    beast(r, s.is % 5, on, c, s.lit);
    r.pop();
  },
  hear(s, fx) {
    if (s.n && s.on === 0)
      fx.play(
        sounds.after(
          [0, sounds.stone],
          [0.15, sounds.grind(0.7)],
          [0.5, sounds.gong],
          [0.5, sounds.chime(s.is)],
          [FLIES, sounds.chime(s.is + 5)],
        ),
        1.4,
        220,
      );
    else fx.play(sounds.stone, 0.8);
    fx.burst(0, 1.9, 0.6, BEASTS[s.is % 5].c, 10, 1.2);
  },
  sky: {
    long: FLIES + 5,
    look(r, s) {
      const { c } = BEASTS[s.is % 5];
      const a = s.since(0);
      const to = s.kin('vault');
      const k = clamp((a - 0.6) / (FLIES - 0.6));
      const w = Math.min(1, a * 2, (FLIES + 5 - a) / 2);
      const m = s.mist();
      if (!s.n || w <= 0) return;
      pillar(m, 2.6, 1.7 * w, 140, c);
      pillar(m, 2.6, 0.9 * w, 110, c);
      // What woke goes home: a light with a tail, over the island to where it is needed.
      if (!to || k <= 0 || k >= 1) return;
      const far = Math.hypot(to.x, to.z);
      const at = (q: number) =>
        [to.x * q, 3 + (to.y - 1) * q + Math.sin(q * Math.PI) * Math.min(70, 14 + far * 0.2), to.z * q] as const;
      for (let i = 0; i < 16; i++) {
        const q = k * k * (3 - 2 * k) - i * 0.007;
        if (q < 0) break;
        const [x, y, z] = at(q);
        const b = (1.9 - i * 0.11) * (0.8 + hash(i, Math.floor(a * 20)) * 0.4);
        r.push()
          .move(x, y, z)
          .rx(a * 3 + i)
          .ry(i)
          .box(b, b, b, i ? c : WHITE)
          .pop();
      }
    },
  },
};
