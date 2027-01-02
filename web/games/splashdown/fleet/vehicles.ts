// The server's list of what there is to drive in a match: where each is, who is in it, and which are near a place.
import type { Player } from '../fight/players.ts';
import * as K from '../fight/messages.ts';
import type { World } from '../../../engine/world.ts';
import { jumper, type Host, type Spot } from '../parts.ts';
import { SPEC } from './craft.ts';
import { CRAFT, parked, type Craft, type Drive } from './drive.ts';
import { EACH_NEAR, clear, room, waterAt, type Pose } from './solid.ts';
import { Hindrance } from './stands.ts';
import { besideOf } from './told.ts';

export type Vehicle = {
  at: Drive;
  /** Keeps robots from walking where it stands. */
  hinders: Hindrance;
  /** Whose each seat is, or 0. */
  seats: number[];
  awake: boolean;
  /** Ticks it has been at rest. */
  still: number;
  /** Where it was the last few ticks, oldest first, while it moves. */
  trail: Pose[];
  /** How fast it went as this tick began, before it met anything. */
  vx: number;
  vz: number;
  /** The tick until which its horn is heard. */
  toot: number;
  /** Ticks it has stood with someone at the wheel, and with nobody. */
  stood: number;
  empty: number;
  /** Held at a berth under the sea until somebody takes it, or it would come up. */
  moored: boolean;
  /** Which square of the island it is in (Squares), or -1. */
  square: number;
};

/** How wide each square is, in metres. */
const SQUARE = 32;
/** What is where, by squares of the island, so that what is near a place needn't be looked for among all there is. */
class Squares {
  private readonly halfW: number;
  private readonly halfD: number;
  private readonly wide: number;
  private readonly deep: number;
  private readonly lists: (Vehicle[] | undefined)[];

  constructor(w: World) {
    this.halfW = w.w / 2;
    this.halfD = w.d / 2;
    this.wide = Math.max(1, Math.ceil(w.w / SQUARE));
    this.deep = Math.max(1, Math.ceil(w.d / SQUARE));
    this.lists = new Array(this.wide * this.deep);
  }
  private column(x: number) {
    return Math.max(0, Math.min(this.wide - 1, Math.floor((x + this.halfW) / SQUARE)));
  }
  private row(z: number) {
    return Math.max(0, Math.min(this.deep - 1, Math.floor((z + this.halfD) / SQUARE)));
  }
  /** Puts one in the square it is in now. */
  place(v: Vehicle) {
    const to = this.row(v.at.z) * this.wide + this.column(v.at.x);
    if (to === v.square) return;
    this.remove(v);
    v.square = to;
    (this.lists[to] ??= []).push(v);
  }
  remove(v: Vehicle) {
    const list = this.lists[v.square];
    const i = list ? list.indexOf(v) : -1;
    if (i >= 0) list!.splice(i, 1);
  }
  /** Puts into `found` whatever may be within `far` metres, and more. */
  near(x: number, z: number, far: number, found: Vehicle[]) {
    found.length = 0;
    const last = this.column(x + far);
    const end = this.row(z + far);
    for (let k = this.row(z - far); k <= end; k++) {
      for (let i = this.column(x - far); i <= last; i++) {
        const list = this.lists[k * this.wide + i];
        if (list) for (let j = 0; j < list.length; j++) found.push(list[j]);
      }
    }
  }
}

export class Vehicles {
  private readonly host: Host;
  readonly all: Vehicle[] = [];
  /** Whether anything of what is told of them may have changed. */
  changed = true;
  private readonly squares: Squares;
  private readonly about: number[] = [];
  private readonly found: Vehicle[] = [];

  constructor(host: Host) {
    this.host = host;
    const w = host.world;
    this.squares = new Squares(w);
    for (const m of w.marks ?? []) {
      if (m.kind === 'craft' && (CRAFT as readonly string[]).includes(m.is ?? '')) this.add(m.is as Craft, m, m.yaw);
    }
  }

  /** Puts out one more, before the match begins. */
  add(kind: Craft, { x, y, z }: Spot, yaw: number) {
    const moored = kind === 'sub' && (waterAt(this.host.world, x, z)?.y ?? y) - y > 2;
    const v: Vehicle = {
      at: parked(this.all.length, kind, x, y, z, yaw),
      hinders: new Hindrance(),
      seats: SPEC[kind].seats.map(() => 0),
      awake: !moored,
      still: 0,
      trail: [],
      vx: 0,
      vz: 0,
      toot: 0,
      stood: 0,
      empty: 0,
      moored,
      square: -1,
    };
    this.all.push(v);
    this.squares.place(v);
    this.changed = true;
  }
  /** Takes away the last that was put out. */
  drop() {
    const v = this.all.pop();
    if (v) this.squares.remove(v);
    this.changed = true;
  }

  /** Has it go by itself again, if it was left alone. */
  wake(v: Vehicle) {
    v.awake = true;
    v.still = 0;
    v.moored = false;
    this.changed = true;
  }
  /** Puts how one goes after a meeting back where it is kept, which is with its driver if it has one. */
  put(v: Vehicle, q: Drive) {
    v.at = q;
    const driver = this.driverOf(v);
    if (driver) jumper(driver).drive = q;
    this.wake(v);
  }
  driverOf(v: Vehicle): Player | undefined {
    return v.seats[0] ? this.host.find(v.seats[0]) : undefined;
  }
  /** Which one someone is in, and in which of its seats. */
  seatOf(p: Player): [Vehicle, number] | null {
    const b = jumper(p);
    const v = this.all[b.drive?.id ?? b.seat?.id ?? -1];
    const n = v?.seats.indexOf(p.id) ?? -1;
    return n < 0 ? null : [v, n];
  }
  /** Whether one would have room at `x`, `z` as it is now. */
  fits(q: Drive, x: number, z: number): boolean {
    const w = this.host.world;
    return q.kind === 'sub' || q.kind === 'carpet'
      ? clear(w, q.kind, x, q.y, z, q.yaw)
      : room(w, q.kind, x, q.y, z, q.yaw, Math.sin(q.pitch));
  }

  /** Notes where one has got to, for `near`. */
  place(v: Vehicle) {
    this.squares.place(v);
  }
  /**
   * What is within `far` metres of a place, as Jumper.near has it, or undefined for nothing: all but `not`, and what is
   * near of `more`. The list is used again for the next that asks.
   */
  near(x: number, y: number, z: number, far: number, not: Vehicle | null, more: readonly number[]) {
    const { about, found } = this;
    about.length = 0;
    this.squares.near(x, z, far + 4, found);
    for (const v of found) {
      const q = v.at;
      if (v === not || Math.abs(q.x - x) > far || Math.abs(q.z - z) > far || Math.abs(q.y - y) > 8) continue;
      if (besideOf(q, x, z) > far) continue;
      about.push(CRAFT.indexOf(q.kind), K.mm(q.x), K.mm(q.y), K.mm(q.z), K.mm(q.yaw), K.mm(q.vx), K.mm(q.vz));
    }
    for (let i = 0; i < more.length; i += EACH_NEAR) {
      if (Math.abs(more[i + 1] - x) < far && Math.abs(more[i + 3] - z) < far && Math.abs(more[i + 2] - y) < 8) {
        for (let k = 0; k < EACH_NEAR; k++) about.push(more[i + k]);
      }
    }
    return about.length ? about : undefined;
  }
}
