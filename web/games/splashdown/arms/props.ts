// What people have out, thrown there or set down, as a browser shows it: how each comes, what it does while it is there
// and how it goes.
import { quack, type Sound } from '../../../engine/sounds.ts';
import type { Rig } from '../../../kit/three/rig.ts';
import type { Thing } from '../gear.ts';
import type { Stage } from '../parts.ts';
import type { View } from '../protocol.ts';
import { HITS, PAD, PROP, SPRINKLER, THINGS, ageOf, cloudAt, isThrown, stops, veiled, type Prop } from './rules.ts';
import { cloud } from './smoke.ts';
import { boing, collapse, inflate, pitch, pour, raspberry, squeak, thwap } from './sounds.ts';
import { tent } from './tent.ts';
import { duck, noise, pad, sprinkler } from './things.ts';

/** How far off each is drawn, in metres, and how far off a duck is heard. */
const SEEN = 150;
const HEARD = 55;
/** Seconds that a thing takes to go once it is done for, and a tent lies there flat. */
const GOING = 1.1;
const FLAT = 5;
/** Ticks between a duck's quacks. */
const QUACK = 200;
/** What each that isn't smoke sounds like as it comes, and as it goes and how high up that is and how loud. */
const COMES: Partial<Record<Thing, Sound>> = { duck: inflate, tent: pitch, pad: squeak };
const GOES: Partial<Record<Thing, readonly [sound: Sound, up: number, loud: number]>> = {
  duck: [raspberry, 0.8, 1],
  tent: [collapse, 1, 1],
  pad: [raspberry, 0.3, 0.6],
  sprinkler: [raspberry, 0.3, 0.6],
};
/**
 * One of them: when it came, or NaN before it has, and when paint or feet last did something to it, by the clock of the
 * frames.
 */
type Shown = { p: Prop; came: number; hit: number; quacked: number };
/** How one of them is to be drawn. */
type How = {
  p: Prop;
  c: string;
  /** Whether it is still there, and seconds since it came. */ there: boolean;
  age: number;
  /** If it isn't, seconds since it was, and how much of the way it is to being gone, 0 to 1. */ going: number;
  end: number;
  /** Seconds since something last hit it. */ hit: number;
  /** Seconds of the clock it moves by. */ now: number;
};
/** Swings past where it is going and back again, for `t` from 0 to 1. */
const spring = (t: number) => (t >= 1 ? 1 : 1 - Math.cos(t * 10) * Math.exp(-t * 5));
/** Which way a duck looks: about, now here and now there, all of them each their own way. */
const looks = (p: Prop, t: number) => p.yaw + Math.sin(t * 0.7 + p.id) * 0.8 + Math.sin(t * 0.31 + p.id * 2) * 0.7;
const read = (l: readonly number[], i: number): Prop => ({
  id: l[i],
  kind: THINGS[l[i + 1]],
  by: l[i + 2],
  at: l[i + 3],
  x: l[i + 4],
  y: l[i + 5],
  z: l[i + 6],
  yaw: l[i + 7],
  n: l[i + 8],
});

export class Props {
  tick = 0;
  /** Seconds of frames so far. */
  time = 0;
  /** When a pad last threw you. */
  sprang = -Infinity;
  private readonly stage: Stage;
  private readonly all = new Map<number, Shown>();
  /** Those on their way out, and since when. */
  private left: { p: Prop; at: number }[] = [];
  private players: View['players'] = [];
  private told: readonly number[] | null = null;
  /** Filled in for each of them in turn. */
  private readonly how: How = {
    p: read([], 0),
    c: '',
    there: true,
    age: 0,
    going: 0,
    end: 0,
    hit: 9,
    now: 0,
  };
  constructor(stage: Stage) {
    this.stage = stage;
  }
  has(id: number) {
    return this.all.has(id);
  }
  /** Thrown things are drawn as far behind as everyone else, so what comes of one waits for it to get there. */
  private arrived(p: Prop) {
    return !isThrown(p.kind) || this.tick >= p.at;
  }
  private far(p: Prop) {
    const eye = this.stage.field.cam.position;
    return Math.hypot(p.x - eye.x, p.z - eye.z);
  }

  /** `quiet` for the first view of all, whose things were there before you. */
  view({ props: told, players }: View, quiet: boolean) {
    this.players = players;
    if (this.told === told) return;
    this.told = told;
    const seen = new Set<number>();
    for (let i = 0; i < told.length; i += PROP) {
      const p = read(told, i);
      const d = this.all.get(p.id);
      seen.add(p.id);
      if (!d) {
        this.all.set(p.id, { p, came: quiet ? -Infinity : NaN, hit: -Infinity, quacked: 0 });
        continue;
      }
      if (p.n > d.p.n) this.touched(d, p);
      d.p = p;
    }
    for (const [id, { p }] of this.all) {
      if (seen.has(id)) continue;
      this.all.delete(id);
      if (!quiet) this.go(p);
    }
  }
  private come(p: Prop) {
    const { stage } = this;
    const [x, y, z] = [p.x, p.y + 0.6, p.z];
    if (p.kind !== 'smoke') {
      stage.sound(COMES[p.kind] ?? thwap, x, y, z, 0.8);
      return;
    }
    stage.sound(pour, x, y, z, 1);
    stage.burst([x, y, z], [0, 1, 0], stage.colour(p.by), 16, 1, false);
  }
  private go(p: Prop) {
    const goes = GOES[p.kind];
    this.left.push({ p, at: this.time });
    if (goes) this.stage.sound(goes[0], p.x, p.y + goes[1], p.z, goes[2]);
  }
  private touched(d: Shown, p: Prop) {
    const { stage } = this;
    d.hit = this.time;
    if (p.kind === 'duck') stage.sound(squeak, p.x, p.y + 0.8, p.z, 0.9);
    else if (p.kind === 'tent' || p.kind === 'sprinkler') stage.sound(thwap, p.x, p.y + 1, p.z, 0.8);
    else if (p.kind === 'pad') {
      const m = stage.me();
      // Yours has been heard already.
      const yours = m && this.time - this.sprang < 1 && Math.hypot(m.x - p.x, m.z - p.z) < 9;
      if (!yours) stage.sound(boing, p.x, p.y + 0.3, p.z, 0.9);
    }
  }

  frame() {
    for (const d of this.all.values()) {
      if (Number.isNaN(d.came) && this.arrived(d.p)) {
        d.came = this.time;
        this.come(d.p);
      }
      if (d.p.kind === 'duck') this.quack(d);
    }
    while (this.left.length && this.time - this.left[0].at > lies(this.left[0].p.kind)) this.left.shift();
  }
  private quack(d: Shown) {
    const { p } = d;
    const n = Math.floor((this.tick + p.id * 67) / QUACK);
    if (n === d.quacked) return;
    if (d.quacked && this.far(p) < HEARD) this.stage.sound(quack, p.x, p.y + 1, p.z, 1);
    d.quacked = n;
  }

  /** All but the smoke, `now` being the seconds of the clock they move by. */
  draw(now: number) {
    const { how } = this;
    how.now = now;
    how.there = true;
    how.end = how.going = 0;
    for (const { p, came, hit } of this.all.values()) {
      if (!this.arrived(p) || !this.seen(p, 2.4)) continue;
      how.age = this.time - came;
      how.hit = Math.min(9, this.time - hit);
      this.one(p);
    }
    how.there = false;
    how.hit = 9;
    for (const { p, at } of this.left) {
      if (!this.seen(p, 3)) continue;
      how.going = this.time - at;
      how.end = Math.min(1, how.going / GOING);
      this.one(p);
    }
  }
  private seen(p: Prop, room: number) {
    return p.kind !== 'smoke' && this.far(p) <= SEEN && this.stage.field.inView(p.x, p.y + 1, p.z, room);
  }
  private one(p: Prop) {
    const { how } = this;
    how.p = p;
    how.c = this.stage.colour(p.by);
    const r = this.stage.field.things.rig.reset().move(p.x, p.y, p.z);
    if (p.kind === 'duck') drawDuck(r, how, this.tick);
    else if (p.kind === 'pad') drawPad(r, how);
    else if (p.kind === 'tent') drawTent(r, how);
    else if (p.kind === 'sprinkler') drawSprinkler(r, how, this.tick);
  }
  smoke(now: number) {
    const { stage } = this;
    for (const { p } of this.all.values()) {
      if (p.kind === 'smoke' && this.arrived(p)) cloud(stage.field, cloudAt(p, this.tick), stage.colour(p.by), now);
    }
  }
  /** Ducks near a place that aren't your side's, as a radar has them, which takes them for somebody. */
  foes(x: number, z: number, reach: number) {
    return [...this.all.values()]
      .filter(
        ({ p }) => p.kind === 'duck' && this.arrived(p) && !this.yours(p.by) && Math.hypot(p.x - x, p.z - z) < reach,
      )
      .map(({ p }) => ({
        x: p.x,
        z: p.z,
        yaw: looks(p, this.time),
        c: this.stage.colour(p.by),
        kind: 'foe' as const,
      }));
  }
  /** Whether that is you, or somebody on your side. */
  private yours(by: number) {
    const { myId } = this.stage;
    const me = this.players.find(p => p.id === myId);
    const o = this.players.find(p => p.id === by);
    return by === myId || (!!me && !!o && me.team >= 0 && me.team === o.team);
  }
  veils(ax: number, ay: number, az: number, bx: number, by: number, bz: number) {
    for (const { p } of this.all.values()) {
      if ((p.kind !== 'smoke' || this.arrived(p)) && veiled(p, this.tick, ax, ay, az, bx, by, bz)) return true;
    }
    return false;
  }
  /** How far along a ball's way one of them stops it, 0 to 1, or null. */
  blocks(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number) {
    let least: number | null = null;
    for (const { p } of this.all.values()) {
      const f = stops(p, ox, oy, oz, dx, dy, dz);
      if (f !== null && (least === null || f < least)) least = f;
    }
    return least;
  }
}
/** Seconds one of a kind is still to be seen after it has gone. */
const lies = (kind: Thing) => (kind === 'tent' ? GOING + FLAT : GOING);

function drawDuck(r: Rig, { p, c, age, end, going, there, hit, now }: How, tick: number) {
  const full = there ? spring(age * 1.6) : 1 - end;
  const wobble = Math.exp(-hit * 4) * Math.sin(hit * 24) * 0.3;
  const q = ((tick + p.id * 67) % QUACK) / QUACK;
  const open = there && q < 0.09 ? Math.sin((q / 0.09) * Math.PI) : 0;
  // Let go of, it goes up and round as the air comes out.
  if (!there)
    r.move(Math.sin(going * 9) * end * 1.2, end * 2.6 * (1 - end * 0.6), Math.cos(going * 7) * end * 1.2)
      .rz(going * 9)
      .rx(going * 6);
  r.move(0, Math.abs(Math.sin(now * 2.6 + p.id)) * 0.1, 0)
    .ry(looks(p, now))
    .rz(Math.sin(now * 2.6 + p.id) * 0.09 + wobble)
    .rx(wobble * 0.6);
  duck(r, c, full, open + Math.exp(-hit * 3) * 0.8, open);
  if (open > 0.2) noise(r.move(0, 0.95, -0.85), open);
}
function drawPad(r: Rig, { p, c, end, there, hit }: How) {
  if (there) {
    const press = hit < 1.2 ? -Math.exp(-hit * 3.5) * Math.cos(hit * 26) * 1.2 : 0;
    pad(r.ry(p.yaw), c, press, p.n / PAD.times);
  } else if (end < 1) pad(r.rz(end * 0.2), c, 0.9, 1);
}
function drawTent(r: Rig, { p, c, age, going, there, hit, now }: How) {
  const worn = p.n / HITS.tent!;
  const up = there ? spring(age * 2) * (1 - worn * 0.12) : Math.max(0.04, 1 - (going / 0.7) ** 2);
  const sags = worn * 0.09 * (p.id & 1 ? 1 : -1);
  const shakes = Math.exp(-hit * 5) * Math.sin(hit * 30) * 0.03;
  const falls = there ? 0 : Math.min(1, going) * 0.1;
  if (!there && going > GOING) r.move(0, (-(going - GOING) / FLAT) * 0.12, 0);
  tent(r.ry(p.yaw), c, up, sags + shakes + falls, p.n, now + p.id);
}
function drawSprinkler(r: Rig, { p, c, end, there }: How, tick: number) {
  const t = ageOf(p, tick);
  if (!there) r.move(0, 0.1, 0).rz(end * 1.5);
  sprinkler(r, c, p.yaw + Math.max(0, t) * SPRINKLER.turn, there ? p.n / SPRINKLER.hits : 1, there && t > 0.6);
}
