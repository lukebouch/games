import { Banks } from './banks.ts';
import { arc, oval, shape, TAU, type Pen } from './brush.ts';
import { boat, foam, pup, ring } from './otters.ts';
import { colors } from './places.ts';
import { closest, launch, RANGE, RETURN, type Raft } from './physics.ts';
import { channel, course, middle, rushing, type Route, type Spot } from './river.ts';
import type { Event, Input, Settings, View } from './rules.ts';
import * as sounds from './sounds.ts';
import { water } from './water.ts';
import { effect } from '../../shared/client/audio.ts';
import { still } from '../../kit/canvas/motion.ts';
import { Stage } from '../../kit/canvas/stage.ts';
import type { Context } from '../../kit/game.ts';
import { clamp, lerp, mod } from '../../kit/math.ts';
import { el } from '../../kit/ui/dom.ts';

type Moment = { event: Event; time: number; from: Spot };
const seconds = () => performance.now() / 1000;

export class Field {
  readonly canvas: HTMLCanvasElement;
  wide = false;
  private stage: Stage;
  private ctx: Context<Settings, Input>;
  private river?: Route;
  private banks = new Banks();
  private last?: View;
  private received = 0;
  private shown = launch();
  private trail: Spot[] = [];
  private moments: Moment[] = [];

  constructor(ctx: Context<Settings, Input>) {
    this.ctx = ctx;
    const box = el('div', 'rr-field');
    this.stage = new Stage(box, 'River with an inflatable rescue raft, otter pups and boulders', { opaque: true });
    this.canvas = this.stage.cv;
    ctx.stage.append(box);
  }

  show(v: View) {
    if (!this.river || this.river.seed !== v.seed) {
      this.river = course(v.seed, this.ctx.settings.river, this.ctx.settings.pups);
      this.banks = new Banks();
      this.moments = [];
    }
    if (!this.last || this.last.seed !== v.seed || Math.abs(this.last.time - v.time) > 0.4) {
      this.shown = { ...v.raft };
      this.trail = [];
    }
    // Trace the wake in metres, independent of the device's frame rate.
    const head = this.trail[0];
    if (!head || Math.hypot(head.x - v.raft.x, head.d - v.raft.d) >= 0.16) {
      this.trail.unshift({ x: v.raft.x, d: v.raft.d });
      if (this.trail.length > 70) this.trail.pop();
    }
    this.last = v;
    this.received = seconds();
    for (const event of v.events) {
      this.moments.push({ event, time: v.time, from: { x: v.raft.x, d: v.raft.d } });
      if (event.e === 'cast') {
        effect(sounds.rope, v.clock);
        effect(event.pup < 0 ? sounds.splash : sounds.rescued, v.clock + 0.17);
      } else if (event.e === 'bump') effect(sounds.bump, v.clock);
      else if (event.e === 'pickup') effect(sounds.rescued, v.clock);
    }
  }

  frame(dt: number) {
    const { stage, last: v, river: r, ctx, shown: b } = this;
    if (!v || !r || !stage.begin()) return;
    const { g, dpr } = stage;
    const screenW = stage.w / dpr,
      screenH = stage.h / dpr;
    const bar = ctx.covered(stage.cv);
    const top = Math.min(bar.top, screenH * 0.31);
    const bottom = Math.min(bar.bottom, screenH * 0.21);
    const h = screenH - top - bottom;
    const w = screenW;
    // Look along the long side of the screen. The paddles follow screen directions too.
    this.wide = w > h * 1.33;
    const angle = this.wide ? Math.PI / 2 : 0;
    const across = this.wide ? h : w;
    const along = this.wide ? w : h;
    const scale = Math.min(across / 25, along / 34);
    const start = along * 0.32;
    const running = v.phase === 'play';
    const since = clamp(seconds() - this.received, 0, 0.075);
    const now = v.time + since;
    const t = still() ? 0 : now;
    const ease = 1 - Math.exp(-dt * 26);
    const lead = running ? since + 0.03 : 0;
    b.x = lerp(b.x, v.raft.x + lead * v.raft.vx, ease);
    b.d = lerp(b.d, Math.min(r.length, v.raft.d + lead * v.raft.speed), ease);
    const mid = middle(r, b.d + 3);
    const near = b.d - (start + (this.wide ? 0 : bottom)) / scale - 2;
    const far = b.d + (along - start + (this.wide ? 0 : top)) / scale + 2;
    g.save();
    g.scale(dpr, dpr);
    g.lineJoin = 'round';
    g.lineCap = 'round';
    g.fillStyle = colors[r.river].ground;
    g.fillRect(0, 0, w, screenH);
    g.translate(this.wide ? start : w / 2, top + (this.wide ? h / 2 : h - start));
    g.rotate(angle);
    g.scale(scale, scale);
    g.translate(-mid, b.d);
    this.banks.draw(g, r, near, far, scale * dpr);
    water(g, r, near, far, t);

    const available = closest(r, v.raft);
    const mine = v.players.find(p => p.id === ctx.myId);
    const rest = mine?.rest ?? 0;
    const aim = (index: number) => available === index && rest <= 0;
    if (running && mine) {
      g.save();
      g.setLineDash([0.21, 0.35]);
      arc(g, b.x, -b.d, RANGE, 0, TAU, rest > 0 ? '#16405755' : '#effff58a', 0.074);
      g.restore();
    }
    for (let i = v.raft.saved + v.raft.missed; i < r.pups.length; i++) {
      const p = r.pups[i];
      if (p.d > far + 3) break;
      g.save();
      g.translate(p.x, -p.d);
      g.rotate(-angle);
      const hot = aim(i);
      if (hot) {
        oval(g, 0, 0, 2, 2, '#fff78b48', '#fff090', 0.16);
        arc(g, 0, 0, 2.42 + 0.15 * Math.sin(t * 8), 0, TAU, '#fcffdaaa', 0.1);
      }
      pup(g, 1.04, t + i, false);
      const y = -2.1 + Math.sin(t * 4 + i) * 0.12;
      shape(g, [-0.55, y - 0.35, 0, y + 0.29, 0.55, y - 0.35], hot ? '#fff7ac' : '#ffac47', '#572f2c', 0.082);
      g.restore();
    }

    this.moments = this.moments.filter(m => now - m.time < 0.87);
    const joining = this.moments.filter(
      m => now - m.time < 0.52 && (m.event.e === 'pickup' || (m.event.e === 'cast' && m.event.pup >= 0)),
    ).length;
    convoy(g, b, r, this.trail, Math.max(0, v.raft.saved - joining), angle, t);
    if (running) wake(g, b, t, rushing(r, b.d));
    g.save();
    g.translate(b.x, -b.d);
    boat(g, v.players, ctx.myId, t, clamp(v.raft.vx * 0.049, -0.32, 0.32), v.raft.shock > 0.32, angle);
    if (rest > 0) arc(g, 0, 0, 2.72, -Math.PI / 2, TAU * (1 - rest / RETURN) - Math.PI / 2, foam, 0.17);
    g.restore();
    for (const m of this.moments) motion(g, m, b, r, now - m.time, angle);
    g.restore();
  }
}

// The last three pups follow the raft's path around rocks. A spectator
// arriving part way down the river can fill in the missing stretch from the channel.
function convoy(g: Pen, b: Raft, r: Route, trail: Spot[], n: number, angle: number, t: number) {
  if (!n) return;
  let next = 4,
    from: Spot = b;
  const line = [b.x, -b.d];
  const tow: Spot[] = [];
  for (const to of trail) {
    if (to.d > b.d) continue;
    const length = Math.hypot(to.x - from.x, to.d - from.d);
    if (next <= length) {
      const f = next / length;
      tow.push({ x: lerp(from.x, to.x, f), d: lerp(from.d, to.d, f) });
      if (tow.length === Math.min(3, n)) break;
      next += 2.5;
    }
    next -= length;
    from = to;
  }
  while (tow.length < Math.min(n, 3)) {
    const d = from.d - next;
    tow.push({ x: channel(r, d), d });
    next += 2.5;
  }
  for (const q of tow) line.push(q.x, -q.d);
  shape(g, line, '', '#543c29', 0.13);
  shape(g, line, '', '#ffedbc', 0.062);
  for (const [i, q] of tow.entries()) {
    g.save();
    g.translate(q.x, -q.d);
    g.rotate(-angle);
    pup(g, 0.77, t + i, true);
    g.restore();
  }
}

function wake(g: Pen, b: Raft, t: number, fast: boolean) {
  for (const side of [-1, 1])
    for (let i = 0; i < (fast ? 38 : 18); i++) {
      const age = mod(i * 0.477 + t * 1.4, 1);
      const x = b.x + side * (1.25 + age * 1.53 + Math.sin(i * 8.6) * 0.31);
      const y = -b.d - 1.29 + age * 5.16;
      oval(g, x, y, 0.16 * (1 - age) + 0.03, 0.17, fast ? '#f8ffffd4' : '#edfffba8');
    }
}

/** A throw goes out in an arc. A rescue returns on the rope. */
function motion(g: Pen, { event: e, from }: Moment, b: Raft, r: Route, age: number, angle: number) {
  const calm = still();
  const p = e.e === 'cast' ? e.to : e.e === 'bump' ? r.rocks[e.rock] : r.pups[e.pup];
  const out = clamp(age / 0.19, 0, 1);
  const back = clamp((age - 0.19) / 0.34, 0, 1);
  const caught = e.e === 'pickup' || (e.e === 'cast' && e.pup >= 0);
  const x = lerp(lerp(from.x, p.x, out), b.x, back);
  const y = -lerp(lerp(from.d, p.d, out), b.d - 1.5, back);
  if (!calm && e.e === 'cast' && back < 1) {
    g.save();
    const lift = Math.sin(out * Math.PI) * 1.7;
    const u = x - lift * Math.sin(angle),
      v = y - lift * Math.cos(angle);
    shape(g, [b.x, -b.d, u, v], '', '#643821', 0.14);
    shape(g, [b.x, -b.d, u, v], '', foam, 0.066);
    g.translate(u, v);
    g.rotate(-angle);
    if (caught && out >= 1) pup(g, 0.93, age, true);
    else ring(g, 0, 0, 0.89);
    g.restore();
  }
  if ((e.e === 'cast' && out < 1) || e.e === 'miss') return;
  const life = Math.max(0, 1 - age / 0.86);
  g.save();
  g.globalAlpha = clamp(life * 2, 0, 1);
  const d = e.e === 'bump' ? from : p;
  g.translate(d.x, -d.d);
  g.rotate(-angle);
  if (!calm) {
    for (let i = 0; i < 13; i++) {
      const a = (TAU * i) / 13;
      const x = Math.cos(a) * (1 + age * 4),
        y = Math.sin(a) * (1 + age * 4);
      oval(g, x, y, 0.12 * life, 0.28 * life, i % 3 || !caught ? foam : '#ffe679', undefined, 0, a + Math.PI / 2);
    }
  }
  if (caught) {
    g.font = '900 1.7px system-ui,sans-serif';
    g.lineJoin = 'round';
    g.textAlign = 'center';
    g.lineWidth = 0.21;
    g.strokeStyle = '#15475c';
    g.fillStyle = '#fff6a4';
    const y = -1.8 - (calm ? 0 : age * 2);
    g.strokeText('+1', 0, y);
    g.fillText('+1', 0, y);
  }
  g.restore();
}
