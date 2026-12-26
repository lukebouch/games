// The secrets: each is noticed first and worked out second, and all there is to go on is in the world itself. Where
// they are, their order and their answers are dealt as a match starts.
import type { Rig } from '../../../../kit/three/rig.ts';
import { TICK } from '../../../../shared/protocol.ts';
import type { Player } from '../../fight/players.ts';
import type { Kind as Find } from '../../gear.ts';
import * as S from '../sounds.ts';
import { GONE, type Hold, type Kind, type Toy, type Works } from '../toy.ts';
import {
  BLUE,
  BOARD,
  BRASS,
  DARK,
  GOLD,
  GREEN,
  INK,
  MOSS,
  ORANGE,
  PURPLE,
  RED,
  STONE,
  STONE2,
  TAU,
  WHITE,
  WOOD,
  YELLOW,
  ball,
  both,
  clamp,
  disc,
  drum,
  ease,
  hash,
  picture,
  spring,
  sway,
} from '../craft.ts';
import { GOOD } from './big.ts';

const DIRT = '#7d5638';
const DIRT2 = '#94683f';
/** Light standing on end over a spot, wide at the foot and gone at the top. */
const pillar = (m: Rig, y: number, wide: number, long: number, c: string) => {
  m.push()
    .move(0, y, 0)
    .rx(-Math.PI / 2)
    .box(wide, wide, long, c, 0, 0, long / 2)
    .pop();
};

// ---- Five totems, and the vault they open
/**
 * Bear, eagle, frog, fish and snake: the colour each has once it is awake, and its sign, that is on the totem and over
 * the vault's door.
 */
export const BEASTS: readonly { c: string; sign: readonly string[] }[] = [
  { c: ORANGE, sign: ['aa   aa', 'aaaaaaa', 'a aaa a', 'aaaaaaa', 'aa   aa', 'aaa aaa', ' aaaaa '] },
  { c: BLUE, sign: ['a     a', 'aa a aa', 'aaaaaaa', ' aaaaa ', '  aaa  ', ' aaaaa ', ' a a a '] },
  { c: GREEN, sign: ['aa   aa', 'a aaa a', 'aaaaaaa', 'a     a', 'aaaaaaa', ' aaaaa ', 'aa   aa'] },
  { c: YELLOW, sign: ['       ', '  aaa a', ' a aaaa', 'aaaaaa ', ' aaaaaa', '  aaa a', '       '] },
  { c: PURPLE, sign: [' aaaa  ', ' a  aa ', '   aaa ', '  aaa  ', ' aaa   ', ' aa  a ', '  aaaa '] },
];
const AWAKE = 2 ** BEASTS.length - 1;
const FLIES = 4.5;
const SWINGS = 1.6;
/** The beast's head, about a metre each way, its front to +z. */
function beast(r: Rig, i: number, awake: boolean, c: string, lit: (on: boolean) => Rig) {
  const s = awake ? c : STONE;
  const d = awake ? c : STONE2;
  const eye = (x: number, y: number, z: number, q = 0.15) => {
    lit(awake).box(q, q, 0.06, awake ? '#fffbe0' : '#6b6f64', x, y, z);
    lit(false);
  };
  r.up(1, 0.86, 0.9, STONE, 0, 0, 0);
  if (i === 0) {
    for (const x of both) {
      r.up(0.3, 0.26, 0.2, s, x * 0.36, 0.84, -0.05).up(0.16, 0.14, 0.06, STONE2, x * 0.36, 0.88, 0.07);
      eye(x * 0.25, 0.58, 0.46);
    }
    r.up(0.52, 0.36, 0.26, s, 0, 0.1, 0.52)
      .up(0.24, 0.13, 0.08, INK, 0, 0.36, 0.63)
      .box(0.05, 0.12, 0.04, INK, 0, 0.27, 0.66);
  } else if (i === 1) {
    r.up(1.06, 0.2, 0.5, s, 0, 0.7, 0.24);
    for (const x of both) {
      r.push()
        .move(x * 0.62, 0.4, -0.05)
        .rz(x * -0.2)
        .box(0.14, 0.9, 0.7, s)
        .box(0.1, 0.6, 0.5, d, x * 0.08, -0.12, 0)
        .pop();
      eye(x * 0.26, 0.56, 0.46);
    }
    r.up(0.26, 0.3, 0.36, '#e8b23c', 0, 0.26, 0.58).up(0.2, 0.18, 0.14, '#c88f24', 0, 0.14, 0.7);
  } else if (i === 2) {
    for (const x of both) {
      r.up(0.36, 0.36, 0.36, s, x * 0.3, 0.76, 0.2);
      eye(x * 0.3, 0.96, 0.39, 0.18);
      r.up(0.2, 0.14, 0.4, s, x * 0.48, 0, 0.4);
    }
    r.box(0.98, 0.07, 0.06, INK, 0, 0.36, 0.46).box(0.9, 0.24, 0.1, s, 0, 0.2, 0.46);
  } else if (i === 3) {
    r.up(0.16, 0.4, 0.8, s, 0, 0.84, -0.1);
    for (const x of both) {
      r.push()
        .move(x * 0.6, 0.3, 0)
        .ry(x * 0.5)
        .box(0.1, 0.4, 0.5, s)
        .pop();
      eye(x * 0.28, 0.6, 0.46);
    }
    r.push().move(0, 0.26, 0.5);
    disc(r, 0.26, 0.12, s);
    disc(r, 0.15, 0.16, INK);
    r.pop();
  } else {
    r.up(1.2, 0.16, 1.1, s, 0, 0, 0).up(1.1, 0.12, 1, STONE2, 0, 0.16, 0);
    for (const x of both) {
      eye(x * 0.24, 0.62, 0.48);
      r.up(0.07, 0.18, 0.07, WHITE, x * 0.16, 0.2, 0.62);
      r.push()
        .move(x * 0.56, 0.5, 0.1)
        .ry(x * 0.4)
        .box(0.12, 0.6, 0.6, s)
        .pop();
    }
    r.up(0.6, 0.2, 0.3, s, 0, 0.36, 0.52).box(0.06, 0.03, 0.4, RED, 0, 0.24, 0.72);
  }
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
      v.on = 10 + t.is;
      if (v.n === AWAKE) {
        v.on = 20;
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
        S.after([0, S.stone], [0.15, S.grind(0.7)], [0.5, S.gong], [0.5, S.chime(s.is)], [FLIES, S.chime(s.is + 5)]),
        1.4,
        220,
      );
    else fx.play(S.stone, 0.8);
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
export const vault: Kind = {
  name: 'vault',
  big: true,
  where: [{ n: 1, at: ['Lost Temple'], room: 1.75, tall: 4 }],
  holds: [[0, 1.5, -0.35, 3.1, 3, 1.5]],
  solid: [
    [-1, -0.4, 0.75, 3],
    [0, -0.55, 0.75, 3],
    [1, -0.4, 0.75, 3],
  ],
  rest: 0.4,
  size: 2,
  tall: 4.2,
  shade: 3.2,
  seen: 150,
  clean: true,
  does(t) {
    t.on = 0;
  },
  look(r, s) {
    const open = s.n === AWAKE;
    const a = open ? s.since(20) : 0;
    const down = open ? ease(a, SWINGS, 0.3) : 0;
    const shake = open && a < SWINGS ? Math.sin(a * 60) * 0.015 : 0;
    r.push().move(shake, 0, 0);
    // A little stepped temple of its own, with a doorway in it.
    r.up(3.7, 0.2, 2.5, STONE2, 0, 0, 0).up(3.3, 0.16, 1.9, STONE, 0, 0.2, -0.2);
    for (const x of both)
      r.up(0.8, 2.3, 1.3, STONE, x * 1.1, 0.36, -0.4)
        .up(0.34, 2.3, 0.2, STONE2, x * 0.86, 0.36, 0.3)
        .up(0.6, 0.5, 0.3, STONE2, x * 1.2, 0.36, 0.34);
    r.up(3, 0.9, 1.4, STONE, 0, 2.46, -0.4)
      .up(3.3, 0.16, 1.6, STONE2, 0, 3.36, -0.4)
      .up(2.4, 0.34, 1.2, STONE, 0, 3.52, -0.4)
      .up(1.5, 0.3, 0.9, STONE2, 0, 3.86, -0.4)
      .up(1.4, 2.3, 0.16, '#3b3f3a', 0, 0.36, -0.96);
    r.box(0.5, 0.05, 0.6, MOSS, -1, 3.54, 0)
      .box(0.4, 0.5, 0.05, MOSS, 1.2, 2.2, 0.27)
      .box(0.24, 0.8, 0.05, MOSS, -1.4, 2.3, 0.28)
      .box(0.9, 0.05, 0.4, MOSS, 0.6, 0.38, 0.5);
    // One place for each beast over the door, dark until that one is awake.
    BEASTS.forEach(({ c, sign }, i) => {
      const on = !!((s.n >> i) & 1);
      const new_ = on ? Math.max(0, 1 - s.since(10 + i) / 1.2) : 0;
      r.push()
        .move((i - 2) * 0.55, 2.94 - Math.abs(i - 2) * 0.07, 0.32)
        .scale(1 + new_ * 0.4);
      r.box(0.48, 0.48, 0.05, '#3b3f3a', 0, 0, -0.01);
      s.lit(on);
      picture(r, sign, { a: on ? c : '#5b6056' }, 0, 0, 0.03, 0.055);
      s.lit(false).pop();
    });
    // The door goes down into the ground, and there is gold behind it.
    r.up(1.38, 2.06 * (1 - down) + 0.02, 0.2, '#8f9486', 0, 0.36, 0.1);
    if (down < 0.7) {
      r.push().move(0, 1.4 - down * 2, 0.22);
      disc(r, 0.42, 0.06, STONE2);
      disc(r, 0.3, 0.08, '#7f8477');
      disc(r, 0.12, 0.1, STONE2);
      r.pop();
    }
    if (open) {
      s.lit(true).up(1.3, 2, 0.04, '#ffe9a0', 0, 0.38, -0.86);
      for (let i = 0; i < 20; i++) {
        const q = 0.09 + hash(i, 2) * 0.12;
        r.push()
          .move(
            (hash(i) - 0.5) * 1.1,
            0.38 + hash(i, 1) * 0.35 * (1 - Math.abs(hash(i) - 0.5)),
            -0.5 + hash(i, 3) * 0.4,
          )
          .ry(i)
          .up(q * 1.6, q * 0.6, q * 1.2, i % 4 ? GOLD : BRASS)
          .pop();
      }
      s.lit(false);
    }
    r.pop();
  },
  hear(s, fx) {
    if (s.on === 20) {
      fx.play(S.after([0, S.chime(9)], [0.2, S.grind(SWINGS)], [SWINGS, S.fanfare(true)], [SWINGS, S.gong]), 1.8, 400);
      for (let i = 0; i < 5; i++) fx.burst((i - 2) * 0.55, 2.9, 0.5, BEASTS[i].c, 12, 1.6);
    } else if (s.on >= 10) {
      fx.play(S.after([0, S.chime(s.on - 5)], [0.1, S.stone]), 1.2, 120);
      fx.burst((s.on - 12) * 0.55, 2.9, 0.4, BEASTS[s.on - 10].c, 14, 1);
    } else {
      fx.play(S.stone, 0.8);
    }
  },
  sky: {
    long: 14,
    look(_, s) {
      if (s.n !== AWAKE || s.since(20) > 14) return;
      const a = s.since(20);
      const w = Math.min(1, a, (14 - a) / 3);
      const m = s.mist();
      BEASTS.forEach(({ c }, i) => {
        const q = (i * TAU) / 5 + a;
        m.push().move(Math.cos(q) * 1.6, 0, Math.sin(q) * 1.6);
        pillar(m, 3, 0.8 * w, 120, c);
        m.pop();
      });
    },
  },
};

// ---- A message in a bottle, and what it says
const DIGS = 4;
/**
 * The map goes to whoever picks the bottle up or breaks it: a cross on their own map, over something nobody has dug up
 * yet.
 */
function readIt(t: Toy, p: Player, w: Works) {
  const left = w.toys.filter(o => o.k === treasure && o.n < DIGS);
  const to = left.length ? left[(t.i + t.is) % left.length] : null;
  t.n = 1;
  t.by = p.id;
  t.t = w.host.ticks;
  if (to) w.cross(p, to);
  else w.pay(t, 'paint');
}
export const bottle: Kind = {
  name: 'bottle',
  big: true,
  where: [
    {
      n: 3,
      at: ['Stilt Town', 'Smugglers’ Cove', 'Lighthouse Point', 'Sea Fort', 'Boardwalk Park', 'Granite Valley'],
      room: 0.4,
      tall: 0.8,
      ground: ['sand'],
      ways: 6,
    },
  ],
  holds: t => (t.n ? [] : [[0, 0.25, 0, 0.7, 0.6, 0.6]]),
  size: 0.7,
  shade: 0.5,
  seen: 80,
  clean: true,
  does(t, by, _, w) {
    if (!t.n) readIt(t, by, w);
  },
  /** Walking into it is enough. */
  turn(t, w) {
    if (t.n) return;
    const p = w.nearest(t, 1.2);
    if (p) {
      readIt(t, p, w);
      w.tell(t);
    }
  },
  look(r, s) {
    if (s.n) {
      for (let i = 0; i < 6; i++)
        r.push()
          .move((hash(i, s.i) - 0.5) * 0.6, 0.02, (hash(i, 1) - 0.5) * 0.6)
          .ry(i * 2)
          .box(0.1, 0.03, 0.06, '#8fd0a0')
          .pop();
      return;
    }
    r.up(0.8, 0.05, 0.7, '#e6cb8e', 0, 0, 0).up(0.5, 0.05, 0.5, '#f0d9a0', -0.1, 0.05, 0);
    r.push()
      .move(-0.06, 0.12, 0)
      .rz(-0.95 + Math.sin(s.now * 1.3) * 0.03);
    drum(r, 0.17, 0.4, '#6fc48a', -0.05);
    drum(r, 0.13, 0.08, '#8fd8a4', 0.34);
    drum(r, 0.07, 0.16, '#6fc48a', 0.42);
    drum(r, 0.08, 0.05, '#8fd8a4', 0.52);
    drum(r, 0.055, 0.1, '#b98352', 0.57);
    r.up(0.02, 0.34, 0.2, '#fff3d0', 0.165, -0.02, 0).box(0.03, 0.06, 0.21, RED, 0.17, 0.14, 0).pop();
    // The sun catches it every so often.
    const g = (s.clock * 0.45 + s.i * 0.37) % 1;
    if (g < 0.22) {
      const k = Math.sin((g / 0.22) * Math.PI) * 0.6;
      s.lit(true)
        .push()
        .move(0.12, 0.42, 0.2)
        .rz(g * 5)
        .box(k, 0.045 * k, 0.045, '#ffffff')
        .box(0.045 * k, k, 0.045, '#ffffff')
        .pop();
      s.lit(false);
    }
  },
  hear: (_, fx) => {
    fx.play(S.after([0, S.ding(4)], [0.05, S.patter(5, 1900)], [0.3, S.rustle]), 1, 40);
    fx.burst(0, 0.3, 0, '#8fd0a0', 8, 0.6);
  },
};
export const treasure: Kind = {
  name: 'buried treasure',
  big: true,
  where: [{ n: 4, by: 'woods', room: 0.9, tall: 1.4, ground: ['grass', 'sand', 'snow'], ways: 6 }],
  holds: t => (t.n >= DIGS ? [] : [[0, 0.2, 0, 1.7, 0.5, 1.7]]),
  rest: 0.35,
  size: 1.2,
  shade: 0,
  seen: 70,
  clean: true,
  does(t, by, _, w) {
    if (++t.n < DIGS) return;
    t.gave = 1;
    w.dug(t);
    w.learnt(by, 'treasure');
    w.later(0.9, () => w.pay(t, w.pick(GOOD), w.pick(['smock', 'jets', 'boots', 'wings'] as const), 'grenades'));
  },
  look(r, s) {
    const deep = Math.min(1, s.n / DIGS);
    const a = s.age;
    const up = s.n >= DIGS ? spring(a, 1.5, 4, 0.1) : 0;
    // Turned earth, that goes from a mound to a hole with a heap beside it.
    for (let i = 0; i < 9; i++) {
      const q = i * 2.4;
      const d = i ? 0.3 + (i % 3) * 0.17 : 0;
      r.push()
        .move(Math.cos(q) * d, 0, Math.sin(q) * d)
        .ry(i)
        .up(0.62, 0.05 + 0.13 * (1 - deep) * (1 - d * 0.7), 0.56, i & 1 ? DIRT : DIRT2)
        .pop();
    }
    for (let i = 0; i < 4 * s.n; i++) {
      const q = 0.8 + hash(i) * 0.35;
      const o = hash(i, 1) * TAU;
      const z = 0.13 + hash(i, 2) * 0.17;
      r.push()
        .move(Math.cos(o) * q, 0, Math.sin(o) * q)
        .ry(i)
        .up(z * 1.4, z * 0.8, z, i & 1 ? DIRT : DIRT2)
        .pop();
    }
    if (s.n) r.up(0.9 * deep + 0.2, 0.02, 0.8 * deep + 0.2, '#4f3422', 0, 0.075, 0);
    // Two old boards laid across each other, for whoever comes back for it.
    if (s.n < 2) {
      for (const x of both)
        r.push()
          .move(0, 0.21 + x * 0.02, 0)
          .ry(x * 0.78)
          .rz(s.n ? x * 0.2 : 0)
          .box(1.3, 0.05, 0.16, '#d8c8a0')
          .pop();
    }
    if (s.n > 1) {
      const lid = s.n >= DIGS ? ease(a, 0.4, 0.6) * 1.9 : 0;
      const y = -0.36 + 0.13 * (s.n - 1) + up * 0.16;
      r.push()
        .move(0, y, 0)
        .ry(s.is + sway(a, 4, 4) * 0.1)
        .up(0.8, 0.36, 0.5, WOOD)
        .up(0.84, 0.06, 0.54, DARK);
      for (const x of both) r.up(0.07, 0.38, 0.53, BRASS, x * 0.3, 0, 0);
      r.push()
        .move(0, 0.36, -0.25)
        .rx(-lid)
        .up(0.82, 0.18, 0.52, BOARD, 0, 0, 0.26)
        .up(0.14, 0.14, 0.05, GOLD, 0, -0.04, 0.52)
        .pop();
      if (lid) {
        s.lit(true).up(0.7, 0.05, 0.4, '#ffe9a0', 0, 0.32, 0);
        s.lit(false);
        for (let i = 0; i < 7; i++) r.up(0.12, 0.06, 0.12, GOLD, (hash(i) - 0.5) * 0.6, 0.36, (hash(i, 1) - 0.5) * 0.3);
      }
      r.pop();
    }
  },
  hear(s, fx) {
    fx.play(
      s.n >= DIGS
        ? S.after([0, S.thud], [0.15, S.creak], [0.7, S.fanfare(true)])
        : S.after([0, S.rustle], [0.03, s.n > 1 ? S.wood : S.thud]),
      s.n >= DIGS ? 1.4 : 0.9,
      s.n >= DIGS ? 140 : 40,
    );
    for (const c of [DIRT, DIRT2]) fx.burst(0, 0.3, 0, c, 9, 1.5);
    if (s.n >= DIGS) fx.burst(0, 0.6, 0, GOLD, 14, 1.2);
  },
};

// ---- A door in the middle of nowhere
const LAMPS = [RED, ORANGE, YELLOW, GREEN, BLUE, PURPLE] as const;
const OPEN = 10;
/**
 * Something red, orange, yellow, green, blue and purple, painted on the door: that is what colour it wants its lamp.
 */
const PAINTED: readonly (readonly string[])[] = [
  ['   gg    ', ' g ggg g ', '  rggrr  ', ' rrrrrrr ', 'rrwrrrrrr', 'rrrrrrrrr', 'rrrrrrrrr', ' rrrrrrr ', '  rrrrr  '],
  ['  g g g  ', '   ggg   ', '  ooooo  ', '  ooooo  ', '  odooo  ', '   ooo   ', '   ood   ', '    o    ', '    o    '],
  ['     gg  ', '   ygg   ', '  yyyyy  ', ' yyyyyyy ', ' ywyyyyyy', ' yyyyyyyy', ' yyyyyyy ', '  yyyyy  ', 'yy       '],
  [' gg   gg ', 'gwkg gkwg', 'ggggggggg', 'ggggggggg', 'gkkkkkkkg', 'gggllgggg', ' ggggggg ', 'gg ggg gg', 'gg     gg'],
  ['    w w  ', '     w   ', ' bbb   bb', 'bbbbbb bb', 'bkbbbbbbb', 'bbbbbbbbb', 'wwwwbbbb ', ' wwwbbb  ', '         '],
  ['    h    ', '   ghgg  ', ' ppppppp ', ' pwpppwp ', ' ppppppp ', '  ppppp  ', '  pwppp  ', '   ppp   ', '    p    '],
];
const TUBS: Record<string, string> = {
  g: '#4fa548',
  r: RED,
  w: WHITE,
  o: ORANGE,
  d: '#d86f12',
  y: YELLOW,
  k: INK,
  l: '#d8f0b0',
  b: BLUE,
  h: WOOD,
  p: PURPLE,
};
export const door: Kind = {
  name: 'odd door',
  big: true,
  where: [{ n: 1, by: 'woods', room: 1, tall: 3.6, ground: ['grass', 'sand', 'snow'], ways: 6 }],
  holds: t => [[0, 3.02, 0.12, 0.62, 0.72, 0.62], t.n >= OPEN ? GONE : [0, 1.25, 0, 1.3, 2.4, 0.3]],
  solid: t =>
    t.n >= OPEN
      ? [
          [-0.82, 0, 0.16, 2.6],
          [0.82, 0, 0.16, 2.6],
        ]
      : [
          [-0.72, 0, 0.22, 2.6],
          [-0.26, 0, 0.22, 2.6],
          [0.26, 0, 0.22, 2.6],
          [0.72, 0, 0.22, 2.6],
        ],
  rest: 0.35,
  size: 1.2,
  tall: 3.6,
  shade: 1.8,
  seen: 130,
  clean: true,
  start(t, w) {
    t.n = (t.is + 1 + Math.floor(w.host.rnd() * 5)) % 6;
  },
  does(t, by, on, w) {
    if (t.n >= OPEN) return;
    if (on === 0) {
      t.n = (t.n + 1) % LAMPS.length;
      return;
    }
    if (t.n !== t.is) return;
    t.n = OPEN + t.is;
    t.on = 20;
    w.learnt(by, 'door');
    w.later(1, () => w.pay(t, w.pick(GOOD), w.pick(GOOD), 'paint'));
  },
  look(r, s) {
    const open = s.n >= OPEN;
    const a = open ? s.since(20) : 0;
    const swing = open ? spring(a, 0.7, 2) * 1.75 : 0;
    const lamp = LAMPS[(s.n % 10) % 6];
    const rattle = !open && s.on === 1 ? sway(s.age, 9, 6) * 0.02 : 0;
    const c = '#e8dcc0';
    // A step, a frame and nothing whatever round it.
    r.up(2.1, 0.12, 1, STONE2).up(1.8, 0.1, 0.7, STONE, 0, 0.12, 0);
    for (const x of both)
      r.up(0.2, 2.5, 0.3, '#3f6f8f', x * 0.8, 0.12, 0).up(0.26, 0.2, 0.36, '#34607e', x * 0.8, 0.12, 0);
    r.up(1.9, 0.22, 0.32, '#3f6f8f', 0, 2.55, 0).up(2.1, 0.09, 0.42, '#34607e', 0, 2.76, 0);
    r.up(0.4, 0.02, 0.24, '#a8743c', 0, 0.23, 0.42);
    // On the other side of it is a night with stars in, whatever time of day it is.
    if (open) {
      s.lit(true).up(1.38, 2.3, 0.05, '#141a3c', 0, 0.22, -0.05);
      for (let i = 0; i < 26; i++) {
        const q = 0.02 + hash(i, 2) * 0.035;
        const z = Math.sin(s.now * 2 + i) > -0.5 ? 1 : 0.4;
        for (const f of both)
          r.box(
            q * z,
            q * z,
            0.02,
            i % 5 ? '#fffbe0' : LAMPS[i % 6],
            (hash(i) - 0.5) * 1.26,
            0.36 + hash(i, 1) * 2,
            -0.05 + f * 0.035,
          );
      }
      s.lit(false);
    }
    r.push()
      .move(-0.7, 0.24, 0.08 + rattle)
      .ry(-swing);
    r.up(1.38, 2.3, 0.09, c, 0.69, 0, 0);
    for (const y of [0.06, 2.1]) r.up(1.24, 0.12, 0.12, '#d6c8a6', 0.69, y, 0);
    for (const x of [0.08, 1.3]) r.up(0.12, 2.2, 0.12, '#d6c8a6', x, 0.05, 0);
    picture(r, PAINTED[s.is % 6], TUBS, 0.69, 1.22, 0.055, 0.115);
    r.push().move(1.14, 0.98, 0.1);
    ball(r, 0.065, GOLD);
    r.pop().box(0.1, 0.12, 0.02, BRASS, 1.14, 0.82, 0.06).pop();
    // The lamp over it, that is another colour each time it is splatted.
    r.push()
      .move(0, 2.86, 0.12)
      .ry(sway(s.since(0), 2, 2) * 0.5);
    r.up(0.4, 0.06, 0.4, INK)
      .up(0.44, 0.08, 0.44, INK, 0, 0.46, 0)
      .up(0.26, 0.1, 0.26, INK, 0, 0.54, 0)
      .up(0.1, 0.08, 0.1, INK, 0, 0.64, 0);
    for (const x of both) {
      for (const z of both) r.up(0.04, 0.42, 0.04, INK, x * 0.17, 0.05, z * 0.17);
    }
    s.lit(true).up(0.28, 0.38, 0.28, lamp, 0, 0.07, 0).up(0.12, 0.24, 0.29, '#fffbe0', 0, 0.12, 0);
    s.lit(false).pop();
  },
  hear(s, fx) {
    if (s.on === 20) {
      fx.play(
        S.after(
          [0, S.clunk],
          [0.15, S.creak],
          [0.5, S.chime(5)],
          [0.65, S.chime(7)],
          [0.8, S.chime(9)],
          [1, S.fanfare(true)],
        ),
        1.4,
        140,
      );
      for (const c of LAMPS) fx.burst(0, 1.3, 0.4, c, 8, 1.4);
    } else if (s.on === 1) fx.play(S.after([0, S.wood], [0.12, S.wood], [0.25, S.nope]), 0.9);
    else fx.play(S.after([0, S.tin], [0.04, S.ding(s.n % 10)]), 0.9);
  },
};

// ---- Three stone heads who would rather look at each other's dinner
const PLACED = [
  [-2.15, 0.1, Math.PI / 2],
  [0, -2, 0],
  [2.15, 0.1, -Math.PI / 2],
] as const;
/** How many quarter turns away from the table one is. */
const turned = (n: number, i: number) => (n >> (i * 2)) & 3;
const CALM = 64;
export const heads: Kind = {
  name: 'stone heads',
  big: true,
  where: [
    {
      n: 1,
      at: [
        'Fern Gorge',
        'Giant Grove',
        'Lost Temple',
        'Geyser Basin',
        'Mirror Lake',
        'Thunder Peaks',
        'Harvest Farm',
        'Granite Valley',
      ],
      room: 2.5,
      tall: 3,
    },
  ],
  holds: t => [
    ...PLACED.map(([x, z]): Hold => (t.n >= CALM ? GONE : [x, 1.15, z, 1, 2.3, 1])),
    [0, 0.35, 0.15, 1.3, 0.7, 1],
  ],
  solid: [...PLACED.map(([x, z]) => [x, z, 0.52, 2.3] as const), [0, 0.15, 0.6, 0.75]],
  rest: 0.5,
  size: 3,
  tall: 2.8,
  shade: 0,
  seen: 130,
  clean: true,
  start(t, w) {
    do t.n = Math.floor(w.host.rnd() * CALM);
    while (PLACED.some((_, i) => !turned(t.n, i)));
  },
  does(t, by, on, w) {
    if (t.n >= CALM || on > 2) return;
    const q = (turned(t.n, on) + 1) % 4;
    t.n = (t.n & ~(3 << (on * 2))) | (q << (on * 2));
    if (t.n) return;
    // All three have it in view at last.
    t.n = CALM;
    t.on = 20 + on;
    w.learnt(by, 'heads');
    w.later(2, () => w.pay(t, w.pick(GOOD), w.pick(GOOD), 'grenades'));
  },
  look(r, s) {
    const calm = s.n >= CALM;
    const last = calm ? [20, 21, 22].reduce((a, b) => (s.since(a) < s.since(b) ? a : b)) - 20 : -1;
    const done = calm ? s.since(20 + last) : 0;
    r.up(5.6, 0.04, 0.5, STONE2, 0, 0, 0.1).up(0.5, 0.045, 2.4, STONE2, 0, 0, -1);
    PLACED.forEach(([x, z, home], i) => {
      const age = calm && i === last ? done : s.since(i);
      const q = calm ? 0 : turned(s.n, i);
      const go = 1 - ease(age, 0.6);
      const yaw = home + ((q - go) * Math.PI) / 2;
      const glad = q === 0 && go < 0.2;
      r.up(1.3, 0.16, 1.3, STONE2, x, 0, z);
      r.push()
        .move(x, 0.16, z)
        .ry(yaw)
        .rz(go * (1 - go) * Math.sin(age * 40) * 0.06);
      r.up(0.74, 0.5, 0.7, STONE)
        .up(0.86, 1.36, 0.78, STONE, 0, 0.42, 0)
        .up(0.94, 0.26, 0.9, STONE2, 0, 1.44, 0.03)
        .up(0.7, 0.2, 0.66, STONE, 0, 1.78, -0.02)
        .up(0.24, 0.62, 0.26, STONE, 0, 0.92, 0.46)
        .up(0.32, 0.16, 0.24, STONE2, 0, 0.88, 0.5);
      for (const e of both) {
        r.up(0.14, 0.7, 0.34, STONE2, e * 0.48, 0.8, -0.05);
        r.box(0.24, 0.2, 0.05, '#4d5148', e * 0.24, 1.34, 0.4);
        s.lit(glad).box(0.1, 0.1, 0.04, glad ? '#ffe36a' : '#7f8477', e * 0.24, 1.33, 0.43);
        s.lit(false);
      }
      // Cross until it has what it wants to look at.
      if (glad) {
        r.box(0.4, 0.07, 0.06, '#4d5148', 0, 0.66, 0.4);
        for (const e of both) r.box(0.08, 0.1, 0.06, '#4d5148', e * 0.22, 0.71, 0.4);
      } else {
        r.box(0.42, 0.08, 0.06, '#4d5148', 0, 0.66, 0.4)
          .push()
          .move(0, 1.5, 0.48)
          .box(0.7, 0.08, 0.05, '#7f8477')
          .pop();
      }
      r.box(0.4, 0.05, 0.4, MOSS, -0.14, 1.99, -0.05).box(0.05, 0.3, 0.24, MOSS, 0.44, 0.6, 0.1).pop();
    });
    // The table opens like a box.
    const lid = calm ? ease(done, 1.2, 0.8) : 0;
    r.up(1.2, 0.14, 0.9, STONE2, 0, 0, 0.15).up(0.9, 0.42, 0.66, STONE, 0, 0.14, 0.15);
    if (lid) {
      s.lit(true).up(0.7, 0.06, 0.5, '#ffe9a0', 0, 0.54, 0.15);
      s.lit(false);
    }
    r.push()
      .move(lid * 0.75, 0.56 - lid * 0.2, 0.15)
      .rz(-lid * 0.6)
      .up(1.3, 0.14, 1, STONE2);
    for (let i = 0; i < 3; i++) {
      r.push()
        .move(0, 0.15, 0)
        .ry((i * Math.PI) / 2 - Math.PI / 2)
        .box(0.06, 0.02, 0.24, GOLD, 0, 0, -0.26)
        .box(0.16, 0.02, 0.07, GOLD, 0, 0, -0.2)
        .pop();
    }
    r.pop();
  },
  hear(s, fx) {
    if (s.on >= 20) {
      fx.play(S.after([0, S.grind(0.6)], [0.7, S.grumble], [0.9, S.grind(1.1)], [2, S.fanfare(true)]), 1.5, 160);
      fx.burst(0, 0.8, 0.2, GOLD, 16, 1.4);
    } else if (s.on === 3) {
      fx.play(S.stone, 0.8);
    } else {
      fx.play(
        S.after(
          [0, S.grind(0.6)],
          ...(!turned(s.n, s.on) ? ([[0.6, S.chime(2 + s.on)]] as const) : ([[0.6, S.stone]] as const)),
        ),
        1.1,
        70,
      );
      const [x, z] = PLACED[s.on];
      fx.burst(x, 0.4, z, STONE, 6, 0.8);
    }
  },
};

// ---- The wishing well
const DRY = 60;
const COIN: readonly Find[] = ['paint', 'grenades'];
export const well: Kind = {
  name: 'wishing well',
  big: true,
  where: [{ n: 9, on: 'castle-well', off: [0, 0.68, 0], room: 0, tall: 0 }],
  holds: [[0, 0.05, 0, 1.5, 0.3, 1.5]],
  rest: 0.5,
  size: 1.6,
  tall: 3,
  shade: 0,
  seen: 70,
  clean: true,
  does(t, _, __, w) {
    t.n++;
    if (t.n % 6 === 0 && t.n < 20) w.later(0.6, () => w.pay(t, w.pick(COIN)));
  },
  /** Paint only plops. What it takes is something that goes off. */
  booms(t, by, at, reach, w) {
    if (
      Math.hypot(t.x - at[0], t.z - at[2]) > 2 ||
      Math.abs(t.y - at[1]) > Math.min(3, reach) ||
      t.mind[0] > w.host.ticks
    )
      return false;
    t.mind[0] = w.host.ticks + DRY / TICK;
    t.t = w.host.ticks;
    t.by = by.id;
    t.on = 20;
    w.later(0.8, () => w.pay(t, ...(t.gave++ ? COIN : [w.pick(GOOD), w.pick(GOOD), 'grenades' as const])));
    w.learnt(by, 'well');
    return true;
  },
  look(r, s) {
    // Pennies at the bottom, winking.
    for (let i = 0; i < 9; i++) {
      const g = Math.sin(s.now * 1.4 + i * 2.1) > 0.6;
      s.lit(g).box(0.09, 0.012, 0.09, g ? '#fff3b0' : GOLD, (hash(i) - 0.5) * 1.1, 0.005, (hash(i, 1) - 0.5) * 1.1);
    }
    s.lit(false);
    const p = s.since(0);
    if (p < 1.6) {
      for (const late of [0, 0.3]) {
        const q = (p - late) * 0.5;
        const z = 0.06 * (1 - p / 1.6);
        if (q > 0 && q < 0.7) {
          for (let i = 0; i < 10; i++) {
            const a = (i * TAU) / 10;
            r.box(z * 2, 0.02, z * 2, WHITE, Math.cos(a) * q, 0.03, Math.sin(a) * q);
          }
        }
      }
    }
    const a = s.since(20);
    if (a < 3) {
      s.lit(true);
      const h = 7 * Math.min(1, a * 3) * (1 - ease(a, 1.4, 1.4));
      for (let i = 0; i < 34; i++) {
        const f = (hash(i) + a * 1.6) % 1;
        const q = 0.2 + f * f * 1.1;
        const o = i * 2.4;
        const z = (0.2 + hash(i, 2) * 0.24) * (1 - ease(a, 1, 1.9));
        r.box(z, z * 1.8, z, i % 4 ? '#8fdcf6' : WHITE, Math.cos(o) * q, f * h, Math.sin(o) * q);
      }
      s.lit(false);
    }
  },
  hear(s, fx) {
    if (s.on === 20) {
      fx.play(S.after([0, S.deluge], [0.5, S.patter(16, 1700)], [0.9, S.fanfare()]), 1.6, 190);
      for (let i = 0; i < 4; i++) fx.wet(i - 1.5, 0, 1.4, 0.8);
    } else {
      fx.play(S.after([0, S.tub(3)], [0.5, S.ding(8)]), 0.8);
      fx.wet(0, 0, 0, 0.3);
    }
  },
};
