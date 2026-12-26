// What the browser draws and says of swimmers: how they are held, their bubbles and splashes, their breath and what
// they wear for it.
import type { Light } from '../../../kit/three/boxes.ts';
import type { Rig } from '../../../kit/three/rig.ts';
import { clamp } from '../../../kit/math.ts';
import { ALIVE, FIRING, RELOADING, gunOf, type PlayerView } from '../fight/messages.ts';
import type { Show, Shown, Spot, Stage } from '../parts.ts';
import type { View } from '../protocol.ts';
import { gunModel } from '../screen/guns.ts';
import { BACK, FEET } from '../screen/models.ts';
import { Lungs } from './lungs.ts';
import { worn, wornFin } from './models.ts';
import { FIN_ON, TANK_ON } from './swim.ts';
import { Swimmer } from './swimmer.ts';
import { Wake } from './wake.ts';

/** Seconds after getting out for which they drip. */
const WET = 3;

export const showSwimmers: Show = stage => new SwimmersShow(stage);

class SwimmersShow implements Shown {
  private readonly stage: Stage;
  private readonly wake: Wake;
  private readonly lungs: Lungs;
  private readonly swimmers = new Map<number, Swimmer>();
  /** Who has just got out: until when they drip, and seconds until the next one. */
  private readonly dripping = new Map<number, { until: number; due: number }>();
  /** How high everyone is, and how fast they fall, eased, while they are out of the water. */
  private readonly heights = new Map<number, { y: number; vy: number }>();
  private players = new Map<number, PlayerView>();
  /** What each wears to dive with, TANK_ON and FIN_ON added up. */
  private gear = new Map<number, number>();
  /** Seconds that have gone by here, how many of them in this frame, and which frame it is. */
  private time = 0;
  private step = 0;
  private count = 0;

  constructor(stage: Stage) {
    this.stage = stage;
    this.wake = new Wake(stage);
    this.lungs = new Lungs(stage);
  }

  view(v: View) {
    this.players = new Map(v.players.map(p => [p.id, p]));
    this.gear = new Map();
    for (let i = 0; i < v.divers.length; i += 2) this.gear.set(v.divers[i], v.divers[i + 1]);
  }

  frame(dt: number) {
    this.time += dt;
    this.step = dt;
    this.count++;
  }

  private has(id: number, what: typeof TANK_ON | typeof FIN_ON): boolean {
    return !!((this.gear.get(id) ?? 0) & what);
  }
  /** Someone who was swimming when last drawn. */
  private swimmer(id: number): Swimmer | null {
    const q = this.swimmers.get(id);
    return q && q.seen >= this.count - 1 ? q : null;
  }

  hang(id: number) {
    return this.swimmer(id)?.hang ?? null;
  }

  /** The tank, or their gun while both hands swim. */
  back(id: number) {
    return this.has(id, TANK_ON) || !!this.swimmer(id)?.hang.hands;
  }

  wear(id: number, r: Rig) {
    const tanked = this.has(id, TANK_ON);
    if (tanked) {
      r.m.set(BACK);
      worn(r);
    }
    if (this.has(id, FIN_ON)) {
      for (const f of FEET) {
        r.m.set(f);
        wornFin(r);
      }
    }
    // Their gun is slung while both hands swim.
    const pv = this.players.get(id);
    if (!pv || !this.swimmer(id)?.hang.hands) return;
    r.m.set(BACK);
    r.move(0.08, -0.08, tanked ? 0.27 : 0.08)
      .rz(0.6)
      .rx(-Math.PI / 2)
      .scale(0.62);
    gunModel(r, gunOf(pv.f), '#f4ecd6');
  }

  draw(_now: number, _light: Light, at: (id: number) => Spot | undefined) {
    const v = this.stage.view();
    if (!v || !this.stage.world()?.deeps) return;
    for (const { id, f } of v.players) {
      const p = f & ALIVE ? at(id) : undefined;
      const how = p ? this.swims(id, v) : null;
      const fall = this.fallOf(id, p, !!how);
      if (p && how) this.swim(id, p, how === 'under', fall);
      else this.dry(id, p);
    }
    this.wake.draw(this.step);
    this.lungs.step(this.step);
  }
  /** Whether someone swims now, and where: you by your own controls, and others by what the server says. */
  private swims(id: number, v: View): 'under' | 'top' | null {
    const m = id === this.stage.myId ? this.stage.me() : null;
    if (m) {
      if (!m.swim || m.drive || m.seat || m.rail) return null;
      return m.swim.under ? 'under' : 'top';
    }
    for (let i = 0; i < v.swimmers.length; i += 2) {
      if (v.swimmers[i] === id) return v.swimmers[i + 1] ? 'under' : 'top';
    }
    return null;
  }
  /** How fast someone falls, or fell as they went in. */
  private fallOf(id: number, p: Spot | undefined, swims: boolean): number {
    const { step } = this;
    let fall = this.heights.get(id);
    if (!fall) this.heights.set(id, (fall = { y: p?.y ?? 0, vy: 0 }));
    if (p && step > 0) {
      if (!swims) fall.vy += (clamp((p.y - fall.y) / step, -30, 30) - fall.vy) * 0.4;
      fall.y = p.y;
    }
    return fall.vy;
  }
  private swim(id: number, p: Spot, under: boolean, vy: number) {
    const { wake, step } = this;
    let q = this.swimmers.get(id);
    if (!q) {
      this.swimmers.set(id, (q = new Swimmer(p, under, this.count)));
      this.dripping.delete(id);
      wake.enter(id, p, vy);
    } else if (under && !q.under) {
      wake.dive(p);
    } else if (!under && q.under) {
      wake.comeUp(id, p);
    }
    const pv = this.players.get(id);
    const yaw = pv?.p?.[3] ?? 0;
    const armed = !!pv && !!(pv.f & (FIRING | RELOADING));
    q.carry(p, { yaw, under, fins: this.has(id, FIN_ON), armed }, step, this.count);
    wake.leave(id, q, p, yaw, this.has(id, TANK_ON), step);
  }
  /** Someone out of the water, or out of the match if there is no `p`. They drip for a while. */
  private dry(id: number, p: Spot | undefined) {
    const { dripping, time } = this;
    if (p && this.swimmer(id)) dripping.set(id, { until: time + WET, due: 0 });
    this.swimmers.delete(id);
    const d = dripping.get(id);
    if (!d || !p || time > d.until) {
      dripping.delete(id);
      return;
    }
    d.due -= this.step;
    if (d.due < 0) d.due = this.wake.drip(p, (d.until - time) / WET) ?? d.due;
  }

  /** Nothing stops on the water, but paint is seen to go in and come out. */
  blocks(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number) {
    if (!dy) return null;
    const y = this.wake.surfaceAt(ox, oz);
    if (y !== null && (oy - y) * (oy + dy - y) < 0) {
      const f = (y - oy) / dy;
      this.stage.splash(ox + dx * f, y, oz + dz * f, 0.24);
    }
    return null;
  }

  worn() {
    const m = this.stage.me();
    return [m?.scuba && 'Scuba tank', m?.fins && 'Fins'].filter(s => typeof s === 'string');
  }
  meters() {
    return this.lungs.meters();
  }
  warn() {
    return this.lungs.warn();
  }
  ask() {
    return this.lungs.ask();
  }
}
