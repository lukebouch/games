// How balloons sound: the burner, the vent and the holes, wicker that creaks, a bump, and the air going by up there.
import { clamp } from '../../../kit/math.ts';
import type { Sound } from '../../../engine/sounds.ts';
import type { Stage } from '../parts.ts';
import type { Winds } from './wind.ts';
import type { Ship } from './ship.ts';
import type { Changes, Ships } from './ships.ts';
import { PIECE, aloft, bump, burner, creak, leak, letGo, sigh, vent, whoomp } from './sounds.ts';
import { BURN, DOWN, TIED, VENT } from './told.ts';
import { blowAt } from './wind.ts';

/** How far off its burner is heard, its vent, its holes, its wicker, and it going flat, in metres. */
const ROARS = 170;
const VENTS = 60;
const LEAKS = 34;
const CREAKS = 16;
const SIGHS = 60;
const wind = { x: 0, z: 0 };

/** Noises of the moment, as one goes from one state to another. */
export const changesOf = (stage: Stage, ships: () => Ships): Changes => ({
  flags(s, was) {
    const own = ships().own === s.n;
    const d = ships().far(s);
    const play = (sound: Sound, loud: number, far: number) => {
      if (own) stage.tell(sound, 0, loud * 0.6);
      else if (d < far) stage.sound(sound, s.x, s.y + 2, s.z, loud);
    };
    if (s.on & BURN && !(was & BURN)) play(whoomp, 0.9, ROARS);
    if (was & TIED && !(s.on & TIED)) play(letGo, 0.8, 50);
    if (s.on & DOWN && !(was & DOWN) && s.fell < -0.5) play(bump(clamp(-s.fell / 2.6, 0.25, 1)), 0.9, 45);
    s.fell = s.on & DOWN ? 0 : s.vy;
  },
  sinks(s) {
    if (ships().far(s) < SIGHS) stage.sound(sigh, s.x, s.y + 4, s.z, 0.9);
  },
});

/** What goes on and on. */
export class Noises {
  private readonly stage: Stage;
  private readonly ships: Ships;
  /** Seconds until the next piece of the air going by you. */
  private hush = 0;
  constructor(stage: Stage, ships: Ships) {
    this.stage = stage;
    this.ships = ships;
  }
  step(s: Ship, dt: number, winds: Winds) {
    const own = this.ships.own === s.n;
    const d = this.ships.far(s);
    s.hum -= dt;
    s.hiss -= dt;
    s.creak -= dt;
    if (s.on & BURN && s.hum <= 0 && d < ROARS) {
      s.hum = PIECE / 2;
      this.play(s, burner, 1);
    }
    this.hisses(s, d);
    this.creaks(s, dt, own, d);
    if (own && !(s.on & DOWN)) this.goesBy(s, dt, winds);
  }
  private play(s: Ship, sound: Sound, loud: number) {
    const { tell, sound: at } = this.stage;
    if (this.ships.own === s.n) tell(sound, 0, loud * 0.62);
    else at(sound, s.x, s.y + 2, s.z, loud, { follow: () => s });
  }
  private hisses(s: Ship, d: number) {
    if (s.hiss > 0) return;
    const leaks = s.holes && !s.flat && s.heat > 0.3;
    if (s.on & VENT && d < VENTS) {
      s.hiss = PIECE / 2;
      this.play(s, vent, 0.8);
    } else if (leaks && d < LEAKS) {
      s.hiss = PIECE / 2;
      this.play(s, leak(clamp(s.holes / 10, 0.3, 1)), 0.7);
    }
  }
  /** As it swings, and as people walk about in it. */
  private creaks(s: Ship, dt: number, own: boolean, d: number) {
    const lean = Math.hypot(s.ax, s.az);
    let stir = (Math.abs(lean - s.lean) / (dt || 1)) * 9;
    s.lean = lean;
    for (const { id, at } of s.who) {
      if (id) stir += Math.hypot(at.vx, at.vz) * 0.25;
    }
    if (s.creak > 0 || d >= CREAKS || s.flat || (!own && stir <= 0.12)) return;
    s.creak = (0.9 + Math.random() * 3) / (0.5 + Math.min(2, stir));
    this.play(s, creak, 0.35 + Math.min(0.5, stir * 0.4));
  }
  private goesBy(s: Ship, dt: number, winds: Winds) {
    this.hush -= dt;
    if (this.hush > 0) return;
    this.hush = PIECE / 2;
    blowAt(winds, s.y + 1, wind);
    const past = Math.hypot(wind.x - s.vx, wind.z - s.vz) / 5 + Math.abs(s.vy) * 0.08;
    this.stage.tell(aloft(clamp(past, 0, 1)), 0, 0.9);
  }
}
