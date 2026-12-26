// What the browser draws and says of the jetpack and the hook: flames, smoke, the rope, how people are held by them,
// and what they wear.
import { BACK } from '../screen/models.ts';
import { ALIVE } from '../fight/messages.ts';
import { still } from '../../../kit/canvas/motion.ts';
import { clamp, lerp } from '../../../kit/math.ts';
import type { Light } from '../../../kit/three/boxes.ts';
import type { Rig } from '../../../kit/three/rig.ts';
import type { Jumper } from '../jumper.ts';
import { bubbler } from '../sea/bubbles.ts';
import { seaAt } from '../sea/surface.ts';
import type { Show, Shown, Spot, Stage } from '../parts.ts';
import type { View } from '../protocol.ts';
import { flames, wornHook, wornJets, wornKey } from './models.ts';
import { Puffs } from './puffs.ts';
import { drawRope } from './rope.ts';
import { PIECE, WIND, boil, caught, ignite, loosed, roar, splutter, thrown, wind } from './sounds.ts';
import { FUEL, pulled, type Line } from './step.ts';
import { HOOK_ON, JETS_ON, KEY_ON, LINE, held } from './tools.ts';
import { TANK_ON } from '../sea/swim.ts';
import { User } from './user.ts';

const BUBBLES = 160;
/** How far off any of it is drawn, in metres, and how far off only the flames and the rope are. */
const SEEN = 70;
const FAR = 170;
/** Below this share of its fuel a jetpack is low. */
const LOW = 0.2;
/** Flames light themselves. */
const FIRE = [1.5, 1.35, 1.1, 1] as const;
const off = (n: number) => (Math.random() - 0.5) * 2 * n;

type Sound = Parameters<Stage['tell']>[0];
/** One of the players this frame: where they are and look, whether that is you, and which of the two they use. */
type Now = { id: number; p: Spot; yaw: number; m: Jumper | null; jet: boolean; line: boolean };

class Gadgets implements Shown {
  private readonly stage: Stage;
  private readonly bubbles: ReturnType<typeof bubbler>;
  private readonly puffs: Puffs;
  private readonly users = new Map<number, User>();
  /** What each wears, who has a tank on their back, whose jetpack burns, and where in the view's lines each one's is. */
  private readonly kit = new Map<number, number>();
  private readonly tanks = new Set<number>();
  private readonly jetting = new Set<number>();
  private readonly lines = new Map<number, number>();
  private time = 0;
  /** Seconds since the frame before, how many there have been, and how far into its tick this one is. */
  private step = 0;
  private count = 0;
  private within = 0;
  /** Your fuel ran out, and there isn't enough again yet to call it more than low. */
  private spent = false;
  constructor(stage: Stage) {
    this.stage = stage;
    this.bubbles = bubbler(stage, BUBBLES);
    this.puffs = new Puffs(stage.field);
  }
  view(v: View) {
    const { kit, tanks, jetting, lines } = this;
    kit.clear();
    tanks.clear();
    jetting.clear();
    lines.clear();
    for (let i = 0; i < v.kit.length; i += 2) kit.set(v.kit[i], v.kit[i + 1]);
    for (let i = 0; i < v.divers.length; i += 2) {
      if (v.divers[i + 1] & TANK_ON) tanks.add(v.divers[i]);
    }
    for (const id of v.jetting) jetting.add(id);
    for (let i = 0; i < v.lines.length; i += LINE) lines.set(v.lines[i], i);
  }
  frame(dt: number, _tick: number, part: number) {
    this.time += dt;
    this.step = dt;
    this.count++;
    this.within = part;
  }

  // ---- What they wear, and how they are held
  hang(id: number) {
    const q = this.users.get(id);
    return q && q.seen >= this.count - 1 && (q.jet || (q.line && q.on)) ? q.hang : null;
  }
  back(id: number) {
    return !!((this.kit.get(id) ?? 0) & JETS_ON);
  }
  wear(id: number, r: Rig) {
    const g = this.kit.get(id) ?? 0;
    const q = this.users.get(id);
    if (g & JETS_ON) {
      r.m.set(BACK);
      wornJets(r, this.tanks.has(id));
    }
    if (g & HOOK_ON) {
      r.m.set(BACK);
      wornHook(r, !!q?.line);
    }
    if (g & KEY_ON) {
      r.m.set(BACK);
      wornKey(r, still() ? 0 : this.time + id);
    }
    q?.drawnAt(BACK, this.count);
  }

  // ---- What they do with them
  draw(_now: number, light: Light, at: (id: number) => Spot | undefined) {
    const { stage, step } = this;
    const { field } = stage;
    const v = stage.view();
    if (!v) return;
    const me = stage.me();
    for (const o of v.players) {
      const now = this.using(o, v, me, at);
      if (now) this.user(now, v, light);
      else this.users.delete(o.id);
    }
    field.things.light = light;
    this.puffs.draw(step);
    this.bubbles.draw(step);
    if (me) this.spent = me.fuel === 0 || (this.spent && (me.fuel ?? FUEL) < FUEL * LOW);
  }
  /** Whether they use either now, or did until a moment ago, as what is left of that is still to be drawn. */
  private using(
    o: View['players'][number],
    v: View,
    me: Jumper | null,
    at: (id: number) => Spot | undefined,
  ): Now | null {
    const { id } = o;
    const p = o.f & ALIVE && v.phase !== 'over' ? at(id) : undefined;
    if (!p) return null;
    const m = id === this.stage.myId ? me : null;
    const away = !!m && !!(m.drive || m.seat || held(m));
    const jet = !away && (m ? !!m.jet : this.jetting.has(id));
    const line = !away && (m ? !!m.line : this.lines.has(id));
    if (!jet && !line && !this.users.has(id)) return null;
    return { id, p, yaw: m ? this.stage.field.cam.rotation.y : (o.p?.[3] ?? 0), m, jet, line };
  }
  private user(now: Now, v: View, light: Light) {
    const { step, count, users } = this;
    const { cam, things } = this.stage.field;
    const { id, p, yaw, m, jet } = now;
    let q = users.get(id);
    if (!q) users.set(id, (q = new User(p, yaw, count)));
    if (jet || now.line) q.seen = count;
    q.goes(p, yaw, !!m, step);
    if (q.drawn < count) {
      if (m) q.handOfYours(cam);
      else q.handUnseen(p);
    }
    this.jets(q, now);
    this.reaches(id, q, v);
    q.leans(step);
    const d = Math.hypot(p.x - cam.position.x, p.y - cam.position.y, p.z - cam.position.z);
    const r = things.rig;
    if (q.k > 0.03 && q.drawn === count && d < FAR) {
      things.light = FIRE;
      r.reset();
      r.m.set(q.back);
      flames(r, this.tanks.has(id), q.k, still() ? 0 : this.time + id);
    }
    things.light = light;
    if (q.line && d < FAR) drawRope(r, q, id === this.stage.myId && q.drawn < count, this.time);
    if (q.seen < count && q.k < 0.02) users.delete(id);
  }
  /** A sound of theirs, which is in your own ears if they are you. It `goes` with them if it lasts. */
  private heard(id: number, s: Sound, q: User, loud: number, goes = false) {
    const { stage } = this;
    if (id === stage.myId) stage.tell(s, 0, loud * 0.6);
    else stage.sound(s, q.x, q.y + 1, q.z, loud, goes ? { follow: () => q } : undefined);
  }

  // ---- The jetpack
  private jets(q: User, { id, p, m, jet }: Now) {
    const { step } = this;
    if (jet && !q.jet) {
      this.heard(id, ignite, q, 1);
      q.hum = 0;
    } else if (!jet && q.jet && m?.fuel === 0) this.stage.tell(splutter, 0, 0.6);
    q.jet = jet;
    q.k += ((jet ? 1 : 0) - q.k) * (1 - Math.exp(-step * (jet ? 22 : 14)));
    if (jet) this.burns(id, q, p, m ? (m.fuel ?? FUEL) / FUEL : 0.6);
  }
  /** The noise and the smoke of it, with `left` of its fuel, 0 to 1. */
  private burns(id: number, q: User, p: Spot, left: number) {
    const { step } = this;
    const top = this.topOver(p.x, p.y + 0.6, p.z);
    const wet = top !== null;
    const c = this.stage.field.cam.position;
    const d = Math.hypot(p.x - c.x, p.y - c.y, p.z - c.z);
    q.hum -= step;
    if (q.hum <= 0) {
      q.hum = PIECE / 2;
      this.heard(id, wet ? boil : roar(left), q, wet ? 0.7 : 1.1, true);
    }
    q.smoke -= step * (still() ? 0.25 : 1);
    if (q.smoke > 0 || d > SEEN) return;
    q.smoke = 0.028;
    this.blows(q, p, -0.2, top);
    this.blows(q, p, 0.2, top);
  }
  /** One puff from under the nozzle `a` metres to a side of their back, or thereabouts while they aren't drawn. */
  private blows(q: User, p: Spot, a: number, top: number | null) {
    const m = q.back;
    const seen = q.drawn === this.count;
    const x = seen ? m[9] + m[0] * a - m[3] * 0.75 + m[6] * 0.13 : p.x + off(0.2);
    const y = seen ? m[10] + m[1] * a - m[4] * 0.75 + m[7] * 0.13 : p.y + 0.1;
    const z = seen ? m[11] + m[2] * a - m[5] * 0.75 + m[8] * 0.13 : p.z + off(0.2);
    if (top === null) {
      this.puffs.add(x, y, z, q.vx * 0.35 + off(0.7), q.vy * 0.3 - 3.2 + off(0.6), q.vz * 0.35 + off(0.7));
      return;
    }
    const vx = q.vx * 0.3 + off(0.9);
    const vz = q.vz * 0.3 + off(0.9);
    this.bubbles.add(x, y, z, vx, -1.5, vz, 0.07 + Math.random() * 0.16, top);
  }
  /** How high the water goes over a place, or null if it isn't under any. */
  private topOver(x: number, y: number, z: number) {
    const w = this.stage.world();
    const s = w?.deeps ? seaAt(w, x, z, this.stage.me()?.tide) : null;
    return s && y < s.y ? s.y : null;
  }

  // ---- The hook
  /** The rope's end, and what is heard of it. */
  private reaches(id: number, q: User, v: View) {
    const { stage, step } = this;
    const m = id === stage.myId ? stage.me() : null;
    const i = this.lines.get(id) ?? -1;
    if (m ? !m.line : i < 0) {
      if (!q.line) return;
      q.line = q.on = false;
      this.heard(id, loosed, q, 0.5);
      return;
    }
    const had = q.on;
    const on = m?.line ? this.ownEnd(q, m, m.line) : toldEnd(q, v.lines, i, step);
    if (!q.line) {
      q.out = 0;
      this.heard(id, thrown, q, 0.7);
    }
    q.line = true;
    q.out += step;
    if (on && !had) this.catches(id, q);
    q.on = on;
    if (on && (q.reel -= step) <= 0) {
      q.reel = WIND * 0.85;
      this.heard(id, wind, q, 0.4, true);
    }
  }
  private catches(id: number, q: User) {
    const { stage } = this;
    const { ex: x, ey: y, ez: z } = q;
    if (id === stage.myId) stage.tell(caught, 0, clamp(1.1 - Math.hypot(x - q.x, z - q.z) / 60, 0.45, 1));
    else stage.sound(caught, x, y, z, 1);
    const d = Math.hypot(q.x - x, q.y + 1 - y, q.z - z) || 1;
    stage.burst([x, y, z], [(q.x - x) / d, 0.6, (q.z - z) / d], '#ffe9a8', 7, 0.5, false);
    q.reel = 0;
  }
  /** Where your own hook has got to, out or back again, and whether it has caught. */
  private ownEnd(q: User, m: Jumper, l: Line) {
    const t = l.t - 1 + this.within;
    const back = l.on || l.t <= l.n ? 1 : clamp(1 - (t - l.n) / 15, 0, 1);
    const k = clamp(t / l.n, 0, 1) * back;
    q.ex = lerp(q.hand.x, l.x, k);
    q.ey = lerp(q.hand.y, l.y, k);
    q.ez = lerp(q.hand.z, l.z, k);
    return pulled(m);
  }

  // ---- What the screen says of yours
  worn() {
    const m = this.stage.me();
    return [m?.jets && 'Jetpack', m?.hook && 'Grappling hook'].filter(s => typeof s === 'string');
  }
  meters() {
    const m = this.stage.me();
    if (!m?.jets || m.fuel === undefined) return [];
    const n = Math.round((m.fuel / FUEL) * 50) / 50;
    return [{ label: 'Fuel', n, c: '#ffb52e', low: this.spent || m.fuel < FUEL * LOW }];
  }
  gadget() {
    const m = this.stage.me();
    return m?.hook && !m.drive && !m.seat && !held(m) ? 'Hook' : null;
  }
}
/** Someone else's, eased to where the server last had it, and whether it has caught. */
function toldEnd(q: User, lines: readonly number[], i: number, dt: number) {
  const on = lines[i + 4] === 1;
  const k = !q.line || (on && !q.on) ? 1 : 1 - Math.exp(-dt * 26);
  q.ex = lerp(q.ex, lines[i + 1], k);
  q.ey = lerp(q.ey, lines[i + 2], k);
  q.ez = lerp(q.ez, lines[i + 3], k);
  return on;
}
export const showGadgets: Show = stage => new Gadgets(stage);
