// The field as it is played on: draws everybody, and shows and sounds whatever happens to them.
import * as sounds from './sounds.ts';
import { INK, paintAcorn, paintField, paintHome, paintSquirrel } from './board.ts';
import { nameOf } from './names.ts';
import { H, W } from './physics.ts';
import type { Ahead } from './predict.ts';
import type { Event, Input, Settings, Squirrel, View } from './rules.ts';
import { COLORS, TICK } from '../../shared/protocol.ts';
import { effect } from '../../shared/client/audio.ts';
import { Floats, Particles, Shake } from '../../kit/canvas/fx.ts';
import { still } from '../../kit/canvas/motion.ts';
import { Owed, glideAngle } from '../../kit/canvas/smooth.ts';
import { Stage } from '../../kit/canvas/stage.ts';
import { BODY, labelAt } from '../../kit/canvas/text.ts';
import { fitWorld, scaled } from '../../kit/canvas/view.ts';
import type { Context } from '../../kit/game.ts';
import { el } from '../../kit/ui/dom.ts';

const PALE = '#fff6e0';
const GOLD = '#ffd75a';
/** Slower than this, a squirrel keeps facing the way it did. */
const WALKING = 0.4;

/** Where on the field a sound comes from: -1 is the left end and 1 the right. */
export const across = (x: number) => (x / W) * 2 - 1;

export class FieldView {
  private readonly ctx: Context<Settings, Input>;
  private readonly ahead: Ahead;
  private readonly stage: Stage;
  private readonly owed = new Owed(TICK);
  private readonly bits = new Particles({ calm: 3 });
  private readonly words = new Floats({ rise: 1, size: 0.6 });
  private readonly shake = new Shake();
  /** Which way each squirrel faces. */
  private readonly faces = new Map<number, number>();
  private latest: View | null = null;

  constructor(ctx: Context<Settings, Input>, ahead: Ahead) {
    this.ctx = ctx;
    this.ahead = ahead;
    const box = el('div', 'acorn-rush-field');
    this.stage = new Stage(box, 'A field of squirrels and acorns');
    ctx.stage.append(box);
  }

  show(view: View) {
    this.latest = view;
    for (const event of view.events) this.happen(event, view);
  }
  tick() {
    this.owed.tick();
  }
  private happen(event: Event, { clock, players }: View) {
    const { bits, words } = this;
    const { myId } = this.ctx;
    const mine = event.id === myId;
    const from = across(event.x);
    switch (event.e) {
      case 'pick':
        if (mine) effect(sounds.pick(event.n), clock, from);
        break;
      case 'home': {
        const color = COLORS[players.find(p => p.id === event.id)?.color ?? 0];
        effect(sounds.home(event.n), clock, from);
        words.add(`+${event.n}`, event.x, event.y - 0.5, { color });
        bits.burst(event, 10, [color, PALE], { speed: 4, r: 0.09 });
        break;
      }
      case 'dash':
        // Our own was heard when it was pressed.
        if (!mine) effect(sounds.dash, clock, from);
        break;
      case 'bump':
        effect(sounds.bump, clock, from);
        bits.burst(event, 12, [PALE, '#d98f3c'], { speed: 5, r: 0.08 });
        if (event.lost) words.add('Dropped!', event.x, event.y - 0.5, { color: GOLD });
        if (mine || event.to === myId) this.shake.hit(0.25);
        break;
    }
  }

  frame(now: number, dt: number) {
    const { stage, latest } = this;
    if (!stage.begin() || !latest) return;
    const { g } = stage;
    const px = scaled(this.ctx.covered(stage.cv), stage.dpr);
    const camera = fitWorld(stage, { x: 0, y: 0, w: W, h: H }, { room: 0.4, px });
    stage.still('field', camera, paintField);
    camera.apply(g, this.shake.step(dt, camera.k));
    for (const p of latest.players) paintHome(g, p.slot, p.color);
    for (const a of latest.acorns) paintAcorn(g, a.x, a.y + (still() ? 0 : Math.sin(now * 3 + a.id) * 0.05));

    this.ahead.off.fade(dt);
    const squirrels = this.squirrelsNow(latest.phase === 'play' ? this.owed.frame(dt) : 0);
    for (const s of squirrels) paintSquirrel(g, s, this.faceOf(s, dt), now, s.id === this.ctx.myId);
    for (const s of squirrels)
      labelAt(g, `${nameOf(this.ctx, s.id)} ${s.score}`, s.x, s.y + 0.75, 0.32, {
        font: BODY,
        edge: INK,
        min: 11 * stage.dpr,
      });

    this.bits.step(dt);
    this.bits.draw(g, camera.at);
    this.words.draw(g, camera.at, now, { edge: INK, min: 14 * stage.dpr });
  }
  /** Everybody, `seconds` on from the last tick, with corrections hidden. */
  private squirrelsNow(seconds: number): Squirrel[] {
    return this.ahead.bodies.map(s => {
      const off = this.ahead.off.get(s.id);
      return { ...s, x: s.x + s.vx * seconds + off.x, y: s.y + s.vy * seconds + off.y };
    });
  }
  private faceOf({ id, vx, vy }: Squirrel, dt: number) {
    const was = this.faces.get(id) ?? 0;
    const face = Math.hypot(vx, vy) > WALKING ? glideAngle(was, Math.atan2(vy, vx), 14, dt) : was;
    this.faces.set(id, face);
    return face;
  }
}
