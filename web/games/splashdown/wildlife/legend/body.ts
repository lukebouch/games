// The one legend of a match: which it is, where it has got to, and how it is set to do something. What makes it do that
// is in the other files here, each of which is handed this.
import type { Player } from '../../fight/players.ts';
import type { Host } from '../../parts.ts';
import type { Place } from '../haunts.ts';
import { REACT, type Herds } from '../herds.ts';
import type { Home } from '../kinds.ts';
import type { Legend } from '../legends.ts';
import { route, tenths, walks, type Land, type Needs } from '../land.ts';
import { lasts, newAt, ticks, where, yawTo, type Act, type At } from '../way.ts';

export class Body {
  readonly host: Host;
  readonly herds: Herds;
  land: Land;
  readonly k: Legend;
  /** Which of LEGENDS it is. */
  readonly kind: number;
  readonly home: Home;
  readonly at: At = newAt();
  act: Act = [];
  /** Where it will be when it next does something. */
  readonly spot: At = newAt();
  /** When it has had enough of what it is doing. */
  until = 0;
  /** Whom it is after, until when it is cross, and whom it is about to run at. */
  foe: Player | null = null;
  cross = 0;
  rushing: Player | null = null;
  /** Splats it has taken. */
  hurt = 0;
  /** Where something is about to come down: x, z and y in tenths of a metre and the tick, for each. */
  marks: number[] = [];
  /** Where what it left lands, in tenths of a metre, and the tick it does. */
  prize: number[] = [];
  /** The Find of each thing it left. */
  readonly laid: number[] = [];
  /** It has had enough, and since which tick. */
  over = false;
  begun = 0;
  /** It has gone home. */
  gone = false;
  /** Whom this act of its has got already. */
  private readonly got = new Set<number>();

  constructor(host: Host, herds: Herds, { kind, k, home }: { kind: number; k: Legend; home: Home }) {
    this.host = host;
    this.herds = herds;
    this.land = herds.land;
    this.kind = kind;
    this.k = k;
    this.home = home;
  }
  get flies(): boolean {
    return this.k.leaves === 'flies';
  }
  get people(): readonly Player[] {
    return this.herds.about;
  }
  /** How far off somebody is. */
  off(p: Player): number {
    return Math.hypot(p.body.x - this.at.x, p.body.z - this.at.z);
  }

  place(tick: number) {
    if (this.act.length) where(this.land, this.k.needs, this.k.pace, this.act, 0, tick, this.at);
  }
  /** Works out in `spot` where it will be when it begins on whatever is next, and gives the tick that is. */
  from(): number {
    const { spot } = this;
    const t = this.host.ticks + REACT;
    where(this.land, this.k.needs, this.k.pace, this.act, 0, t, spot);
    spot.x = tenths(spot.x) / 10;
    spot.z = tenths(spot.z) / 10;
    return t;
  }
  /** `more` is what follows in the act, and `stays` how many seconds it is content with it once it is there. */
  set(act: number, more: readonly number[], stays: number) {
    const t = this.from();
    this.act = [act, t, tenths(this.spot.x), tenths(this.spot.z), ...more];
    this.until = t + ticks(lasts(this.k.pace, this.act) + stays);
    this.again();
  }
  face(act: number, to: Place, stays: number, ...more: number[]) {
    this.from();
    this.set(act, [yawTo(to.x - this.spot.x, to.z - this.spot.z), ...more], stays);
  }
  /** On its way somewhere, by whatever way there is. False if there is none. */
  send(act: number, to: Place, stays: number): boolean {
    this.from();
    const { spot } = this;
    const way = route(this.land, this.k.needs, spot.x, spot.z, tenths(to.x) / 10, tenths(to.z) / 10);
    if (way) this.set(act, way.map(tenths), stays);
    return !!way;
  }
  /** Where it gets to going straight that way from `spot`, or null if that is not worth it. */
  straight(n: Needs, dx: number, dz: number, far: number, least: number): [x: number, z: number] | null {
    const { land: l, spot } = this;
    for (let f = walks(l, n, spot.x, spot.z, spot.x + dx * far, spot.z + dz * far); f * far > least; f -= 0.35 / far) {
      const x = tenths(spot.x + dx * far * f);
      const z = tenths(spot.z + dz * far * f);
      if (walks(l, n, spot.x, spot.z, x / 10, z / 10) === 1) return [x, z];
    }
    return null;
  }

  /** Lets it get everybody again. */
  again() {
    this.got.clear();
  }
  /** Somebody goes flying that way, `k` times as far as it usually throws them, and what was in their hands with them. */
  toss(p: Player, dx: number, dz: number, k: number) {
    if (this.got.has(p.id) || !this.herds.loose(p)) return;
    this.got.add(p.id);
    const d = Math.hypot(dx, dz) || 1;
    const out = this.k.toss * k;
    const { x, y, z } = p.body;
    const gun = this.host.disarm(p);
    this.herds.fling(p, dx / d, dz / d, out, out * 0.66);
    if (gun) this.host.lay(gun.kind, [x, y, z], gun.n);
  }
}
