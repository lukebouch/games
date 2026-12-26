// Your own gull, flown by your own controls ahead of the server, and put right by what it says.
import type { Control } from '../../../engine/control.ts';
import { cast, type World } from '../../../engine/world.ts';
import { lerp } from '../../../kit/math.ts';
import type { Soul } from '../screen/given.ts';
import { fly, type Gull } from './fly.ts';
import { DIZZIED, DOWN, UNDER } from './told.ts';

/** How far behind and above itself your camera is, on the wing and on its feet. */
const BACK = 3.6;
const UP = 1.15;
/** How many of your last places are kept to hold against what the server says, and how far out is a jump. */
const KEPT = 64;
const JUMP = 6;

type Place = { seq: number; x: number; y: number; z: number; under: boolean };
export class OwnGull {
  gull: Gull | null = null;
  /** The way your controls had it facing. */
  readonly look = { yaw: 0, pitch: 0 };
  private readonly places: Place[] = [];
  private cam = { x: 0, y: 0, z: 0 };
  /** Whether the camera has got to it yet, and can be eased along from there on. */
  private hasCam = false;

  /** The server's word on where it was once it had run your controls as far as `ack`. True if you have just become one. */
  told(at: { x: number; y: number; z: number }, does: number, ack: number): boolean {
    const isNew = !this.gull;
    const gull = (this.gull ??= this.hatched(at, does));
    if (!isNew) this.corrects(gull, at, !!(does & UNDER), ack);
    if (does & DIZZIED && !gull.dizzy) {
      gull.dizzy = 60;
      gull.vy = 3;
    }
    return isNew;
  }
  private hatched({ x, y, z }: { x: number; y: number; z: number }, does: number): Gull {
    this.places.length = 0;
    this.hasCam = false;
    const [down, under] = [!!(does & DOWN), !!(does & UNDER)];
    return { x, y, z, vx: 0, vy: 0, vz: 0, speed: 8, down, under, flaps: true, dizzy: 0, rising: 30 };
  }
  /** Moves it, and everywhere it has been since, by however far out it was then. */
  private corrects(gull: Gull, at: { x: number; y: number; z: number }, under: boolean, ack: number) {
    const { places } = this;
    const then = places.find(({ seq }) => seq === ack);
    if (!then) return;
    // In the water or out of it is for the server to say, or the two would never meet at the surface.
    if (then.under !== under) {
      gull.under = under;
      if (under) gull.down = false;
      for (const place of places) place.under = under;
    }
    const dx = at.x - then.x;
    const dy = at.y - then.y;
    const dz = at.z - then.z;
    const k = Math.hypot(dx, dy, dz) > JUMP ? 1 : 0.25;
    for (const one of [gull, ...places]) {
      one.x += dx * k;
      one.y += dy * k;
      one.z += dz * k;
    }
  }
  /** One tick of your controls. */
  flies(world: World, gull: Gull, k: Control, seq: number) {
    this.look.yaw = k.yaw;
    this.look.pitch = k.pitch;
    fly(world, gull, k);
    this.places.push({ seq, x: gull.x, y: gull.y, z: gull.z, under: gull.under });
    if (this.places.length > KEPT) this.places.shift();
  }
  /** Your camera, behind it and over its back, or as near as whatever is behind it lets it be. */
  camera(world: World, at: { x: number; y: number; z: number }, roll: number, dt: number): Soul {
    const { yaw, pitch } = this.look;
    const s = Math.sin(yaw);
    const c = Math.cos(yaw);
    const cp = Math.cos(pitch);
    const sp = Math.sin(pitch);
    const y = at.y + UP;
    const hit = cast(world, at.x, y, at.z, s * cp, -sp, c * cp, BACK + 0.3);
    const far = hit ? Math.max(0.2, hit.dist - 0.3) : BACK;
    const k = this.hasCam ? 1 - Math.exp(-dt * 26) : 1;
    this.hasCam = true;
    const { cam } = this;
    cam.x = lerp(cam.x, at.x + s * cp * far, k);
    cam.y = lerp(cam.y, y - sp * far, k);
    cam.z = lerp(cam.z, at.z + c * cp * far, k);
    return { x: cam.x, y: cam.y, z: cam.z, yaw, pitch, roll: roll * 0.25 };
  }
}
