// What else there is to hear up here: the others' engines, the place itself, and how much of the song.
import { loops, type Engine } from './engine.ts';
import { Company } from './company.ts';
import { Surroundings } from './surroundings.ts';
import { CALM, OPENING, Tension, intensity, type Flyer } from './tension.ts';
import { gate } from '../rally.ts';
import { spots } from '../land.ts';
import type { View } from '../rules.ts';
import type { Drawn } from '../flying/drawn.ts';
import { bed, setIntensity } from '../../../shared/client/audio.ts';
import { replaying } from '../../../shared/client/replay.ts';

/** Where the camera is and which way it looks, which is where everything is heard from. */
export type Cam = { x: number; y: number; z: number; yaw: number };
/** What is going on, for whatever makes a sound of its own. */
export type Scene = {
  /** Seconds since it was last looked at. */
  dt: number;
  cam: Cam;
  view: View;
  all: ReadonlyMap<number, Drawn>;
  /** The server's clock, which goes on after it has stopped saying what it is, so that what is heard stays in tune. */
  clock: number;
  /** Seconds since any of this began, and since the match was over. */
  time: number;
  over: number;
};
/** All this is looked at again this often. */
const EVERY = 0.05;

export class Ears {
  private playing: { company: Company; surroundings: Surroundings } | null = null;
  private signal: AbortSignal;
  private engine: Engine;
  private tension = new Tension();
  private wait = 0;
  private time = 0;
  private over = 0;
  private clock = 0;
  private said = 0;
  /** Whoever is watched, and everyone else in the air. */
  private me: Flyer = { x: 0, y: 0, z: 0, yaw: 0, n: 0 };
  private others: Flyer[] = [];
  constructor(signal: AbortSignal, engine: Engine) {
    this.signal = signal;
    this.engine = engine;
    signal.addEventListener('abort', () => {
      this.playing?.company.stop();
      this.playing?.surroundings.stop();
      setIntensity(0);
    });
  }
  private start() {
    const made = loops();
    const out = made && bed(this.signal);
    if (out) this.playing = { company: new Company(out, made), surroundings: new Surroundings(out, made) };
  }
  /** Every frame. `own` is whose engine is already heard, or 0, and `watched` whose music it is. */
  frame(dt: number, cam: Cam, view: View, all: ReadonlyMap<number, Drawn>, own: number, watched: number) {
    if ((this.wait -= dt) > 0) return;
    const step = EVERY - this.wait;
    this.wait = EVERY;
    this.time += step;
    if (view.clock !== this.said) this.clock = this.said = view.clock;
    else this.clock += step;
    if (view.phase === 'over') this.over += step;
    this.engine.pitch = all.get(watched)?.pitch ?? 0;
    this.feel(step, view, all, watched);
    if (!this.playing) this.start();
    if (!this.playing) return;
    const scene: Scene = { dt: step, cam, view, all, clock: this.clock, time: this.time, over: this.over };
    this.playing.company.frame(scene, own, this.me);
    this.playing.surroundings.frame(scene, this.tension.level);
  }
  /** How much of the song. */
  private feel(dt: number, view: View, all: ReadonlyMap<number, Drawn>, watched: number) {
    const { me, others } = this;
    others.length = 0;
    for (const { id, kinds } of view.players) {
      const plane = all.get(id);
      if (id === watched) me.n = view.rally ? 4 : kinds.length;
      else if (plane?.on)
        others.push({ x: plane.x, y: plane.y, z: plane.z, yaw: plane.yaw, n: view.rally ? 4 : kinds.length });
    }
    const plane = all.get(watched);
    if (plane) {
      me.x = plane.x;
      me.y = plane.y;
      me.z = plane.z;
      me.yaw = plane.yaw;
    }
    if (view.phase === 'ready') this.tension.level = OPENING;
    else {
      const flying = view.phase === 'play' && plane?.on;
      const target = view.rally ? gate(view.players.find(p => p.id === watched)?.score ?? 0) : spots()[view.hoop.at];
      this.tension.toward(flying ? intensity(me, others, target, view.left) : CALM, dt);
    }
    if (!replaying()) setIntensity(this.tension.level);
  }
}
