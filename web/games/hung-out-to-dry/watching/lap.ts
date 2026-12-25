// The lap of honor as it is seen. Once the match is over everyone flies on for a moment, and then the parade begins.
import * as physics from '../physics.ts';
import type { Plane, View } from '../rules.ts';
import type { Aloft } from '../flying/aloft.ts';
import type { Drawn } from '../flying/drawn.ts';
import type { Moments } from '../scene/moments.ts';
import type { World } from '../scene/scene.ts';
import * as sounds from '../sound/sounds.ts';
import type { Speaker } from '../sound/speaker.ts';
import { HOLD, Parade } from './parade.ts';
import { replaying } from '../../../shared/client/replay.ts';
import { still } from '../../../kit/canvas/motion.ts';

/** A life nobody has, so that a plane is seen as a new one when it turns up in the parade. */
const NEW_LIFE = -2;
type Seen = { world: World; moments: Moments; speaker: Speaker; sky: Aloft };

export class Lap {
  /** The parade is on. Until then everyone flies on as they were. */
  begun = false;
  private time: number;
  private parade: Parade;
  private bodies = new Map<number, physics.Body>();
  private seen: Seen;
  /** Whoever has only just come has seen nobody fly, and has nothing to wait for: for them it begins at once. */
  constructor(seen: Seen, { players, teams }: View, atOnce: boolean) {
    this.seen = seen;
    this.time = atOnce ? HOLD : 0;
    this.parade = new Parade(players, teams);
    for (const [id, plane] of seen.sky.all) {
      if (!plane.on) continue;
      const { x, y, z, yaw, pitch, w, v, roll, side } = plane;
      this.bodies.set(id, { ...physics.newBody(x, y, z, yaw), pitch, w, v, roll, side });
    }
  }
  /** Whoever is at the front of it, and how many are abreast there. */
  get lead() {
    return this.parade.lead;
  }
  get front() {
    return this.parade.front;
  }
  /** What they trail. */
  line(id: number) {
    return this.parade.line(id);
  }
  frame(dt: number) {
    const { sky, moments } = this.seen;
    this.time += Math.min(dt, 0.1);
    const time = this.time - HOLD;
    const begins = !this.begun && this.time >= HOLD;
    if (begins) this.begin();
    for (const p of sky.shown!.players) {
      const plane = sky.drawn(p.id);
      plane.flags = 0;
      if (this.begun) {
        if (begins) this.join(p.id, plane, time);
        Object.assign(plane, this.parade.at(p.id, time), { roll: 0, v: physics.CRUISE, on: true });
      } else {
        this.flyOn(p, plane, dt);
      }
      if (!plane.on) continue;
      const { x, y, z, trail, hang } = plane;
      trail.push(x, y, z);
      trail.hang(x, y, z, (this.begun ? this.line(p.id) : p.kinds).length, hang);
    }
    if (this.begun && !still() && Math.random() < dt * 9) {
      const { x, y, z } = this.parade.at(this.lead, time + 1.4);
      moments.afloat(x, y, z, 26);
    }
  }
  private begin() {
    const { world, moments, speaker } = this.seen;
    this.begun = true;
    speaker.tell(sounds.honor);
    world.hoops.hide();
    const { x, y, z } = this.parade.at(this.lead, 1.5);
    if (replaying()) return;
    for (let i = 0; i < world.puffs.some(40); i++) moments.afloat(x, y, z, 34);
  }
  /** Straight on as they were going, unless they would hit something. */
  private flyOn({ id }: Plane, plane: Drawn, dt: number) {
    const body = this.bodies.get(id);
    if (body && !physics.step(body, physics.IDLE, Math.min(dt, 0.05))) {
      const { x, y, z, yaw, pitch, w, roll } = body;
      Object.assign(plane, { x, y, z, yaw, pitch, w, roll });
    }
    plane.on &&= !!body;
  }
  /** Takes their place in the parade, with their line behind them as if they had always been in it. */
  private join(id: number, { trail }: Drawn, time: number) {
    trail.reset();
    for (let i = 100; i > 0; i--) {
      const { x, y, z } = this.parade.at(id, time - i / 30);
      trail.push(x, y, z);
    }
    this.seen.sky.drawn(id).life = NEW_LIFE;
  }
}
