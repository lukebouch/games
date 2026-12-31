import { district, type Train } from './rail.ts';

/** Only decide near the switch. No peeking at departures or locking a switch far ahead of a train. */
export function route(train: Train, time: number) {
  if (train.to >= 8 || train.due - time > 90) return null;
  return train.to % 2 ? train.destination % 2 === 1 : district(train.destination) === train.to;
}
