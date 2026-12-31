import type { Place, Trip } from './directions.ts';
import type { Spot } from './level.ts';

/** Radians clockwise on the screen, from straight ahead. Point along the path, not through the wall to the shop. */
export function point(p: Spot, yaw: number, goal: Place, { path, metres, door }: Trip) {
  const name = door ? (door.level === 4 ? 'escape key' : 'Keycard ' + door.level) : goal.name;
  if (metres < 2) return { turn: null, words: door ? 'Need ' + name : 'Here · ' + name };
  const to = path[Math.min(5, path.length - 1)];
  const turn = yaw - Math.atan2(to.x - p.x, to.y - p.y);
  const words = (door?.name ?? name) + ' · ' + Math.round(metres) + ' m';
  return { turn, words };
}
