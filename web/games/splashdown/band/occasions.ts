// Who plays with whom, and what that brings: fireflies after dark, and for enough of them a crowd that claps along and
// something that goes up over them all.
import { still } from '../../../kit/canvas/motion.ts';
import type { Boxes } from '../../../kit/three/boxes.ts';
import { ball } from '../toys/craft.ts';
import { bands, turnOf, type One } from './company.ts';
import type { Thing } from './furniture.ts';
import { crowdOf, type Musician } from './heard.ts';
import type { Here } from './here.ts';
import { KINDS } from './kinds.ts';
import { LIT } from './notes.ts';

/** How many it takes for an occasion. */
const OCCASION = 3;
/**
 * What goes up from an occasion: seconds between one and the next, how long each is up for, how far it gets in that,
 * and how far off it is seen.
 */
const RISES = 1.7;
const UPFOR = 17;
const HIGH = 30;
const FAR = 420;
/** How dark it has to be for lanterns and fireflies. */
const NIGHT = 0.6;
export const PAPER = ['#ffb84d', '#ff8f5a', '#ffd97a'] as const;
const HUES = ['#f0503c', '#ffcf3f', '#2f7de0', '#4fbf4a', '#8f5be8', '#ff8a1f'] as const;
const GLIMMER = '#eaff8a';

type Middle = { x: number; y: number; z: number };
type Party = Middle & { from: number; until: number };

export class Occasions {
  /** Everyone who is to be heard, as of this frame. */
  readonly musicians: Musician[] = [];
  private readonly here: Here;
  private readonly boxes: Boxes;
  private readonly groups: One[][] = [];
  /** By whoever began it. */
  private readonly parties = new Map<number, Party>();
  constructor(here: Here, boxes: Boxes) {
    this.here = here;
    this.boxes = boxes;
  }
  frame(things: readonly Thing[]) {
    const { here, groups, musicians } = this;
    musicians.length = groups.length = 0;
    const all: One[] = [];
    for (const p of here.people.values()) {
      if (p.i >= 0 && here.about(p.id))
        all.push({ id: p.id, kind: KINDS.indexOf(things[p.i].kind), x: p.x, z: p.z, since: p.since });
    }
    if (!all.length) return;
    for (const g of bands(all)) {
      groups.push(g);
      this.hear(g, things);
      if (g.length >= OCCASION) this.party(g);
    }
  }
  /** What is over goes once the last of it is out of sight. */
  clear() {
    for (const [id, q] of this.parties) {
      if (this.here.time - q.until > UPFOR) this.parties.delete(id);
    }
  }
  private hear(g: One[], things: readonly Thing[]) {
    const { here } = this;
    const stretch = Math.floor(here.beat / 16);
    for (const o of g) {
      const p = here.people.get(o.id)!;
      const { leads, turn } = turnOf(g, o.id, stretch);
      this.musicians.push({
        id: o.id,
        kind: things[p.i].kind,
        x: p.x,
        y: p.y + 1.2,
        z: p.z,
        high: p.high,
        busy: p.busy,
        more: p.more,
        salt: (o.id * 31 + p.since) & 0xffff,
        leads,
        turn,
        many: g.length,
      });
    }
  }
  private party(g: One[]) {
    const { time } = this.here;
    const lead = g[0].id;
    const { x, y, z } = this.middle(g);
    this.musicians.push({
      id: crowdOf(lead),
      kind: null,
      x,
      y: y + 0.5,
      z,
      high: 0,
      busy: 1,
      more: 0,
      salt: 5,
      leads: 1,
      turn: 0,
      many: g.length,
    });
    const had = this.parties.get(lead);
    if (had) Object.assign(had, { x, y, z, until: time });
    else this.parties.set(lead, { x, y, z, from: time, until: time });
  }
  private middle(g: One[]): Middle {
    const at = { x: 0, y: 0, z: 0 };
    for (const o of g) {
      const p = this.here.people.get(o.id)!;
      at.x += p.x / g.length;
      at.y += p.y / g.length;
      at.z += p.z / g.length;
    }
    return at;
  }

  /** Fireflies, which come to anybody who plays after dark, the more the merrier. */
  flies() {
    if (this.here.hour < NIGHT) return;
    for (const g of this.groups) this.swarm(this.middle(g), Math.min(26, 6 + g.length * 5));
  }
  private swarm({ x, y, z }: Middle, n: number) {
    const { here, boxes } = this;
    if (here.far(x, y, z) > 60 || !here.stage.field.inView(x, y + 1.5, z, 6)) return;
    const t = still() ? 0 : here.time;
    boxes.light = LIT;
    for (let i = 0; i < n; i++) {
      const a = i * 2.4 + t * (0.13 + (i % 5) * 0.035) * (i & 1 ? 1 : -1);
      const far = 1.4 + (i % 7) * 0.55 + 0.5 * Math.sin(t * 0.7 + i);
      const on = Math.sin(t * (1.1 + (i % 4) * 0.3) + i * 1.9);
      if (on <= -0.2) continue;
      const k = 0.028 + 0.034 * on;
      boxes.rig
        .reset()
        .move(
          x + Math.sin(a) * far,
          y + 0.7 + (i % 6) * 0.38 + 0.25 * Math.sin(t * 0.9 + i * 1.3),
          z + Math.cos(a) * far,
        )
        .box(k, k, k, GLIMMER);
    }
  }
  /**
   * What goes up over an occasion, to be seen from a long way off: balloons by day, and paper lanterns once it is dark.
   */
  rising() {
    for (const q of this.parties.values()) this.over(q);
  }
  private over(q: Party) {
    const { here } = this;
    if (here.far(q.x, q.y + 12, q.z) > FAR || !here.stage.field.inView(q.x, q.y + 14, q.z, 20)) return;
    const calm = still();
    const t = calm ? 60 : here.time - q.from;
    const last = t - (calm ? 0 : here.time - q.until);
    for (let n = Math.max(0, Math.floor((t - UPFOR) / RISES)); n * RISES <= last; n++) {
      const age = calm ? (n % 10) * 1.4 : t - n * RISES;
      if (age < 0 || age > UPFOR) continue;
      this.lift(q, n, age, calm ? null : here.time);
      if (here.hour > NIGHT) this.lantern(n);
      else this.balloon(HUES[n % HUES.length]);
    }
  }
  /** Moves the rig to the `n`th of them, `age` seconds up. It drifts by the clock `time`, unless that is null. */
  private lift(q: Party, n: number, age: number, time: number | null) {
    const f = age / UPFOR;
    const a = n * 2.4;
    const wide = 1.2 + f * 5;
    const drift = time === null ? 0 : Math.sin(time * 0.6 + n) * 0.4;
    this.boxes.rig
      .reset()
      .move(
        q.x + Math.sin(a + f) * wide + drift,
        q.y + 2.1 + HIGH * f * (0.55 + 0.45 * f),
        q.z + Math.cos(a + f) * wide,
      )
      .ry(a + (time === null ? 0 : time * 0.2))
      .rz(time === null ? 0 : 0.1 * Math.sin(time * 0.9 + n))
      .scale(Math.min(1, age * 1.5, (UPFOR - age) * 1.2) * 1.5);
  }
  private lantern(n: number) {
    this.boxes.light = LIT;
    this.boxes.rig
      .box(0.5, 0.62, 0.5, PAPER[n % 3])
      .box(0.42, 0.72, 0.42, '#ffe9b0')
      .box(0.54, 0.05, 0.54, '#b9562f', 0, -0.32, 0);
  }
  private balloon(c: string) {
    this.boxes.light = this.here.stage.field.things.light;
    ball(this.boxes.rig, 0.36, c, 0, 0, 0);
    this.boxes.rig
      .box(0.52, 0.2, 0.5, c, 0, -0.24, 0)
      .box(0.09, 0.08, 0.09, c, 0, -0.42, 0)
      .box(0.018, 0.9, 0.018, '#f4ecd6', 0, -0.9, 0)
      .box(0.08, 0.16, 0.02, '#ffffff', -0.2, 0.16, -0.3);
  }
}
