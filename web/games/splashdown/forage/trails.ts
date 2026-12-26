// What comes off someone who has eaten something as they go, and what they leave behind.
import { still } from '../../../kit/canvas/motion.ts';
import type { World } from '../../../engine/world.ts';
import { BOW, HONEY, ICE, SCORCH, SKID, type SortId } from './bits.ts';
import type { Eater } from './eater.ts';
import {
  FROG,
  FROST,
  GLOW,
  HEAD,
  HICCUP,
  HONK,
  HOP,
  HOT,
  ITCH,
  LIGHT,
  LUNGS,
  RAINBOW,
  REEK,
  SLIP,
  STUCK,
  lasting,
  type Effect,
} from './plants.ts';
import { HUM, SEEN, off, type Scene } from './scene.ts';
import * as S from './sounds.ts';
import { HIC, icy } from './step.ts';

/** Metres to a step. */
const STEP = 0.72;
/** Ticks between two honks. */
const HONKS = 230;
/** What flies off someone all at once as each begins, and as it is over. */
const POOFS: Record<Effect, SortId> = {
  [HOT]: 'steam',
  [GLOW]: 'spore',
  [LIGHT]: 'seed',
  [REEK]: 'whiff',
  [STUCK]: 'drip',
  [LUNGS]: 'bubble',
  [HOP]: 'dust',
  [SLIP]: 'slime',
  [FROST]: 'frost',
  [FROG]: 'slime',
  [HONK]: 'feather',
  [ITCH]: 'spot',
  [HEAD]: 'spot',
  [HICCUP]: 'bubble',
  [RAINBOW]: 'dot',
};

export class Trails {
  readonly scene: Scene;
  dt = 0;
  tick = 0;
  world: World | null = null;
  /** How fast whoever it is goes over the ground, in metres a second, and which way, as a yaw and its cosine and sine. */
  pace = 0;
  yaw = 0;
  cos = 1;
  sin = 0;
  /** Whether it is you, looking out of your own eyes. */
  mine = false;
  /** Whether they have just put a foot down, and where that is. */
  stepped = false;
  footX = 0;
  footZ = 0;
  constructor(scene: Scene) {
    this.scene = scene;
  }
  /** Goes on by a frame of `dt` seconds. */
  go(q: Eater, dt: number, tick: number, world: World | null) {
    this.dt = dt;
    this.tick = tick;
    this.world = world;
    this.pace = Math.sqrt(q.vx * q.vx + q.vz * q.vz);
    this.mine = q.id === this.scene.stage.myId && this.scene.inside();
    this.yaw = Math.atan2(-q.vx, -q.vz);
    this.cos = Math.cos(this.yaw);
    this.sin = Math.sin(this.yaw);
    q.gone += this.pace * dt;
    q.due -= dt * (still() ? 0.25 : 1);
    q.again -= dt;
    this.stepped = q.ground && q.gone > STEP;
    if (this.stepped) {
      q.gone = 0;
      q.foot = q.foot === 1 ? -1 : 1;
    }
    this.footX = q.x + this.cos * 0.15 * q.foot;
    this.footZ = q.z - this.sin * 0.15 * q.foot;
    TRAILS[q.k]?.(q, this);
  }
  /** Whether it is time for the next of what comes off them, about every `each` seconds. */
  due(q: Eater, each: number) {
    if (q.due > 0) return false;
    q.due = each * (0.7 + 0.6 * Math.random());
    return true;
  }
  /** A little of whatever it is flies off them all at once. */
  poof(q: Eater, n: number) {
    if (!q.placed || this.scene.far(q.x, q.y, q.z) > SEEN) return;
    for (let i = 0; i < n; i++) {
      const a = i * 2.4;
      const d = 0.3 + 0.12 * (i % 3);
      this.scene.bits.add(
        POOFS[q.k],
        q.x + Math.cos(a) * d,
        q.y + 0.6 + (i % 5) * 0.28,
        q.z + Math.sin(a) * d,
        Math.cos(a) * 1.3,
        0.8 + (i % 3) * 0.4,
        Math.sin(a) * 1.3,
      );
    }
  }
  honk(q: Eater) {
    const { scene } = this;
    scene.heard(q, S.honk, 0.9);
    q.jolt = 1;
    if (scene.far(q.x, q.y, q.z) >= SEEN) return;
    for (let i = 0; i < 2; i++)
      scene.bits.add('feather', q.x + off(0.3), q.y + 1.1, q.z + off(0.3), off(1.2), 1.2, off(1.2));
  }
  /** Off the ground they go. */
  leapt(q: Eater) {
    const { scene } = this;
    if (q.k === HOP) {
      scene.heard(q, S.boing, 0.55);
      for (let i = 0; i < 4; i++)
        scene.bits.add('dust', q.x + off(0.2), q.y + 0.05, q.z + off(0.2), off(1.6), 0.4, off(1.6));
    } else if (q.k === FROG && q.vx * q.vx + q.vz * q.vz > 9) scene.heard(q, S.ribbit, 0.8);
    else if (q.k === HONK) this.honk(q);
  }
  /** How high the water where they are is iced or could be, looking down from `from`, or null where there is none. */
  iceAt(q: Eater, w: World, from: number) {
    return icy(w, { x: q.x, z: q.z, tide: this.scene.stage.me()?.tide }, from);
  }
}

const TRAILS: Partial<Record<Effect, (q: Eater, on: Trails) => void>> = {
  [HOT](q, on) {
    const { bits } = on.scene;
    if (on.stepped) {
      bits.mark(SCORCH, on.footX, q.y, on.footZ, on.yaw);
      on.scene.heard(q, S.sizzle, 0.4);
    }
    if (!on.due(q, 0.05)) return;
    bits.add('flame', q.x + off(0.2), q.y + 0.1, q.z + off(0.2), off(0.4), 0.4, off(0.4));
    if (Math.random() < 0.3 && !on.mine)
      bits.add('steam', q.x + off(0.25), q.y + 1.8, q.z + off(0.25), off(0.4), 0.6, off(0.4));
  },
  [GLOW](q, on) {
    if (!on.due(q, 0.13)) return;

    on.scene.bits.add(
      'spore',
      q.x + off(0.5),
      q.y + 0.3 + Math.random() * 1.5,
      q.z + off(0.5),
      off(0.25),
      0.1,
      off(0.25),
    );
  },
  [LIGHT](q, on) {
    const { mine } = on;
    if (!on.due(q, mine ? 0.35 : 0.5)) return;
    const { bits, wind } = on.scene;
    const a = Math.random() * 6.28;
    const d = mine ? 1.6 + Math.random() * 2 : 0.6;
    bits.add(
      'seed',
      q.x + Math.cos(a) * d - wind[0] * 0.5,
      q.y + 1.4 + Math.random() * 1.2,
      q.z + Math.sin(a) * d - wind[1] * 0.5,
      q.vx * 0.5 + wind[0],
      0.2,
      q.vz * 0.5 + wind[1],
      mine ? 0.7 : 1,
    );
  },
  [REEK](q, on) {
    if (!on.due(q, 0.12)) return;
    on.scene.bits.add(
      'whiff',
      q.x + off(0.35),
      q.y + 0.5 + Math.random() * 1.2,
      q.z + off(0.35),
      off(0.3),
      0.3,
      off(0.3),
      on.mine ? 0.6 : 1,
    );
  },
  [STUCK](q, on) {
    const { scene } = on;
    const { bits } = scene;
    if (on.stepped) {
      bits.mark(HONEY, on.footX, q.y, on.footZ, on.yaw);
      scene.heard(q, S.squelch, 0.35);
      for (let i = 0; i < 2; i++) bits.add('drip', on.footX, q.y + 0.1, on.footZ, off(0.7), 1.6, off(0.7));
    }
    if (on.due(q, 0.4)) bits.add('drip', q.x + off(0.3), q.y + 0.9, q.z + off(0.3));
    if ((q.hum -= on.dt) <= 0) {
      q.hum = HUM / 2;
      scene.heard(q, S.bees, 0.55);
    }
  },
  /** Many more bubbles under water. */
  [LUNGS](q, on) {
    const { world: w } = on;
    const under = q.y < -0.5 || (w && (on.iceAt(q, w, 1e3) ?? -Infinity) > q.y + 1.2);
    if (on.due(q, under ? 0.12 : 1.1) && !on.mine)
      on.scene.bits.add('bubble', q.x + off(0.15), q.y + 1.5, q.z + off(0.15), off(0.4), 0.4, off(0.4));
  },
  [SLIP](q, on) {
    const { scene, pace } = on;
    if ((q.ground && q.gone > 0.5) || on.stepped) {
      q.gone = 0;
      scene.bits.mark(SKID, q.x, q.y, q.z, on.yaw);
    }
    if (pace > 3 && on.due(q, 0.07))
      scene.bits.add(
        'slime',
        q.x + off(0.2),
        q.y + 0.08,
        q.z + off(0.2),
        -q.vx * 0.15 + off(0.8),
        1.4,
        -q.vz * 0.15 + off(0.8),
      );
    if (pace > 7.4 && q.again < 0) {
      q.again = 5;
      scene.heard(q, S.whoops, 0.6);
    }
  },
  [FROST](q, on) {
    freeze(q, on);
    if (on.due(q, 0.12))
      on.scene.bits.add(
        'frost',
        q.x + off(0.4),
        q.y + 0.4 + Math.random() * 1.4,
        q.z + off(0.4),
        off(0.3),
        0,
        off(0.3),
      );
  },
  [ITCH](q, on) {
    if (q.again >= 0) return;
    q.again = on.pace < 1 ? 0.7 : 2.2;
    on.scene.heard(q, S.scratch, 0.5);
    for (let i = 0; i < 4; i++)
      on.scene.bits.add('spot', q.x + off(0.35), q.y + 0.9 + off(0.6), q.z + off(0.35), off(1), 0.6, off(1));
  },
  [HONK](q, on) {
    const n = Math.floor((on.tick + q.id * 71) / HONKS);
    if (n === q.hics) return;
    if (q.hics >= 0) on.honk(q);
    q.hics = n;
  },
  [HICCUP](q, on) {
    const t = lasting(HICCUP) - (on.tick - q.ate);
    const n = Math.floor((t + (HIC >> 1)) / HIC);
    if (n === q.hics) return;
    if (q.hics >= 0) hiccup(q, on);
    q.hics = n;
  },
  [RAINBOW](q, on) {
    if (q.gone <= 0.48 && (q.ground || on.pace <= 2 || !on.due(q, 0.07))) return;
    q.gone = 0;
    on.scene.bits.mark(BOW, q.x - on.sin * -0.35, q.y - 0.05, q.z - on.cos * -0.35, on.yaw);
    q.hics++;
    if (q.hics % 3 === 0) on.scene.heard(q, S.dab(q.hics / 3), 0.5);
  },
};

/** The water they walk over turns to ice in front of them. */
function freeze(q: Eater, on: Trails) {
  const { scene, cos, sin } = on;
  const y = on.world ? on.iceAt(q, on.world, q.y + 0.4) : null;
  if (!q.ground || y === null || Math.abs(y - q.y) >= 0.16) return;
  const further = q.gone > 0.42;
  if (!further && q.again >= 0) return;
  for (const side of [0, 1, -1])
    scene.bits.mark(
      ICE,
      q.x + q.vx * 0.13 + cos * side * 0.62 + off(0.12),
      y + 0.004 * side,
      q.z + q.vz * 0.13 - sin * side * 0.62 + off(0.12),
      on.yaw + off(0.5),
    );
  if (further) scene.heard(q, S.freeze, 0.3);
  q.gone = 0;
  q.again = 1.3;
}
function hiccup(q: Eater, { scene, yaw }: Trails) {
  scene.heard(q, S.hiccup, 1);
  q.jolt = 1;
  const a = q.id === scene.stage.myId ? scene.stage.yaw() : yaw;
  for (let i = 0; i < 5; i++)
    scene.bits.add(
      'bubble',
      q.x - Math.sin(a) * 0.7,
      q.y + 1.5,
      q.z - Math.cos(a) * 0.7,
      off(0.9) - Math.sin(a),
      0.6,
      off(0.9) - Math.cos(a),
    );
}
