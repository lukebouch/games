import type { Vec } from './map.ts';
import { maps } from './maps/index.ts';
import { GUARD_SPEED, THIEF_SPEED, carrySpeed, type Own, type View } from './rules.ts';
import type { Snap } from './snap.ts';
import { TICK } from '../../shared/protocol.ts';
import { Predictor } from '../../kit/net/predictor.ts';
import { Smooth } from '../../kit/net/smooth.ts';

type Step = { dx: number; dy: number };

/** You as the guard or a raccoon, walking the moment you say so and put right when the server answers. */
export class You {
  /** Nothing while you aren't on the floor to walk. */
  body: Vec | null = null;
  /** Where your light points, as the guard. */
  heading = Math.PI / 2;
  /** What is left on screen of the last correction. */
  readonly off = new Smooth<'x' | 'y'>({ axes: ['x', 'y'], jump: 1.2, rate: 14 });
  private readonly keys = new Predictor<Step>(120);
  private readonly id: number;

  constructor(id: number) {
    this.id = id;
  }

  /** Starts again from what the server says, with the steps it hasn't answered yet taken on top. */
  reconcile(snap: Snap) {
    const { v, own } = snap;
    const at = placeOf(this.id, v, own);
    const before = this.body;
    if (!at) {
      this.body = null;
      this.keys.clear();
      this.off.clear();
      return;
    }
    const body = { x: at.x, y: at.y };
    this.body = body;
    const playing = v.phase === 'play';
    this.keys.snap(own.ack, playing ? step => walk(body, step, snap) : null);
    if (!playing) this.keys.clear();
    if (before) this.off.shift(this.id, before, body);
  }

  /** Takes a step, and says what to send for it. */
  step({ dx, dy }: Step, snap: Snap) {
    const sent = this.keys.send({ dx, dy }, !!this.body);
    if (this.body) walk(this.body, { dx, dy }, snap);
    return sent;
  }

  /** Where to draw you. */
  drawnAt(): Vec | null {
    const { x, y } = this.off.get(this.id);
    return this.body && { x: this.body.x + x, y: this.body.y + y };
  }

  /** A new connection counts our steps from 1 again. */
  rejoined() {
    this.keys.restart();
  }
}

function placeOf(id: number, { guard }: View, own: Own): Vec | null {
  if (own.role === 'guard') return guard.bot ? null : guard;
  if (own.role === 'thief') return own.seen.find(t => t.id === id) ?? null;
  return null;
}

function walk(b: Vec, { dx, dy }: Step, { v, own }: Snap) {
  if (own.role === 'guard' && v.guard.stun > 0) return;
  maps[v.map].walk(b, dx, dy, speedOf(v, own) * TICK);
}

function speedOf(v: View, own: Own) {
  if (own.role === 'guard') return GUARD_SPEED;
  return own.me && own.me.carry >= 0 ? carrySpeed(v.thieves.length) : THIEF_SPEED;
}
