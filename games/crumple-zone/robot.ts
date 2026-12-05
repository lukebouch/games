// How robots drive: pick someone, come at their side rather than their nose, charge, back straight off and charge again, and stay out
// of the pit, the walls and the oil.
// They see only what everyone is sent, and press the same pedals as people. Also drives for anyone whose connection is down.
import * as P from './physics.ts';
import type { Arena } from './arenas.ts';
import { noseCrush } from './damage.ts';
import { solids, surface } from './ground.ts';
import { CROWN, type Control, type Driven } from './rules.ts';
import { TICK } from '../../shared/protocol.ts';
import { angle, clamp, seeded } from '../../kit/math.ts';
import { isRobot } from '../../kit/robots.ts';

/** What a robot knows about the crown: who wears it, or where it lies. */
export type Crown = { id: number; at: { x: number; y: number } | null };
/** By skill: seconds between second thoughts about whom to go for, how well they lead a moving target, how hard they push the pedal,
 * whether they see a hit coming, how far they keep from the pit, how much they care that someone is nearly wrecked, how much
 * aim wanders, how long they shove before going round for another go, and how much they would rather hit a person than a robot. */
const SKILL = [
  { think: 0.9, lead: 0.3, gas: 0.72, dodge: 0, margin: 3.5, cruel: 0.8, wobble: 0.22, shove: 2.6, people: 0.2 },
  { think: 0.5, lead: 0.75, gas: 0.92, dodge: 0.35, margin: 6, cruel: 1.8, wobble: 0.08, shove: 2, people: 0.45 },
  { think: 0.25, lead: 1, gas: 1, dodge: 0.7, margin: 7, cruel: 2.8, wobble: 0.02, shove: 1.5, people: 0.6 },
];
/** How far ahead it looks for trouble, beyond what its speed carries it. */
const LOOK = 4, LOOK_PER = 0.55;

export class Robot {
  private skill: (typeof SKILL)[number];
  private random: () => number;
  private target = 0;
  private plan = 0;
  /** Seconds a charge has got no nearer, and someone it has just given up chasing. */
  private gaining = 0;
  private shun = 0;
  /** Seconds it has wanted to go and hasn't, and how long it has left of backing out. */
  private stuck = 0;
  private unstick = 0;
  private way = 1;
  /** Which pedal gets it out: 1 backs out, -1 drives out. */
  private out = 1;
  /** A hit it saw coming, and how long it keeps reacting to it. */
  private dodging = 0;
  private dodgeH = 0;
  private aimOff = 0;
  /** Threats already noticed, and for how much longer. */
  private seen = new Map<number, number>();
  /** Seconds left of backing away for a run-up. */
  private backing = 0;
  private backed = 0;
  /** Hunting means lining up on someone's side; a charge is the run in; clearing is getting room for the next one. */
  private mode: 'hunt' | 'charge' | 'clear' = 'hunt';
  private modeT = 0;
  /** Seconds spent shoving someone slowly. */
  private pushing = 0;
  /** Everyone, as last seen. */
  private all: readonly Driven[] = [];
  private arena: Arena | null = null;
  private rules: P.Rules | null = null;
  /** Somewhere to drive off to before turning to charge, and for how much longer. */
  private runup: { x: number; y: number; t: number } | null = null;
  private turning = 0;
  /** Seconds before it may back round again. */
  private rest = 0;
  private escape = 0;
  /** How many times running it has gone round someone's nose rather than hit them. */
  private boxed = 0;
  /** For the journal only: whether it was last getting back from the edge of The Crumble, and what it was last heading for. */
  private edging = false;
  private aim: 'foe' | 'crown' | 'keep' | 'away' | 'runup' = 'foe';
  constructor(skill: number, seed: number) { this.skill = SKILL[clamp(skill, 0, 2)]; this.random = seeded(seed * 7919 + 13); }

  think(me: Driven, all: readonly Driven[], arena: Arena, rules: P.Rules, mode: number, crown: Crown): Control {
    if (!P.alive(me)) return P.IDLE;
    // Right by the edge of The Crumble: nothing matters but getting back in, nose or tail first, whichever faces the middle.
    this.edging = rules.edge > 0 && Math.hypot(me.x, me.y) > rules.edge - 4.5;
    if (this.edging) {
      const inward = Math.atan2(-me.y, -me.x), fwd = angle(inward - me.h);
      this.unstick = 0; this.backing = 0; this.turning = 0; this.escape = 0; this.runup = null; this.mode = 'hunt';
      // Side-on, gently: flat out it slides round the edge rather than turning in.
      const gas = Math.abs(Math.cos(fwd)) < 0.5 && Math.abs(P.speedOf(me)) > 4 ? 0.35 : 1;
      return Math.cos(fwd) >= 0 ? { dx: clamp(-fwd * 2.5, -1, 1), dy: -gas, hb: false, horn: false } : { dx: clamp(angle(inward - me.h - Math.PI) * 2.5, -1, 1), dy: gas, hb: false, horn: false };
    }
    const k = this.drive(me, all, arena, rules, mode, crown);
    // Never drive or back off the edge of The Crumble: if the pit is close the way it is going, go the other way if that is clear, else stop.
    if (rules.edge > 0) {
      const v = P.speedOf(me), front = clearance(arena, rules, me.x, me.y, me.h, 12), rear = clearance(arena, rules, me.x, me.y, me.h + Math.PI, 12);
      const goingBack = v < -0.5 || (Math.abs(v) <= 0.5 && k.dy > 0.5), near = 2 + Math.abs(v) * 0.8;
      if (!goingBack && front < near && (k.dy < 0 || v > 0.5)) return { ...k, dy: 1, hb: false, dx: v > 1 ? k.dx : 0 };
      if (goingBack && rear < near && (k.dy > 0 || v < -0.5)) return { ...k, dy: -1, hb: false, dx: 0 };
    }
    return k;
  }
  private drive(me: Driven, all: readonly Driven[], arena: Arena, rules: P.Rules, mode: number, crown: Crown): Control {
    const s = this.skill, speed = P.speedOf(me), rams = noseCrush(me) > 0.5 || me.radiator < 0.35;
    const others = all.filter(c => c.id !== me.id && P.alive(c));
    this.all = all; this.arena = arena; this.rules = rules;
    // ---- backing out of wherever it is stuck ----
    if (this.unstick > 0) {
      this.unstick -= TICK;
      return { dx: this.way, dy: this.out, hb: false, horn: false };
    }
    // ---- squeezing out of a pile-up, straight out whichever end has the gap ----
    if (this.escape > 0) {
      this.escape -= TICK;
      if (Math.abs(speed) > 1 || this.escape > 0.5) return { dx: this.way, dy: this.out, hb: false, horn: false };
      this.escape = 0;
    }
    // ---- shoving with nothing to show for it: break off and go round for another go ----
    const touching = all.find(c => c.id !== me.id && c.on && dist(me, c) < 5.6);
    if (touching && Math.abs(speed) < 3) this.pushing += TICK; else this.pushing = Math.max(0, this.pushing - TICK);
    if (touching && this.pushing > s.shove) this.recoil(me, touching, arena, rules);
    // ---- backing straight off whoever it was tangled with, still facing them, until there is room to come in fast ----
    if (this.backing > 0) {
      this.backing -= TICK; this.backed += TICK;
      const from = others.find(c => c.id === this.target);
      // Backed into something, or far enough: stop and go again.
      if (this.backed > 0.8 && Math.abs(speed) < 0.4) this.backing = 0;
      if (from && this.backed > 0.3 && dist(me, from) > 12) this.backing = 0;
      if (clearance(arena, rules, me.x, me.y, rams ? me.h : me.h + Math.PI, 3) < 1.2) this.backing = 0;
      if (this.backing > 0) return { dx: 0, dy: rams ? -1 : 1, hb: false, horn: false };
    }
    // ---- whom to go for: rethought now and then, but never in the middle of a charge ----
    this.plan -= TICK;
    if (this.mode !== 'charge' && (this.plan <= 0 || !others.some(c => c.id === this.target))) {
      this.plan = s.think * (0.7 + this.random() * 0.6);
      this.aimOff = (this.random() - 0.5) * 2 * s.wobble * 4;
      this.target = this.choose(me, others, mode, crown); this.shun = 0;
    }
    const foe = others.find(c => c.id === this.target);
    if (!foe && this.mode === 'charge') this.mode = 'hunt';
    // ---- where to head ----
    let tx: number, ty: number, reverse = false, charging = false;
    const wearing = mode === CROWN && crown.id === me.id, chasing = !!foe && mode === CROWN && foe.id === crown.id;
    this.modeT += TICK;
    if (this.mode === 'clear' && this.runup) {
      ({ x: tx, y: ty } = this.runup); this.aim = 'runup';
      if (this.modeT > this.runup.t || Math.hypot(me.x - tx, me.y - ty) < 4) { this.mode = 'hunt'; this.modeT = 0; }
    } else if (mode === CROWN && !crown.id && crown.at && (!foe || dist(me, crown.at) < dist(me, foe) + 6)) { ({ x: tx, y: ty } = crown.at); this.aim = 'crown'; }
    else if (wearing || !foe) { [tx, ty] = this.flee(me, others, arena, rules); this.aim = wearing ? 'keep' : 'away'; }
    else {
      this.aim = 'foe';
      const d = dist(me, foe), t = clamp(d / Math.max(Math.abs(speed) + 3, 8), 0, 1.4) * s.lead;
      const px = foe.x + foe.vx * t, py = foe.y + foe.vy * t;
      // Where it stands as they see it, and the side of them it is on.
      const a = angle(Math.atan2(me.y - foe.y, me.x - foe.x) - foe.h), side = Math.sin(a) >= 0 ? 1 : -1;
      const toFoe = Math.atan2(py - me.y, px - me.x), facing = Math.abs(angle(rams ? toFoe + Math.PI - me.h : toFoe - me.h));
      const go = () => { this.mode = 'charge'; this.modeT = 0; charging = true; this.gaining = 0; };
      if (this.mode === 'charge') {
        charging = true;
        // Hit: back off and come again. Missed and gone past, or taking too long: turn and come again.
        // A hit is when it lands, not when it is near: a side is much closer to a car's middle than a nose is.
        const closing = ((me.vx - foe.vx) * (foe.x - me.x) + (me.vy - foe.vy) * (foe.y - me.y)) / Math.max(d, 1e-6);
        const landed = me.since < 0.15 && this.modeT > 0.15 && d < 6.5, smothered = d < 5 && closing < 1.5 && Math.abs(speed) < 3 && this.modeT > 0.5;
        // Getting no nearer: they are faster, so find someone else.
        this.gaining = closing > 0.5 || d < 8 ? 0 : this.gaining + TICK;
        if (landed) this.boxed = 0;
        if (landed || smothered) { this.recoil(me, foe, arena, rules); charging = false; }
        else if (this.gaining > 1.2) { this.mode = 'hunt'; this.modeT = 0; charging = false; this.plan = 0; this.gaining = 0; this.shun = foe.id; }
        else if (this.modeT > 4 || (this.modeT > 0.6 && facing > 1.6) || (d < 6 && facing > 0.9 && this.modeT > 0.5)) { this.mode = 'hunt'; this.modeT = 0; charging = false; }
      } else if (chasing) go();
      else {
        // Their nose is a ram and shrugs a hit off; a door or a back end does not. In front of them, go round first.
        const lined = Math.abs(Math.sin(a)) > 0.5, inFront = Math.cos(a) > 0.55 && !lined, keen = this.modeT > 3.5 || this.boxed >= 2;
        if (d < 10) {
          tx = px; ty = py;
          if (inFront && !keen) {
            // Nose to nose and too close to get round: back off to one side of them for a run at it.
            this.runup = { ...this.ofSide(foe, side, 12, me, arena, rules), t: 2.5 }; this.mode = 'clear'; this.modeT = 0; this.boxed++;
          } else if (facing < 0.9) go();
          else if (facing > 1.4 && Math.abs(speed) < 4 && !rams && this.turning <= 0 && this.rest <= 0) this.turning = 1.2;
        } else if (facing < 0.6 && (lined || (!inFront && d < 18) || keen)) go();
        else if (!inFront && (lined || d < 18)) { tx = px; ty = py; }
        else ({ x: tx, y: ty } = this.ofSide(foe, side, clamp(d * 0.7, 10, 14), me, arena, rules));
      }
      if (charging) {
        tx = px + Math.cos(foe.h) * this.aimOff; ty = py + Math.sin(foe.h) * this.aimOff;
        reverse = rams;
      } else if (this.mode === 'clear' && this.runup) ({ x: tx, y: ty } = this.runup);
    }
    tx ??= me.x; ty ??= me.y;
    // ---- which way to point: toward it, bent away from trouble ----
    let wx = tx - me.x, wy = ty - me.y;
    const wl = Math.hypot(wx, wy) || 1;
    wx /= wl; wy /= wl;
    const dir = reverse ? -1 : 1, look = LOOK + Math.abs(speed) * LOOK_PER, care = charging ? 0.35 : 1;
    const fx = me.x + Math.cos(me.h) * look * dir, fy = me.y + Math.sin(me.h) * look * dir;
    const [rx, ry] = this.trouble(me, fx, fy, arena, rules, others, charging);
    const [nx, ny] = this.trouble(me, me.x, me.y, arena, rules, others, charging);
    wx += (rx * 1.4 + nx * 0.8) * care; wy += (ry * 1.4 + ny * 0.8) * care;
    let want = Math.atan2(wy, wx);
    if (reverse) want = angle(want + Math.PI);
    // A wall straight ahead, short of whoever it is after: pick the nearest way round with room to spare.
    const need = 5 + Math.abs(speed) * 1.1 * s.lead, foeAt = foe && charging ? dist(me, foe) : Infinity, ahead = reverse ? angle(want + Math.PI) : want;
    if (s.dodge > 0 && foeAt > 4 && clearance(arena, rules, me.x, me.y, ahead, need) < Math.min(need, foeAt)) {
      let best = ahead, room = -1;
      for (const off of [0.35, -0.35, 0.7, -0.7, 1.1, -1.1, 1.6, -1.6]) {
        const r = clearance(arena, rules, me.x, me.y, ahead + off, need);
        if (r > room + 0.5) { room = r; best = ahead + off; }
        if (r >= need) break;
      }
      want = reverse ? angle(best + Math.PI) : best;
    }
    const wall = clearance(arena, rules, me.x, me.y, reverse ? me.h + Math.PI : me.h, 30);
    // ---- a hit coming at its side: turn to take it on the nose, or the tail if the nose is gone ----
    for (const [id, t] of this.seen) if (t <= TICK) this.seen.delete(id); else this.seen.set(id, t - TICK);
    const threat = charging ? null : this.dodge(me, others);
    if (threat) { this.dodging = 0.6; this.dodgeH = rams ? angle(threat + Math.PI) : threat; }
    if (this.dodging > 0) { this.dodging -= TICK; want = this.dodgeH; }
    const err = angle(want - me.h);
    // Forward, steering right turns it right. Backing up, the other way.
    let dx = clamp((reverse ? err : -err) * 2.2, -1, 1), dy = reverse ? 1 : charging ? -1 : -s.gas;
    // Too fast for the turn it needs: lift, brake, or flick the handbrake.
    let hb = false;
    if (!reverse && Math.abs(err) > 1.3 && speed > 9) { dy = 0.4; hb = Math.abs(err) > 2 && speed > 12; }
    if (!reverse && s.dodge > 0 && wall < speed * 0.9 && wall < foeAt - 2) dy = 0.6;
    // Turn round by backing rather than go back and forth; but backing round is slow, so only for a while, then it drives the rest of the way.
    this.rest -= TICK;
    if (!reverse && Math.abs(err) > 2.4 && Math.abs(speed) < 3 && this.turning <= 0 && this.rest <= 0) this.turning = 1.8;
    if (this.turning > 0) {
      this.turning -= TICK;
      if (reverse || Math.abs(err) < 1.4 || clearance(arena, rules, me.x, me.y, me.h + Math.PI, 3) < 2) this.turning = 0;
      else { dy = 1; dx = err > 0 ? 1 : -1; hb = false; }
      if (this.turning <= 0) this.rest = 1.2;
    }
    if (reverse && Math.abs(err) > 2.4) { dy = -s.gas; dx = -dx; }
    // ---- nose against something and needing to turn: a three-point turn ----
    if (!reverse && Math.abs(speed) < 2 && Math.abs(err) > 0.5 && clearance(arena, rules, me.x, me.y, me.h, 4) < 3.5) {
      this.unstick = 0.8 + this.random() * 0.4; this.way = err > 0 ? 1 : -1; this.out = 1;
      return { dx: this.way, dy: 1, hb: false, horn: false };
    }
    // ---- no progress for a second: back out, turning ----
    if (Math.abs(speed) < 1 && Math.abs(dy) > 0.5) this.stuck += TICK; else this.stuck = Math.max(0, this.stuck - TICK * 2);
    if (this.stuck > 1) {
      // Whichever way has more room.
      this.stuck = 0; this.unstick = 0.9 + this.random() * 0.6; this.way = this.random() < 0.5 ? -1 : 1;
      const ahead = clearance(arena, rules, me.x, me.y, me.h, 8) - (others.some(c => near(me, c, me.h)) ? 6 : 0);
      const behind = clearance(arena, rules, me.x, me.y, me.h + Math.PI, 8) - (others.some(c => near(me, c, me.h + Math.PI)) ? 6 : 0);
      this.out = ahead > behind ? -1 : 1;
    }
    return { dx, dy, hb, horn: charging && this.random() < 0.006 };
  }
  /** What it is about, for the match's journal. Nothing it does depends on this. */
  facts() {
    const doing = this.edging ? 'edge' : this.unstick > 0 ? 'unstick' : this.escape > 0 ? 'escape' : this.backing > 0 ? 'backoff'
      : this.dodging > 0 ? 'dodge' : this.turning > 0 ? 'turn' : this.mode;
    return { doing, aim: this.aim, target: this.target, ...(this.shun && { shun: this.shun }) };
  }
  /** Where to start a run at someone from: out from the side of them it is on, or the other side, or failing both (they are
   * against a wall) straight out from wherever it is, as far as there is room. */
  private launch(foe: Driven, px: number, py: number, side: number, back: number, me: Driven, arena: Arena, rules: P.Rules): [number, number] {
    for (const sd of [side, -side]) {
      const a = foe.h + sd * Math.PI / 2, room = clearance(arena, rules, px, py, a, back + 3) - 3;
      if (room >= 8) return [px + Math.cos(a) * Math.min(back, room), py + Math.sin(a) * Math.min(back, room)];
    }
    const a = Math.atan2(me.y - py, me.x - px), room = Math.max(4, clearance(arena, rules, px, py, a, back + 3) - 3);
    return [px + Math.cos(a) * Math.min(back, room), py + Math.sin(a) * Math.min(back, room)];
  }
  /** A spot out from one side of them, beside where they are heading. */
  private ofSide(foe: Driven, side: number, back: number, me: Driven, arena: Arena, rules: P.Rules) {
    const [x, y] = this.launch(foe, foe.x + foe.vx * 0.6, foe.y + foe.vy * 0.6, side, back, me, arena, rules);
    return { x, y };
  }
  /** After a hit, backs straight off whoever it hit, still facing them, for a run back in: unless in a crowd, where it gets out of it. */
  private recoil(me: Driven, from: Driven, arena: Arena, rules: P.Rules) {
    if (this.all.filter(c => c.id !== me.id && P.alive(c) && dist(me, c) < 9).length >= 2) { this.clear(me, from, arena, rules); return; }
    // Hemmed in behind, as in a narrow lane: drive off for a run-up instead.
    const rams = noseCrush(me) > 0.5 || me.radiator < 0.35;
    if (clearance(arena, rules, me.x, me.y, rams ? me.h : me.h + Math.PI, 10) < 7) { this.clear(me, from, arena, rules); this.target = from.id; return; }
    this.mode = 'hunt'; this.modeT = 0; this.pushing = 0; this.target = from.id; this.plan = Math.max(this.plan, 0.8);
    this.backing = 2.2; this.backed = 0;
  }
  /** Goes off to open ground for a run-up, backing off first if it is facing whoever it was tangled with. */
  private clear(me: Driven, from: Driven, arena: Arena, rules: P.Rules) {
    this.mode = 'clear'; this.modeT = 0; this.pushing = 0;
    // In a crowd there is no room to be found nearby: get out of it, along whichever open line leads furthest from it.
    const crowd = this.all.filter(c => c.id !== me.id && P.alive(c) && dist(me, c) < 9);
    if (crowd.length >= 2) {
      // First get clear of it, nose or tail first, whichever end has the longest gap between them.
      let gap = -1;
      for (const out of [-1, 1]) for (const off of [0, 0.3, -0.3]) {
        const a = me.h + (out > 0 ? Math.PI : 0) + off;
        let free = Math.min(clearance(arena, rules, me.x, me.y, a, 14), 12);
        for (const o of crowd) {
          const ox = o.x - me.x, oy = o.y - me.y, along = ox * Math.cos(a) + oy * Math.sin(a), side = Math.abs(-ox * Math.sin(a) + oy * Math.cos(a));
          if (along > 0 && side < 2.6) free = Math.min(free, along - 2.5);
        }
        if (free > gap + 0.5) { gap = free; this.out = out; this.way = off === 0 ? 0 : (off > 0) === (out > 0) ? 1 : -1; }
      }
      if (gap > 2) { this.escape = 1.1; this.backing = 0; }
      const cx = crowd.reduce((a, c) => a + c.x, 0) / crowd.length, cy = crowd.reduce((a, c) => a + c.y, 0) / crowd.length;
      let best = { x: me.x, y: me.y, t: 0 }, score = -Infinity;
      for (let i = 0; i < 16; i++) {
        const a = i * Math.PI / 8 + (this.random() - 0.5) * 0.3;
        let r = Math.min(clearance(arena, rules, me.x, me.y, a, 24), 20) - 3, free = r;
        // A car in the way is no way out, at least until it has gone.
        for (const o of crowd) {
          const ox = o.x - me.x, oy = o.y - me.y, along = ox * Math.cos(a) + oy * Math.sin(a), off = Math.abs(-ox * Math.sin(a) + oy * Math.cos(a));
          if (along > 0 && off < 2.6) free = Math.min(free, along - 3);
        }
        if (r < 4) continue;
        const x = me.x + Math.cos(a) * r, y = me.y + Math.sin(a) * r;
        // Straight ahead or straight back needs no turning in the crush.
        const v = Math.hypot(x - cx, y - cy) * 0.5 + Math.max(free, 0) * 1.5 + Math.abs(Math.cos(a - me.h)) * 4
          - (Math.hypot(x, y) > this.room(arena, rules) - 4 ? 6 : 0) + this.random() * 2;
        if (v > score) { score = v; best = { x, y, t: 1.5 }; }
      }
      this.runup = best;
    } else this.runup = this.roomToRun(me, from, arena, rules, this.all);
    const away = Math.cos(angle(Math.atan2(me.y - from.y, me.x - from.x) - me.h)) > 0.3 && clearance(arena, rules, me.x, me.y, me.h, 8) >= 8;
    if (!away && !this.escape && dist(me, from) < 6) { this.backing = 0.5 + this.random() * 0.4; this.backed = 0; }
  }

  /** The best one to go for: near, nearly wrecked, showing a side, or wearing the crown. */
  private choose(me: Driven, others: readonly Driven[], mode: number, crown: Crown) {
    let best = 0, score = -Infinity;
    for (const c of others) {
      const d = dist(me, c), a = angle(Math.atan2(me.y - c.y, me.x - c.x) - c.h), turn = Math.abs(angle(Math.atan2(c.y - me.y, c.x - me.x) - me.h));
      // Someone behind takes a while to get round to.
      let v = -d / 18 - turn * 0.2 + (1 - c.engine) * this.skill.cruel + Math.abs(Math.sin(a)) * 0.35 + (c.id === this.target ? 0.6 : 0) + this.random() * 0.25;
      // A pile-up is no place to land a clean hit, and someone already lining them up is enough.
      for (const o of others) {
        if (o === c) continue;
        if (dist(o, c) < 7) v -= 0.45;
        else if (dist(o, c) < 30 && Math.abs(angle(Math.atan2(c.y - o.y, c.x - o.x) - o.h)) < 0.35) v -= 0.35;
      }
      // Someone round the other side of a wall or an island is a long way off, whatever the distance says.
      if (clearance(this.arena!, this.rules!, me.x, me.y, Math.atan2(c.y - me.y, c.x - me.x), d) < d - 3) v -= 0.8;
      if (mode === CROWN && c.id === crown.id) v += 2;
      if (c.id === this.shun) v -= 1;
      // People are who the show is for.
      if (!isRobot(c.id)) v += this.skill.people;
      if (v > score) { score = v; best = c.id; }
    }
    return best;
  }
  /** Somewhere away from everyone, well inside the arena: for whoever wears the crown, or has nobody left to hit. */
  private flee(me: Driven, others: readonly Driven[], arena: Arena, rules: P.Rules): [number, number] {
    let x = -me.x * 0.4, y = -me.y * 0.4;
    for (const c of others) { const d = Math.max(dist(me, c), 2); x += (me.x - c.x) / d * (30 / d); y += (me.y - c.y) / d * (30 / d); }
    const l = Math.hypot(x, y) || 1, room = this.room(arena, rules), reach = rules.edge ? Math.min(room, rules.edge * 0.6) : room;
    // Circle round rather than run into a wall.
    const a = Math.atan2((y / l) * 10 + (x / l) * 6, (x / l) * 10 - (y / l) * 6), go = Math.max(2, Math.min(11.7, clearance(arena, rules, me.x, me.y, a, 14) - 4));
    const tx = me.x + Math.cos(a) * go, ty = me.y + Math.sin(a) * go, k = Math.hypot(tx, ty);
    return k > reach ? [tx / k * reach, ty / k * reach] : [tx, ty];
  }
  /** Somewhere open to drive off to, mostly away from them, far enough to come back fast. */
  private roomToRun(me: Driven, foe: Driven, arena: Arena, rules: P.Rules, all: readonly Driven[] = []) {
    const away = Math.atan2(me.y - foe.y, me.x - foe.x), room = this.room(arena, rules);
    let best = { x: me.x, y: me.y, t: 0 }, score = -Infinity;
    for (let i = 0; i < 12; i++) {
      const a = away + (i - 5.5) * 0.4 + (this.random() - 0.5) * 0.2;
      let c = Math.min(clearance(arena, rules, me.x, me.y, a, 26), 24) - 3;
      // Other cars in the way count as walls.
      for (const o of all) {
        if (o.id === me.id || !o.on) continue;
        const ox = o.x - me.x, oy = o.y - me.y, along = ox * Math.cos(a) + oy * Math.sin(a), off = Math.abs(-ox * Math.sin(a) + oy * Math.cos(a));
        if (along > 0 && off < 3.2) c = Math.min(c, along - 4);
      }
      c = Math.max(c, 0);
      let x = me.x + Math.cos(a) * c, y = me.y + Math.sin(a) * c;
      const k = Math.hypot(x, y);
      if (k > room) { x *= room / k; y *= room / k; }
      const v = Math.hypot(x - me.x, y - me.y) + Math.cos(a - away) * 6;
      if (v > score) { score = v; best = { x, y, t: 4 }; }
    }
    return best;
  }
  /** How far from the middle it is happy to drive: walls look after themselves, a bank or a crumbling edge do not. */
  private room(arena: Arena, rules: P.Rules) { const r = arena.bowl ? arena.bowl.from - 3 : Infinity; return rules.edge ? Math.min(r, rules.edge - this.skill.margin - 3) : r; }
  /** Which way is away from walls, posts, hulks, the pit, oil and deep mud near a point, and how urgently. */
  private trouble(me: Driven, x: number, y: number, arena: Arena, rules: P.Rules, others: readonly Driven[], close: boolean): [number, number] {
    let ax = 0, ay = 0;
    const push = (dx: number, dy: number, d: number, r: number, w = 1) => { if (d < r && d > 1e-6) { const f = (r - d) / r * w; ax += dx / d * f; ay += dy / d * f; } };
    for (const s of solids(arena).segs) {
      const ex = s.bx - s.ax, ey = s.by - s.ay, u = clamp(((x - s.ax) * ex + (y - s.ay) * ey) / (s.len * s.len), 0, 1);
      const cx = s.ax + ex * u, cy = s.ay + ey * u, d = Math.hypot(x - cx, y - cy);
      // Past a loop's wall altogether: straight back in.
      if (!s.both && (x - cx) * s.nx + (y - cy) * s.ny < 0) { ax += s.nx * 2; ay += s.ny * 2; continue; }
      push(x - cx, y - cy, d, 5, close ? 0.5 : 1);
    }
    for (const p of arena.posts) push(x - p.x, y - p.y, Math.hypot(x - p.x, y - p.y) - p.r, 4);
    // Hulks are in the way; a live car near the one it is after is the point.
    for (const c of others) if (!P.alive(c) && c.on) push(x - c.x, y - c.y, Math.hypot(x - c.x, y - c.y) - 2.5, 3, 0.7);
    // Up the bowl's bank it is slow going, and a weak engine may never get back down.
    if (arena.bowl) {
      const r = Math.hypot(x, y), over = r - arena.bowl.from + (close ? -3 : 1);
      if (over > 0 && r > 1e-6) { const f = Math.min(1.5, over / 4) * (1.4 - me.engine); ax -= x / r * f; ay -= y / r * f; }
    }
    if (rules.edge > 0) {
      const r = Math.hypot(x, y), room = rules.edge - this.skill.margin;
      if (r > room && r > 1e-6) { const f = Math.min(3, (r - room) / 2 + 0.5); ax -= x / r * f; ay -= y / r * f; }
    }
    // Oil always, deep mud unless it is about to hit someone: which side is cleaner?
    const bad = (px: number, py: number) => { const g = surface(arena, px, py); return g.oil * 1.5 + (close ? 0 : Math.max(0, g.mud - 0.5) * 1.2); };
    const here = bad(x, y);
    if (here > 0.2 && this.skill.dodge > 0) {
      const lx = -Math.sin(me.h) * 4, ly = Math.cos(me.h) * 4, l = bad(x + lx, y + ly), r = bad(x - lx, y - ly), f = here * 0.8 * (l < r ? 1 : -1) / 4;
      ax += lx * f; ay += ly * f;
    }
    return [ax, ay];
  }
  /** The heading that would point its nose at a car about to hit its side, or null. */
  private dodge(me: Driven, others: readonly Driven[]): number | null {
    if (this.dodging > 0) return null;
    for (const c of others) {
      const dx = me.x - c.x, dy = me.y - c.y, d = Math.hypot(dx, dy);
      if (d > 16 || d < 3) continue;
      const closing = ((c.vx - me.vx) * dx + (c.vy - me.vy) * dy) / d;
      if (closing < 6 || d / closing > 1.4) continue;
      // Where they would land on us, and whether it's a side. Each threat is seen, or missed, once.
      const a = angle(Math.atan2(c.y - me.y, c.x - me.x) - me.h);
      if (Math.abs(Math.sin(a)) < 0.7 || this.seen.has(c.id)) continue;
      this.seen.set(c.id, 1.5);
      if (this.random() < this.skill.dodge) return Math.atan2(c.y - me.y, c.x - me.x);
    }
    return null;
  }
}
/** How far it is from a point, heading `a`, to the first wall, post or the pit's edge, up to `most`. */
function clearance(arena: Arena, rules: P.Rules, x: number, y: number, a: number, most: number) {
  const cx = Math.cos(a), cy = Math.sin(a), R = 1.6;
  let t = most;
  for (const s of solids(arena).segs) {
    // Where the ray crosses the wall's line, moved in by the car's half width.
    const den = cx * s.nx + cy * s.ny;
    if (den >= -1e-6 && !s.both) continue;
    const off = (x - s.ax) * s.nx + (y - s.ay) * s.ny, k = (Math.abs(off) - R) / Math.abs(den || 1e-6);
    if (k < 0 || k >= t) continue;
    const px = x + cx * k - s.ax, py = y + cy * k - s.ay, u = (px * (s.bx - s.ax) + py * (s.by - s.ay)) / (s.len * s.len);
    if (u >= -0.05 && u <= 1.05) t = k;
  }
  // Corners poking in (the waist of the Figure Eight) slip between two walls' moved-in lines: the corners themselves.
  for (const s of solids(arena).segs) {
    const dx = s.ax - x, dy = s.ay - y, along = dx * cx + dy * cy;
    if (along < 0 || along - R >= t) continue;
    const off2 = dx * dx + dy * dy - along * along;
    if (off2 < R * R) t = Math.min(t, Math.max(0, along - Math.sqrt(R * R - off2)));
  }
  for (const p of arena.posts) {
    const dx = p.x - x, dy = p.y - y, along = dx * cx + dy * cy, r = p.r + R;
    if (along < 0) continue;
    const off2 = dx * dx + dy * dy - along * along;
    if (off2 < r * r) t = Math.min(t, Math.max(0, along - Math.sqrt(r * r - off2)));
  }
  if (rules.edge > 0) {
    // Out along the ray until it leaves the circle of firm ground, less a margin.
    const e = rules.edge - 3, b = x * cx + y * cy, c = x * x + y * y - e * e, disc = b * b - c;
    t = Math.min(t, disc < 0 ? 0 : Math.max(0, -b + Math.sqrt(disc)));
  }
  return t;
}
/** Whether a car is right there, the way `a` points. */
const near = (me: Driven, c: Driven, a: number) => dist(me, c) < 6.5 && Math.cos(Math.atan2(c.y - me.y, c.x - me.x) - a) > 0.5;
const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);
