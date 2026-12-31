// Only the person with the map sees the route. A shop's destination is in front of its counter.
import { blocks, CAR, DOORS, FURNACES, NPCS, OUT, type Spot } from './level.ts';
import { Nav } from './nav.ts';
import { RADIUS } from './physics.ts';

export type Place = Spot & { name: string };
export const places: Place[] = [
  { name: 'Farm', x: 30, y: 40 },
  { name: 'Mine', x: 56, y: 43 },
  { name: 'Smelter', x: FURNACES[0], y: 21 },
  ...NPCS.filter(n => n.y >= 0).map(counter),
  { name: 'Way out', x: OUT.x, y: -1 },
  ...NPCS.filter(n => n.y < 0).map(counter),
  { name: 'Getaway car', x: (CAR.x0 + CAR.x1) / 2, y: CAR.y1 + 1.25 },
];

function counter({ name, x, y }: Place): Place {
  return { name, x, y: y + 1.25 };
}

export type Trip = { path: Spot[]; metres: number; door?: (typeof DOORS)[number] };
const cell = 0.5;

export class Route {
  private nav?: Nav;
  private last?: { goal: Place; level: number; col: number; row: number; trip: Trip | null };

  find(p: Spot & { level: number }, goal: Place) {
    const col = Math.floor(p.x / cell);
    const row = Math.floor(p.y / cell);
    const { last } = this;
    if (last && last.goal === goal && last.level === p.level && last.col === col && last.row === row) return last.trip;
    const trip = this.trace(p, goal);
    this.last = { goal, level: p.level, col, row, trip };
    return trip;
  }

  private trace(p: Spot & { level: number }, goal: Place): Trip | null {
    // Every locked door is the only way between its two parts of the building. Trace the whole
    // journey once and stop on this side of the first door the owner can't yet open.
    this.nav ??= new Nav(blocks(4), RADIUS, cell);
    const steps = this.nav.route(p, goal);
    if (!steps) return null;
    const path: Spot[] = [];
    for (const step of steps) {
      const door = DOORS.find(
        ({ level, box: b }) =>
          level > p.level &&
          step.x > b.x0 - RADIUS &&
          step.x < b.x1 + RADIUS &&
          step.y > b.y0 - RADIUS &&
          step.y < b.y1 + RADIUS,
      );
      if (door) return { path, door, metres: Math.max(0, path.length - 1) * cell };
      path.push(step);
    }
    return { path, metres: (path.length - 1) * cell };
  }
}
