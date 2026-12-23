// Where everyone is as you see them: your own plane ahead of the server, everyone else a little behind it, where there is a view on either side to go by, and what falls in between. Loads without three.js.
import * as G from './rules.ts';
import * as L from './land.ts';
import * as P from './physics.ts';
import type { Drawn } from './drawn.ts';
import { Ease } from './ease.ts';
import { GAP, LEAD, Trail, falling } from './line.ts';
import { Ahead } from './predict.ts';
import { TICK } from '../../shared/protocol.ts';
import { clamp, turn } from '../../kit/math.ts';

/** Others are drawn at least this far behind, and as far as this if their views come unevenly, a few hundredths of a second slower or faster until they are. */
const BEHIND = 0.1, FURTHEST = 0.2, SLEW = 0.03;
/** When views are late, the others fly on as they were for this long, and then slow down and stop. */
const ON = 0.3, STOP = 0.2;
/** With no frame drawn for this long, nobody is looking. */
const ASLEEP = 0.3;
/** How long what falls takes to get from where it was seen to hang to where it is. */
const JOIN = 0.6;
/** Further than this and something isn't put right but somewhere else. */
const JUMP = 24;
/** When the server has used this many more of our controls and says nothing of what we took, somebody else had it first. */
const DENIED = 12;

/** The server's clock, read off when views come but running as evenly as frames do. If it didn't, everything that flies by would shiver. */
class Clock {
  time = NaN;
  /** How much later than the quickest nearly all views come. */
  late = 0;
  private off = Infinity;
  heard(time: number, now: number) {
    const o = now - time;
    this.off = Math.min(this.off + 0.00005, o);
    this.late = Math.max(0, this.late + (o - this.off > this.late ? 0.004 : -0.0002));
  }
  run(now: number, dt: number) {
    const to = now - this.off, by = to - this.time;
    this.time = Math.abs(by) < 0.25 ? this.time + dt * (1 + clamp(by * 2, -SLEW, SLEW)) : to;
  }
}
/** One plane in one view. `p` is as in the view, but `yaw` goes on past half a turn. */
type Seen = { t: number; life: number; f: number; p: number[] };
type Place = { x: number; y: number; z: number; yaw: number; pitch: number; w: number; roll: number; side: number; f: number; life: number };
const place = (): Place => ({ x: 0, y: 0, z: 0, yaw: 0, pitch: 0, w: 0, roll: 0, side: 1, f: 0, life: 0 });
const AXES = ['x', 'y', 'z', 'yaw', 'pitch', 'w'] as const, YAW = 3, W = 5, ROLL = 6, KEEP = 12;
/** The way someone else has flown, as a smooth curve through where the views had them. */
export class Track {
  private seen: Seen[] = [];
  private off = new Ease(AXES.length, 10); private life = 0;
  private a = place(); private b = place(); private c = place(); private d = place();
  get newest() { return this.seen.at(-1); }
  /** Another view of them. What is drawn at `t` doesn't jump, though this may show that they weren't quite where we thought. */
  add(time: number, { p, f, life }: G.Plane, t: number) {
    if (time <= (this.newest?.t ?? -Infinity)) return;
    const { seen, a, b, c, d } = this, last = seen.at(-1), was = !!last && last.life === life && this.at(t, a) && this.at(t - TICK, b);
    // How they got here while nothing was heard isn't known.
    if (last && time - last.t > ON + STOP) seen.length = 0;
    // Told twice of the same moment, the last word counts, as nothing can be worked out from no time at all.
    if (last?.t === time) seen.pop();
    const s = seen.length < KEEP ? { t: 0, life: 0, f: 0, p: [0, 0, 0, 0, 0, 0, 0] } : seen.shift()!;
    s.t = time; s.life = life; s.f = f;
    for (let i = 0; i < p.length; i++) s.p[i] = p[i];
    if (last) s.p[YAW] = last.p[YAW] + turn(p[YAW] - last.p[YAW]);
    seen.push(s);
    if (!was || !this.at(t, c) || !this.at(t - TICK, d) || Math.hypot(a.x - c.x, a.y - c.y, a.z - c.z) > JUMP) return;
    for (let i = 0; i < AXES.length; i++) { const k = AXES[i]; this.off.shift(i, a[k] - c[k], (a[k] - b[k] - c[k] + d[k]) / TICK); }
  }
  /** How fast number `j` was changing at view `i`, from the views on either side, or if it is the last, as it was coming to. */
  private pace(i: number, j: number): number {
    const { seen } = this, s = seen[i], a = seen[i - 1], b = seen[i + 1], before = a && a.life === s.life && !(a.f & G.IS_OUT), after = b && b.life === s.life;
    if (j === YAW) return s.p[W];
    if (before && after) return (b.p[j] - a.p[j]) / (b.t - a.t);
    if (after) return (b.p[j] - s.p[j]) / (b.t - s.t);
    if (!before) return 0;
    const v = (s.p[j] - a.p[j]) / (s.t - a.t), q = seen[i - 2];
    return q && q.life === s.life && !(q.f & G.IS_OUT) ? 2 * v - (s.p[j] - q.p[j]) / (s.t - q.t) : v;
  }
  /** Where they were at `t` as far as the views say, into `o`. False if they weren't flying. */
  at(t: number, o: Place): boolean {
    const { seen } = this;
    let i = seen.length - 1;
    while (i > 0 && seen[i].t > t) i--;
    const a = seen[i], b = seen[i + 1];
    if (!a) return false;
    o.f = a.f; o.life = a.life;
    if (a.f & G.IS_OUT) return false;
    t -= a.t;
    const rolled = b && b.p[ROLL] > a.p[ROLL] ? b.p[ROLL] + b.t - a.t - t : Infinity;
    if (rolled <= P.ROLL_REST) { o.roll = rolled; o.side = b.f & G.LEFT ? -1 : 1; } else { o.roll = clamp(a.p[ROLL] - t, 0, P.ROLL_REST); o.side = a.f & G.LEFT ? -1 : 1; }
    if (b && b.life === a.life && t >= 0) {
      const h = b.t - a.t, u = t / h, v = 1 - u;
      for (let j = 0; j < AXES.length; j++) o[AXES[j]] = (1 + 2 * u) * v * v * a.p[j] + u * v * v * h * this.pace(i, j) + u * u * (3 - 2 * u) * b.p[j] - u * u * v * h * this.pace(i + 1, j);
      return true;
    }
    // Nothing after it, or before: round the turn they were in.
    if (t > ON) t = ON + STOP * (1 - Math.exp((ON - t) / STOP));
    const w = a.p[W], vx = this.pace(i, 0), vz = this.pace(i, 2), s = Math.abs(w) > 1e-3 ? Math.sin(w * t) / w : t, c = Math.abs(w) > 1e-3 ? (1 - Math.cos(w * t)) / w : 0;
    o.x = a.p[0] + vx * s + vz * c; o.y = a.p[1] + this.pace(i, 1) * t; o.z = a.p[2] + vz * s - vx * c;
    o.yaw = a.p[YAW] + w * t; o.pitch = a.p[4]; o.w = w;
    return true;
  }
  /** Where to draw them at `t`. */
  draw(t: number, dt: number, o: Place) {
    const { off } = this;
    off.fade(dt);
    const up = this.at(t, o);
    if (!up || o.life !== this.life) off.clear();
    this.life = o.life;
    if (!up) return false;
    for (let i = 0; i < AXES.length; i++) o[AXES[i]] += off.get(i);
    return true;
  }
}

type Fall = Extract<G.Event, { e: 'cut' | 'crash' }>;
/** Something that befell others, kept until they are drawn where it did: whose line it was, how that was before, and what fell off it. */
type Later = { at: number; e: Fall; id: number; kinds: string; fell: number[] };
export type Told = {
  /** Something has, and is to be seen now. `was` is how everything was shown before. */
  happened(e: G.Event, was: G.View | null): void;
  /** A seat is somebody else's from now on, or nobody's. */
  renamed(from: number, to: number): void; gone(id: number): void;
};
export class Aloft {
  readonly all = new Map<number, Drawn>();
  readonly ahead = new Ahead();
  /** The last view, but for what befell others and isn't to be seen yet, and what is falling in it. */
  shown: G.View | null = null;
  loose: G.Loose[] = [];
  private clock = new Clock();
  private behind = BEHIND;
  private tracks = new Map<number, Track>();
  private spot = place();
  private view_: G.View | null = null; private fallen: G.Loose[] = [];
  private later: Later[] = [];
  /** What we have taken off washing lines and the server hasn't said so yet, by its number there: with which of our controls. */
  private took = new Map<number, number>(); private pegs = L.pegs();
  /** Where each falling piece was seen to hang, from where it was, and when it was let go. */
  private from = new Map<number, { x: number; y: number; z: number; t: number }>();
  private down = { x: 0, y: 0, z: 0, down: false, age: 0 };
  /** When a frame was last drawn, everyone last moved, and a view last came, that by the server's clock. */
  private framed = -Infinity; private flown = -Infinity; private heard = -Infinity;
  private me: number | null;
  private tell: Told;
  /** `me` is whose plane is flown from here, if anyone's. */
  constructor(me: number | null, tell: Told) { this.me = me; this.tell = tell; }

  /** The server's clock now. */
  get time() { return this.clock.time; }
  /** The moment others are drawn in. */
  get moment() { return this.clock.time - this.behind; }
  /** Nobody is looking, as in a tab in the background. */
  asleep(now: number) { return now - this.framed > ASLEEP; }
  drawn(id: number) { let d = this.all.get(id); if (!d) this.all.set(id, d = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, w: 0, roll: 0, side: 1, v: P.CRUISE, f: 0, on: false, life: -1, trail: new Trail(), hang: [] }); return d; }

  /** One tick of our own controls. Gives back what to send. What we fly by is ours at once, as the server nearly always says too. */
  tick(k: P.Control) {
    const sent = this.ahead.tick(k, true), { pegs, me: id, ahead: { me, crashed } } = this;
    if (me && !crashed) for (let i = 0; i < pegs.length; i++) {
      const g = pegs[i], x = g.x - me.x, y = g.y - me.y, z = g.z - me.z;
      if (x * x + y * y + z * z >= G.REACH ** 2) continue;
      const was = this.shown!, p = was.players.find(p => p.id === id);
      if (!p || p.kinds.length >= G.FULL || !(parseInt(was.pegs[Math.floor(i / L.PEGS)], 32) >> i % L.PEGS & 1)) continue;
      this.took.set(i, sent.seq); this.show();
      this.tell.happened({ e: 'take', id: p.id, p: [g.x, g.y, g.z] }, was);
    }
    return sent;
  }
  view(v: G.View, own: G.Own, now: number) {
    // Views say when to the thousandth, but it is always a whole tick.
    const time = Math.round(v.time / TICK) * TICK, was = this.shown, gap = time - this.heard > 0.5, asleep = this.asleep(now), known = this.fallen;
    this.heard = time; this.view_ = v;
    this.clock.heard(time, now);
    if (Number.isNaN(this.clock.time)) this.clock.run(now, 0);
    this.swap(v);
    for (const p of v.players) if (p.id !== this.me) { let k = this.tracks.get(p.id); if (!k) this.tracks.set(p.id, k = new Track()); k.add(time, p, this.moment); }
    if (v.loose) this.fallen = v.loose;
    // The way they came, for whoever's isn't known.
    for (const t of v.trails ?? []) { const d = this.drawn(t.id), { trail } = d; if (!gap && trail.pts.length > 1) continue; trail.pts = []; for (let i = 0; i + 2 < t.pts.length; i += 3) trail.pts.push({ x: t.pts[i], y: t.pts[i + 1], z: t.pts[i + 2] }); d.life = v.players.find(p => p.id === t.id)?.life ?? -1; }
    this.ahead.snap(own, v.phase === 'play' && this.me !== null);
    const news: Later[] = [], fresh = v.loose ? v.loose.filter(l => !known.some(o => o.id === l.id)) : [];
    for (const e of v.events) if (e.e === 'cut' || e.e === 'crash') { const id = e.e === 'cut' ? e.on : e.id; news.push({ at: time, e, id, kinds: was?.players.find(p => p.id === id)?.kinds ?? '', fell: fresh.splice(0, e.n).map(l => l.id) }); }
    const ours = v.events.filter(e => { if (e.e !== 'take' || e.id !== this.me) return false; const i = this.pegs.findIndex(g => Math.hypot(g.x - e.p[0], g.y - e.p[1], g.z - e.p[2]) < 0.2); return this.took.delete(i); });
    for (const [i, seq] of this.took) if (!own.me || own.ack >= seq + DENIED) this.took.delete(i);
    if (!asleep) for (const n of news) if (n.id !== this.me && (n.e.e === 'crash' || n.e.by !== this.me)) this.later.push(n);
    this.show();
    for (const e of v.events) { const n = news.find(n => n.e === e); if (n && this.later.includes(n) || ours.includes(e)) continue; if (n) this.drop(n); this.tell.happened(e, was); }
    for (const id of this.all.keys()) if (!v.players.some(p => p.id === id)) { this.all.delete(id); this.tracks.delete(id); this.tell.gone(id); }
    // The lines are kept up though nobody is looking, or they would be in a heap when somebody is.
    if (asleep) { this.ahead.settle(); this.fly(now, Math.min(1, now - this.flown), 1); }
  }
  /** A seat that is somebody else's goes on where it was. */
  private swap(v: G.View) {
    for (const p of v.players) {
      if (this.all.has(p.id) || !this.all.size) continue;
      for (const [id, d] of this.all) {
        const last = this.tracks.get(id)?.newest;
        if (id === this.me || p.id === this.me || !last || last.life !== p.life || v.players.some(q => q.id === id) || Math.hypot(last.p[0] - p.p[0], last.p[1] - p.p[1], last.p[2] - p.p[2]) > 12) continue;
        this.all.delete(id); this.all.set(p.id, d);
        this.tracks.set(p.id, this.tracks.get(id)!); this.tracks.delete(id);
        for (const l of this.later) if (l.id === id) l.id = p.id;
        this.tell.renamed(id, p.id);
        break;
      }
    }
  }
  private show() {
    const { later, took, view_: v } = this;
    if (!later.length && !took.size) { this.shown = v; this.loose = this.fallen; return; }
    const mine = [...took.keys()].map(i => this.pegs[i].kind).join('');
    this.shown = { ...v!, players: v!.players.map(p => { const l = later.find(l => l.id === p.id); return l ? { ...p, kinds: l.kinds } : p.id === this.me ? { ...p, kinds: p.kinds + mine } : p; }) };
    if (took.size) this.shown.pegs = [...v!.pegs].map((c, n) => { let on = parseInt(c, 32); for (const i of took.keys()) if (Math.floor(i / L.PEGS) === n) on &= ~(1 << i % L.PEGS); return on.toString(32); }).join('');
    this.loose = this.fallen.filter(l => !later.some(n => n.fell.includes(l.id)));
  }
  /** Falls from where it is seen to hang, not from where the server had it. */
  private drop({ id, fell }: Later) {
    const d = this.all.get(id), now = this.time;
    if (d && fell.length) fell.forEach((f, j) => {
      const l = this.fallen.find(l => l.id === f), o = d.hang.length - (fell.length - j) * 3;
      if (!l || o < 3) return;
      const a = falling(l, now), x = d.hang[o] - a.x, y = d.hang[o + 1] - a.y, z = d.hang[o + 2] - a.z;
      if (Math.hypot(x, y, z) < 40) this.from.set(f, { x, y, z, t: now });
    });
    for (const f of this.from.keys()) if (!this.fallen.some(l => l.id === f)) this.from.delete(f);
  }
  /** Where a falling piece is to be drawn, and for how long it has been seen to fall. The same one every time, written over. */
  fall(l: G.Loose) {
    const a = this.down, o = this.from.get(l.id);
    falling(l, this.time, a);
    a.age = Math.max(0, this.time - (o ?? l).t);
    const u = a.age / JOIN;
    if (o && u < 1) { const k = 1 - u * u * (3 - 2 * u); a.x += o.x * k; a.y += o.y * k; a.z += o.z * k; }
    return a;
  }
  /** Every frame, `part` of the way through this tick. Nobody is moved if they aren't `flying`, as when it is all over. */
  frame(now: number, dt: number, part: number, flying: boolean) {
    this.framed = now;
    if (flying) this.fly(now, dt, part); else this.clock.run(now, dt);
    // Before the lines are drawn without it.
    const { later, moment } = this;
    while (later.length && (later[0].at <= moment || !flying)) { const l = later.shift()!, was = this.shown; this.drop(l); this.show(); this.tell.happened(l.e, was); }
    if (flying) for (const p of this.shown!.players) { const d = this.drawn(p.id); if (d.on) d.trail.hang(d.x, d.y, d.z, p.kinds.length, d.hang); }
  }
  private fly(now: number, dt: number, part: number) {
    this.flown = now;
    this.clock.run(now, dt);
    this.behind += clamp(clamp(this.clock.late + 0.045, BEHIND, FURTHEST) - this.behind, -SLEW * dt, SLEW * dt);
    const { spot: s, moment } = this;
    for (const p of this.shown!.players) {
      const d = this.drawn(p.id);
      if (p.id === this.me) {
        const m = this.ahead.at(part, dt);
        // Once it has hit something it is no more, whether or not the server has said so yet.
        d.on = !!m && !this.ahead.crashed;
        if (!m || !d.on) continue;
        if (d.life !== this.ahead.life) { d.trail.reset(); d.life = this.ahead.life; }
        d.x = m.x; d.y = m.y; d.z = m.z; d.yaw = m.yaw; d.pitch = m.pitch; d.w = m.w; d.roll = m.roll; d.side = m.side; d.v = m.v; d.f = p.f;
      } else {
        d.on = !!this.tracks.get(p.id)?.draw(moment, dt, s);
        if (!d.on) continue;
        if (d.life !== s.life) { d.trail.reset(); d.life = s.life; }
        else if (dt) d.v += (clamp(Math.hypot(s.x - d.x, s.y - d.y, s.z - d.z) / dt, 0, 120) - d.v) * Math.min(1, dt * 4);
        d.x = s.x; d.y = s.y; d.z = s.z; d.yaw = s.yaw; d.pitch = s.pitch; d.w = s.w; d.roll = s.roll; d.side = s.side; d.f = s.f;
      }
      // The line follows on behind, so nothing on its way may be in front, as it is after being put back a little.
      const { pts } = d.trail, fx = -Math.sin(d.yaw), fz = -Math.cos(d.yaw);
      while (pts.length && (pts[0].x - d.x) * fx + (pts[0].z - d.z) * fz > 0 && Math.hypot(pts[0].x - d.x, pts[0].z - d.z) < 40) pts.shift();
      d.trail.push(d.x, d.y, d.z, LEAD + GAP * G.FULL);
    }
  }
  /** Back on a new connection to the same match. */
  rejoined() { this.ahead.restart(); this.took.clear(); }
}
