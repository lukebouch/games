// A fixed flight over the map, the same for everyone, for comparing what it costs where: a second to settle, then
// BENCH_PARTS stretches, the first 6 circling the map high up looking in at its middle, the rest a low pass across it,
// over whatever is below. Each stretch's frame times go to the match's journal.
import { cast, type World } from '../../../engine/world.ts';
import * as probe from '../../../shared/client/probe.ts';
import { BENCH_PARTS, type Bench } from '../../../shared/protocol.ts';
import { lerp } from '../../../kit/math.ts';
import { button, el, show } from '../../../kit/ui/dom.ts';
import type { Play } from './play.ts';

/** Seconds it settles for before it measures, that each stretch takes, and that all of them do. */
const SETTLE = 1;
const PART = 4;
const ALL = BENCH_PARTS * PART;
/** Seconds that how it went stays up. */
const TOLD_FOR = 4;
/** How much of it is the circling, how high that is, in metres, and the pass over what is below. */
const CIRCLING = 0.6;
const HIGH = 30;
const LOW = 6;
const FOV = 74;
/** Steps along the pass that the height of what is below is known at. */
const STEPS = 64;

/** `r` is how far out it goes. */
type Flight = { start: number; part: number; parts: Bench[]; r: number; ground: Float32Array };

export class Benchmark {
  private readonly play: Play;
  private flight: Flight | null = null;
  private readonly at = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0 };
  private readonly says = el('span', '');
  private readonly bar = el('i', '');
  private readonly stop = button('', () => this.end('Benchmark stopped'), 'Stop');
  private readonly card = el('div', 'pb-flight', this.says, this.stop, this.bar);
  constructor(play: Play) {
    this.play = play;
    const { stage, signal } = play.ctx;
    this.card.setAttribute('role', 'status');
    this.card.hidden = true;
    stage.append(this.card);
    addEventListener(
      'keydown',
      e => {
        if (e.code === 'Escape') this.end('Benchmark stopped');
      },
      { signal },
    );
    signal.addEventListener('abort', () => {
      if (this.flight) probe.benchEnd();
      this.flight = null;
    });
  }
  get on() {
    return !!this.flight;
  }
  begin() {
    const { match, input, cover, hud } = this.play;
    const w = match.land;
    if (!w || match.spectating || this.flight || match.latest?.phase === 'over') return;
    const r = Math.max(w.w, w.d) * 0.4;
    const ground = groundAcross(w, r);
    input.openMenu();
    input.stand();
    this.flight = { start: performance.now() / 1000, part: -1, parts: [], r, ground };
    cover.update();
    hud.root.hidden = true;
    show(this.card, true);
    show(this.stop, true);
    show(this.bar, true);
  }
  /** Back to the menu, saying how it went. */
  private end(words: string) {
    if (!this.flight) return;
    probe.benchEnd();
    this.flight = null;
    this.play.hud.root.hidden = false;
    this.play.cover.update();
    this.says.textContent = words;
    show(this.stop, false);
    show(this.bar, false);
    setTimeout(() => {
      if (!this.flight) show(this.card, false);
    }, TOLD_FOR * 1000);
  }

  /** Flies on for a frame, with the camera. */
  frame() {
    const f = this.flight;
    if (!f) return;
    const { match, eyes, field } = this.play;
    const seconds = performance.now() / 1000 - f.start - SETTLE;
    const flown = Math.max(0, seconds);
    const u = flown / ALL;
    const part = seconds < 0 ? -1 : Math.floor(u * BENCH_PARTS);
    if (match.view.phase === 'over') return this.end('The match ended before the benchmark did');
    if (part !== f.part && !this.next(f, part)) return;
    this.tell(`Benchmark · ${Math.ceil(ALL - flown)} s left`, u);
    const at = this.spot(f, Math.min(1, u));
    Object.assign(eyes.cam, at);
    field.cam.position.set(at.x, at.y, at.z);
    field.cam.rotation.set(at.pitch, at.yaw, 0);
    field.cam.fov = FOV;
  }
  private tell(words: string, u: number) {
    if (this.says.textContent === words) return;
    this.says.textContent = words;
    this.bar.style.setProperty('--at', String(u));
  }
  /** Takes down how the last stretch went, and begins the next. False if that was the last. */
  private next(f: Flight, part: number) {
    if (f.part >= 0) {
      const middle = this.spot(f, (f.part + 0.5) / BENCH_PARTS);
      const b = probe.benchTake(middle.x, middle.z);
      if (b) f.parts.push(b);
    }
    f.part = part;
    if (part >= BENCH_PARTS) {
      const { ctx, match } = this.play;
      if (f.parts.length) ctx.bench(match.world.name.slice(0, 40), f.parts);
      this.end(f.parts.length ? 'Benchmark sent. Thanks!' : 'The benchmark drew nothing to send');
      return false;
    }
    if (part >= 0) probe.benchPart();
    return true;
  }
  /** Where the flight is at `u`, from 0 to 1 of the way. */
  private spot({ r, ground }: Flight, u: number) {
    const { at } = this;
    if (u < CIRCLING) {
      const a = (u / CIRCLING) * Math.PI * 2;
      at.x = Math.sin(a) * r;
      at.z = Math.cos(a) * r;
      at.y = HIGH;
      at.yaw = Math.atan2(at.x, at.z);
      at.pitch = -Math.atan2(at.y - 2, r);
      return at;
    }
    const across = (u - CIRCLING) / (1 - CIRCLING);
    const step = across * STEPS;
    const i = Math.min(STEPS - 1, Math.floor(step));
    at.x = -r + 2 * r * across;
    at.z = 0;
    at.y = lerp(ground[i], ground[i + 1], step - i) + LOW;
    at.yaw = -Math.PI / 2;
    at.pitch = -0.1;
    return at;
  }
}
/** How high whatever is below the pass across the map is, step by step. */
function groundAcross(w: World, r: number) {
  const ground = new Float32Array(STEPS + 1);
  const top = w.ceiling + 5;
  for (let i = 0; i < ground.length; i++) {
    const hit = cast(w, -r + (2 * r * i) / STEPS, top, 0, 0, -1, 0, top + 40);
    ground[i] = hit ? top - hit.dist : 0;
  }
  return ground;
}
