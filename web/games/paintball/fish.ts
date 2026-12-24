import type { Vector3 } from 'three';
import type { Rig } from '../../kit/three/rig.ts';
import { hash } from './kit.ts';
import type { Ripples } from './water.ts';
import type { World } from './world.ts';

type Paint = { body: string; stripe: string; fins: string };
type School = Paint & { places: [x: number, z: number, alongZ?: boolean][] };
// Broadside to someone crossing a bridge or looking out from a jetty. Each
// jump has a clear strip of open water, checked against the built maps.
const schools: Record<string, School> = {
  'Pirate Cove': {
    body: '#ff8333', stripe: '#fff2cb', fins: '#ffb72f',
    places: [[-11, -9, true], [69, 51], [9.5, 10, true], [-67, -51], [11, -9, true], [-67, 51], [-9.5, 10, true], [67, -51]],
  },
  'Lakeside Camp': {
    body: '#71dac0', stripe: '#ffd36c', fins: '#1d5666',
    places: [[26, -8], [-26, 8], [21, 40, true], [-21, -40, true], [27, 21, true], [-27, -21, true]],
  },
  'Harbour Town': {
    body: '#b7e5f1', stripe: '#3d7393', fins: '#ffb737',
    places: [[-18, -15], [22, 10], [-45, 14], [48, -15], [-73, -2, true], [73, 2, true]],
  },
  'Lantern Express': {
    body: '#fff2cd', stripe: '#ec6436', fins: '#ff9334',
    places: [[-22, 70], [22, 70], [-57, 64], [57, 64], [-103, 66], [103, 66]],
  },
};

/** Painted wooden fish with a hinged, forked tail. Local +X is the nose. */
function fish(r: Rig, { body, stripe, fins }: Paint, beat: number) {
  r.box(.43, .21, .18, body).box(.36, .064, .16, '#fff3ce', .015, -.117)
    .box(.095, .14, .135, body, .25).box(.074, .22, .19, stripe, -.046)
    .box(.058, .058, .198, '#19283b', .15, .034).box(.13, .064, .072, fins, -.066, .13);
  for (const side of [-1, 1]) {
    r.push().move(.034, -.04, .078 * side).ry(-.58 * side).rx(-side * (.2 + .26 * beat))
      .box(.105, .042, .18, fins, 0, 0, .074 * side).pop();
  }
  r.move(-.2, 0, 0).ry(.53 * beat).box(.14, .126, .1, body, -.058).move(-.112, 0, 0).ry(.31 * beat);
  for (const side of [-1, 1]) r.push().rz(.56 * side).box(.19, .075, .066, fins, -.08).pop();
}

type Pass = { x: number; y: number; z: number; yaw: number };

/** One school at a time, on the scenery clock. No match events or player
 * positions drive the jumps, and the droplets share the wildlife draw call. */
export class FlyingFish {
  static readonly interval = 3.4;
  readonly passes: Pass[] = [];
  private school?: School;
  private ripples?: Ripples;
  constructor(w: World, ripples?: Ripples) {
    this.ripples = ripples;
    this.school = schools[w.name];
    if (!this.school) return;
    for (const [x, z, alongZ] of this.school.places) {
      const pool = w.water.find(q => q.x0 <= x && q.x1 > x && q.z0 <= z && q.z1 > z);
      if (pool) this.passes.push({ x, y: pool.y, z, yaw: alongZ ? Math.PI / 2 : 0 });
    }
  }
  private splash(r: Rig, x: number, y: number, z: number, age: number, size: number) {
    if (age < 0) return;
    this.ripples?.wake(x, z, age, .44 * size);
    for (let j = 0; j < 3; j++) {
      const left = .38 + .075 * j - age;
      if (left <= 0) continue;
      const a = j * 2.4 + x, out = age * (1.48 - .18 * j), s = .093 * size * Math.min(1, 10 * left);
      r.reset().move(x + out * Math.cos(a), y + 4.9 * age * left, z + out * Math.sin(a)).rz(a + age * 4);
      r.box(s, 1.4 * s, s, j ? '#e8ffff' : '#86dee8');
    }
  }
  draw(r: Rig, eye: Vector3, t: number) {
    if (!this.school || !this.passes.length) return;
    const tick = Math.floor(t / FlyingFish.interval), pass = this.passes[tick % this.passes.length];
    const { x, y, z } = pass;
    const distance = Math.hypot(x - eye.x, y - eye.y, z - eye.z);
    if (eye.y <= y || distance <= 4.5 || distance >= 40) return;
    const fade = Math.min(1, (distance - 4.5) / 2, (40 - distance) / 8);
    const yaw = pass.yaw + (hash(tick, 5) < .5 ? 0 : Math.PI);
    const dx = Math.cos(yaw), dz = -Math.sin(yaw);
    const start = t % FlyingFish.interval - .22 - .24 * hash(tick, 21);
    const count = tick % 3 === 1 ? 2 : 3;
    for (let i = 0; i < count; i++) {
      const age = start - i * .23;
      if (age < -.1) continue;
      const size = fade * (1 - i * .14), aside = i === 0 ? 0 : i === 1 ? -.67 : .67;
      const cx = x - dz * aside, cz = z + dx * aside;
      const flight = .85 - .06 * i + .06 * hash(tick, i, 17), speed = 4.1;
      const half = speed * flight / 2;
      this.splash(r, cx - dx * half, y, cz - dz * half, age, size * .76);
      this.splash(r, cx + dx * half, y, cz + dz * half, age - flight, size);
      if (age > flight + .1) continue;
      // Pitch along the arc. Under the surface ease the vertical speed to zero
      // over a tenth of a second so the fish level out above the shallow bed.
      const air = Math.max(0, Math.min(flight, age)), under = age - air, u = under / .1;
      const along = speed * age - half, vy = 4.9 * (flight - 2 * air);
      const height = 4.9 * air * (flight - air) + vy * under * (1 - u * u / 3);
      const pitch = Math.atan2(vy * (1 - u * u), speed);
      const beat = Math.sin(age * 21 + i);
      const px = cx + along * dx, pz = cz + along * dz;
      if (height > 0) this.ripples?.shadow(px, pz, height, size, !!pass.yaw);
      r.reset().move(px, y + height, pz).ry(yaw).rz(pitch).rx(.15 * beat).scale(size);
      fish(r, this.school, beat);
    }
  }
}
