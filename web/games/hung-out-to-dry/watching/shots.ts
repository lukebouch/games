// How someone looking on sees a flight, other than from behind: from in front, from the ground as it goes by, and from
// beyond the hoop.
import * as land from '../land.ts';
import type { Drawn } from '../flying/drawn.ts';
import { open, overTrees } from './footing.ts';
import { FOV, type Lens, type Place } from './lens.ts';
import { angle, clamp, lerp } from '../../../kit/math.ts';

/** Which way round them the one in front is, from behind, and how far off. */
const ROUND = 2.62;
const OFF = 19;
/** Going along in front of them, looking back. False if there isn't room. */
export function inFront(lens: Lens, dt: number, plane: Drawn, who: number) {
  const { at } = lens;
  const fresh = !lens.follows('front', who);
  if (fresh) at.lean = plane.yaw;
  at.lean += angle(plane.yaw - at.lean) * (1 - Math.exp(-dt * 2.2));
  const round = at.lean + ROUND;
  const x = plane.x + Math.sin(round) * OFF;
  const z = plane.z + Math.cos(round) * OFF;
  const ground = land.highest(x, z, -Math.sin(plane.yaw), -Math.cos(plane.yaw), 36, 6);
  const y = Math.max(plane.y + 2.6, overTrees(ground));
  if (land.blocked(x, y, z, 4) || y > plane.y + 14 || !open({ x, y, z }, plane)) {
    at.lean = 0;
    return false;
  }
  lens.follow('front', who);
  at.x = x;
  at.z = z;
  at.y = fresh ? y : lerp(at.y, y, 1 - Math.exp(-dt * 5));
  at.fov = 52;
  const tail = { x: plane.x + Math.sin(plane.yaw) * 5, y: plane.y - 0.5, z: plane.z + Math.cos(plane.yaw) * 5 };
  lens.aim(dt, tail, fresh, 9);
  return true;
}

/** They go by this many seconds after it is first seen from the ground, so far to one side. */
const GOES_BY = 1.9;
const ASIDE = 17;
/** Further off than this they are gone. */
const GONE = 170;
/** From where they are about to go by. */
export class FromGround {
  private lens: Lens;
  private stand: (Place & { who: number }) | null = null;
  constructor(lens: Lens) {
    this.lens = lens;
  }
  leave() {
    this.stand = null;
  }
  /** False once they have gone by, or if they can't be seen from there. */
  frame(dt: number, plane: Drawn, who: number) {
    const { lens } = this;
    const fresh = this.stand?.who !== who;
    if (fresh) this.stand = this.find(plane, who);
    const { stand } = this;
    if (!stand) return false;
    const far = Math.hypot(plane.x - stand.x, plane.y - stand.y, plane.z - stand.z);
    if (far > GONE || (!fresh && !open(stand, plane, 4))) {
      this.leave();
      return false;
    }
    lens.cut();
    lens.move(stand);
    // Through a longer lens the further off they are, so that they are never a speck.
    lens.at.fov = clamp(FOV * (26 / far) ** 0.62, 18, FOV);
    lens.aim(dt, plane, fresh, 14);
    return true;
  }
  /** On the side they turn to if it can be, or else on the other. */
  private find(plane: Drawn, who: number) {
    const x0 = plane.x - Math.sin(plane.yaw) * plane.v * GOES_BY;
    const z0 = plane.z - Math.cos(plane.yaw) * plane.v * GOES_BY;
    for (const side of plane.w > 0 ? [1, -1] : [-1, 1]) {
      const x = x0 + Math.cos(plane.yaw) * ASIDE * side;
      const z = z0 - Math.sin(plane.yaw) * ASIDE * side;
      const y = Math.max(overTrees(land.surface(x, z)), plane.y - 14);
      const fits = !land.blocked(x, y, z, 6) && y < plane.y + 8 && offPoles(x, z);
      if (fits && open({ x, y, z }, plane, 9)) return { x, y, z, who };
    }
    return null;
  }
}
const offPoles = (x: number, z: number) =>
  land.strung().every(line => [line.a, line.b].every(top => Math.hypot(top[0] - x, top[2] - z) > 9));

/**
 * How far round from the way through the hoop it might stand, best first. From the last two it is seen nearly from its
 * edge.
 */
const TURNS = [0.45, -0.45, 0.75, -0.75, 0.1, 1.1, -1.1];
const OPEN = 5;
/**
 * From beyond the hoop, a little above it and to one side, so that it is seen open and they come through it towards
 * you. A tall screen sees less to the sides, so there it is nearer to the way they come.
 */
export class BeyondHoop {
  private lens: Lens;
  private stand: Place | null = null;
  constructor(lens: Lens) {
    this.lens = lens;
  }
  leave() {
    this.stand = null;
  }
  frame(dt: number, hoop: land.Spot, plane: Drawn | undefined) {
    const { lens } = this;
    const fresh = !this.stand;
    this.stand ??= this.find(hoop, plane);
    lens.cut();
    lens.move(this.stand);
    lens.at.fov = 44;
    const to = plane?.on
      ? { x: lerp(hoop.x, plane.x, 0.3), y: lerp(hoop.y, plane.y, 0.3), z: lerp(hoop.z, plane.z, 0.3) }
      : hoop;
    lens.aim(dt, to, fresh, 4);
  }
  private find(hoop: land.Spot, plane: Drawn | undefined): Place {
    const { aspect } = this.lens;
    const way = plane ? Math.atan2(hoop.x - plane.x, hoop.z - plane.z) : hoop.yaw;
    const tall = clamp(1.5 - aspect, 0, 0.8) * 1.25;
    const off = 62 / Math.sqrt(Math.min(1, aspect));
    const through = hoop.yaw + (Math.cos(way - hoop.yaw) < 0 ? Math.PI : 0);
    const straight = through + angle(way - through) * tall;
    const stands = TURNS.map(turn => {
      const round = straight + turn * (1 - tall * 0.6);
      const sin = Math.sin(round);
      const cos = Math.cos(round);
      const x = hoop.x + sin * off;
      const z = hoop.z + cos * off;
      return { x, z, y: Math.max(hoop.y + 8, overTrees(land.highest(x, z, -sin, -cos, 30, 6))) };
    });
    const sees = stands.filter(p => !land.blocked(p.x, p.y, p.z, 4) && open(p, hoop));
    if (!plane) return sees.find(p => stands.indexOf(p) < OPEN) ?? sees[0] ?? stands[2];
    // Best of all is where they are in the picture beside it, however much from the side they come.
    const wide = Math.atan(Math.tan((22 * Math.PI) / 180) * aspect);
    const both = (p: Place) =>
      Math.abs(angle(Math.atan2(p.x - plane.x, p.z - plane.z) - Math.atan2(p.x - hoop.x, p.z - hoop.z))) < wide;
    return (
      sees.find(p => both(p) && stands.indexOf(p) < OPEN && open(p, plane)) ??
      sees.find(p => open(p, plane)) ??
      sees[0] ??
      stands[2]
    );
  }
}
