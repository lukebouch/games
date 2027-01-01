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

type Point = { x: number; y: number; z: number };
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
/** What a view has to tell of at once, with how much on our line only we know of yet if it was ours. */
type News = { e: rules.Event; held: number; fall?: Later };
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
const metres = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

export class Aloft {
  readonly all = new Map<number, Drawn>();
  readonly ahead = new Ahead();
  /** The last view, but for what befell others and isn't to be seen yet, and what is falling in it. */
  shown: rules.View | null = null;
  loose: rules.Loose[] = [];
  private clock = new Clock();
  private tracks = new Map<number, Track>();
  private spot = place();
  /** The last view, just as it came. */
  private told: rules.View | null = null;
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
  /** Seconds until the match starts, evenly, however views come. */
  get untilStart() {
    const { shown } = this;
    return shown?.phase === 'ready' ? Math.max(0, shown.time + shown.left - this.time) : 0;
  }
  /** Nobody is looking, as in a tab in the background. */
  private asleep(now: number) {
    return now - this.framed > ASLEEP;
  }
  drawn(id: number) {
    let drawn = this.all.get(id);
    if (!drawn) {
      drawn = { ...place(), v: physics.CRUISE, on: false, life: -1, trail: new Trail(), hang: [] };
      this.all.set(id, drawn);
    }
    return drawn;
  }

  /**
   * One tick of our own controls. Gives back what to send. What we fly by is ours at once, as the server nearly always
   * says too.
   */
  tick(controls: physics.Control) {
    const sent = this.ahead.tick(controls);
    const { me, crashed } = this.ahead;
    if (me && !crashed && !this.told?.rally) {
      this.reach(me, sent.seq);
      this.bring(me, sent.seq);
    }
    return sent;
  }
  /** Takes and catches whatever is within reach, in the order the server will. */
  private reach(me: physics.Body, seq: number) {
    const { pegs, loose, spare } = this;
    const { time } = this.told!;
    const then = time + (seq - this.acked) * TICK;
    for (let i = 0; i < pegs.length; i++) {
      if (metres(pegs[i], me) < rules.REACH && rules.hung(this.shown!.pegs, i))
        this.have('take', { peg: i, loose: -1, kind: pegs[i].kind, seq }, pegs[i]);
    }
    for (let i = loose.length - 1; i >= 0; i--) {
      const piece = loose[i];
      if (metres(falling(piece, then, spare), me) >= rules.CATCH - NEARER) continue;
      if (this.lost.has(piece.id) && then - piece.t < rules.VICTIM + TICK) continue;
      // Said to be where it was in the last view, which is how its color is known.
      this.have('catch', { peg: -1, loose: piece.id, kind: piece.kind, seq }, falling(piece, time, spare));
    }
  }
  /** Something goes on our line, if there is room. */
  private have(e: 'take' | 'catch', took: Took, { x, y, z }: Point) {
    const was = this.shown!;
    if ((was.players.find(p => p.id === this.me)?.kinds.length ?? rules.FULL) >= rules.FULL) return;
    this.took.push(took);
    this.show();
    this.tell.happened({ e, id: this.me!, p: [x, y, z] }, was, 0);
  }
  /** What is on our line is delivered as we reach the hoop, if it will still be there when the server has us there. */
  private bring(me: physics.Body, seq: number) {
    const view = this.told!;
    const was = this.shown!;
    const n = was.players.find(p => p.id === this.me)?.kinds.length;
    const hoop = land.spots()[view.hoop.at];
    if (!n || this.gave || metres(hoop, me) > land.HOOP - 0.2) return;
    if (Math.min(view.hoop.left, view.left) < (seq - this.acked) * TICK + SURE) return;
    this.gave = { n, seq };
    this.show();
    this.tell.happened({ e: 'bank', id: this.me!, n, p: [hoop.x, hoop.y, hoop.z] }, was, 0);
  }
  view(view: rules.View, own: rules.Own, now: number) {
    // Views say when to the thousandth, but it is always a whole tick.
    const time = Math.round(view.time / TICK) * TICK;
    const was = this.shown;
    const gap = time - this.heard > 0.5;
    const asleep = this.asleep(now);
    this.heard = time;
    this.told = view;
    this.clock.heard(time, now);
    if (Number.isNaN(this.clock.time)) this.clock.run(now, 0);
    this.swap(view);
    this.follow(view, time);
    this.retrace(view, gap);
    this.ahead.snap(own, view.phase === 'play' && this.me !== null);
    const news = this.sift(view, was, time, asleep);
    this.settleUp(view, own);
    this.show();
    for (const { e, held, fall } of news) {
      if (fall) this.drop(fall);
      this.tell.happened(e, was, held);
    }
    this.forget(view);
    // The lines are kept up though nobody is looking, or they would be in a heap when somebody is.
    if (asleep) {
      this.ahead.settle();
      this.fly(now, Math.min(1, now - this.flown), 1);
    }
  }
  /** Notes where everyone else has got to. */
  private follow(view: rules.View, time: number) {
    for (const p of view.players) {
      if (p.id === this.me) continue;
      let track = this.tracks.get(p.id);
      if (!track) this.tracks.set(p.id, (track = new Track()));
      track.add(time, p, this.moment);
    }
  }
  /** The way they came, for whoever's isn't known, or everyone's after a `gap`. */
  private retrace(view: rules.View, gap: boolean) {
    for (const { id, pts } of view.trails ?? []) {
      const drawn = this.drawn(id);
      if (!gap && drawn.trail.pts.length > 1) continue;
      drawn.trail.pts = Array.from({ length: pts.length / 3 }, (_, i) => ({
        x: pts[i * 3],
        y: pts[i * 3 + 1],
        z: pts[i * 3 + 2],
      }));
      drawn.life = view.players.find(p => p.id === id)?.life ?? -1;
    }
  }
  /** What there is to tell of at once in a view. What befell others is kept until they are drawn where it did. */
  private sift(view: rules.View, was: rules.View | null, time: number, asleep: boolean): News[] {
    const fresh = view.loose?.filter(l => !this.fallen.some(f => f.id === l.id)) ?? [];
    const news: News[] = [];
    if (view.loose) this.fallen = view.loose;
    for (const e of view.events) {
      if (this.alreadyShown(e)) continue;
      const id = e.e === 'cut' ? e.on : 'id' in e ? e.id : 0;
      const held = id === this.me ? this.took.length : 0;
      if (e.e !== 'cut' && e.e !== 'crash') {
        news.push({ e, held });
        continue;
      }
      const kinds = was?.players.find(p => p.id === id)?.kinds ?? '';
      const fall: Later = { at: time, e, id, kinds, fell: fresh.splice(0, e.n).map(l => l.id), held };
      if (id === this.me) {
        for (const piece of fall.fell) this.lost.add(piece);
      }
      // What we did ourselves is seen at once, and so is everything if nobody is looking.
      if (asleep || id === this.me || (e.e === 'cut' && e.by === this.me)) news.push({ e, held, fall });
      else this.later.push(fall);
    }
    return news;
  }
  /** Whether it is something we took or delivered, which isn't told twice. */
  private alreadyShown(e: rules.Event) {
    if (!('id' in e) || e.id !== this.me) return false;
    if (e.e === 'bank' && this.gave) {
      this.gave = null;
      return true;
    }
    if (e.e !== 'take' && e.e !== 'catch') return false;
    const { pegs, took } = this;
    const [x, y, z] = e.p;
    const i = took.findIndex(t =>
      e.e === 'catch'
        ? t.loose >= 0 && !this.fallen.some(l => l.id === t.loose)
        : t.peg >= 0 && metres(pegs[t.peg], { x, y, z }) < 0.2,
    );
    if (i >= 0) took.splice(i, 1);
    return i >= 0;
  }
  /** Lets go of what we thought we had, where the server has seen as much of our controls and says otherwise. */
  private settleUp(view: rules.View, own: rules.Own) {
    const denied = (seq: number) => view.phase !== 'play' || !own.me || own.ack >= seq + DENIED;
    this.took = this.took.filter(t => !denied(t.seq));
    if (this.gave && denied(this.gave.seq)) this.gave = null;
    this.acked = own.ack;
  }
  private forget(view: rules.View) {
    for (const id of this.all.keys()) {
      if (view.players.some(p => p.id === id)) continue;
      this.all.delete(id);
      this.tracks.delete(id);
      this.tell.gone(id);
    }
  }
  /** A seat that is somebody else's goes on where it was. */
  private swap(view: rules.View) {
    if (!this.all.size) return;
    for (const p of view.players) {
      if (this.all.has(p.id) || p.id === this.me) continue;
      for (const [id, drawn] of this.all) {
        if (id === this.me || view.players.some(o => o.id === id) || !this.sameSeat(id, p)) continue;
        this.all.delete(id);
        this.all.set(p.id, drawn);
        this.tracks.set(p.id, this.tracks.get(id)!);
        this.tracks.delete(id);
        for (const fall of this.later) {
          if (fall.id === id) fall.id = p.id;
        }
        this.tell.renamed(id, p.id);
        break;
      }
    }
  }
  /** Whether `p` is where the plane of `id` was last seen, in the same life. */
  private sameSeat(id: number, p: rules.Plane) {
    const last = this.tracks.get(id)?.newest;
    if (!last || last.life !== p.life) return false;
    const [x, y, z] = last.numbers;
    return Math.hypot(x - p.p[0], y - p.p[1], z - p.p[2]) <= 12;
  }
  /** Works out what is to be seen: the last view, less what isn't yet, and with what only we know of. */
  private show() {
    const { later, took, gave, told: view } = this;
    if (!later.length && !took.length && !gave) {
      this.shown = view;
      this.loose = this.fallen;
      return;
    }
    this.shown = { ...view!, players: view!.players.map(p => this.asShown(p)) };
    if (gave && view!.teams.length) {
      const { team } = view!.players.find(p => p.id === this.me)!;
      this.shown.teams = view!.teams.map((n, i) => (i === team ? n + gave.n : n));
    }
    if (took.length)
      this.shown.pegs = rules.packed(
        this.pegs.map((_, i) => rules.hung(view!.pegs, i) && !took.some(t => t.peg === i)),
      );
    this.loose = this.fallen.filter(l => !later.some(f => f.fell.includes(l.id)) && !took.some(t => t.loose === l.id));
  }
  private asShown(p: rules.Plane): rules.Plane {
    const { took, gave } = this;
    const fall = this.later.find(l => l.id === p.id);
    if (fall) return { ...p, kinds: fall.kinds };
    if (p.id !== this.me) return p;
    const mine = took.map(t => t.kind).join('');
    return { ...p, kinds: (p.kinds + mine).slice(gave?.n), score: p.score + (gave?.n ?? 0) };
  }
  /** Falls from where it is seen to hang, not from where the server had it. */
  private drop({ id, fell, held }: Later) {
    const hang = this.all.get(id)?.hang;
    const now = this.time;
    fell.forEach((which, i) => {
      const piece = this.fallen.find(l => l.id === which);
      if (!hang || !piece) return;
      const at = hang.length - (fell.length - i + held) * 3;
      if (at < 3) return;
      const is = falling(piece, now);
      const x = hang[at] - is.x;
      const y = hang[at + 1] - is.y;
      const z = hang[at + 2] - is.z;
      if (Math.hypot(x, y, z) < 40) this.from.set(which, { x, y, z, t: now });
    });
    const known = (which: number) => this.fallen.some(l => l.id === which);
    for (const which of this.from.keys()) {
      if (!known(which)) this.from.delete(which);
    }
    for (const which of this.lost) {
      if (!known(which)) this.lost.delete(which);
    }
  }
  /**
   * Where a falling piece is to be drawn, and for how long it has been seen to fall. The same one every time, written
   * over.
   */
  fall(piece: rules.Loose) {
    const { down } = this;
    const hung = this.from.get(piece.id);
    falling(piece, this.time, down);
    down.age = Math.max(0, this.time - (hung ?? piece).t);
    const u = down.age / JOIN;
    if (hung && u < 1) {
      const left = 1 - u * u * (3 - 2 * u);
      down.x += hung.x * left;
      down.y += hung.y * left;
      down.z += hung.z * left;
    }
    return down;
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
      const fall = later.shift()!;
      const was = this.shown;
      this.drop(fall);
      this.show();
      this.tell.happened(fall.e, was, 0);
    }
    if (!flying) return;
    for (const p of this.shown!.players) {
      const drawn = this.drawn(p.id);
      if (drawn.on) drawn.trail.hang(drawn.x, drawn.y, drawn.z, p.kinds.length, drawn.hang);
    }
  }
  private fly(now: number, dt: number, part: number) {
    this.flown = now;
    this.clock.run(now, dt);
    for (const p of this.shown!.players) {
      const drawn = this.drawn(p.id);
      drawn.on = p.id === this.me ? this.flyOurs(drawn, p.f, part, dt) : this.flyOther(drawn, p.id, dt);
      if (!drawn.on) continue;
      dropAhead(drawn);
      drawn.trail.push(drawn.x, drawn.y, drawn.z);
    }
  }
  private flyOurs(drawn: Drawn, flags: number, part: number, dt: number) {
    const me = this.ahead.at(part, dt);
    // Once it has hit something it is no more, whether or not the server has said so yet.
    if (!me || this.ahead.crashed) return false;
    if (drawn.life !== this.ahead.life) {
      drawn.trail.reset();
      drawn.life = this.ahead.life;
    }
    drawn.x = me.x;
    drawn.y = me.y;
    drawn.z = me.z;
    drawn.yaw = me.yaw;
    drawn.pitch = me.pitch;
    drawn.w = me.w;
    drawn.roll = me.roll;
    drawn.side = me.side;
    drawn.v = me.v;
    drawn.flags = flags;
    return true;
  }
  private flyOther(drawn: Drawn, id: number, dt: number) {
    const { spot } = this;
    if (!this.tracks.get(id)?.draw(this.moment, dt, spot)) return false;
    if (drawn.life !== spot.life) drawn.trail.reset();
    else if (dt) {
      const speed = clamp(metres(spot, drawn) / dt, 0, 120);
      drawn.v += (speed - drawn.v) * Math.min(1, dt * 4);
    }
    Object.assign(drawn, spot);
    return true;
  }
  /** Back on a new connection to the same match. */
  rejoined() {
    this.ahead.restart();
    this.took = [];
    this.gave = null;
    this.acked = 0;
  }
}
/** The line follows on behind, so nothing on its way may be in front, as it is after being put back a little. */
function dropAhead({ x, z, yaw, trail: { pts } }: Drawn) {
  const noseX = -Math.sin(yaw);
  const noseZ = -Math.cos(yaw);
  while (
    pts.length &&
    (pts[0].x - x) * noseX + (pts[0].z - z) * noseZ > 0 &&
    Math.hypot(pts[0].x - x, pts[0].z - z) < 40
  )
    pts.shift();
}
