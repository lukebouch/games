// Where everyone is as you see them: your own plane ahead of the server, everyone else a little behind it, where there
// is a view on either side to go by, and what falls in between. Loads without three.js.
import * as rules from '../rules.ts';
import * as land from '../land.ts';
import * as physics from '../physics.ts';
import type { Drawn } from './drawn.ts';
import { Trail, falling } from '../line/line.ts';
import { Ahead } from './predict.ts';
import { Clock, Track, place } from './track.ts';
import { TICK } from '../../../shared/protocol.ts';
import { clamp } from '../../../kit/math.ts';

/** With no frame drawn for this long, nobody is looking. */
const ASLEEP = 0.3;
/** What falls has to be this much nearer than the server asks, as it isn't known to the tick when it has us there. */
const NEARER = 0.4;
/** How long what falls takes to get from where it was seen to hang to where it is. */
const JOIN = 0.6;
/**
 * When the server has used this many more of our controls and says nothing of what we took or delivered, it saw it
 * otherwise.
 */
const DENIED = 12;
/**
 * The hoop and the match have to be there this much longer than we need for a delivery to be shown before the server
 * says so.
 */
const SURE = 0.1;

/**
 * Something we have that the server hasn't said so of yet: which place on a washing line it hung in or which falling
 * piece it was, or -1, and with which of our controls.
 */
type Took = { peg: number; loose: number; kind: number; seq: number };
type Fall = Extract<rules.Event, { e: 'cut' | 'crash' }>;
/**
 * Something that befell others, kept until they are drawn where it did: whose line it was, how that was before, what
 * fell off it, and how much hung behind that, which only we know of yet.
 */
type Later = { at: number; e: Fall; id: number; kinds: string; fell: number[]; held: number };
export type Told = {
  /**
   * Something has, and is to be seen now. `was` is how everything was shown before, and `held` how much on our line
   * only we know of yet, if that is whose it was.
   */
  happened(e: rules.Event, was: rules.View | null, held: number): void;
  /** A seat is somebody else's from now on, or nobody's. */
  renamed(from: number, to: number): void;
  gone(id: number): void;
};
export class Aloft {
  readonly all = new Map<number, Drawn>();
  readonly ahead = new Ahead();
  /** The last view, but for what befell others and isn't to be seen yet, and what is falling in it. */
  shown: rules.View | null = null;
  loose: rules.Loose[] = [];
  private clock = new Clock();
  private tracks = new Map<number, Track>();
  private spot = place();
  private view_: rules.View | null = null;
  private fallen: rules.Loose[] = [];
  private later: Later[] = [];
  private took: Took[] = [];
  private pegs = land.pegs();
  /** What fell off our own line, which isn't ours again at once. */
  private lost = new Set<number>();
  /**
   * How much we have delivered that the server hasn't said yet, and with which of our controls. `acked` is the last of
   * those it has used.
   */
  private gave: { n: number; seq: number } | null = null;
  private acked = 0;
  /** Where each falling piece was seen to hang, from where it was, and when it was let go. */
  private from = new Map<number, { x: number; y: number; z: number; t: number }>();
  private down = { x: 0, y: 0, z: 0, down: false, age: 0 };
  private spare = { x: 0, y: 0, z: 0, down: false };
  /** When a frame was last drawn, everyone last moved, and a view last came, that by the server's clock. */
  private framed = -Infinity;
  private flown = -Infinity;
  private heard = -Infinity;
  private me: number | null;
  private tell: Told;
  /** `me` is whose plane is flown from here, if anyone's. */
  constructor(me: number | null, tell: Told) {
    this.me = me;
    this.tell = tell;
  }

  /** The server's clock now. */
  get time() {
    return this.clock.time;
  }
  /** The moment others are drawn in. */
  get moment() {
    return this.clock.moment;
  }
  /** Nobody is looking, as in a tab in the background. */
  private asleep(now: number) {
    return now - this.framed > ASLEEP;
  }
  drawn(id: number) {
    let d = this.all.get(id);
    if (!d)
      this.all.set(id, (d = { ...place(), v: physics.CRUISE, on: false, life: -1, trail: new Trail(), hang: [] }));
    return d;
  }

  /**
   * One tick of our own controls. Gives back what to send. What we fly by is ours at once, as the server nearly always
   * says too.
   */
  tick(k: physics.Control) {
    const sent = this.ahead.tick(k);
    const { me, crashed } = this.ahead;
    if (me && !crashed) {
      this.reach(me, sent.seq);
      this.bring(me, sent.seq);
    }
    return sent;
  }
  /** Takes and catches whatever is within reach, in the order the server will. */
  private reach(me: physics.Body, seq: number) {
    const { pegs, loose, view_: v } = this;
    const then = v!.time + (seq - this.acked) * TICK;
    const a = this.spare;
    const far = (g: { x: number; y: number; z: number }) => Math.hypot(g.x - me.x, g.y - me.y, g.z - me.z);
    const got = (q: Took, e: 'take' | 'catch', { x, y, z }: { x: number; y: number; z: number }) => {
      const was = this.shown!;
      if ((was.players.find(p => p.id === this.me)?.kinds.length ?? rules.FULL) >= rules.FULL) return;
      this.took.push(q);
      this.show();
      this.tell.happened({ e, id: this.me!, p: [x, y, z] }, was, 0);
    };
    for (let i = 0; i < pegs.length; i++) {
      if (far(pegs[i]) < rules.REACH && rules.hung(this.shown!.pegs, i))
        got({ peg: i, loose: -1, kind: pegs[i].kind, seq }, 'take', pegs[i]);
    }
    for (let i = loose.length - 1; i >= 0; i--) {
      const l = loose[i];
      // Said to be where it was in the last view, which is how its color is known.
      if (far(falling(l, then, a)) < rules.CATCH - NEARER && !(this.lost.has(l.id) && then - l.t < rules.VICTIM + TICK))
        got({ peg: -1, loose: l.id, kind: l.kind, seq }, 'catch', falling(l, v!.time, a));
    }
  }
  /** What is on our line is delivered as we reach the hoop, if it will still be there when the server has us there. */
  private bring(me: physics.Body, seq: number) {
    const v = this.view_!;
    const was = this.shown!;
    const n = was.players.find(p => p.id === this.me)?.kinds.length;
    const h = land.spots()[v.hoop.at];
    if (
      !n ||
      this.gave ||
      Math.hypot(h.x - me.x, h.y - me.y, h.z - me.z) > land.HOOP - 0.2 ||
      Math.min(v.hoop.left, v.left) < (seq - this.acked) * TICK + SURE
    )
      return;
    this.gave = { n, seq };
    this.show();
    this.tell.happened({ e: 'bank', id: this.me!, n, p: [h.x, h.y, h.z] }, was, 0);
  }
  view(v: rules.View, own: rules.Own, now: number) {
    // Views say when to the thousandth, but it is always a whole tick.
    const time = Math.round(v.time / TICK) * TICK;
    const was = this.shown;
    const gap = time - this.heard > 0.5;
    const asleep = this.asleep(now);
    this.heard = time;
    this.view_ = v;
    this.clock.heard(time, now);
    if (Number.isNaN(this.clock.time)) this.clock.run(now, 0);
    this.swap(v);
    for (const p of v.players) {
      if (p.id !== this.me) {
        let k = this.tracks.get(p.id);
        if (!k) this.tracks.set(p.id, (k = new Track()));
        k.add(time, p, this.moment);
      }
    }
    // The way they came, for whoever's isn't known.
    for (const { id, pts } of v.trails ?? []) {
      const d = this.drawn(id);
      if (!gap && d.trail.pts.length > 1) continue;
      d.trail.pts = Array.from({ length: pts.length / 3 }, (_, i) => ({
        x: pts[i * 3],
        y: pts[i * 3 + 1],
        z: pts[i * 3 + 2],
      }));
      d.life = v.players.find(p => p.id === id)?.life ?? -1;
    }
    this.ahead.snap(own, v.phase === 'play' && this.me !== null);
    const fresh = v.loose?.filter(l => !this.fallen.some(o => o.id === l.id)) ?? [];
    const told: { e: rules.Event; held: number; fall?: Later }[] = [];
    if (v.loose) this.fallen = v.loose;
    for (const e of v.events) {
      // What we took and delivered has been shown already.
      if ((e.e === 'take' || e.e === 'catch') && e.id === this.me) {
        const { pegs, took } = this;
        const i = took.findIndex(q =>
          e.e === 'catch'
            ? q.loose >= 0 && !this.fallen.some(l => l.id === q.loose)
            : q.peg >= 0 && Math.hypot(pegs[q.peg].x - e.p[0], pegs[q.peg].y - e.p[1], pegs[q.peg].z - e.p[2]) < 0.2,
        );
        if (i >= 0) {
          took.splice(i, 1);
          continue;
        }
      }
      if (e.e === 'bank' && e.id === this.me && this.gave) {
        this.gave = null;
        continue;
      }
      const id = e.e === 'cut' ? e.on : 'id' in e ? e.id : 0;
      const held = id === this.me ? this.took.length : 0;
      if (e.e !== 'cut' && e.e !== 'crash') {
        told.push({ e, held });
        continue;
      }
      const fall = {
        at: time,
        e,
        id,
        kinds: was?.players.find(p => p.id === id)?.kinds ?? '',
        fell: fresh.splice(0, e.n).map(l => l.id),
        held,
      };
      if (id === this.me) {
        for (const f of fall.fell) this.lost.add(f);
      }
      // What we did ourselves is seen at once, and so is everything if nobody is looking.
      if (asleep || id === this.me || (e.e === 'cut' && e.by === this.me)) told.push({ e, held, fall });
      else this.later.push(fall);
    }
    const denied = (seq: number) => v.phase !== 'play' || !own.me || own.ack >= seq + DENIED;
    this.took = this.took.filter(q => !denied(q.seq));
    if (this.gave && denied(this.gave.seq)) this.gave = null;
    this.acked = own.ack;
    this.show();
    for (const { e, held, fall } of told) {
      if (fall) this.drop(fall);
      this.tell.happened(e, was, held);
    }
    for (const id of this.all.keys()) {
      if (!v.players.some(p => p.id === id)) {
        this.all.delete(id);
        this.tracks.delete(id);
        this.tell.gone(id);
      }
    }
    // The lines are kept up though nobody is looking, or they would be in a heap when somebody is.
    if (asleep) {
      this.ahead.settle();
      this.fly(now, Math.min(1, now - this.flown), 1);
    }
  }
  /** A seat that is somebody else's goes on where it was. */
  private swap(v: rules.View) {
    for (const p of v.players) {
      if (this.all.has(p.id) || !this.all.size) continue;
      for (const [id, d] of this.all) {
        const last = this.tracks.get(id)?.newest;
        if (
          id === this.me ||
          p.id === this.me ||
          !last ||
          last.life !== p.life ||
          v.players.some(q => q.id === id) ||
          Math.hypot(last.numbers[0] - p.p[0], last.numbers[1] - p.p[1], last.numbers[2] - p.p[2]) > 12
        )
          continue;
        this.all.delete(id);
        this.all.set(p.id, d);
        this.tracks.set(p.id, this.tracks.get(id)!);
        this.tracks.delete(id);
        for (const l of this.later) {
          if (l.id === id) l.id = p.id;
        }
        this.tell.renamed(id, p.id);
        break;
      }
    }
  }
  private show() {
    const { later, took, gave, view_: v } = this;
    if (!later.length && !took.length && !gave) {
      this.shown = v;
      this.loose = this.fallen;
      return;
    }
    const mine = took.map(q => q.kind).join('');
    this.shown = {
      ...v!,
      players: v!.players.map(p => {
        const l = later.find(l => l.id === p.id);
        return l
          ? { ...p, kinds: l.kinds }
          : p.id === this.me
            ? { ...p, kinds: (p.kinds + mine).slice(gave?.n), score: p.score + (gave?.n ?? 0) }
            : p;
      }),
    };
    if (gave && v!.teams.length) {
      const { team } = v!.players.find(p => p.id === this.me)!;
      this.shown.teams = v!.teams.map((n, i) => (i === team ? n + gave.n : n));
    }
    if (took.length)
      this.shown.pegs = rules.packed(this.pegs.map((_, i) => rules.hung(v!.pegs, i) && !took.some(q => q.peg === i)));
    this.loose = this.fallen.filter(l => !later.some(n => n.fell.includes(l.id)) && !took.some(q => q.loose === l.id));
  }
  /** Falls from where it is seen to hang, not from where the server had it. */
  private drop({ id, fell, held }: Later) {
    const d = this.all.get(id);
    const now = this.time;
    if (d && fell.length)
      fell.forEach((f, j) => {
        const l = this.fallen.find(l => l.id === f);
        const o = d.hang.length - (fell.length - j + held) * 3;
        if (!l || o < 3) return;
        const a = falling(l, now);
        const x = d.hang[o] - a.x;
        const y = d.hang[o + 1] - a.y;
        const z = d.hang[o + 2] - a.z;
        if (Math.hypot(x, y, z) < 40) this.from.set(f, { x, y, z, t: now });
      });
    for (const f of this.from.keys()) {
      if (!this.fallen.some(l => l.id === f)) this.from.delete(f);
    }
    for (const f of this.lost) {
      if (!this.fallen.some(l => l.id === f)) this.lost.delete(f);
    }
  }
  /**
   * Where a falling piece is to be drawn, and for how long it has been seen to fall. The same one every time, written
   * over.
   */
  fall(l: rules.Loose) {
    const a = this.down;
    const o = this.from.get(l.id);
    falling(l, this.time, a);
    a.age = Math.max(0, this.time - (o ?? l).t);
    const u = a.age / JOIN;
    if (o && u < 1) {
      const k = 1 - u * u * (3 - 2 * u);
      a.x += o.x * k;
      a.y += o.y * k;
      a.z += o.z * k;
    }
    return a;
  }
  /**
   * Every frame, `part` of the way through this tick. Nobody is moved if they aren't `flying`, as when it is all over.
   */
  frame(now: number, dt: number, part: number, flying: boolean) {
    this.framed = now;
    if (flying) this.fly(now, dt, part);
    else this.clock.run(now, dt);
    // Before the lines are drawn without it.
    const { later, moment } = this;
    while (later.length && (later[0].at <= moment || !flying)) {
      const l = later.shift()!;
      const was = this.shown;
      this.drop(l);
      this.show();
      this.tell.happened(l.e, was, 0);
    }
    if (flying) {
      for (const p of this.shown!.players) {
        const d = this.drawn(p.id);
        if (d.on) d.trail.hang(d.x, d.y, d.z, p.kinds.length, d.hang);
      }
    }
  }
  private fly(now: number, dt: number, part: number) {
    this.flown = now;
    this.clock.run(now, dt);
    const { spot: s, moment } = this;
    for (const p of this.shown!.players) {
      const d = this.drawn(p.id);
      if (p.id === this.me) {
        const m = this.ahead.at(part, dt);
        // Once it has hit something it is no more, whether or not the server has said so yet.
        d.on = !!m && !this.ahead.crashed;
        if (!m || !d.on) continue;
        if (d.life !== this.ahead.life) {
          d.trail.reset();
          d.life = this.ahead.life;
        }
        d.x = m.x;
        d.y = m.y;
        d.z = m.z;
        d.yaw = m.yaw;
        d.pitch = m.pitch;
        d.w = m.w;
        d.roll = m.roll;
        d.side = m.side;
        d.v = m.v;
        d.flags = p.f;
      } else {
        d.on = !!this.tracks.get(p.id)?.draw(moment, dt, s);
        if (!d.on) continue;
        if (d.life !== s.life) d.trail.reset();
        else if (dt)
          d.v += (clamp(Math.hypot(s.x - d.x, s.y - d.y, s.z - d.z) / dt, 0, 120) - d.v) * Math.min(1, dt * 4);
        Object.assign(d, s);
      }
      // The line follows on behind, so nothing on its way may be in front, as it is after being put back a little.
      const { pts } = d.trail;
      const fx = -Math.sin(d.yaw);
      const fz = -Math.cos(d.yaw);
      while (
        pts.length &&
        (pts[0].x - d.x) * fx + (pts[0].z - d.z) * fz > 0 &&
        Math.hypot(pts[0].x - d.x, pts[0].z - d.z) < 40
      )
        pts.shift();
      d.trail.push(d.x, d.y, d.z);
    }
  }
  /** Back on a new connection to the same match. */
  rejoined() {
    this.ahead.restart();
    this.took = [];
    this.gave = null;
    this.acked = 0;
  }
}
