// How the animals people ride go on from tick to tick: under whoever is on them, or as they have a mind to, off from
// whatever the weather brings, and home again.
import type { World } from '../../../engine/world.ts';
import type { Player } from '../fight/players.ts';
import type { Drive } from '../fleet/drive.ts';
import { waterAt } from '../fleet/solid.ts';
import { jumper, type Host } from '../parts.ts';
import { struck } from '../railway/shunt.ts';
import type { Tide } from '../sea/surface.ts';
import { dreadOf } from '../tempest/great.ts';
import { onto } from '../tempest/slide.ts';
import { stirred } from '../wave/tide.ts';
import { listed } from './ground.ts';
import { LIVES } from './kinds.ts';
import { mind } from './minds.ts';
import { AFLOAT, ALOFT, BALKS, GRAZES, moveOn, standing, type Steed } from './move.ts';
import type { Saddle } from './saddle.ts';
import type { Mount, Stable } from './stable.ts';
import type { Temper } from './temper.ts';

/** How far off whatever one left to itself may run into is looked for, in metres. */
const ABOUT = 9;
/** Ticks at rest before one is left alone. */
const SETTLE = 30;
/** Whether it is as good as still, and can be left alone until something moves it. */
const rests = (was: Steed, q: Steed) =>
  Math.hypot(q.vx, q.vz) < 0.03 &&
  Math.abs(q.y - was.y) < 0.0005 &&
  Math.abs(q.turn) < 0.01 &&
  Math.abs(q.pitch - was.pitch) < 0.0005 &&
  !q.wild &&
  !(q.on & (ALOFT | AFLOAT));

export class Ways {
  private readonly host: Host;
  private readonly w: World;
  private readonly stable: Stable;
  private readonly temper: Temper;
  private readonly saddle: Saddle;

  constructor(host: Host, stable: Stable, temper: Temper, saddle: Saddle) {
    this.host = host;
    this.w = host.world;
    this.stable = stable;
    this.temper = temper;
    this.saddle = saddle;
  }

  /**
   * Whoever has just taken over from a robot is put right here, and whoever has stepped across into something else is
   * let go.
   */
  claim(p: Player) {
    const b = jumper(p);
    if (!b.mount) return;
    const m = this.stable.all[b.mount.id];
    if (m.rider !== p.id) {
      if (p.alive && !this.host.find(m.rider)) m.rider = p.id;
      else delete b.mount;
    }
    if (b.mount && (b.drive || b.seat || b.rail || b.air || b.aboard)) {
      m.at = b.mount;
      delete b.mount;
      if (m.rider === p.id) this.saddle.loose(m);
    }
  }

  /** Off, away from a twister or an avalanche, and up onto whatever snow has set where it stands. */
  private heedWeather(m: Mount) {
    const { x, y, z, id, kind } = m.at;
    if (kind === 'dolphin') return;
    const dread = dreadOf(this.w);
    if (dread && (this.host.ticks + id) % 20 === 0 && Math.hypot(x - dread.x, z - dread.z) < dread.r)
      this.temper.scare(m, dread.x, dread.z);
    const up = { x, y, z };
    onto(this.w, up);
    // Snow that still comes may go from under it as well.
    if (up.y > y) this.stable.put(m, { ...m.at, y: up.y });
    else if (dread?.until) this.stable.wake(m);
  }

  /** A tick of its own, as it has a mind to. */
  private roams(m: Mount, tide: Tide | undefined, craft: () => readonly Drive[]) {
    this.heedWeather(m);
    // The train puts one that is in its way out of it, and it goes on by itself from there.
    const hit = struck(this.w, m.at, this.host.ticks, 0);
    if (hit) {
      this.stable.put(m, hit);
      this.temper.scare(m, hit.x - hit.vx, hit.z - hit.vz, 0.6);
    }
    const was = m.at;
    const { x, y, z } = was;
    const k = mind(this.host, this.stable, m);
    const moves = !!k.fwd || !!k.b || was.wild > 0;
    if (moves || (tide && stirred(this.w, tide, x, z)) || was !== m.at) this.stable.wake(m);
    if (m.awake) {
      const next = moveOn(
        this.w,
        m.at,
        k,
        tide,
        this.stable.near(x, y, z, ABOUT, m),
        listed(craft(), x, y, z, ABOUT),
        false,
      );
      if (moves) next.on &= ~GRAZES;
      m.at = next;
      if (moves || !rests(was, next)) m.still = 0;
      else if (++m.still > SETTLE) {
        m.awake = false;
        m.at = { ...next, vx: 0, vy: 0, vz: 0, turn: 0 };
        m.trail.length = 0;
      }
    }
    if (m.at.kind === 'dolphin') this.comeHome(m, tide !== undefined);
  }

  /** A dolphin the great wave has left on dry land finds its own way back, once nobody is looking for it there. */
  private comeHome(m: Mount, wave: boolean) {
    const q = m.at;
    if (wave || q.on & (AFLOAT | ALOFT) || waterAt(this.w, q.x, q.z)) {
      m.balks = 0;
      return;
    }
    if (this.host.ticks % 60 || this.host.players.some(p => p.alive && Math.hypot(p.body.x - q.x, p.body.z - q.z) < 40))
      return;
    const homes = LIVES.dolphin.homes.map(home => ({ home, at: this.stable.spot('dolphin', home) }));
    const to = homes.find(({ at }) => at);
    if (!to?.at) return;
    const { x, z } = to.at;
    m.home = to.home;
    this.stable.put(m, standing(q.id, q.kind, x, (waterAt(this.w, x, z)?.y ?? 0) - 1.5, z, q.yaw));
  }

  goOn(m: Mount, tide: Tide | undefined, craft: () => readonly Drive[]) {
    // Gone, or flung off.
    const rider = this.stable.riderOf(m);
    if (m.rider && !(rider?.alive && jumper(rider).mount)) {
      this.saddle.loose(m);
      if (rider?.alive) this.temper.scare(m, rider.body.x, rider.body.z);
    }
    if (m.rider) {
      m.at = jumper(rider!).mount!;
      this.stable.wake(m);
    } else {
      this.roams(m, tide, craft);
    }
    if (this.host.ticks < m.balks) {
      if (!(m.at.on & BALKS)) m.at = { ...m.at, on: m.at.on | BALKS };
    } else if (m.at.on & BALKS && !m.awake) m.at = { ...m.at, on: m.at.on & ~BALKS };
  }
}
