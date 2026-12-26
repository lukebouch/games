// What the browser draws, plays and says of the balloons: each gliding between what the server tells, yours as you fly
// it, the light in its cloth and the holes, its shadow going over the land, how it sounds, and whatever shows the wind.
import { MeshLambertMaterial, type MeshBasicMaterial } from 'three';
import { still } from '../../../kit/canvas/motion.ts';
import { forDevice } from '../../../kit/input/device.ts';
import { Boxes } from '../../../kit/three/boxes.ts';
import { contact, lit, seen } from '../../../engine/shading.ts';
import { groundAt, type World } from '../../../engine/world.ts';
import type { Pin } from '../screen/minimap.ts';
import type { Show, Shown, Stage } from '../parts.ts';
import type { View } from '../protocol.ts';
import { today } from '../skies/today.ts';
import { basket, burner, looseEnds, tethers, type Far } from './basket.ts';
import { Breezes } from './breezes.ts';
import { cloth } from './cloth.ts';
import { DESIGNS, GUESTS, fatOf } from './designs.ts';
import { guest, type Guest } from './guests.ts';
import { GLOWS, hoist, streams } from './hoist.ts';
import { CLOTHS } from './looks.ts';
import { Noises, changesOf } from './noises.ts';
import { MIDDLE, NEAR } from './shape.ts';
import type { Ship } from './ship.ts';
import { Ships, placeCrew } from './ships.ts';
import { tear } from './sounds.ts';
import { besideOf, free, levelWith } from './step.ts';
import { BURN, TIED, met, type Fat, type Stands } from './told.ts';

/** Within how far everything about its basket is drawn, most of it, and any of it. */
const FULL = 26;
const PART = 80;
const SEEN = 460;
/** Seconds that how to fly it stays up. */
const TAUGHT = 9;
/** How little gas it is warned of, as a share of all of it. */
const LOW = 0.15;
/** Shadow: how many spots of it there are each way, how far apart, and from how far off it is drawn, in metres. */
const SPOTS = 3;
const SPREAD = 1.7;
const SHADED = 190;
/** The flame's own light. */
const FIRE = [1.1, 1, 0.9, 0] as const;
const NO_HOLES: readonly number[] = [];

export const showBalloons: Show = stage => new BalloonShow(stage).shown();

class BalloonShow {
  private readonly stage: Stage;
  private readonly solid = new Boxes(1500, lit(new MeshLambertMaterial()));
  private readonly dark = new Boxes(90, shadow());
  private readonly mat = cloth();
  private readonly ships: Ships;
  private readonly noises: Noises;
  private readonly breezes: Breezes;
  /** For `blocks`, filled anew each time. */
  private readonly shapes: (readonly [Stands, Fat | null])[] = [];
  private view: View | null = null;
  private added = false;
  /** One more than which of them you were warned of the gas in. */
  private warned = 0;
  constructor(stage: Stage) {
    this.stage = stage;
    this.ships = new Ships(
      stage,
      this.mat,
      changesOf(stage, () => this.ships),
    );
    this.noises = new Noises(stage, this.ships);
    this.breezes = new Breezes(stage);
    this.solid.mesh.receiveShadow = true;
    stage.signal.addEventListener('abort', () => this.dispose());
  }
  private dispose() {
    for (const s of this.ships.all) {
      for (const bag of s.bag) bag.dispose();
    }
    this.solid.dispose();
    this.dark.dispose();
    this.mat.dispose();
  }
  shown(): Shown {
    return {
      is: 'balloon',
      view: next => this.read(next),
      frame: (dt, tick, part) => this.frame(dt, tick, part),
      seat: id => this.ships.seat(id),
      draw: () => this.draw(),
      ask: () => this.ask(),
      meters: () => this.meters(),
      pins: () => this.pins(),
      blocks: (...way) => {
        this.shapes.length = 0;
        for (const s of this.ships.all) this.shapes.push([s, s.flat > 0.15 ? null : fatOf(s.design)]);
        return met(this.shapes, ...way);
      },
      soft: at => this.isCloth(at),
    };
  }

  private read(next: View) {
    this.view = next;
    this.ships.view(next);
    for (const e of next.events) {
      if (e.e === 'ding' && this.isCloth(e.at)) this.stage.sound(tear, ...(e.at as [number, number, number]), 0.8);
    }
  }
  private frame(dt: number, tick: number, part: number) {
    const { ships, view, stage } = this;
    ships.time += dt;
    if (!view) return;
    ships.step(dt, tick, part, view.phase !== 'over');
    for (const s of ships.all) {
      placeCrew(s);
      s.low += ((s.who.some(o => o.id) ? 1 : 0) - s.low) * Math.min(1, dt * 4);
      this.noises.step(s, dt, view.winds);
      if (ships.time - s.lit > 0.3) {
        s.lit = ships.time;
        stage.field.light(s.x, s.y + 3, s.z, s.light);
      }
    }
    this.breezes.step(dt, ships.time, ships.all, view.winds);
    this.warn();
  }
  private warn() {
    const mine = this.ships.mine();
    if (!mine) {
      this.warned = 0;
    } else if (mine.q.gas < LOW && this.warned !== mine.n + 1) {
      this.warned = mine.n + 1;
      this.stage.say('Nearly out of gas. It will come down by itself', false);
    }
  }
  /** Whether something that was hit there was a balloon's cloth. */
  private isCloth(at: readonly number[]) {
    return this.ships.all.some(s => {
      const x = at[0] - s.x - s.ax * MIDDLE;
      const z = at[2] - s.z - s.az * MIDDLE;
      return !s.flat && Math.hypot(x, (at[1] - s.y - MIDDLE) * 0.9, z) < 8 && at[1] > s.y + 4;
    });
  }

  // ---- Drawing
  private draw() {
    const { solid, dark, ships, view, stage } = this;
    if (!this.added) {
      this.added = true;
      stage.field.things.mesh.parent?.add(solid.mesh, dark.mesh);
    }
    solid.begin();
    dark.begin();
    const w = stage.world();
    if (w && view) {
      const t = still() ? 0 : ships.time;
      const now = today(view);
      const glows = GLOWS[now?.hour ?? 'day'];
      const sunny = now?.hour !== 'night' && (now?.rain ?? 0) < 0.2 && (now?.snow ?? 0) < 0.2;
      for (const s of ships.all) {
        const far = ships.far(s);
        hoist(s, view.torn[s.n] ?? NO_HOLES, { far, glows, time: ships.time, winds: view.winds });
        if (sunny && !s.flat) this.shadowOnLand(s, w);
        this.drawUnder(s, w, view, t, far);
      }
      this.breezes.drawToys(solid.rig, t, light => {
        solid.light = light;
      });
    } else {
      for (const s of ships.all) {
        for (const bag of s.bag) bag.mesh.visible = false;
      }
    }
    solid.end();
    dark.end();
  }
  /** The rig at the middle of its basket's floor. */
  private at(s: Ship) {
    return this.solid.rig.reset().move(s.x, s.y, s.z).rz(-Math.atan(s.ax)).rx(Math.atan(s.az)).ry(s.yaw);
  }
  /** Everything of it but its cloth. */
  private drawUnder(s: Ship, w: World, { winds }: View, t: number, d: number) {
    const { solid } = this;
    const far = farOf(d);
    const near = far < 2;
    if (d > SEEN || !this.stage.field.inView(s.x, s.y + (near ? 0 : 2), s.z, near ? 18 : 6)) return;
    const colours = CLOTHS[DESIGNS[s.design]];
    solid.light = s.light;
    basket(this.at(s), far, s.gas, colours[0]);
    if (!s.flat)
      burner(this.at(s), far, { lit: s.on & BURN ? 1 : 0, pilot: s.gas > 0 && near, t }, on => {
        solid.light = on ? FIRE : s.light;
      });
    if (near) {
      this.drawRopes(s, w, colours[1]);
      if (s.guest) guest(this.at(s), GUESTS[s.guest] as Guest, t, s.n, s.low);
    }
    if (!s.flat) this.breezes.draw(solid.rig, s, winds, this.ships.own === s.n ? 0 : far, t);
    if (!near) return;
    if (s.holes) streams(solid.rig, s, this.ships.time);
    const ground = groundAt(w, s.x, s.z);
    if (s.y - ground < 4)
      this.dark.rig
        .reset()
        .move(s.x, Math.max(-0.55, ground) + 0.03, s.z)
        .box(3.6, 0.01, 3.6, '#000');
  }
  private drawRopes(s: Ship, w: World, colour: string) {
    if (!(s.on & TIED)) {
      looseEnds(this.at(s), Math.min(1.3, s.y + 0.9 - groundAt(w, s.x, s.z)));
      return;
    }
    const c = Math.cos(s.yaw);
    const n = Math.sin(s.yaw);
    tethers(this.at(s), colour, (x, z) => groundAt(w, s.x + x * c + z * n, s.z + z * c - x * n) - s.y);
  }
  /** Where the sun leaves its shadow on the land, which goes along under it. */
  private shadowOnLand(s: Ship, w: World) {
    const { x: sunX, y: sunY, z: sunZ } = seen.sun.value;
    if (sunY < 0.12) return;
    let ground = groundAt(w, s.x, s.z);
    let x = 0;
    let z = 0;
    // The land there may be higher or lower than under it, so it is looked for twice.
    for (let i = 0; i < 2; i++) {
      const high = Math.max(0, s.y + MIDDLE - ground);
      x = s.x + s.ax * MIDDLE - (sunX / sunY) * high;
      z = s.z + s.az * MIDDLE - (sunZ / sunY) * high;
      ground = groundAt(w, x, z);
    }
    const { field } = this.stage;
    const eye = field.cam.position;
    if ((x - eye.x) ** 2 + (z - eye.z) ** 2 > SHADED * SHADED || !field.inView(x, ground, z, 8)) return;
    for (let i = -SPOTS; i <= SPOTS; i++) {
      for (let k = -SPOTS; k <= SPOTS; k++) {
        if (i * i + k * k > SPOTS * SPOTS + 1) continue;
        const atX = x + i * SPREAD;
        const atZ = z + k * SPREAD;
        this.dark.rig
          .reset()
          .move(atX, Math.max(-0.55, groundAt(w, atX, atZ)) + 0.05, atZ)
          .box(4.4, 0.01, 4.4, '#000');
      }
    }
  }

  // ---- What it says
  /** The nearest you could climb into. */
  private handy(): Ship | null {
    const me = this.stage.me();
    if (!me || !free(me)) return null;
    let best: Ship | null = null;
    let near = NEAR;
    for (const s of this.ships.all) {
      if (s.flat || !levelWith(s, me.y)) continue;
      const d = besideOf({ x: s.x, z: s.z, c: Math.cos(s.yaw), s: Math.sin(s.yaw) }, me.x, me.z);
      if (d >= near) continue;
      near = d;
      best = s;
    }
    return best;
  }
  private ask(): string | null {
    if (!this.stage.me() || this.view?.phase !== 'play') return null;
    const mine = this.ships.mine();
    if (!mine) {
      const s = this.handy();
      if (!s || s.who.every(o => o.id)) return null;
      return `${forDevice({ keys: 'Press G', pad: 'Press Left', touch: 'Tap Take' })} to climb into the balloon`;
    }
    if (this.ships.time - this.ships.since > TAUGHT) return null;
    const off = `${forDevice({ keys: 'G', pad: 'Left', touch: 'Take' })} to climb out`;
    if (!mine.pilot) return off[0].toUpperCase() + off.slice(1);
    const fly = forDevice({
      keys: 'Hold Space to burn · C lets air out',
      pad: 'Hold A to burn · B lets air out',
      touch: 'Hold Jump to burn · Crouch lets air out',
    });
    return `${fly} · ${off}`;
  }
  private meters() {
    const mine = this.ships.mine();
    if (!mine) return [];
    const { gas, heat } = mine.q;
    return [
      { label: 'Gas', n: gas, c: '#6cc04a', low: gas < LOW },
      { label: 'Heat', n: heat, c: '#ff8a1f' },
    ];
  }
  /** They are there for all to see, so the map has them too. */
  private pins(): Pin[] {
    return this.ships.all
      .filter(s => !s.flat)
      .map(s => ({ x: s.x, z: s.z, c: CLOTHS[DESIGNS[s.design]][0], kind: 'spot', name: 'Balloon' }));
  }
}
function farOf(d: number): Far {
  if (d < FULL) return 0;
  return d < PART ? 1 : 2;
}
function shadow() {
  const m = contact() as MeshBasicMaterial;
  m.opacity = 0.2;
  return m;
}
