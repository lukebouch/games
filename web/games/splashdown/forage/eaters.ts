// Everyone who has eaten something, as a browser draws them: when it starts to work and is over, what it does to them
// and what they wear of it.
import type { World } from '../../../engine/world.ts';
import { ease } from '../../../kit/canvas/smooth.ts';
import type { Light } from '../../../kit/three/boxes.ts';
import { TICK } from '../../../shared/protocol.ts';
import { ALIVE, GROUNDED } from '../fight/messages.ts';
import type { Later } from '../later.ts';
import type { Shown } from '../parts.ts';
import type { View } from '../protocol.ts';
import type { Outfit } from '../screen/models.ts';
import { BITES } from './crop.ts';
import { Eater } from './eater.ts';
import {
  ATE,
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
  plantOf,
  type Effect,
  type Id,
} from './plants.ts';
import { SEEN, type Scene } from './scene.ts';
import * as S from './sounds.ts';
import { Trails } from './trails.ts';
import { altered, bee } from './worn.ts';

/** Seconds after a bite that it starts to work, and how many before its end that there is word of it. */
const BITE = 0.5;
export const WARN = 2.5;
/** How each sounds as it starts to work, and as it is over. */
const STARTS: Record<Effect, S.Heard> = {
  [HOT]: S.kettle,
  [GLOW]: S.glimmer,
  [LIGHT]: S.lift,
  [REEK]: S.pong,
  [STUCK]: S.squelch,
  [LUNGS]: S.gulp,
  [HOP]: S.boing,
  [SLIP]: S.whoops,
  [FROST]: S.freeze,
  [FROG]: S.ribbit,
  [HONK]: S.honk,
  [ITCH]: S.scratch,
  [HEAD]: S.swelling,
  [HICCUP]: S.hiccup,
  [RAINBOW]: S.lift,
};
const ENDS: Partial<Record<Effect, S.Heard>> = {
  [HOT]: S.quench,
  [HEAD]: S.raspberry,
  [LUNGS]: S.raspberry,
  [FROST]: S.crack,
};
/**
 * What someone who glows is lit by, the light of lamps in red, green and blue and that of the day, and how far it goes
 * towards that.
 */
const GLOWS: [number, number, number, number] = [0, 0, 0, 0];
const GREENISH = [0.42, 0.95, 0.8, 0.45] as const;
const LIT: Light = [0.8, 0.8, 0.8, 0];

type At = Parameters<NonNullable<Shown['draw']>>[2];
/** What there is to draw this frame: its seconds, the tick, and where everyone is. */
type Now = { v: View; dt: number; tick: number; at: At; world: World | null };

export class Eaters {
  private readonly scene: Scene;
  private readonly later: Later;
  private readonly trails: Trails;
  private readonly people = new Map<number, Eater>();
  private told: number[] | null = null;
  private day: Light = LIT;
  constructor(scene: Scene, later: Later) {
    this.scene = scene;
    this.later = later;
    this.trails = new Trails(scene);
  }
  find(id: number) {
    return this.people.get(id);
  }
  private readonly shine = (on: boolean) => {
    this.scene.stage.field.things.light = on ? LIT : this.day;
  };

  /** `fresh` for the first view of all, when whatever it tells of has long begun. */
  view(v: View, fresh: boolean) {
    const { ate } = v;
    if (this.told === ate) return;
    this.told = ate;
    const seen = new Set<number>();
    for (let i = 0; i < ate.length; i += ATE) {
      const id = ate[i];
      seen.add(id);
      if (this.people.get(id)?.ate === ate[i + 2]) continue;
      const q = new Eater(
        id,
        ate[i + 1] as Effect,
        ate[i + 2],
        fresh ? this.later.time - 9 : this.later.time + BITE,
        this.shine,
      );
      this.people.set(id, q);
      if (!fresh) this.begin(q, ate[i + 3]);
    }
    for (const [id, q] of this.people) {
      if (seen.has(id)) continue;
      this.over(q, v);
      this.people.delete(id);
    }
  }
  private begin(q: Eater, plant: number) {
    const { scene } = this;
    const [crisp, c] = BITES[plantOf(plant).id as Id];
    // Where they are isn't known until they are next drawn.
    this.later.after(0.02, () => {
      scene.heard(q, S.crunch(crisp), 0.9);
      if (q.placed) scene.stage.burst([q.x, q.y + 1.5, q.z], [0, 0.6, 0], c, 9, 0.5, false);
    });
    this.later.after(BITE, () => {
      if (this.people.get(q.id) !== q) return;
      scene.heard(q, STARTS[q.k], 1);
      this.trails.poof(q, 14);
    });
  }
  private over(q: Eater, v: View) {
    const p = v.players.find(p => p.id === q.id);
    if (!p || !(p.f & ALIVE) || v.phase !== 'play') return;
    this.scene.heard(q, ENDS[q.k] ?? S.settle, 0.7);
    this.trails.poof(q, 8);
  }

  draw(now: Now, light: Light) {
    this.day = light;
    for (const q of this.people.values()) this.one(q, now);
  }
  private one(q: Eater, { v, dt, tick, at, world }: Now) {
    const { scene } = this;
    const { stage } = scene;
    const p = at(q.id);
    const told = v.players.find(p => p.id === q.id);
    const m = q.id === stage.myId ? stage.me() : null;
    const since = this.later.time - q.began;
    const left = (m?.ate ? m.ate.t : lasting(q.k) - (tick - q.ate)) * TICK;
    q.t = stage.now() + q.id * 1.37;
    q.on = since <= 0 ? 0 : Math.max(0, Math.min(1, since / 0.45, left / 0.5));
    q.jolt *= Math.exp(-dt * 4);
    if (!p || !told || !(told.f & ALIVE)) {
      q.placed = false;
      return;
    }
    this.move(q, p, m ? m.ground : !!(told.f & GROUNDED), dt);
    if (left < WARN && !q.warned) {
      q.warned = true;
      if (m) stage.tell(q.k === FROST ? S.crack : S.settle, 0, 0.55);
    }
    if (dt > 0 && since > 0 && scene.far(q.x, q.y, q.z) < SEEN) this.trails.go(q, dt, tick, world);
    if (m && q.k === STUCK && scene.inside()) this.bees(q.t);
  }
  private move(q: Eater, to: { x: number; y: number; z: number }, ground: boolean, dt: number) {
    if (dt > 0) hurry(q, to, dt);
    q.x = to.x;
    q.y = to.y;
    q.z = to.z;
    q.placed = true;
    if (q.ground && !ground && q.vy > -1) this.trails.leapt(q);
    q.ground = ground;
    q.air = !ground;
  }
  /** What goes round their head goes round yours. */
  private bees(t: number) {
    const { things, cam } = this.scene.stage.field;
    for (let i = 0; i < 3; i++) {
      const a = t * (1.3 + i * 0.4) + i * 2.1;
      const d = 0.95 + 0.2 * Math.sin(t + i);
      bee(
        things.rig
          .reset()
          .move(
            cam.position.x + Math.cos(a) * d,
            cam.position.y + 0.16 + 0.24 * Math.sin(t * 2.1 + i * 2),
            cam.position.z + Math.sin(a) * d,
          )
          .ry(-a),
        t + i,
      );
    }
  }

  alter(id: number, o: Outfit | null | undefined): Outfit | null {
    const q = this.people.get(id);
    if (!q || !o || q.on <= 0) return null;
    if (q.from !== o) {
      q.from = o;
      q.wears = altered(o, q);
    }
    const { things } = this.scene.stage.field;
    // They are lit from inside, whatever the light they stand in.
    if (q.k === GLOW) {
      const l = things.light;
      for (let i = 0; i < 4; i++) GLOWS[i] = l[i] + (GREENISH[i] - l[i]) * q.on;
      things.light = GLOWS;
    }
    this.day = things.light;
    return q.wears;
  }
}

/** How fast they go, from how far they have come since the last frame. */
function hurry(q: Eater, p: { x: number; y: number; z: number }, dt: number) {
  const e = q.placed ? ease(16, dt) : 1;
  q.vx += (speed(q, p.x - q.x, dt) - q.vx) * e;
  q.vy += (speed(q, p.y - q.y, dt) - q.vy) * e;
  q.vz += (speed(q, p.z - q.z, dt) - q.vz) * e;
}
const speed = (q: Eater, d: number, dt: number) => (q.placed ? Math.max(-30, Math.min(30, d / dt)) : 0);
