// Metres downriver (d) and to the right looking downstream (x). Every screen can
// draw the same stretch from just the river, run length and seed.
import { clamp, lerp, seeded } from '../../kit/math.ts';

export type Spot = { x: number; d: number };
export type Rock = Spot & { r: number };
export type Route = {
  river: number;
  seed: number;
  bend: number;
  length: number;
  pups: Spot[];
  rocks: Rock[];
  rushes: number[];
};
const SPACING = 22;
export const distance = (count: number) => (count + 1) * SPACING;
export const HULL = 1.45;
export const middle = (r: Route, d: number) =>
  2.3 * (Math.sin(r.bend + d / 18) - Math.sin(r.bend)) + 1.05 * Math.sin(d / 8);
export const width = (r: Route, d: number) => 9.9 + 0.68 * Math.cos(d / 14 - r.bend) + 0.47 * Math.sin(d / 6.2);
export function course(seed: number, river: number, count: number): Route {
  const random = seeded(seed + river * 435);
  const r: Route = {
    seed,
    river,
    bend: random() * 6.28,
    length: distance(count),
    pups: [],
    rocks: [],
    rushes: [],
  };
  let side = random() < 0.5 ? 1 : -1;
  let offset = 0;
  for (let i = 0; i < count; i++) {
    const d = (i + 1) * SPACING;
    if (random() < 0.76) side = -side;
    const aim = side * (i === 0 ? 3.7 : random() < 0.25 ? random() * 2.8 : 4.8 + random() * 1.65);
    offset = clamp(aim, offset - 10.9, offset + 10.9);
    r.pups.push({ d, x: middle(r, d) + offset });
    if (i % 4 === 1) r.rushes.push(d + 5);
  }
  for (let i = 1; i < (count + 1) * 3 - 1; i++) {
    const d = (i * SPACING) / 3 + random() * 2 - 1;
    if (i % 3 === 0 && random() < 0.6) continue;
    const x = channel(r, d);
    const centre = middle(r, d);
    const radius = 0.85 + random() * 0.85;
    const edge = width(r, d) - radius;
    // Leave room to take the bend at full current, even across the slant of the channel.
    const space = (radius + HULL + 0.2) * 1.32;
    const direction = x - centre > edge - space ? -1 : centre - x > edge - space ? 1 : random() < 0.5 ? -1 : 1;
    // A boulder either has a full boat's width on both sides or joins the bank.
    // Tiny gaps look passable but could pinch the hull as the bank curves.
    const randomSide = lerp(x + space * direction, centre + edge * direction, random() ** 2);
    const open = centre + clamp(randomSide - centre, -3.35, 3.35);
    const across = Math.abs(open - x) >= space && random() < 0.82 ? open : centre + (width(r, d) - 0.78) * direction;
    r.rocks.push({ d, x: across, r: radius });
  }
  return r;
}

/** A clear line connecting the pups, also used by the robot guide. */
export function channel(r: Route, d: number) {
  const i = Math.floor(d / SPACING);
  const offset = (p: Spot | undefined) => (p ? p.x - middle(r, p.d) : 0);
  return middle(r, d) + lerp(offset(r.pups[i - 1]), offset(r.pups[i]), d / SPACING - i);
}

export const rushing = (r: Route, d: number) => r.rushes.some(start => d >= start && d < start + 10);
