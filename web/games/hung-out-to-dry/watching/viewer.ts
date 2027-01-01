// Who is shown and from where, every frame: your own plane, whoever the director picks for someone looking on, and
// whoever leads the lap of honor.
import { gate } from '../rally.ts';
import * as land from '../land.ts';
import * as rules from '../rules.ts';
import type { Aloft } from '../flying/aloft.ts';
import type { Drawn } from '../flying/drawn.ts';
import type { Wreck } from '../plane/wreck.ts';
import { Eye } from './camera.ts';
import { Director, reaching } from './director.ts';
import type { Lap } from './lap.ts';
import { onKey } from '../../../kit/input/guard.ts';
import type { PerspectiveCamera } from 'three';

const NOBODY: ReadonlyMap<number, Drawn> = new Map();

export class Viewer {
  /** Whose flight is shown. */
  watched = 0;
  readonly eye: Eye;
  private director = new Director();
  private sky: Aloft;
  private wreck: Wreck;
  /** Whose plane is flown here, or null for someone only looking on. */
  private me: number | null;
  constructor(cam: PerspectiveCamera, sky: Aloft, wreck: Wreck, me: number | null) {
    this.eye = new Eye(cam);
    this.sky = sky;
    this.wreck = wreck;
    this.me = me;
  }
  /** Whoever is watched is seen from behind. */
  get chased() {
    return this.me !== null || this.director.shot === 'chase';
  }
  /** It is the hoop that is shown, and whoever comes through it. */
  get atHoop() {
    return this.director.hoop;
  }
  /** Who is shown is chosen by the director. */
  get auto() {
    return this.director.auto;
  }
  /** Something happened to them, which might be worth watching. */
  happened(id: number) {
    this.director.happened(id);
  }
  /** The next or last of everyone, from now on. */
  cycle(by: number) {
    if (this.sky.shown) this.director.step(this.subjects(), by);
  }
  free() {
    this.director.free();
  }
  /** Lets someone looking on choose whom to watch. */
  listen(canvas: HTMLCanvasElement, signal: AbortSignal) {
    const next = () => this.cycle(1);
    const last = () => this.cycle(-1);
    onKey(signal, { ArrowRight: next, KeyD: next, ArrowLeft: last, KeyA: last, Space: () => this.free() });
    canvas.addEventListener('click', next, { signal });
  }
  /** Every frame. `boosting` is whether our own plane is. */
  look(now: number, dt: number, boosting: boolean, lap: Lap | null) {
    if (lap?.begun) this.watched = lap.lead;
    else if (this.me !== null) this.watched = this.me;
    const choosing = this.me === null && !lap?.begun && this.sky.shown!.phase !== 'over';
    if (choosing) this.choose(now);
    this.see(dt, boosting, lap);
    // Another shot takes over at once from one that can't be had any more, or there would be a flash of the view from
    // behind.
    if (choosing && this.eye.lost) {
      this.choose(now);
      this.see(0, boosting, lap);
    }
  }
  private hoop() {
    const view = this.sky.shown!;
    if (view.rally) return gate(view.players.find(p => p.id === this.watched)?.score ?? 0);
    return land.spots()[view.hoop.at];
  }
  private subjects() {
    return this.sky.shown!.players.map(p => {
      const plane = this.sky.all.get(p.id);
      return {
        id: p.id,
        n: p.rally ? p.score : p.kinds.length,
        on: !!plane?.on,
        soon: plane && !p.rally ? reaching(plane, this.hoop()) : Infinity,
      };
    });
  }
  private choose(now: number) {
    if (this.eye.lost) {
      this.eye.lost = false;
      this.director.lost();
    }
    this.director.watch(this.subjects(), this.hoop(), now);
    this.watched = this.director.who;
  }
  private see(dt: number, boosting: boolean, lap: Lap | null) {
    const { watched, sky, me } = this;
    const plane = sky.all.get(watched);
    this.eye.look(dt, {
      who: watched,
      plane,
      fast: watched === me ? boosting : !!((plane?.flags ?? 0) & rules.BOOSTING),
      hoop: this.hoop(),
      shot: me === null ? this.director.shot : 'chase',
      others: me === null ? sky.all : NOBODY,
      fallen: plane?.on ? null : this.wreck.pilot(watched),
      left: me === null ? 0 : sky.untilStart,
      lap: lap?.begun ? lap.front : 0,
    });
  }
}
