import type { Field, Seen } from './field.ts';
import { SHOT_RELOAD, type Body, type Control, type Life, type Settings } from './rules.ts';
import { TICK } from '../../shared/protocol.ts';
import { mixPoint } from '../../kit/canvas/smooth.ts';
import { Predictor } from '../../kit/net/predictor.ts';
import { Smooth } from '../../kit/net/smooth.ts';

/** What we did in a tick, to do again on top of what the server says. */
type Done = { dx: number; dy: number; fired: boolean };

/** Your own tank or ghost, which moves the moment you say so and is put right when the server answers. */
export class OwnTank {
  /** Nothing while you have no tank or ghost to move. */
  body: Body | null = null;
  life: Life = 'spectator';
  reload = 0;
  /** What is left on screen of the last correction. */
  readonly off = new Smooth({ axes: ['x', 'y'], jump: 1.5, rate: 14 });
  /** The body before the last tick. */
  private prev: Body | null = null;
  private readonly keys = new Predictor<Done>(120);
  private readonly field: Field;
  private readonly settings: Settings;
  private readonly id: number;

  constructor(field: Field, settings: Settings, id: number) {
    this.field = field;
    this.settings = settings;
    this.id = id;
  }

  /** Starts again from what the server says, with whatever it hasn't answered yet done on top. */
  reconcile(seen: Seen, ack: number) {
    const me = seen.players.find(p => p.id === this.id);
    if (!me || (me.life !== 'alive' && me.life !== 'ghost')) {
      this.body = this.prev = null;
      this.keys.clear();
      this.off.clear();
      return;
    }
    const before = this.body;
    const body = { x: me.x, y: me.y, angle: me.angle, go: me.go };
    this.body = this.prev = body;
    this.reload = me.reload;
    if (seen.phase === 'play') {
      this.keys.snap(ack, done => {
        this.prev = { ...body };
        this.move(body, done, me.life, seen);
        this.reload = done.fired ? SHOT_RELOAD : Math.max(0, this.reload - TICK);
      });
    } else {
      this.keys.clear();
    }
    this.off.shift(this.id, this.life === me.life ? before : null, body);
    this.life = me.life;
  }

  /** Drives for a tick. Says the number to send the controls under, and whether the gun went off. */
  tick({ dx, dy }: Pick<Control, 'dx' | 'dy'>, trigger: boolean, seen: Seen): { seq: number; fired: boolean } {
    this.reload = Math.max(0, this.reload - TICK);
    const { body } = this;
    const fired = trigger && !this.reload && !!body && this.life === 'alive' && !!this.settings.turrets;
    const { seq } = this.keys.send({ dx, dy, fired }, !!body);
    if (body) {
      this.prev = { ...body };
      this.move(body, { dx, dy }, this.life, seen);
      if (fired) this.reload = SHOT_RELOAD;
    }
    return { seq, fired };
  }

  /** Where to draw it: `part` of the way from the last tick to the next, for screens faster than 60 Hz. */
  drawnAt(part: number) {
    const { body } = this;
    if (!body) return null;
    const at = mixPoint(this.prev ?? body, body, part);
    const slip = this.off.get(this.id);
    return { x: at.x + slip.x, y: at.y + slip.y };
  }

  /** A new connection counts our controls from 1 again. */
  rejoined() {
    this.keys.restart();
  }

  private move(body: Body, held: Pick<Control, 'dx' | 'dy'>, life: Life, seen: Seen) {
    const { grid, map } = this.field;
    if (life === 'alive') grid.moveTank(body, held, this.id, map, seen.bombs, this.settings.speed);
    else grid.moveGhost(body, held);
  }
}
