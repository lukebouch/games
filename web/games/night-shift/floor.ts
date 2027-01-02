// The museum as it is played in: everything drawn, and only what is in the light lit.
import { MuseumCamera, focusOn } from './closeup.ts';
import type { Vec } from './map.ts';
import { maps } from './maps/index.ts';
import { guardName, nameOf } from './names.ts';
import { jobAt, plinthAt } from './nearby.ts';
import { lightReach, paintBadger, paintBars, paintFossil, paintLoot, paintMuseum, paintRaccoon } from './paint.ts';
import {
  GLOW,
  RANGE,
  fossil,
  inLight,
  turn,
  type Input,
  type SeenThief,
  type Settings,
  type View as Seen,
} from './rules.ts';
import { clipOn, paintClip, viewOfClip } from './near-miss.ts';
import type { Snap } from './snap.ts';
import * as sounds from './sounds.ts';
import type { You } from './you.ts';
import { effect } from '../../shared/client/audio.ts';
import { pen } from '../../shared/client/draw.ts';
import { Timeline } from '../../shared/client/timeline.ts';
import { Floats } from '../../kit/canvas/fx.ts';
import { still } from '../../kit/canvas/motion.ts';
import { mixPoint } from '../../kit/canvas/smooth.ts';
import { Stage } from '../../kit/canvas/stage.ts';
import { BODY, labelAt, widthOf, type Ink } from '../../kit/canvas/text.ts';
import { View, scaled } from '../../kit/canvas/view.ts';
import type { Context } from '../../kit/game.ts';
import { aimAngle, type Aim } from '../../kit/input/actions.ts';
import { pointIn } from '../../kit/input/pointer.ts';
import { clamp } from '../../kit/math.ts';
import { el } from '../../kit/ui/dom.ts';

const INK: Ink = { font: BODY, edge: '#0c0d1c', base: 'alphabetic' };
const DELAY = 0.1; // how far in the past others are drawn
const AHEAD = 0.1; // how long others keep walking past the newest view, when the next is late
const GUARD = -1; // the guard's place among the gaits
const RAYS = 70; // rays the beam is traced with
const GLOW_RAYS = 64;

const GOLD = '#f5c65a';
const GREEN = '#5ad08f';
const PINK = '#ff9a8a';
const BLUE = '#8fe3ff';
const BONE = '#ffe8ad';
const FALLING = 0.85; // seconds the dinosaur's bones take to fall

/** How an animal walks, and which way it faces. */
type Gait = Vec & { walk: number; flip: boolean };
/** Something standing up. The further down the picture, the further to the front. */
type Thing = { y: number; paint: () => void };
type Frame = Snap & {
  now: number;
  /** Where you are drawn. */
  me: Vec | null;
  guard: Vec & { aim: number };
  /** Whether you know more than the light shows. */
  all: boolean;
};

export class MuseumFloor {
  readonly room = el('div', 'ns-room');
  /** Where the light is pointed, in page pixels. */
  aiming: Aim = { cursor: null, way: null, released: false };
  /** When someone last rattled the bars. */
  rattled = 0;
  /** Where the dinosaur last fell apart, and when. */
  private bones: (Vec & { at: number }) | null = null;
  close = false;
  private readonly camera = new MuseumCamera();
  private readonly plans = new Map<boolean, { map: number; k: number; cv: HTMLCanvasElement }>();
  private eye = new View(1, 0, 0);
  private beat = 0;
  /** Emptied of anyone who can't be seen, so it never outlives them. */
  private readonly gaits = new Map<number, Gait>();
  private readonly puffs = new Floats({ secs: 1.4, rise: 0.7, size: 0.46 });
  private readonly timeline = new Timeline<Snap>();
  private readonly stage: Stage;
  private readonly pen: ReturnType<typeof pen>;
  private readonly ctx: Context<Settings, Input>;
  private readonly you: You;

  constructor(ctx: Context<Settings, Input>, you: You) {
    this.ctx = ctx;
    this.you = you;
    this.stage = new Stage(this.room, 'Museum floor');
    this.pen = pen(this.stage.g);
    ctx.stage.append(this.room);
  }

  get canvas() {
    return this.stage.cv;
  }

  show(snap: Snap, now: number) {
    this.timeline.push(snap, now);
  }
  /** Those out of the light start afresh when they come back into it. */
  forgetUnseen({ own }: Snap) {
    for (const id of this.gaits.keys()) {
      if (id !== GUARD && !own.seen.some(t => t.id === id)) this.gaits.delete(id);
    }
  }
  puff(at: Vec, text: string, color: string) {
    this.puffs.add(text, at.x, at.y, { z: 0.9, color });
  }
  /** The dinosaur falls apart over the head of whoever has it. */
  collapse({ x, y }: Vec, now: number) {
    this.bones = { x, y, at: now };
    this.puff({ x, y }, 'CLATTER!', BONE);
  }
  aimFrom(at: Vec) {
    const { canvas, eye } = this;
    return aimAngle(this.aiming, at, p => eye.world(pointIn(canvas, { clientX: p.x, clientY: p.y })));
  }

  frame(snap: Snap | null, now: number, dt: number) {
    const { stage } = this;
    if (!stage.begin() || !snap) return;
    const { v, own } = snap;
    const m = maps[v.map];
    const near = clipOn(v);
    if (near) {
      this.eye = viewOfClip(stage, v, near.clip);
      this.eye.apply(stage.g);
      return paintClip(this.ctx, stage, v, near, dark => this.paintRooms(v, dark));
    }
    const px = scaled(this.ctx.covered(stage.cv), stage.dpr);
    this.you.off.fade(dt);
    const past = this.timeline.at(now, DELAY, AHEAD);
    const mix = (a: Vec, b: Vec): Vec => mixPoint(a, b, past.f, 1.5);
    const me = this.you.drawnAt();
    const focus = this.close ? focusOn(snap, this.ctx.myId, me) : null;
    this.eye = this.camera.frame(m, stage, px, focus, dt);
    const f: Frame = {
      ...snap,
      now,
      me,
      guard: this.guardNow(snap, me, past),
      all: own.role === 'thief' || v.phase === 'over',
    };

    this.eye.apply(stage.g);
    this.drawMuseum(f);
    this.drawPost(v);
    this.drawAlarm(f);
    this.drawExits(f);
    if (own.role === 'thief' && v.phase === 'play' && me) this.drawUses(snap, me);
    // Only those in the newest view, so nobody lingers once they are out of the light.
    const raccoons = own.seen.map(t => {
      const a = past.a.own.seen.find(q => q.id === t.id);
      const b = past.b.own.seen.find(q => q.id === t.id);
      if (t.id === this.ctx.myId && me) return this.raccoon(f, t, me);
      return this.raccoon(f, t, a && b ? mix(a, b) : t);
    });
    const things = [...this.exhibits(f), ...this.statues(f), ...raccoons, this.cell(f), this.guard(f)];
    for (const thing of things.sort((a, b) => a.y - b.y)) thing.paint();
    this.drawBones(now);
    this.puffs.draw(stage.g, this.eye.at, now, { ...INK, min: 12 });
    this.feelLight(f);
  }

  private guardNow({ v, own }: Snap, me: Vec | null, past: ReturnType<Timeline<Snap>['at']>) {
    const yours = own.role === 'guard' && !v.guard.bot;
    const { a, b, f } = past;
    const at = yours && me ? me : mixPoint(a.v.guard, b.v.guard, f, 1.5);
    const aim =
      yours && v.phase === 'play' && v.guard.stun === 0
        ? ((me && this.aimFrom(me)) ?? this.you.heading)
        : a.v.guard.aim + turn(a.v.guard.aim, b.v.guard.aim) * f;
    return { x: at.x, y: at.y, aim };
  }

  // ---- the building ----
  /** Dark, but for what the guard's light touches. */
  private drawMuseum({ v, guard, all }: Frame) {
    const { g } = this.stage;
    const m = maps[v.map];
    g.globalAlpha = all ? 0.95 : 0.2;
    this.paintRooms(v, true);
    g.globalAlpha = 1;
    g.save();
    this.traceLight(v, guard);
    g.clip();
    this.paintRooms(v, false);
    const glow = g.createRadialGradient(guard.x, guard.y, 0.5, guard.x, guard.y, RANGE);
    glow.addColorStop(0, '#ffe9a855');
    glow.addColorStop(0.6, '#ffd97822');
    glow.addColorStop(1, v.guard.lit >= 0 ? '#ffd97811' : '#060714aa');
    g.fillStyle = glow;
    g.fillRect(0, 0, m.W, m.H);
    g.restore();
  }

  /** The building as it is in the light, or in the dark. Painted once for each. */
  private paintRooms(v: Seen, dark: boolean) {
    const m = maps[v.map];
    const paint = (b: CanvasRenderingContext2D) => {
      paintMuseum(b, m);
      if (!dark) return;
      b.globalCompositeOperation = 'saturation';
      b.fillStyle = '#777';
      b.globalAlpha = 0.65;
      b.fillRect(0, 0, m.W, m.H);
      b.globalCompositeOperation = 'multiply';
      b.globalAlpha = 1;
      b.fillStyle = '#7d86d6';
      b.fillRect(0, 0, m.W, m.H);
    };
    // A replay always holds its view still. Only paint what the clip shows.
    if (v.phase === 'over') {
      this.plans.clear();
      return this.stage.still(String(v.map), this.eye, paint, dark ? 'dark' : 'lit');
    }
    // Store the whole building, so a step does not repaint every floorboard.
    // Cap each plan at two megapixels on large, high-density displays.
    const k = Math.min(Math.ceil(this.eye.k), Math.floor(Math.sqrt(2_000_000 / (m.W * m.H))));
    let plan = this.plans.get(dark);
    if (!plan || plan.map !== v.map || plan.k !== k) {
      const cv = plan?.cv ?? document.createElement('canvas');
      cv.width = k * m.W;
      cv.height = k * m.H;
      const b = cv.getContext('2d')!;
      b.scale(k, k);
      paint(b);
      plan = { map: v.map, k, cv };
      this.plans.set(dark, plan);
    }
    this.stage.g.drawImage(plan.cv, 0, 0, m.W, m.H);
  }

  private traceLight(v: Seen, guard: Frame['guard']) {
    const { g } = this.stage;
    const m = maps[v.map];
    g.beginPath();
    if (v.guard.stun === 0) {
      const half = (this.ctx.settings.beam * Math.PI) / 180;
      g.moveTo(guard.x, guard.y);
      for (let i = 0; i <= RAYS; i++) {
        const a = guard.aim - half + (2 * half * i) / RAYS;
        const d = lightReach(m, guard, a, RANGE);
        g.lineTo(guard.x + Math.cos(a) * d, guard.y + Math.sin(a) * d);
      }
      g.closePath();
    }
    for (let i = 0; i <= GLOW_RAYS; i++) {
      const a = (i / GLOW_RAYS) * Math.PI * 2;
      const d = lightReach(m, guard, a, GLOW);
      const x = guard.x + Math.cos(a) * d;
      const y = guard.y + Math.sin(a) * d;
      if (i) g.lineTo(x, y);
      else g.moveTo(x, y);
    }
    g.closePath();
    if (v.guard.camera) for (const [, x, y, w, h] of m.galleries) g.rect(x, y, w, h);
    const lit = m.galleries[v.guard.lit];
    if (lit) g.rect(lit[1] - 0.02, lit[2] - 0.8, lit[3] + 0.04, lit[4] + 0.82);
  }

  /** The desk with the cameras, for as long as they can be used. */
  private drawPost({ map, guard: { scans, camera } }: Seen) {
    if (!scans && !camera) return;
    const { x, y } = maps[map].post;
    this.pen.ring(x, y, 0.47, BLUE, 0.065);
    this.label({ x, y: y + 0.75 }, `CCTV ×${scans}`, BLUE, 0.34);
  }
  private drawAlarm({ v, own, now }: Frame) {
    const gallery = own.alarm >= 0 && maps[v.map].galleries[own.alarm];
    if (!gallery) return;
    const { g } = this.stage;
    const [name, x, y, w, h] = gallery;
    const strength = still() ? 0.6 : 0.35 + 0.35 * Math.sin(now * 9);
    g.strokeStyle = `rgba(255,70,50,${strength})`;
    g.lineWidth = 0.14;
    g.strokeRect(x + 0.1, y + 0.1, w - 0.2, h - 0.2);
    g.fillStyle = `rgba(255,60,40,${strength * 0.16})`;
    g.fillRect(x, y, w, h);
    this.label({ x: x + w / 2, y: y + h / 2 + 0.15 }, name, '#ffb3a6', 0.5);
  }

  /** Which exits are open, and which jammed for how long. */
  private drawExits({ v, own, now, me, all }: Frame) {
    const { g } = this.stage;
    const { box, ring } = this.pen;
    const { exits } = maps[v.map];
    const open = exits.filter((_, i) => !own.jams?.[i]);
    if (own.me && own.me.carry >= 0 && me) {
      const pulse = still() ? 0 : Math.sin(now * 5) * 0.08;
      for (const e of open) ring(e.x, e.y, 0.55 + pulse, GREEN, 0.07);
    }
    own.jams?.forEach((seconds, i) => {
      if (!seconds) return;
      const e = exits[i];
      box(e.x - 0.5, e.y - 0.5, 1, 1, '#1a0c14cc');
      this.label({ x: e.x, y: e.y + 0.17 }, String(seconds), PINK, 0.5);
    });
    if (!all) return;
    for (const e of open) {
      g.strokeStyle = GREEN;
      g.lineWidth = 0.06;
      g.strokeRect(e.x - 0.45, e.y - 0.45, 0.9, 0.9);
    }
  }

  /** Rings around what you could use from here. */
  private drawUses(snap: Snap, me: Vec) {
    const { g } = this.stage;
    const { ring } = this.pen;
    const m = maps[snap.v.map];
    const { body } = this.you;
    if (!body) return;
    const job = jobAt(body, snap, this.ctx.settings);
    const plinth = plinthAt(body, snap);
    if (job) {
      const at = job === 'rescue' ? m.door : m.cases[job.case];
      ring(at.x, at.y, 0.58, GOLD, 0.07);
    }
    if (plinth >= 0) {
      const p = m.plinths[plinth];
      g.setLineDash([0.14, 0.1]);
      ring(p.x, p.y, 0.56, BLUE, 0.06);
      g.setLineDash([]);
    }
  }

  // ---- everything standing up ----
  /** What was in case `i`, wherever it is now. */
  private exhibit(v: Seen, i: number, x: number, y: number, size: number) {
    const { g } = this.stage;
    if (i !== fossil(maps[v.map])) paintLoot(g, i + v.loot, x, y, size);
    else paintFossil(g, { x: x + size * 0.3, y }, { x: x - size * 0.65, y }, size * 1.6);
  }
  private exhibits({ v, own }: Frame): Thing[] {
    const { cases } = maps[v.map];
    for (const i of own.fakes ?? []) this.label(cases[i], 'fake', BLUE, 0.32);
    const full = own.cases.filter(([, full]) => full);
    return full.map(([i]) => {
      const c = cases[i];
      const paint = () => {
        this.exhibit(v, i, c.x, c.y - 0.2, 0.52);
        this.pen.box(c.x - 0.32, c.y - 0.38, 0.06, 0.3, '#fff4');
      };
      return { y: c.y, paint };
    });
  }

  /** Real statues, decoys and thieves look alike, but for the names that raccoons see. */
  private statues({ v, own }: Frame): Thing[] {
    const { g } = this.stage;
    const { plinths } = maps[v.map];
    return own.statues.map(([i, pose]) => {
      const p = plinths[i];
      const who = own.posed?.find(q => q.plinth === i);
      const paint = () => {
        paintRaccoon(g, p, { pose, color: who?.color, lift: 0.36, flip: i % 2 === 1 });
        if (who) {
          const you = who.id === this.ctx.myId;
          if (you) this.pen.ring(p.x, p.y, 0.6, GOLD, 0.07);
          this.label({ x: p.x, y: p.y - 1.1 }, you ? 'You' : nameOf(this.ctx, who.id), '#fff', 0.36);
          if (who.carry >= 0) this.exhibit(v, who.carry, p.x + 0.36, p.y - 0.3, 0.38);
        } else if (own.decoys?.includes(i)) {
          this.label({ x: p.x, y: p.y - 1.02 }, 'decoy', BLUE, 0.32);
        }
      };
      return { y: p.y, paint };
    });
  }

  private raccoon({ v, own, now }: Frame, t: SeenThief, p: Vec): Thing {
    const { g } = this.stage;
    const { ring } = this.pen;
    const { walk, flip } = this.gait(t.id, p, 9);
    const hasFossil = t.carry === fossil(maps[v.map]);
    const height = () => {
      if (hasFossil || t.id === own.support) return 1.42;
      return t.carry >= 0 ? 1.15 : 0.82;
    };
    const paint = () => {
      const blink = t.safe && !still() && Math.floor(now * 10) % 2;
      g.globalAlpha = blink ? 0.45 : 1;
      paintRaccoon(g, p, { color: t.color, walk, flip });
      if (hasFossil) this.carriedFossil(own, t, p);
      else if (t.carry >= 0) paintLoot(g, t.carry + v.loot, p.x, p.y - 0.85, 0.48);
      g.globalAlpha = 1;
      this.label({ x: p.x, y: p.y - height() }, nameOf(this.ctx, t.id), '#fff', 0.36);
      if (t.id === this.ctx.myId && own.me && own.me.work > 0) {
        ring(p.x, p.y, 0.5, '#0008', 0.14);
        ring(p.x, p.y, 0.5, GOLD, 0.1, -Math.PI / 2, -Math.PI / 2 + own.me.work * Math.PI * 2);
      }
    };
    return { y: p.y, paint };
  }

  /** Back to whoever holds up its tail, or drooping behind whoever has it alone. */
  private carriedFossil(own: Snap['own'], t: SeenThief, p: Vec) {
    const helper = own.seen.find(q => q.id === own.support);
    const tail = helper ? { x: helper.x, y: helper.y - 0.96 } : { x: p.x - 0.95, y: p.y - 0.86 };
    paintFossil(this.stage.g, { x: p.x, y: p.y - 1 }, t.broken ? undefined : tail);
  }
  private drawBones(now: number) {
    const { bones } = this;
    if (!bones || still() || now - bones.at >= FALLING) return;
    const { g } = this.stage;
    const t = (now - bones.at) / FALLING;
    for (let i = 0; i < 6; i++) {
      const x = bones.x - 0.2 - i * 0.12 + (i - 3) * t * 0.45;
      const y = bones.y - 0.9 + Math.min(1, 4 * t * t) - 0.18 * Math.abs(Math.sin(t * 10 + i));
      g.save();
      g.globalAlpha = Math.min(1, 4 * (1 - t));
      g.translate(x, y);
      g.rotate(i + t * (i - 3) * 4);
      this.pen.box(-0.14, -0.04, 0.28, 0.08, BONE);
      g.restore();
    }
  }

  private cell({ v, now, all }: Frame): Thing {
    const { g } = this.stage;
    const m = maps[v.map];
    const jailed = v.thieves.filter(t => t.status === 'jailed');
    const paint = () => {
      jailed.forEach((t, i) => {
        const across = jailed.length > 1 ? (i / (jailed.length - 1) - 0.5) * 1.1 : 0;
        paintRaccoon(g, { x: m.cell.x + across, y: m.cell.y + 0.2 + (i % 2) * 0.4 }, { color: t.color });
      });
      g.globalAlpha = all || jailed.length ? 1 : 0.4;
      const shaking = now - this.rattled < 0.4 && !still();
      paintBars(g, m, shaking ? Math.sin(now * 70) * 0.05 : 0);
      g.globalAlpha = 1;
    };
    return { y: m.cell.y, paint };
  }

  private guard({ v, own, now, guard }: Frame): Thing {
    const { g } = this.stage;
    const { aim } = guard;
    const { walk } = this.gait(GUARD, guard, 8);
    const color = this.ctx.players().find(p => p.id === v.guard.id)?.color ?? 6;
    const yours = own.role === 'guard' && !v.guard.bot;
    const paint = () => {
      paintBadger(g, guard, { aim, color, walk, stunned: v.guard.stun > 0, now });
      if (!yours) this.label({ x: guard.x, y: guard.y - 0.98 }, guardName(this.ctx, v), '#ffe9a8', 0.36);
    };
    return { y: guard.y, paint };
  }

  /** Swings an animal's legs as far as it moved since the last frame, `pace` a square. */
  private gait(id: number, p: Vec, pace: number): Gait {
    const was = this.gaits.get(id) ?? { x: p.x, y: p.y, walk: 0, flip: false };
    const dx = p.x - was.x;
    const d = Math.hypot(dx, p.y - was.y);
    let { flip } = was;
    if (dx < -0.008) flip = true;
    else if (dx > 0.008) flip = false;
    const gait = { x: p.x, y: p.y, walk: d > 0.004 && d < 0.5 ? was.walk + d * pace : 0, flip };
    this.gaits.set(id, gait);
    return gait;
  }

  // ---- over it all ----
  /** Names by the doors would run off the edge of a small screen. */
  private label(p: Vec, text: string, color: string, size: number) {
    const { stage, eye } = this;
    const at = eye.at(p.x, p.y);
    if (at.x < 0 || at.x > stage.w) return;
    const half = widthOf(stage.g, text, Math.max(12, size * eye.k), INK) / 2 + 3;
    const x = stage.w > half * 2 ? clamp(at.x, half, stage.w - half) : stage.w / 2;
    labelAt(stage.g, text, eye.world({ x, y: 0 }).x, p.y, size, { ...INK, color, min: 12 });
  }

  /** A thief hears their own heart when the light is on them, or close. */
  private feelLight({ v, own, now, me }: Frame) {
    if (own.role !== 'thief' || v.phase !== 'play' || own.me?.status !== 'free') return;
    const m = maps[v.map];
    const posed = own.posed?.find(p => p.id === this.ctx.myId);
    const at = posed ? m.plinths[posed.plinth] : me;
    if (!at) return;
    const lit = inLight(m, v.guard, at, this.ctx.settings.beam);
    const close = Math.hypot(at.x - v.guard.x, at.y - v.guard.y) < 5;
    if ((lit || close) && now > this.beat + (lit ? 0.55 : 0.95)) {
      this.beat = now;
      effect(sounds.heartbeat, v.clock);
    }
    if (!lit) return;
    const { stage } = this;
    stage.pixels();
    stage.g.strokeStyle = '#ffd97866';
    stage.g.lineWidth = this.eye.k * 0.35;
    stage.g.strokeRect(0, 0, stage.w, stage.h);
  }
}
