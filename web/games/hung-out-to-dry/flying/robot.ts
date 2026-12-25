// Robots fly with the same controls as people, and see what is in everyone's view.
import * as rules from '../rules.ts';
import * as physics from '../physics.ts';
import * as land from '../land.ts';
import { clamp, turn } from '../../../kit/math.ts';

type Place = { x: number; y: number; z: number };
export type Look = {
  time: number;
  left: number;
  /** Everyone, with where each piece of their line is. */
  planes: readonly Plane[];
  pegs: readonly { peg: land.Peg; up: boolean }[];
  loose: readonly ({ id: number } & Place)[];
  spot: land.Spot;
  nextSpot: land.Spot;
  hoopLeft: number;
};
type Plane = { id: number; team: number; out: boolean; safe: boolean; b: physics.Body; hang: readonly number[] };
export type Brain = {
  goal: 'pick' | 'catch' | 'chase' | 'bank';
  target: number;
  until: number;
  want: number;
  wob: number;
  fireAt: number;
  rollAt: number;
  way: number;
  /** What it is doing not to crash, and until when. */
  dodge: physics.Control | null;
  dodgeTill: number;
  lookAt: number;
  /**
   * What sort of flier it is: how much keener than most on other people's laundry, and how much more it likes on its
   * line before it goes to the hoop.
   */
  keen: number;
  greed: number;
  /** Until it rolls for joy, or 0. */
  joy: number;
  /** How well it flies, if not as the settings say. */ level?: number;
};
export const newBrain = (): Brain => ({
  goal: 'pick',
  target: -1,
  until: 0,
  want: 6,
  wob: Math.random() * 9,
  fireAt: 0,
  rollAt: 0,
  way: 1,
  dodge: null,
  dodgeTill: 0,
  lookAt: 0,
  keen: 0.65 + Math.random() * 0.8,
  greed: Math.floor(Math.random() * 3) - 1,
  joy: 0,
});
/**
 * How well each skill flies. `hand` is how hard it steers and `wander` how much it strays, `boost` how readily it
 * boosts, and on every errand if `dash`.
 * `keen` is on other people's laundry, `pin` the seconds between two clothespins, and `wary` how near someone behind it
 * is noticed. It delivers once it has
 * `want`, or up to `more` than that, and `pass` is how readily it does on the way past with less. If `sharp` it works
 * out whether it can be at the hoop
 * before that moves, and which end of a line is nearer. `sees` is how many seconds before a crash it sees it coming.
 */
const SKILL = [
  {
    hand: 1.7,
    wander: 0.13,
    boost: 0.1,
    keen: 0.35,
    pin: 1.6,
    dash: false,
    wary: 0,
    want: 7,
    more: 8,
    pass: 0.12,
    sharp: false,
    sees: 0.5,
  },
  {
    hand: 2.3,
    wander: 0.07,
    boost: 0.25,
    keen: 0.5,
    pin: 0.9,
    dash: false,
    wary: 45,
    want: 6,
    more: 7,
    pass: 0.16,
    sharp: false,
    sees: 0.7,
  },
  {
    hand: 3,
    wander: 0.015,
    boost: 0.8,
    keen: 0.6,
    pin: 0.4,
    dash: true,
    wary: 70,
    want: 5,
    more: 4,
    pass: 0.35,
    sharp: true,
    sees: 0.8,
  },
];

type Skill = (typeof SKILL)[number];

/** Up and down counts for more. */
const dist = (a: Place, b: Place) => Math.hypot(a.x - b.x, (a.y - b.y) * 1.4, a.z - b.z);
/** How far round to its left something is, from where it is heading. */
const round = (b: physics.Body, to: Place) => turn(Math.atan2(b.x - to.x, b.z - to.z) - b.yaw);
/** What it would be worth going there, for how far it is and how far round. */
const worth = (b: physics.Body, to: Place, prize: number) => prize / (60 + dist(b, to) + Math.abs(round(b, to)) * 55);

/** The first peg of the line across the bridge. */
const ACROSS = land.strung().findIndex(s => s.foot[0] > 20) * land.PEGS;
/** Whether somebody nearer is already flying at it, so that there won't be much left. */
const taken = (me: Plane, v: Look, to: Place) => {
  const mine = dist(me.b, to) * 0.85;
  return v.planes.some(o => o.id !== me.id && !o.out && dist(o.b, to) < mine && Math.abs(round(o.b, to)) < 0.5);
};
/** Which hoop to make for: the next, if this one will have gone by the time it got there. */
const bankAt = (b: physics.Body, v: Look, sharp: boolean) =>
  v.hoopLeft < (sharp ? dist(b, v.spot) / (physics.CRUISE * 1.15) : 4) ? v.nextSpot : v.spot;
function choose(me: Plane, v: Look, m: Brain, skill: Skill) {
  const { b } = me;
  let best = 0;
  const offer = (goal: Brain['goal'], target: number, w: number) => {
    if (w > best) {
      best = w;
      m.goal = goal;
      m.target = target;
    }
  };
  const rush = v.left < 25;
  if (b.n) offer('bank', 0, worth(b, bankAt(b, v, skill.sharp), b.n * (b.n >= m.want || rush ? 1.9 : skill.pass)));
  if (b.n < rules.FULL) {
    // A line with several left on it, by its first.
    for (let i = 0; i < v.pegs.length; i += land.PEGS) {
      let n = 0;
      let first = -1;
      let last = -1;
      for (let k = i; k < i + land.PEGS; k++) {
        if (v.pegs[k].up) {
          n++;
          last = k;
          if (first < 0) first = k;
        }
      }
      // The bridge's runs from tower to tower, so it is taken from whichever end is nearer.
      if ((skill.sharp || i === ACROSS) && n && dist(b, v.pegs[last].peg) < dist(b, v.pegs[first].peg)) first = last;
      if (n) offer('pick', first, worth(b, v.pegs[first].peg, n * 0.9) * (taken(me, v, v.pegs[first].peg) ? 0.65 : 1));
    }
    for (const l of v.loose) {
      if (l.y > land.surface(l.x, l.z) + 3) offer('catch', l.id, worth(b, l, 2.6));
    }
    for (const o of v.planes) {
      if (rules.rivals(me, o) && !o.out && !o.safe && o.b.n >= 3)
        offer('chase', o.id, worth(b, o.b, Math.min(12, o.b.n) * 0.75 * skill.keen * m.keen));
    }
  }
  m.until = v.time + (m.goal === 'chase' ? 3.5 : 1.2) + Math.random();
}
/** Steers toward a place, keeping clear of the ground. */
function steer(b: physics.Body, to: Place, m: Brain, time: number, skill: Skill, low = 5): physics.Control {
  const flat = Math.hypot(to.x - b.x, to.z - b.z);
  let off = round(b, to);
  // Inside the circle it would turn in, where it would go round and round it: fly on a little first.
  if (
    Math.abs(off) > 1 &&
    flat <
      ((2 * physics.CRUISE * (1 + b.n * physics.WIDE)) / physics.TURN) *
        (Math.abs(off) > 1.57 ? 1 : Math.sin(Math.abs(off)))
  )
    off = off > 0 ? 0.12 : -0.12;
  off += Math.sin(time * 0.9 + m.wob) * skill.wander;
  const far = Math.max(90, b.v * 2.2);
  const sx = -Math.sin(b.yaw);
  const sz = -Math.cos(b.yaw);
  /**
   * How steeply it has to climb to be `gap` clear of the ground that way, and how far off the ground is that says so.
   */
  const rise = (yaw: number, gap: number) => {
    const c = -Math.sin(yaw);
    const s = -Math.cos(yaw);
    let need = -2;
    let at = far;
    for (let d = 14; d <= far; d += 14) {
      const a = Math.atan2(land.surface(b.x + c * d, b.z + s * d) + gap - b.y, d);
      if (a > need) {
        need = a;
        at = d;
      }
    }
    return { need, at };
  };
  const { need, at } = rise(b.yaw, low + b.v * 0.06);
  if (need > 0.62) {
    // Too steep to go over, so round it, by the lower side.
    const l = rise(b.yaw + 0.8, 8).need;
    const r = rise(b.yaw - 0.8, 8).need;
    if (Math.abs(l - r) > 0.06) m.way = l < r ? 1 : -1;
    off = m.way * 1.2;
  }
  let pitch = Math.max(Math.atan2(to.y - b.y, Math.max(flat, 6)), need + (at < 50 ? 0.12 : 0.04));
  // The bridge is in the way only from near it.
  const B = land.BRIDGE;
  const gap = (B.z - b.z) / (sz || 1e-6);
  if (gap > 0 && gap < 110 && Math.abs(b.x + sx * gap - B.x) < B.reach + 10) {
    const y = b.y + Math.tan(b.pitch) * gap;
    const x = b.x + sx * gap - B.x;
    const tower = Math.abs(Math.abs(x) - B.tower) < 10;
    // To whichever side of it is nearer, which is the other hand on the way back south.
    if (tower && y < B.top + 8) off = (Math.abs(x) > B.tower === x > 0 ? -0.6 : 0.6) * (sz < 0 ? 1 : -1);
    if (Math.abs(y - B.deck) < 10 || tower)
      pitch = Math.max(pitch, Math.atan2((tower ? B.top : B.deck) + 16 - b.y, gap));
  }
  for (const d of [20, 40, 60]) {
    if (b.y + Math.sin(b.pitch) * d < 40 && land.blocked(b.x + sx * d, b.y + Math.sin(b.pitch) * d, b.z + sz * d, 5))
      pitch = Math.max(pitch, 0.5);
  }
  return {
    x: clamp(-off * skill.hand, -1, 1),
    y: clamp(pitch / physics.PITCH + (pitch - b.pitch) * 0.9, -1, 1),
    boost: false,
    fire: false,
    roll: false,
  };
}
/** How many seconds it has until it crashes, flying like this, of the next `most`. */
function doom(b: physics.Body, k: physics.Control, most: number) {
  const c = { ...b };
  const dt = 1 / 15;
  for (let t = dt; t <= most; t += dt) {
    if (physics.step(c, k, dt)) return t;
  }
  return Infinity;
}
const WAYS = [
  [0, 1],
  [0.6, 1],
  [-0.6, 1],
  [1, 0.6],
  [-1, 0.6],
  [1, 0],
  [-1, 0],
  [0, -0.6],
] as const;
/** Looks where it is going a few times a second, and if that is into something, does whatever keeps it up longest. */
function mind(b: physics.Body, k: physics.Control, m: Brain, time: number, sees: number): physics.Control {
  if (time >= m.lookAt) {
    m.lookAt = time + 0.08;
    const now = doom(b, k, sees);
    if (now < Infinity) {
      let best = now;
      let to: physics.Control = k;
      for (const [x, y] of WAYS) {
        const way = { ...k, x, y, boost: false };
        const t = doom(b, way, sees + 0.4);
        if (t > best) {
          best = t;
          to = way;
          if (t === Infinity) break;
        }
      }
      m.dodge = to;
      m.dodgeTill = time + 0.2;
    }
  }
  return m.dodge && time < m.dodgeTill ? { ...m.dodge, fire: k.fire, roll: k.roll } : ((m.dodge = null), k);
}
/** What a robot does this tick. Also flies for anyone whose connection is down. */
export function think(id: number, v: Look, m: Brain, level: number): physics.Control {
  const me = v.planes.find(p => p.id === id)!;
  const { b } = me;
  const skill = SKILL[m.level ?? level] ?? SKILL[1];
  const hunted = () => (m.goal === 'chase' ? v.planes.find(p => p.id === m.target && !p.out && p.b.n) : undefined);
  if (
    v.time > m.until ||
    (m.goal === 'chase' && !hunted()) ||
    (m.goal === 'pick' && !v.pegs[m.target]?.up) ||
    (m.goal === 'bank' && !b.n)
  )
    choose(me, v, m, skill);
  const prey = hunted();
  /** `to` is where its errand is, though it may steer a little ahead of it. */
  let k: physics.Control, to: Place;
  if (prey) {
    // Cuts across the line near its front, where most of it falls.
    const i = 3 * Math.min(prey.b.n, 1 + Math.floor(prey.b.n * 0.35));
    const h = prey.hang;
    const t = clamp(dist(b, prey.b) / (b.v + 20), 0, 1.6);
    const sx = -Math.sin(prey.b.yaw) * prey.b.v;
    const sz = -Math.cos(prey.b.yaw) * prey.b.v;
    const d = dist(b, prey.b);
    to = { x: h[i] + sx * t, y: h[i + 1] + Math.sin(prey.b.pitch) * prey.b.v * t, z: h[i + 2] + sz * t };
    k = steer(b, to, m, v.time, skill);
    const off = Math.abs(round(b, { x: h[i], y: h[i + 1], z: h[i + 2] }));
    if (d < 75 && off < 0.2 && v.time > m.fireAt) {
      k.fire = true;
      m.fireAt = v.time + skill.pin + Math.random() * skill.pin;
    }
    k.boost = d > 35 && off < 0.5 && b.fuel > 1 - skill.boost;
  } else if (m.goal === 'catch') {
    const l = v.loose.find(q => q.id === m.target);
    if (!l) m.until = 0;
    to = l ?? v.spot;
    k = steer(
      b,
      l ? { x: l.x, y: l.y - rules.FALL * clamp(dist(b, l) / b.v, 0, 3) * 0.6, z: l.z } : v.spot,
      m,
      v.time,
      skill,
    );
  } else if (m.goal === 'bank') {
    to = bankAt(b, v, skill.sharp);
    k = steer(b, to, m, v.time, skill, 8);
    k.boost = b.n >= 4 && dist(b, to) > 60 && Math.abs(k.x) < 0.4 && b.fuel > 1 - skill.boost;
    if (dist(b, to) < 60) {
      m.want = Math.max(3, skill.want + m.greed + Math.floor(Math.random() * skill.more));
      if (b.n >= 10 && !m.joy) m.joy = v.time + 1.6;
    }
  } else {
    const peg = (to = v.pegs[m.target]?.peg ?? v.spot);
    const row = m.target - (m.target % land.PEGS);
    const end = v.pegs[m.target - row < land.PEGS / 2 || !skill.sharp ? row + land.PEGS - 1 : row]?.peg;
    // Runs down the line when it is lined up with it.
    k = steer(
      b,
      end && dist(b, peg) < 14 ? { x: peg.x + (end.x - peg.x) * 0.3, y: peg.y, z: peg.z + (end.z - peg.z) * 0.3 } : peg,
      m,
      v.time,
      skill,
    );
  }
  if (skill.dash && b.fuel > 0.3 && Math.abs(k.x) < 0.25 && !prey && dist(b, to) > 70) k.boost = true;
  // Someone close behind with a line to lose for it.
  if (
    skill.wary &&
    b.n > 3 &&
    v.time > m.rollAt &&
    v.planes.some(o => rules.rivals(me, o) && !o.out && dist(o.b, b) < skill.wary && Math.abs(round(o.b, b)) < 0.3)
  ) {
    k.roll = true;
    m.rollAt = v.time + 2.5 / skill.keen + Math.random() * 2;
    k.boost ||= b.fuel > 0.4;
  }
  // It has just brought a lot in, and is pleased.
  if (m.joy && v.time > m.joy) {
    if (!b.n) k.roll = true;
    m.joy = 0;
  }
  return mind(b, k, m, v.time, skill.sees);
}
