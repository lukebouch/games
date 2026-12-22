// What anything living tells the field guide as it is drawn: here I am. It imports nothing, so that anything can call it.
//
// To put something in the guide, write its page (page.ts says how, chapters.ts is where they go), and call `glimpse('its id', x, y, z, size)` each frame it is drawn. Nothing else is needed: whether whoever is playing can see it, and for how long they look, is settled in show.ts.

/** One page, or one more thing to find on it, and the nearest there is to look at. `off` is how far off that is, squared and against its size, and `at` the last frame it was drawn in. */
export type Sight = { id: string; x: number; y: number; z: number; size: number; off: number; at: number; /** Seconds it has been looked at. */ looked: number; /** Nothing is in the way, when that was last looked into. */ clear: boolean };
/** Metres off that something a metre long can be made out well enough to know what it is, and the least for anything, however small. */
const REACH = 16, LEAST = 14;
/** How far out from the middle of the view still counts as looking at it: the tangent of 13 degrees. */
const MIDDLE = 0.23;

const eye = { x: 0, y: 0, z: 0, dx: 0, dy: 0, dz: -1, zoom: 1 }, all = new Map<string, Sight>();
let frame = 0, awake = false, done: ReadonlySet<string> = new Set();
/** From where, and which way, whoever is playing looks this frame. `zoom` is how many times nearer things are brought. */
export function look(x: number, y: number, z: number, dx: number, dy: number, dz: number, zoom: number) { eye.x = x; eye.y = y; eye.z = z; eye.dx = dx; eye.dy = dy; eye.dz = dz; eye.zoom = zoom; frame++; awake = true; }
/** How squarely something at a place that faces along `dx`, `dz` faces whoever is playing: 1 is right at them, and -1 the other way. */
export function facing(x: number, z: number, dx: number, dz: number) { const ax = eye.x - x, az = eye.z - z; return (ax * dx + az * dz) / (Math.hypot(ax, az) * Math.hypot(dx, dz) || 1); }
/** Nobody is looking: they are out, or it is somebody else's view. */
export function shut() { awake = false; frame++; }
/** What is in the guide already, and needn't be looked into again. */
export const settled = (ids: ReadonlySet<string>) => { done = ids; };
/** What was in view in the frame just drawn, or the one before, as parts are drawn in turn. */
export function sights(f: (s: Sight) => void) { for (const s of all.values()) if (s.at >= frame - 1) f(s); else { s.looked = 0; s.clear = false; } }
export const forget = () => all.clear();

/** Something living was just drawn there, its middle at `x`, `y`, `z`, and it is `size` metres long. `id` is its page's, or `page/thing` for one of the things to find on it. `sure` is for what they can't have missed, wherever they look. Gives whether it is near enough and in the middle of the view, for whoever has more to say of it. */
export function glimpse(id: string, x: number, y: number, z: number, size: number, sure = false): boolean {
  if (!awake) return false;
  const ax = x - eye.x, ay = y - eye.y, az = z - eye.z, d = ax * ax + ay * ay + az * az, reach = Math.max(LEAST, REACH * size) * eye.zoom;
  if (d > reach * reach) return false;
  const ahead = ax * eye.dx + ay * eye.dy + az * eye.dz, wide = ahead * MIDDLE / eye.zoom + size * 0.4;
  if (!sure && (ahead <= 0 || d - ahead * ahead > wide * wide)) return false;
  if (done.has(id)) return true;
  const off = d / (size * size);
  let s = all.get(id);
  if (!s) all.set(id, s = { id, x, y, z, size, off, at: frame, looked: 0, clear: false });
  else if (s.at === frame && s.off <= off) return true;
  s.x = x; s.y = y; s.z = z; s.size = size; s.off = off; s.at = frame;
  return true;
}
