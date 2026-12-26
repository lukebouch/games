// Where the camera goes to show you yourself: over your shoulder, or in front looking back, as close as walls make it.

/** What the camera keeps out of. `cast` gives how far a ray goes before it hits something, if it does within `max`. */
export type Solid = {
  cast(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, max: number): { dist: number } | null;
  overlaps(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): boolean;
};

export const VIEWS = ['First person', 'Third person', 'Facing you'] as const;
export const FIRST = 0;
export const BEHIND = 1;
export const FACING = 2;
/** How far back the camera stands, and how far to the right of your eye and above it. */
const BACK = 2.7;
const RIGHT = 0.8;
const UP = 0.4;
/** From this far back it is all the way over your shoulder, clear of what you aim at. */
const OUT = 1.2;
/** Nearer than this the camera would be inside you, so you aren't drawn. */
export const INSIDE = 0.8;
/** How far it keeps from walls. */
const GAP = 0.2;
const EDGE = 0.14;
/** An eye: yaw 0 looks along -z, and pitch up is positive. */
export type Spot = { x: number; y: number; z: number; yaw: number; pitch: number };

/** How far back there is room for the camera from an eye, `most` or less. */
export function roomFor(w: Solid, eye: Spot, view: number, most = BACK): number {
  const s = Math.sin(eye.yaw);
  const c = Math.cos(eye.yaw);
  const cp = Math.cos(eye.pitch);
  const sp = Math.sin(eye.pitch);
  const way = view === FACING ? -1 : 1;
  const dx = s * cp * way;
  const dy = -sp * way;
  const dz = c * cp * way;
  const { x, y, z } = shoulder(w, eye, view, BACK);
  let room = most;
  for (const i of [-EDGE, EDGE]) {
    for (const j of [-EDGE, EDGE]) {
      // Corners of what the camera sees first, so that none of them is inside a wall.
      const h = w.cast(x + c * i + s * sp * j, y + cp * j, z - s * i + c * sp * j, dx, dy, dz, most + GAP);
      if (h) room = Math.min(room, Math.max(0, h.dist - GAP));
    }
  }
  // Rays miss what they only graze, and the way in is a little different.
  const at = { ...eye };
  for (; room > 0; room = Math.max(0, room - 0.1)) {
    place(w, eye, view, room, at);
    const { x, y, z } = at;
    const l = Math.hypot(x - eye.x, y - eye.y, z - eye.z);
    const e = 0.08;
    if (
      !w.overlaps(x - e, y - e, z - e, x + e, y + e, z + e) &&
      (l < 1e-6 || !w.cast(eye.x, eye.y, eye.z, (x - eye.x) / l, (y - eye.y) / l, (z - eye.z) / l, l))
    )
      break;
  }
  return room;
}
/** Beside and above the eye, as far as walls allow. It closes in on the eye as the camera does. */
function shoulder(w: Solid, eye: Spot, view: number, back: number) {
  const right = (view === FACING ? 0 : RIGHT) * Math.min(1, back / OUT);
  const up = UP * Math.min(1, back / OUT);
  const l = Math.hypot(right, up);
  if (l < 1e-6) return { x: eye.x, y: eye.y, z: eye.z };
  const dx = (Math.cos(eye.yaw) * right) / l;
  const dy = up / l;
  const dz = (-Math.sin(eye.yaw) * right) / l;
  const h = w.cast(eye.x, eye.y, eye.z, dx, dy, dz, l + GAP);
  const d = h ? Math.max(0, Math.min(l, h.dist - GAP)) : l;
  return { x: eye.x + dx * d, y: eye.y + dy * d, z: eye.z + dz * d };
}
/** Puts the camera `back` from an eye. */
export function place(w: Solid, eye: Spot, view: number, back: number, out: Spot) {
  const at = shoulder(w, eye, view, back);
  const way = view === FACING ? -1 : 1;
  const cp = Math.cos(eye.pitch) * back * way;
  out.x = at.x + Math.sin(eye.yaw) * cp;
  out.y = at.y - Math.sin(eye.pitch) * back * way;
  out.z = at.z + Math.cos(eye.yaw) * cp;
  out.yaw = view === FACING ? eye.yaw + Math.PI : eye.yaw;
  out.pitch = view === FACING ? -eye.pitch : eye.pitch;
}
