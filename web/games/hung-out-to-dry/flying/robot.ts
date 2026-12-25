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
  /** Where it is in how it strays from side to side. */
  sway: number;
  fireAt: number;
  rollAt: number;
  /** Which way it goes round what is too steep to go over: 1 is left. */
  way: number;
  /** What it is doing not to crash, until when, and when it looks ahead again. */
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
  /** How well it flies, if not as the settings say. */
  level?: number;
};
export const newBrain = (): Brain => ({
  goal: 'pick',
  target: -1,
  until: 0,
  want: 6,
  sway: Math.random() * 9,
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
const round = (body: physics.Body, to: Place) => turn(Math.atan2(body.x - to.x, body.z - to.z) - body.yaw);
/** What it would be worth going there, for how far it is and how far round. */
const worth = (body: physics.Body, to: Place, prize: number) =>
  prize / (60 + dist(body, to) + Math.abs(round(body, to)) * 55);

/** The first peg of the line across the bridge. */
const ACROSS = land.strung().findIndex(s => s.foot[0] > 20) * land.PEGS;
/** Whether somebody nearer is already flying at it, so that there won't be much left. */
const taken = (me: Plane, sky: Look, to: Place) => {
  const mine = dist(me.b, to) * 0.85;
  return sky.planes.some(p => p.id !== me.id && !p.out && dist(p.b, to) < mine && Math.abs(round(p.b, to)) < 0.5);
};
/** Which hoop to make for: the next, if this one will have gone by the time it got there. */
const bankAt = (body: physics.Body, sky: Look, sharp: boolean) =>
  sky.hoopLeft < (sharp ? dist(body, sky.spot) / (physics.CRUISE * 1.15) : 4) ? sky.nextSpot : sky.spot;

// ---- what to do next ----
/** Settles on the best errand there is, by what each would be worth. */
function choose(me: Plane, sky: Look, brain: Brain, skill: Skill) {
  const { b: body } = me;
  let best = 0;
  const offer = (goal: Brain['goal'], target: number, value: number) => {
    if (value <= best) return;
    best = value;
    brain.goal = goal;
    brain.target = target;
  };
  if (body.n) {
    const full = body.n >= brain.want || sky.left < 25;
    offer('bank', 0, worth(body, bankAt(body, sky, skill.sharp), body.n * (full ? 1.9 : skill.pass)));
  }
  if (body.n < rules.FULL) {
    for (let line = 0; line < sky.pegs.length; line += land.PEGS) {
      const { count, from } = leftOn(line, body, sky, skill);
      if (!count) continue;
      const { peg } = sky.pegs[from];
      offer('pick', from, worth(body, peg, count * 0.9) * (taken(me, sky, peg) ? 0.65 : 1));
    }
    for (const piece of sky.loose) {
      if (piece.y > land.surface(piece.x, piece.z) + 3) offer('catch', piece.id, worth(body, piece, 2.6));
    }
    for (const other of sky.planes) {
      if (!rules.rivals(me, other) || other.out || other.safe || other.b.n < 3) continue;
      offer('chase', other.id, worth(body, other.b, Math.min(12, other.b.n) * 0.75 * skill.keen * brain.keen));
    }
  }
  brain.until = sky.time + (brain.goal === 'chase' ? 3.5 : 1.2) + Math.random();
}
/** How much is left on the washing line whose first peg is `line`, and which peg to begin at. */
function leftOn(line: number, body: physics.Body, sky: Look, skill: Skill) {
  const { pegs } = sky;
  let count = 0;
  let first = -1;
  let last = -1;
  for (let i = line; i < line + land.PEGS; i++) {
    if (!pegs[i].up) continue;
    count++;
    last = i;
    if (first < 0) first = i;
  }
  // The bridge's runs from tower to tower, so it is taken from whichever end is nearer.
  const eitherEnd = count > 0 && (skill.sharp || line === ACROSS);
  const from = eitherEnd && dist(body, pegs[last].peg) < dist(body, pegs[first].peg) ? last : first;
  return { count, from };
}

// ---- flying there ----
/**
 * How steeply it has to climb to be `gap` clear of the ground on the way toward `yaw`, for as far as it looks, and how
 * far off the ground is that says so.
 */
function rise(body: physics.Body, yaw: number, gap: number) {
  const far = Math.max(90, body.v * 2.2);
  const dx = -Math.sin(yaw);
  const dz = -Math.cos(yaw);
  let need = -2;
  let at = far;
  for (let d = 14; d <= far; d += 14) {
    const angle = Math.atan2(land.surface(body.x + dx * d, body.z + dz * d) + gap - body.y, d);
    if (angle > need) {
      need = angle;
      at = d;
    }
  }
  return { need, at };
}
/** How far to turn for a place, to the left. */
function aimFor(body: physics.Body, to: Place, flat: number) {
  const off = round(body, to);
  const sharply = Math.abs(off);
  const circle = (2 * physics.CRUISE * (1 + body.n * physics.WIDE)) / physics.TURN;
  // Inside the circle it would turn in, where it would go round and round it: fly on a little first.
  if (sharply > 1 && flat < circle * (sharply > 1.57 ? 1 : Math.sin(sharply))) return off > 0 ? 0.12 : -0.12;
  return off;
}
/** How to get past the bridge, if it is in the way: how far to turn, and the least to climb. */
function passBridge(body: physics.Body, off: number, pitch: number) {
  const bridge = land.BRIDGE;
  const dx = -Math.sin(body.yaw);
  const dz = -Math.cos(body.yaw);
  const gap = (bridge.z - body.z) / (dz || 1e-6);
  const x = body.x + dx * gap - bridge.x;
  // It is in the way only from near it.
  if (!(gap > 0 && gap < 110 && Math.abs(x) < bridge.reach + 10)) return { off, pitch };
  const y = body.y + Math.tan(body.pitch) * gap;
  const tower = Math.abs(Math.abs(x) - bridge.tower) < 10;
  if (tower && y < bridge.top + 8) {
    // To whichever side of it is nearer, which is the other hand on the way back south.
    const outside = Math.abs(x) > bridge.tower;
    off = (outside === x > 0 ? -0.6 : 0.6) * (dz < 0 ? 1 : -1);
  }
  if (Math.abs(y - bridge.deck) < 10 || tower) {
    const over = (tower ? bridge.top : bridge.deck) + 16;
    pitch = Math.max(pitch, Math.atan2(over - body.y, gap));
  }
  return { off, pitch };
}
/** Whether a building is just ahead. */
function buildingAhead(body: physics.Body) {
  const dx = -Math.sin(body.yaw);
  const dz = -Math.cos(body.yaw);
  let ahead = false;
  // All three are asked about every time: the ground a building stands on is a hair higher when first worked out than
  // ever after, so whoever asks less often would see to it that every plane flies a hair differently.
  for (const d of [20, 40, 60]) {
    const y = body.y + Math.sin(body.pitch) * d;
    if (y < 40 && land.blocked(body.x + dx * d, y, body.z + dz * d, 5)) ahead = true;
  }
  return ahead;
}
/** Steers toward a place, keeping clear of the ground. */
function steer(body: physics.Body, to: Place, brain: Brain, time: number, skill: Skill, low = 5): physics.Control {
  const flat = Math.hypot(to.x - body.x, to.z - body.z);
  let off = aimFor(body, to, flat);
  off += Math.sin(time * 0.9 + brain.sway) * skill.wander;
  const { need, at } = rise(body, body.yaw, low + body.v * 0.06);
  if (need > 0.62) {
    // Too steep to go over, so round it, by the lower side.
    const left = rise(body, body.yaw + 0.8, 8).need;
    const right = rise(body, body.yaw - 0.8, 8).need;
    if (Math.abs(left - right) > 0.06) brain.way = left < right ? 1 : -1;
    off = brain.way * 1.2;
  }
  let pitch = Math.max(Math.atan2(to.y - body.y, Math.max(flat, 6)), need + (at < 50 ? 0.12 : 0.04));
  ({ off, pitch } = passBridge(body, off, pitch));
  if (buildingAhead(body)) pitch = Math.max(pitch, 0.5);
  return {
    x: clamp(-off * skill.hand, -1, 1),
    y: clamp(pitch / physics.PITCH + (pitch - body.pitch) * 0.9, -1, 1),
    boost: false,
    fire: false,
    roll: false,
  };
}

// ---- not crashing ----
/** How many seconds it has until it crashes, flying like this, of the next `most`. */
function doom(body: physics.Body, controls: physics.Control, most: number) {
  const ahead = { ...body };
  const dt = 1 / 15;
  for (let t = dt; t <= most; t += dt) {
    if (physics.step(ahead, controls, dt)) return t;
  }
  return Infinity;
}
/** Ways out, as the stick goes, in the order they are tried. */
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
/** Whichever way keeps it up longest. */
function wayOut(body: physics.Body, controls: physics.Control, left: number, most: number) {
  let best = left;
  let out = controls;
  for (const [x, y] of WAYS) {
    const way = { ...controls, x, y, boost: false };
    const time = doom(body, way, most);
    if (time <= best) continue;
    best = time;
    out = way;
    if (time === Infinity) break;
  }
  return out;
}
/** Looks where it is going a few times a second, and if that is into something, does whatever keeps it up longest. */
function mind(body: physics.Body, controls: physics.Control, brain: Brain, time: number, sees: number) {
  if (time >= brain.lookAt) {
    brain.lookAt = time + 0.08;
    const left = doom(body, controls, sees);
    if (left < Infinity) {
      brain.dodge = wayOut(body, controls, left, sees + 0.4);
      brain.dodgeTill = time + 0.2;
    }
  }
  if (brain.dodge && time < brain.dodgeTill) return { ...brain.dodge, fire: controls.fire, roll: controls.roll };
  brain.dodge = null;
  return controls;
}

// ---- its errands ----
/** `to` is where its errand is, though it may steer a little ahead of it. */
type Errand = { to: Place; controls: physics.Control };
/** Everything a robot goes by. */
type Pilot = { me: Plane; sky: Look; brain: Brain; skill: Skill };

/** Cuts across their line near its front, where most of it falls. */
function chase({ me: { b: body }, sky, brain, skill }: Pilot, prey: Plane): Errand {
  const i = 3 * Math.min(prey.b.n, 1 + Math.floor(prey.b.n * 0.35));
  const piece = { x: prey.hang[i], y: prey.hang[i + 1], z: prey.hang[i + 2] };
  const far = dist(body, prey.b);
  const t = clamp(far / (body.v + 20), 0, 1.6);
  const to = {
    x: piece.x + -Math.sin(prey.b.yaw) * prey.b.v * t,
    y: piece.y + Math.sin(prey.b.pitch) * prey.b.v * t,
    z: piece.z + -Math.cos(prey.b.yaw) * prey.b.v * t,
  };
  const controls = steer(body, to, brain, sky.time, skill);
  const off = Math.abs(round(body, piece));
  if (far < 75 && off < 0.2 && sky.time > brain.fireAt) {
    controls.fire = true;
    brain.fireAt = sky.time + skill.pin + Math.random() * skill.pin;
  }
  controls.boost = far > 35 && off < 0.5 && body.fuel > 1 - skill.boost;
  return { to, controls };
}
/** Makes for where something falling will be. */
function catchPiece({ me: { b: body }, sky, brain, skill }: Pilot): Errand {
  const piece = sky.loose.find(l => l.id === brain.target);
  if (!piece) {
    brain.until = 0;
    return { to: sky.spot, controls: steer(body, sky.spot, brain, sky.time, skill) };
  }
  const y = piece.y - rules.FALL * clamp(dist(body, piece) / body.v, 0, 3) * 0.6;
  return { to: piece, controls: steer(body, { x: piece.x, y, z: piece.z }, brain, sky.time, skill) };
}
function bank({ me: { b: body }, sky, brain, skill }: Pilot): Errand {
  const to = bankAt(body, sky, skill.sharp);
  const controls = steer(body, to, brain, sky.time, skill, 8);
  const far = dist(body, to);
  controls.boost = body.n >= 4 && far > 60 && Math.abs(controls.x) < 0.4 && body.fuel > 1 - skill.boost;
  if (far < 60) {
    brain.want = Math.max(3, skill.want + brain.greed + Math.floor(Math.random() * skill.more));
    if (body.n >= 10 && !brain.joy) brain.joy = sky.time + 1.6;
  }
  return { to, controls };
}
function pickOffLine({ me: { b: body }, sky, brain, skill }: Pilot): Errand {
  const peg = sky.pegs[brain.target]?.peg ?? sky.spot;
  const along = brain.target % land.PEGS;
  const line = brain.target - along;
  const end = sky.pegs[along < land.PEGS / 2 || !skill.sharp ? line + land.PEGS - 1 : line]?.peg;
  // Runs down the line when it is lined up with it.
  const aim =
    end && dist(body, peg) < 14
      ? { x: peg.x + (end.x - peg.x) * 0.3, y: peg.y, z: peg.z + (end.z - peg.z) * 0.3 }
      : peg;
  return { to: peg, controls: steer(body, aim, brain, sky.time, skill) };
}
/** Whether what it was after has gone. */
const pointless = ({ me, sky, brain }: Pilot, prey: Plane | undefined) =>
  (brain.goal === 'chase' && !prey) ||
  (brain.goal === 'pick' && !sky.pegs[brain.target]?.up) ||
  (brain.goal === 'bank' && !me.b.n);
/** Rolls out of the way of someone close behind, if it has a line to lose, or for joy. */
function rollIfCalledFor({ me, sky, brain, skill }: Pilot, controls: physics.Control) {
  const { b: body } = me;
  const hunted = () =>
    sky.planes.some(
      p => rules.rivals(me, p) && !p.out && dist(p.b, body) < skill.wary && Math.abs(round(p.b, body)) < 0.3,
    );
  if (skill.wary && body.n > 3 && sky.time > brain.rollAt && hunted()) {
    controls.roll = true;
    brain.rollAt = sky.time + 2.5 / skill.keen + Math.random() * 2;
    controls.boost ||= body.fuel > 0.4;
  }
  // It has just brought a lot in, and is pleased.
  if (brain.joy && sky.time > brain.joy) {
    if (!body.n) controls.roll = true;
    brain.joy = 0;
  }
}
/** What a robot does this tick. Also flies for anyone whose connection is down. */
export function think(id: number, sky: Look, brain: Brain, level: number): physics.Control {
  const me = sky.planes.find(p => p.id === id)!;
  const { b: body } = me;
  const skill = SKILL[brain.level ?? level] ?? SKILL[1];
  const pilot: Pilot = { me, sky, brain, skill };
  const preyOf = () =>
    brain.goal === 'chase' ? sky.planes.find(p => p.id === brain.target && !p.out && p.b.n) : undefined;
  if (sky.time > brain.until || pointless(pilot, preyOf())) choose(me, sky, brain, skill);
  const prey = preyOf();
  const { to, controls } = prey ? chase(pilot, prey) : ERRANDS[brain.goal](pilot);
  if (skill.dash && body.fuel > 0.3 && Math.abs(controls.x) < 0.25 && !prey && dist(body, to) > 70)
    controls.boost = true;
  rollIfCalledFor(pilot, controls);
  return mind(body, controls, brain, sky.time, skill.sees);
}
/** A chase whose prey has just gone goes on along the washing lines until it thinks again. */
const ERRANDS = { chase: pickOffLine, pick: pickOffLine, catch: catchPiece, bank };
