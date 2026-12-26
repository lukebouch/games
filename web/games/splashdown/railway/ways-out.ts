// The way out of each car on foot, and where in it robots ride, as places in it: to its right, and behind its middle.
export type Place = [x: number, z: number];
/** Out beside a car, clear of it. */
const OUT = 2.7;
/** Within a step of the middle of the aisle, and of a doorway. */
const AISLE = 0.2;
/** By CARS: how far from its middle its platforms are, and the walls between them and the rest of it. */
const DECK = [0, 0, 3.9, 2.75, 0, 2.45];
const WALL = [0, 0, 3.3, 2.3, 0.5, 1.95];
const ENGINE = 0;
const TENDER = 1;
const COACH = 2;
const WAGON = 3;
const FREIGHT = 4;
const CABOOSE = 5;

/** Ahead of the cab, the boiler is between them and the other side, and the cab's front between them and its doorways. */
function offEngine(x: number, z: number, side: number): Place {
  if (z < 1.3) return [x < 0 ? -OUT : OUT, z];
  return Math.abs(z - 2.8) > 0.35 ? [x, 2.8] : [side * OUT, 2.8];
}
/** By its big doors, straight in from the doorway at an end. */
function offFreight(x: number, z: number, side: number): Place {
  if (Math.abs(z) < 0.5) return [side * OUT, z];
  return Math.abs(z) > 2.8 && Math.abs(x) > 0.15 ? [0, z] : [0, 0];
}
/** By the steps at an end, where it has them. */
function byPlatform(car: number, x: number, z: number, side: number): Place {
  const end = z < 0 ? -1 : 1;
  const deck = DECK[car];
  const wall = WALL[car];
  if (car === WAGON && Math.abs(z) < wall) return [x, end * deck];
  if (Math.abs(z) >= wall && (car < CABOOSE || z > 0)) return [side * OUT, end * deck];
  const inAisle = Math.abs(x) <= AISLE || Math.abs(z) >= wall - 0.35;
  return inAisle ? [0, (car === CABOOSE ? 1 : end) * deck] : [0, z];
}
/** The next step on the way out of a car from where they are in it, to its right if `side` is 1. */
export function wayOut(car: number, x: number, y: number, z: number, side: number): Place {
  // From a roof, from the coal, or once they are out of it on that side.
  if (y > 2.6 || car === TENDER || x * side > 1.35) return [side * OUT, z];
  if (car === ENGINE) return offEngine(x, z, side);
  return car === FREIGHT ? offFreight(x, z, side) : byPlatform(car, x, z, side);
}
/** The next step to where they ride, by who they are. */
export function wayToSeat(id: number, car: number, x: number, z: number): Place {
  const own = ((Math.abs(id) * 37) % 11) / 5 - 1;
  switch (car) {
    case COACH:
      return Math.abs(x) > AISLE && Math.abs(z) > 3.2 ? [0, z] : [0, own * 2.4];
    case WAGON:
      return [own * 0.5, (z < 0 ? -1 : 1) * 2.75];
    case FREIGHT:
      return Math.abs(x) > 0.9 ? [0.4, 0] : [own * 0.6, own < 0 ? -1.7 : 1.7];
    case CABOOSE:
      return [0, z > 2 ? 2.45 : 0.9];
    default:
      return [x, z];
  }
}
