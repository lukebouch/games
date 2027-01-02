// Clockwise from the mountain tunnel. Switches 0, 2, 4 and 6 lead off the loop. Each odd switch splits
// the branch into two numbered platforms. Only the artwork knows the positions and shapes of the tracks.
import { shuffle } from '../../kit/math.ts';

export const DEPOT = -1;
export const PLATFORMS = [0, 1, 2, 3, 4, 5, 6, 7];
export const END = 16;
export const district = (platform: number) => platform - (platform % 2);
/** Adjacent switches go to the same operator where possible. */
export const post = (point: number, crew: number) => Math.floor((point * crew) / 8);
export type Switch = { thrown: boolean; serial: number };
export const switches = (): Switch[] => PLATFORMS.map(() => ({ thrown: false, serial: 0 }));
export type Train = { id: number; destination: number; from: number; to: number; due: number };
export type Arrival = { id: number; destination: number; platform: number | null; at: number };

export function itinerary(total: number, random = Math.random) {
  const trips: number[] = [];
  while (trips.length < total) {
    const bag = shuffle(PLATFORMS, random);
    if (!trips.length) {
      // The first train needs the first exit. The next one needs room to pass it.
      const first = bag.findIndex(p => p <= 1);
      [bag[0], bag[first]] = [bag[first], bag[0]];
      if (bag[1] <= 1) [bag[1], bag[2]] = [bag[2], bag[1]];
    } else if (bag[0] === trips.at(-1)) [bag[0], bag[1]] = [bag[1], bag[0]];
    trips.push(...bag);
  }
  return trips.slice(0, total);
}

export function nextNode(point: number, thrown: boolean) {
  if (point % 2) return 8 + point - 1 + +thrown;
  if (thrown) return point + 1;
  return point === 6 ? END : point + 2;
}

/** All clocks here count whole simulation ticks. Trains on a line never catch one another. */
export function travel(to: number) {
  if (to === 0) return 192;
  if (to === END) return 144;
  if (to >= 8) return 126;
  return to % 2 ? 162 : 258;
}
export function leave(id: number, destination: number, now: number): Train {
  return { id, destination, from: DEPOT, to: 0, due: now + travel(0) };
}

export function roll(trains: Train[], points: Switch[], now: number) {
  const stops: Arrival[] = [];
  for (let i = 0; i < trains.length;) {
    const train = trains[i];
    if (train.due > now) {
      i++;
      continue;
    }
    const { to, id, destination } = train;
    if (to >= 8) {
      stops.push({ id, destination, platform: to === END ? null : to - 8, at: now });
      trains.splice(i, 1);
      continue;
    }
    const lever = points[to];
    train.from = to;
    train.to = nextNode(to, lever.thrown);
    train.due += travel(train.to);
    // A late tap for this train must not throw the points under the next train.
    lever.serial++;
    if (to % 2 === 0) lever.thrown = false;
    i++;
  }
  return stops;
}

export function arrivals(stops: Arrival[]) {
  let delivered = 0,
    missed = 0,
    wrong = 0,
    streak = 0,
    best = 0;
  for (const { destination, platform } of stops) {
    if (destination === platform) {
      delivered++;
      best = Math.max(best, ++streak);
    } else {
      streak = 0;
      if (platform === null) missed++;
      else wrong++;
    }
  }
  return { delivered, missed, wrong, streak, best };
}
