// The server's side of whichever legend is about this match (legends.ts). It goes about its own business until somebody
// bothers it, then goes for them, always for all to see before it does,
// and once it has had enough it gives up and goes home, leaving something worth a fight. Browsers are told what it is
// doing, as for every animal (way.ts), and work out the rest.
import { clamp } from '../../../kit/math.ts';
import { paintOf, type Player } from '../fight/players.ts';
import type { Host, Spot } from '../parts.ts';
import { splat, splatted } from './coat.ts';
import type { Herds } from './herds.ts';
import { meetsAny } from './meets.ts';
import { Body } from './legend/body.ts';
import { choose, roam, settled, tracks } from './legend/lair.ts';
import { attack } from './legend/moves.ts';
import { dodge, quest, type Way } from './legend/robots.ts';
import { WARY, flit } from './legend/shy.ts';
import { strike } from './legend/strikes.ts';
import { drop, leave, yields } from './legend/yields.ts';
import { CALM, HIDE, LOOK, WARN, ticks, type Act } from './way.ts';

export type Told = {
  /** Which of LEGENDS it is. */
  kind: number;
  /** What it is doing, as way.ts has it, and nothing once it has gone home. */
  act: Act;
  /** The paint on it, as coat.ts packs it. */
  coat: number[];
  /** How near it is to having had enough, out of 100, and whether it is cross. */
  hurt: number;
  cross: 0 | 1;
  /** The way it came, each corner of it: where its footprints are to start with. */
  trail: number[];
  /** Where something is about to come down: x, z and y in tenths of a metre and the tick, for each. */
  marks: number[];
  /** Where what it left lands, in tenths of a metre, and the tick it does. */
  prize: number[];
};
/** It thinks once in this many ticks. */
const THINK = 6;
/** Seconds somebody can stand too near before it minds, and how long it stays cross after the last splat. */
const PATIENCE = 1.3;
const CROSS = 13;
/** Splats kept on it. */
const COAT = 46;

export class Fable extends Body {
  coat: number[] = [];
  readonly trail: number[];
  /** How long somebody has been too near it, in ticks. */
  private crowded = 0;

  /** `only` is for trying one out: the number of it. */
  constructor(host: Host, herds: Herds, only?: number) {
    super(host, herds, choose(host, only));
    this.act = settled(this);
    this.until = ticks(3 + host.rnd() * 5);
    this.place(0);
    this.trail = tracks(this);
  }

  tick() {
    const now = this.host.ticks;
    drop(this, now);
    if (this.gone) return;
    this.place(now);
    strike(this, now);
    if (this.over) {
      leave(this, now);
      if (this.gone) this.coat = [];
    } else if (now % THINK === 0) this.think(now);
  }
  private think(now: number) {
    if (this.k.shy) return flit(this, now, this.nearest(WARY));
    this.crowd();
    if (now > this.cross) this.foe = null;
    else if (this.foe && !this.foe.alive) this.foe = this.nearest(this.k.reach);
    if (now < this.until) return;
    if (this.foe) attack(this, this.foe);
    else this.wander();
  }
  /** Nobody is bothering it. */
  private wander() {
    const { rnd, ticks: now } = this.host;
    if (this.flies) {
      this.until = now + ticks(5);
      return;
    }
    if (rnd() < 0.3) {
      this.set(LOOK, [Math.round(rnd() * 628)], 3 + rnd() * 5);
      return;
    }
    const p = roam(this);
    if (!p || !this.send(CALM, p, 2 + rnd() * 7)) this.until = now + ticks(2);
  }
  private nearest(far: number): Player | null {
    let best: Player | null = null;
    for (const p of this.people) {
      const d = this.off(p);
      if (d < far) {
        far = d;
        best = p;
      }
    }
    return best;
  }
  /** Somebody has stood too near for too long. */
  private crowd() {
    const { near } = this.k;
    const p = near ? this.nearest(near) : null;
    this.crowded = p && Math.abs(p.body.y - this.at.y) < 4 ? this.crowded + THINK : Math.max(0, this.crowded - THINK);
    if (p && this.crowded >= ticks(PATIENCE)) {
      this.crowded = 0;
      this.rouse(p, 7);
    }
  }
  /** Cross with somebody, for at least that many seconds. The first thing it does about it is let them know. */
  private rouse(by: Player, seconds: number) {
    const now = this.host.ticks;
    const was = now < this.cross;
    this.cross = Math.max(this.cross, now + ticks(seconds));
    if (!this.foe || !was || this.host.rnd() < 0.2) this.foe = by;
    if (was) return;
    if (this.flies || this.k.shy) this.until = now;
    else this.face(WARN, by.body, 1.2);
  }

  // ---- Paint
  private get safe(): boolean {
    return this.gone || this.act[0] === HIDE;
  }
  /** How far along a ball's way this tick it is, or null. */
  blocks(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number): number | null {
    return this.safe ? null : meetsAny(this.at, this.k, ox, oy, oz, dx, dy, dz);
  }
  hit(by: Player, at: readonly [number, number, number]) {
    this.stain(by, ...at);
    this.bother(by, 1);
  }
  boom(by: Player, [x, y, z]: readonly [number, number, number], reach: number) {
    if (this.safe) return;
    const {
      at,
      k: { size, blast },
      host: { rnd },
    } = this;
    const [long, , tall] = size;
    const dx = at.x - x;
    const dz = at.z - z;
    const dy = Math.max(0, Math.abs(at.y + tall / 2 - y) - tall / 2);
    if (Math.max(0, Math.hypot(dx, dz) - long / 2) + dy > reach * 0.8) return;
    for (let i = 0; i < blast; i++) {
      const sx = at.x - dx * 0.6 + (rnd() - 0.5) * long * 0.7;
      const sy = at.y + rnd() * tall;
      this.stain(by, sx, sy, at.z - dz * 0.6 + (rnd() - 0.5) * long * 0.7);
    }
    this.bother(by, blast);
  }
  private stain(by: Player, x: number, y: number, z: number) {
    const { at } = this;
    const [l, w, h] = this.k.size;
    const rx = x - at.x;
    const rz = z - at.z;
    const along = clamp(-(rx * at.dx + rz * at.dz) / l, -0.5, 0.5);
    const across = clamp((rz * at.dx - rx * at.dz) / w, -0.5, 0.5);
    const up = clamp((y - at.y) / h - 0.5, -0.5, 0.5);
    const side = sideOf(along * l, across * w, up, (l - w) / 2);
    const u = clamp(Math.round((side > 2 ? across : along) * 15 + 7.5), 0, 15);
    const v = Math.round(((side === 2 ? across : up) + 0.5) * 15);
    const n = splat(paintOf(this.host.teams, by), side, u, v);
    this.coat = splatted(this.coat, n, COAT, this.host.rnd);
  }
  private bother(by: Player, n: number) {
    if (this.over) return;
    this.hurt += n;
    this.rouse(by, CROSS);
    if (this.hurt >= this.k.tough) yields(this, by);
  }

  // ---- Robots
  dodge(p: Player): Way | null {
    return dodge(this, p);
  }
  quest(p: Player): Spot | null {
    return quest(this, p);
  }

  told(): Told {
    return {
      kind: this.kind,
      act: this.act,
      coat: this.coat,
      hurt: Math.min(100, Math.round((this.hurt / this.k.tough) * 100)),
      cross: this.host.ticks < this.cross ? 1 : 0,
      trail: this.trail,
      marks: this.marks,
      prize: this.prize,
    };
  }
}
/**
 * Which side of it paint has landed on, as splats.ts has them, so many metres along it and across. It is `longer` than
 * it is wide by twice that.
 */
function sideOf(along: number, across: number, up: number, longer: number): number {
  if (up > 0.42) return 2;
  if (Math.abs(along) > Math.abs(across) + longer) return along < 0 ? 4 : 3;
  return across < 0 ? 0 : 1;
}
