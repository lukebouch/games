// The camera over somebody's shoulder, or over where they lie, easing after them from frame to frame.
import { MAX_PITCH } from '../control.ts';
import { GRAVITY } from '../numbers.ts';
import { cast } from '../world.ts';
import { still } from '../../kit/canvas/motion.ts';
import { angle, clamp } from '../../kit/math.ts';
import type { Body } from './bodies.ts';
import type { Spot } from './eyes.ts';
import { OUT_FOR } from './figure/limbs.ts';
import type { PlayerSeen } from './match.ts';
import type { Play } from './play.ts';

/**
 * Somebody lying where they fell, or were last seen, and which way over them the camera is. `at` is how many seconds
 * into falling they are, `floor` what they come down on, and `body` whether there is anything of them to see.
 */
export type Fallen<P extends PlayerSeen = PlayerSeen> = Spot & {
  vy: number;
  floor: number;
  yaw: number;
  pitch: number;
  crouch: number;
  at: number;
  paint: string;
  who: P | undefined;
  body: boolean;
  from: number;
};
/** How long after going out a body is as it stays lying. */
export const LYING = OUT_FOR - 0.3;

/** How far you have turned the camera yourself, on top of where it would look. */
type Turned = { yaw: number; pitch: number };
export const UNTURNED: Turned = { yaw: 0, pitch: 0 };

/** How far from whom it follows the camera is, how far to their right, and how much it is kept off walls, in metres. */
const REACH = 3.7;
const RIGHT = 0.2;
const CLEAR = 0.3;
const NEAREST = 0.3;
/** Further than this from where it should be, it goes there at once. */
const CUT = 8;
/** It looks down a little on whoever it follows, and up and down less than they do. */
const DOWN = 0.04;
const NOD = 0.7;
/** How far it is from someone lying there, how high over them it aims from, and how steeply it looks down. */
const OVER = 3.4;
const OFF_GROUND = 0.4;
const STEEP = Math.atan2(0.6, 0.8);
/** More room than this over them will do. */
const ROOM = 2.6;

export class Shoulder {
  private readonly play: Pick<Play, 'match' | 'eyes'>;
  /** How much of your own turning the camera has taken up. */
  private readonly took = { yaw: 0, pitch: 0 };
  private readonly spot: Spot = { x: 0, y: 0, z: 0 };
  constructor(play: Pick<Play, 'match' | 'eyes'>) {
    this.play = play;
  }
  /** Your own turning starts afresh. */
  forget() {
    this.took.yaw = this.took.pitch = 0;
  }
  /** Over someone's shoulder, at once if it is a `cut`. */
  follow(b: Body, dt: number, cut = false, turned = UNTURNED) {
    const { spot } = this;
    const { cam } = this.play.eyes;
    this.behind(b, turned);
    const far = cut || Math.hypot(spot.x - cam.x, spot.z - cam.z) > CUT;
    ease(cam, spot, far ? 1 : Math.min(1, dt * 14));
    const k = far ? 1 : Math.min(1, dt * 9);
    const pitch = b.pitch * NOD - DOWN;
    const most = clamp(pitch + turned.pitch, -MAX_PITCH, MAX_PITCH) - b.pitch * NOD + DOWN;
    this.aim(b.yaw, pitch, k, turned.yaw, most);
  }
  private behind(b: Body, turned: Turned) {
    const yaw = b.yaw + turned.yaw;
    const pitch = clamp(b.pitch + turned.pitch, -MAX_PITCH, MAX_PITCH);
    const s = Math.sin(yaw);
    const c = Math.cos(yaw);
    const up = b.crouch > 0.5 ? 1.5 : 2;
    const level = Math.cos(pitch * 0.5);
    const dx = s * level * 0.97 + c * RIGHT;
    const dy = 0.14 - Math.sin(pitch * 0.5);
    const dz = c * level * 0.97 - s * RIGHT;
    const l = Math.hypot(dx, dy, dz);
    const wall = cast(this.play.match.world, b.x, b.y + up, b.z, dx / l, dy / l, dz / l, REACH);
    const d = Math.max(NEAREST, (wall ? wall.dist : REACH) - CLEAR);
    this.spot.x = b.x + (dx / l) * d;
    this.spot.y = b.y + up + (dy / l) * d;
    this.spot.z = b.z + (dz / l) * d;
  }

  /** Where `d` goes down, seen from the side it is already seen from, unless a wall is in the way there. */
  fall<P extends PlayerSeen>(d: Body, who: P | undefined, gone: boolean, cut: boolean): Fallen<P> {
    const w = this.play.match.world;
    const floor = cast(w, d.x, d.y + OFF_GROUND, d.z, 0, -1, 0, 40);
    const yaw = cut ? d.yaw : this.play.eyes.cam.yaw;
    let from = yaw;
    let room = 0;
    for (const eighths of [0, 1, -1, 2, -2, 3, -3, 4]) {
      const a = yaw + (eighths * Math.PI) / 4;
      const wall = cast(w, d.x, d.y + OFF_GROUND, d.z, Math.sin(a) * 0.8, 0.6, Math.cos(a) * 0.8, OVER);
      const far = wall ? wall.dist : OVER;
      if (far > room + 0.2) {
        from = a;
        room = far;
      }
      if (room > ROOM) break;
    }
    return {
      x: d.x,
      y: d.y,
      z: d.z,
      vy: 0,
      floor: floor ? d.y + OFF_GROUND - floor.dist : d.y,
      yaw: d.yaw,
      pitch: d.pitch,
      crouch: d.crouch,
      at: d.out >= 0 ? d.out : LYING,
      paint: d.paint,
      who,
      // Someone who left, rather than being splatted, leaves nothing behind.
      body: !!who && (d.out >= 0 || !gone),
      from,
    };
  }
  /** Over somebody lying there. */
  lie(d: Fallen, dt: number, cut: boolean, turned: Turned) {
    // Nobody is left hanging in the air or on a ladder.
    d.at = Math.min(LYING, d.at + dt);
    if (d.y > d.floor) {
      d.vy += GRAVITY * dt;
      d.y = Math.max(d.floor, d.y - d.vy * dt);
    } else {
      d.y = d.floor;
    }
    const steep = clamp(STEEP - turned.pitch, 0.05, 1.4);
    const a = d.from + turned.yaw;
    const x = Math.sin(a) * Math.cos(steep);
    const y = Math.sin(steep);
    const z = Math.cos(a) * Math.cos(steep);
    const wall = cast(this.play.match.world, d.x, d.y + OFF_GROUND, d.z, x, y, z, OVER);
    const l = Math.max(NEAREST, (wall ? wall.dist : OVER) - CLEAR);
    const { spot } = this;
    spot.x = d.x + x * l;
    spot.y = d.y + OFF_GROUND + y * l;
    spot.z = d.z + z * l;
    const now = cut || still();
    ease(this.play.eyes.cam, spot, now ? 1 : Math.min(1, dt * 14));
    this.aim(d.from, -STEEP, now ? 1 : Math.min(1, dt * 5), turned.yaw, STEEP - steep);
  }
  /** Eases the camera toward where it would look on its own, with your own turning on top at once. */
  private aim(yaw: number, pitch: number, k: number, turnedYaw: number, turnedPitch: number) {
    const { took } = this;
    const { cam } = this.play.eyes;
    cam.yaw -= took.yaw;
    cam.pitch -= took.pitch;
    cam.yaw += angle(yaw - cam.yaw) * k;
    cam.pitch += (pitch - cam.pitch) * k;
    cam.yaw += turnedYaw;
    cam.pitch += turnedPitch;
    took.yaw = turnedYaw;
    took.pitch = turnedPitch;
  }
}
function ease(at: Spot, to: Spot, k: number) {
  at.x += (to.x - at.x) * k;
  at.y += (to.y - at.y) * k;
  at.z += (to.z - at.z) * k;
}
