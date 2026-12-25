// How to play, drawn with the island, planes and laundry of the game, and flown by its own physics.
import * as rules from '../rules.ts';
import * as land from '../land.ts';
import * as physics from '../physics.ts';
import { Trail, clipped, falling } from '../line/line.ts';
import { Sketch, type Eye } from './sketch.ts';
import { kept } from '../flying/steer.ts';
import { plural } from '../../../kit/format.ts';
import { forDevice } from '../../../kit/input/device.ts';
import { film, type Kit, type Picture, type Tutorial } from '../../../shared/client/tutorial.ts';

const by = <T>(keys: T, pad: T, touch: T) => forDevice({ keys, pad, touch });
const VIEW: Picture['view'] = [0, 0, 160];
const SHARP = 4;
/** Up the fjord to the bridge, and across it to the village. */
const UP: Eye = { x: 12, y: 64, z: 452, yaw: 0, pitch: -0.1 };
const ACROSS: Eye = { x: land.fjord(300) - 52, y: 34, z: 312, yaw: -1.45, pitch: -0.2 };
/** Planes are shown from closer than the scenery behind them, and slowed down, as they would be gone in a blink. */
const NEAR: Eye = { ...UP, y: 61, z: 428 };
const SLOW = 0.36;
const scenes = new Map<Eye, HTMLCanvasElement>();
/** Scenery is drawn once, as there is a lot of it. */
function behind(k: Kit, eye: Eye, near = eye) {
  let c = scenes.get(eye);
  if (!c) {
    c = document.createElement('canvas');
    c.width = 160 * SHARP;
    c.height = 90 * SHARP;
    const g = c.getContext('2d')!;
    g.scale(SHARP, SHARP);
    new Sketch(g, eye).scenery();
    scenes.set(eye, c);
  }
  k.g.drawImage(c, 0, 0, 160, 90);
  return new Sketch(k.g, near);
}
const close = (k: Kit) => behind(k, UP, NEAR);
type Actor = { b: physics.Body; kinds: number[]; trail: Trail; hang: number[]; color: number; team?: number };
/** Someone already flying, so that their line is out behind them. */
function actor(x: number, y: number, z: number, yaw: number, color: number, n = 0): Actor {
  const a: Actor = {
    b: physics.newBody(x, y, z, yaw),
    kinds: Array.from({ length: n }, (_, i) => i % land.KINDS),
    trail: new Trail(),
    hang: [],
    color,
  };
  for (let d = 60; d >= 0; d--) a.trail.push(x + Math.sin(yaw) * d, y, z + Math.cos(yaw) * d);
  return a;
}
function fly(a: Actor, k: Partial<physics.Control> = {}) {
  a.b.n = a.kinds.length;
  physics.step(a.b, { ...physics.IDLE, ...k }, SLOW / 60);
  a.trail.push(a.b.x, a.b.y, a.b.z);
  a.trail.hang(a.b.x, a.b.y, a.b.z, a.kinds.length, a.hang);
}
const still = (a: Actor): Actor => ({ ...a, b: { ...a.b }, kinds: [...a.kinds], hang: [...a.hang] });
const draw = (s: Sketch, a: Actor, t: number) => {
  s.line(a.b, a.hang, a.kinds, t);
  s.plane(a.b, a.color, a.team === undefined ? undefined : rules.TEAM_COLORS[a.team]);
};
const foot = (k: Kit, s: string) => k.tag(s, 80, 84, { size: 3.8 });
/** What you did, as the game itself says it. */
const done = (k: Kit, s: string) => k.tag(s, 80, 13, { size: 5, color: '#ffe27a' });
/** What falls off a line from piece `i`. */
const spill = (a: Actor, i: number, t: number, id = 0): rules.Loose[] =>
  a.kinds.splice(i).map((kind, j) => ({
    id: id + j + 1,
    kind,
    x: a.hang[3 + (i + j) * 3],
    y: a.hang[4 + (i + j) * 3],
    z: a.hang[5 + (i + j) * 3],
    vx: ((j % 3) - 1) * 3,
    vz: (j % 2) * 3,
    t: t * SLOW,
  }));
const drop = (s: Sketch, l: rules.Loose, t: number) => {
  const p = falling(l, t * SLOW);
  s.wash(l.kind, p.x, p.y, p.z, 0, 1.9, Math.sin(t * 4 + l.id) * 0.4);
};

const LINE = land.strung()[10];
const filling = film(3.4, () => {
  const a = LINE.pegs[4];
  const z = LINE.pegs[0];
  const yaw = Math.atan2(a.x - z.x, a.z - z.z);
  const me = actor(a.x + Math.sin(yaw) * 14, a.y + 1, a.z + Math.cos(yaw) * 14, yaw, 0, 2);
  const took = new Set<number>();
  return () => {
    fly(me);
    LINE.pegs.forEach((p, i) => {
      if (!took.has(i) && Math.hypot(p.x - me.b.x, p.y - me.b.y, p.z - me.b.z) < 4) {
        took.add(i);
        me.kinds.push(p.kind);
      }
    });
    return { me: still(me), took: new Set(took) };
  };
});
const fill: Picture = {
  view: VIEW,
  loop: 3.4,
  still: 1.5,
  draw(k, t) {
    const s = behind(k, ACROSS);
    const f = filling(t);
    s.strung(LINE, i => !f.took.has(i));
    draw(s, f.me, t);
    foot(k, `${f.me.kinds.length} on your line`);
  },
};
const cutting = film(3.2, () => {
  const you = actor(0, 58.5, 401, -1.4, 1, 8);
  const me = actor(10, 57.6, 419.5, 0.5, 0);
  const loose: rules.Loose[] = [];
  let at = -1;
  return t => {
    fly(you);
    fly(me, { y: at < 0 ? 0 : 0.5 });
    const i = at < 0 ? clipped(you.hang, you.kinds.length, me.b) : -1;
    if (i >= 0) {
      at = t;
      loose.push(...spill(you, i, t));
    }
    return { you: still(you), me: still(me), loose: [...loose], at };
  };
});
const cut: Picture = {
  view: VIEW,
  loop: 3.2,
  still: 1.5,
  draw(k, t) {
    const s = close(k);
    const f = cutting(t);
    draw(s, f.you, t);
    for (const l of f.loose) drop(s, l, t);
    draw(s, f.me, t);
    if (f.at >= 0 && t < f.at + 1.3) done(k, `You cut ${f.loose.length} off`);
  },
};
const shooting = film(2.8, () => {
  const you = actor(13, 60.5, 396, -1.0, 2, 5);
  const me = actor(-13, 57.5, 413, -0.95, 0);
  const loose: rules.Loose[] = [];
  let at = -1;
  let pin: { x: number; y: number; z: number; vx: number; vy: number; vz: number } | null = null;
  return t => {
    fly(you);
    fly(me);
    if (t > 0.4 && !pin && at < 0) {
      // At where their third piece will be once it is there.
      const { x, y, z } = me.b;
      const v = (you.b.v * Math.hypot(you.hang[9] - x, you.hang[10] - y, you.hang[11] - z)) / rules.PIN_SPEED;
      const dx = you.hang[9] - x - Math.sin(you.b.yaw) * v;
      const dy = you.hang[10] - y;
      const dz = you.hang[11] - z - Math.cos(you.b.yaw) * v;
      const n = Math.hypot(dx, dy, dz) / rules.PIN_SPEED;
      pin = { x, y, z, vx: dx / n, vy: dy / n, vz: dz / n };
    }
    // Twice a frame, or it might go by between two of them.
    for (let n = 0; n < 2 && pin; n++) {
      const d = (SLOW / 120) * 0.6;
      const p = pin;
      p.x += p.vx * d;
      p.y += p.vy * d;
      p.z += p.vz * d;
      const i = you.kinds.findIndex(
        (_, i) => Math.hypot(you.hang[3 + i * 3] - p.x, you.hang[4 + i * 3] - p.y, you.hang[5 + i * 3] - p.z) < 2.2,
      );
      if (i >= 0) {
        loose.push(...spill(you, i, t, 20));
        pin = null;
        at = t;
      }
    }
    return { you: still(you), me: still(me), loose: [...loose], pin: pin && { ...pin }, at };
  };
});
const shoot: Picture = {
  view: VIEW,
  loop: 2.8,
  still: 0.7,
  draw(k, t) {
    const s = close(k);
    const f = shooting(t);
    draw(s, f.you, t);
    for (const l of f.loose) drop(s, l, t);
    draw(s, f.me, t);
    if (f.pin) s.pin(f.pin.x, f.pin.y, f.pin.z);
    k.key(by('Space', 'X', 'Fire'), 24, 81, t > 0.35 && t < 0.7);
  },
};
const catching = film(3.2, () => {
  const me = actor(-10, 57, 402, -1.4, 0, 1);
  const loose: rules.Loose[] = Array.from({ length: 5 }, (_, i) => ({
    id: i + 3,
    kind: i + 1,
    x: -1 + i * 7,
    y: 62.5 + (i % 2) * 2.5 - i * 0.2,
    z: 402 - i * 1.2,
    vx: 0,
    vz: 0,
    t: -0.5,
  }));
  return t => {
    fly(me);
    for (let i = loose.length - 1; i >= 0; i--) {
      const p = falling(loose[i], t * SLOW);
      if (Math.hypot(p.x - me.b.x, (p.y - me.b.y) * 0.5, p.z - me.b.z) < 4)
        me.kinds.push(...loose.splice(i, 1).map(l => l.kind));
    }
    return { me: still(me), loose: [...loose] };
  };
});
const grab: Picture = {
  view: VIEW,
  loop: 3.2,
  still: 1.1,
  draw(k, t) {
    const s = close(k);
    const f = catching(t);
    for (const l of f.loose) drop(s, l, t);
    draw(s, f.me, t);
    foot(k, `${f.me.kinds.length} on your line`);
  },
};
const HOOP: land.Spot = { x: 15, y: 58, z: 386, yaw: 0.75 };
const delivering = film(3, () => {
  const me = actor(HOOP.x + Math.sin(HOOP.yaw) * 20, 57, HOOP.z + Math.cos(HOOP.yaw) * 20, HOOP.yaw, 0, 7);
  let at = -1;
  return t => {
    fly(me);
    if (at < 0 && t > 1.25) {
      at = t;
      me.kinds = [];
    }
    return { me: still(me), at };
  };
});
const deliver: Picture = {
  view: VIEW,
  loop: 3,
  still: 0.7,
  draw(k, t) {
    const s = close(k);
    const f = delivering(t);
    if (f.at >= 0) draw(s, f.me, t);
    s.hoop(HOOP);
    if (f.at < 0) draw(s, f.me, t);
    else if (t < f.at + 1.4) done(k, '+7');
  },
};
const moving: Picture = {
  view: VIEW,
  loop: 4,
  still: 1,
  draw(k, t) {
    const s = behind(k, UP);
    const a: land.Spot = { x: -14, y: 58, z: 366, yaw: 0.3 };
    const b: land.Spot = { x: 46, y: 62, z: 348, yaw: -0.4 };
    const gone = t > 3;
    const at = gone ? b : a;
    const p = s.at(at.x, at.y + land.HOOP, at.z);
    const n = s.at(b.x, b.y + land.HOOP, b.z);
    if (!gone)
      s.path(
        Array.from({ length: 40 }, (_, i) =>
          s.at(
            b.x + Math.cos((i / 39) * 6.283) * Math.cos(b.yaw) * land.HOOP,
            b.y + Math.sin((i / 39) * 6.283) * land.HOOP,
            b.z,
          ),
        ),
        '#fff0d2',
        0.9,
      );
    s.hoop(at);
    if (gone) {
      k.tag('Hoop', p[0], p[1] - 4, { color: '#ffe27a', size: 3.6 });
    } else {
      const x = p[0];
      const y = p[1] - 5;
      k.disc(x, y, 4.6, '#2b1a30');
      k.disc(x, y, 4.1, '#ffe27a');
      k.g.beginPath();
      k.g.arc(x, y, 3.4, -Math.PI / 2, -Math.PI / 2 + (1 - t / 3) * Math.PI * 2);
      k.g.lineWidth = 0.9;
      k.g.strokeStyle = '#2b1a30';
      k.g.stroke();
      k.say(`${Math.ceil(3 - t)}`, x, y + 0.1, { size: 2.9, color: '#2b1a30', edge: null });
      k.tag('Next hoop', n[0], n[1] - 4, { size: 3.6 });
    }
  },
};
const rolling = film(2.8, () => {
  const you = actor(4, 59, 403, -1.1, 1, 5);
  return t => {
    fly(you, { roll: t > 0.7 && t < 0.75, x: 0.4 });
    return still(you);
  };
});
const roll: Picture = {
  view: VIEW,
  loop: 2.8,
  still: 1.15,
  draw(k, t) {
    const s = close(k);
    const you = rolling(t);
    draw(s, you, t);
    if (t > 0.6 && t < 1.7) s.pin(you.b.x - 26 + (t - 0.6) * 44, you.b.y - 0.6, you.b.z + 3);
    k.key(by('E', 'RB', 'Roll'), 24, 81, t > 0.65 && t < 1);
  },
};
const heavyFilm = film(3.2, () => {
  const light = actor(-6, 64, 401, -1.45, 2);
  const heavy = actor(-6, 55.5, 403, -1.45, 0, 12);
  return () => {
    fly(light);
    fly(heavy);
    return { light: still(light), heavy: still(heavy) };
  };
});
const heavy: Picture = {
  view: VIEW,
  loop: 3.2,
  still: 1.3,
  draw(k, t) {
    const s = close(k);
    const f = heavyFilm(t);
    for (const a of [f.heavy, f.light]) {
      draw(s, a, t);
      const p = s.at(a.b.x, a.b.y + 2.4, a.b.z);
      if (Math.abs(p[0] - 80) < 64) k.tag(a.kinds.length ? '12 pieces' : 'Empty', p[0], p[1] - 2, { size: 3.4 });
    }
  },
};
const crashFilm = film(2.6, () => {
  const me = actor(-4, 60, 408, -0.9, 0, 5);
  const loose: rules.Loose[] = [];
  let at = -1;
  return t => {
    if (at < 0) {
      fly(me, { y: t < 0.8 ? -0.4 : 0.1 });
      if (t > 1.1) {
        at = t;
        loose.push(...spill(me, 0, t, 30));
      }
    }
    return { me: still(me), loose: [...loose], at };
  };
});
const crash: Picture = {
  view: VIEW,
  loop: 2.6,
  still: 1.5,
  draw(k, t) {
    const s = close(k);
    const f = crashFilm(t);
    for (const l of f.loose) drop(s, l, t);
    if (f.at < 0) {
      draw(s, f.me, t);
    } else {
      const p = s.at(f.me.b.x, f.me.b.y, f.me.b.z);
      for (let i = 0; i < 16; i++) {
        const a = i * 2.4;
        const r = 3 + (t - f.at) * (12 + (i % 5) * 6);
        k.box(
          p[0] + Math.cos(a) * r,
          p[1] + Math.sin(a) * r + (t - f.at) ** 2 * 14,
          2.2,
          1.2,
          i % 2 ? '#6b4a30' : '#fff0d2',
        );
      }
      if (t < f.at + 1.2) k.tag(`Back in ${rules.OUT}`, 80, 15, { size: 5 });
    }
  },
};
const teamFilm = film(3.2, () => {
  const a = [
    actor(0, 64, 398, -0.5, 0, 4),
    actor(-2, 57, 405, -0.45, 4, 3),
    actor(26, 63, 398, 0.5, 1, 4),
    actor(27, 56.5, 405, 0.45, 5, 3),
  ];
  a.forEach((q, i) => {
    q.team = i >> 1;
  });
  return () => {
    a.forEach(q => fly(q));
    return a.map(still);
  };
});
const sides: Picture = {
  view: VIEW,
  loop: 3.2,
  still: 0.5,
  draw(k, t) {
    const s = close(k);
    const f = teamFilm(t);
    for (const a of [...f].sort((p, q) => p.b.z - q.b.z)) draw(s, a, t);
    k.tag('Red 24', 30, 9, { color: rules.TEAM_COLORS[0], ink: '#fff' });
    k.tag('Blue 31', 130, 9, { color: rules.TEAM_COLORS[1], ink: '#fff' });
  },
};
export const tutorial = (s: rules.Settings): Tutorial => {
  const teams = s.mode === 1;
  const whose = teams ? 'a rival’s' : 'someone’s';
  const { pull, invert } = kept.get();
  return {
    goal: `Your plane trails a clothesline. Fill it with laundry and fly it through the hoop. ${teams ? 'The team' : 'The player'} who delivers the most in ${plural(s.minutes, 'minute')} wins.`,
    controls: [
      [
        'Steer',
        by(
          `[W] [A] [S] [D] or the arrow keys. ${pull ? '[S] goes up and [W] goes down.' : '[W] goes up and [S] goes down.'}`,
          `The left stick. ${invert ? 'Pull it down to climb and push it up to dive.' : 'Push it up to climb and pull it down to dive.'}`,
          `Drag on the left. ${invert ? 'Drag down to climb and up to dive.' : 'Drag up to climb and down to dive.'}`,
        ),
      ],
      ['Boost', by('Hold [Shift]', 'Hold [A] or [RT]', 'Hold [Boost]')],
      ['Fire a clothespin', by('[Space]', '[X]', '[Fire]')],
      ['Barrel roll', by('[Q] or [E]', '[LB], [RB] or [B]', '[Roll]')],
    ],
    chapters: [
      {
        title: 'The basics',
        steps: [
          {
            title: 'Fill your line',
            text: 'Fly along a washing line to take what hangs on it. It joins the clothesline behind your plane.',
            picture: fill,
          },
          {
            title: 'Deliver',
            text: 'Fly through the **hoop** to deliver everything on your line. Each piece counts as one.',
            picture: deliver,
          },
          {
            title: 'Cut with your wing',
            text: `Fly your wing through ${whose} line. Everything **behind** the cut falls off, so cut close to their plane.`,
            picture: cut,
          },
          {
            title: 'Catch it',
            text: 'Anyone can catch falling laundry by flying into it. Be quick. Soon after it lands, it is gone.',
            picture: grab,
          },
        ],
      },
    ],
    tips: [],
    more: {
      about: `Clothespins, barrel rolls, crashing${teams ? ', teams' : ''} and tips`,
      controls: [
        ...by<[string, string][]>(
          [
            [
              'Steer with the mouse',
              '[T] turns it on and off. Click the game and it holds the mouse. Then move the crosshair to steer, click to fire and right-click to boost. [Esc] lets the mouse go.',
            ],
          ],
          [],
          [],
        ),
        ['Swap up and down', by('[I], or in Settings', 'The [Menu] button, or in Settings', 'In Settings')],
      ],
      chapters: [
        {
          title: 'In the air',
          steps: [
            {
              title: 'Fire a clothespin',
              text: `It cuts ${whose} line from further away. You have ${rules.PINS}, and a new one comes every ${rules.REPIN} seconds.`,
              picture: shoot,
            },
            {
              title: 'Barrel roll',
              text: 'Clothespins miss you while you roll. You also slide a little to the side.',
              picture: roll,
            },
            {
              title: 'Don’t crash',
              text: `If you hit a mountain, a house or the bridge, you drop your whole line. You come back after ${rules.OUT} seconds, and nobody can cut your line for the next ${rules.SHIELD}. You can skim the sea, and slide over gentle hills.`,
              picture: crash,
            },
            {
              title: 'Heavier and slower',
              text: `Each piece makes you a little slower, and your turns a little wider. You can carry up to ${rules.FULL}.`,
              picture: heavy,
            },
            {
              title: 'The hoop moves',
              text: `It moves every ${rules.STAY} seconds. For the last ${rules.WARN}, a ring runs down and you can see where it goes next.`,
              picture: moving,
            },
            ...(teams
              ? [
                  {
                    title: 'Red and Blue',
                    text: 'Planes are painted in their team’s color. You can’t cut your own team’s lines. Everything your team delivers counts together. If the teams would be uneven, a robot joins the smaller one.',
                    picture: sides,
                  },
                ]
              : []),
          ],
        },
      ],
      tips: [
        'Your line always hangs to your right. Turn left to keep it away from someone on that side.',
        'A short trip to the hoop with a few pieces is safer than a long one with many.',
        'A washing line fills up again after a while.',
        `After a cut, a line can’t be cut again for ${rules.CUT_REST} seconds.`,
        'Diving makes you faster. Climbing makes you slower.',
        ...(s.robots ? ['Robots give up their planes to people who join.'] : []),
      ],
    },
  };
};
