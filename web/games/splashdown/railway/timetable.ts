// What the train and its stations tell you: where it stops next once you have got on, and when the next is due while
// you wait on a platform.
import { TICK } from '../../../shared/protocol.ts';
import type { Spot } from '../parts.ts';
import { LENGTH, beside, newOn, on } from './line.ts';
import type { Plan } from './plan.ts';
import { STATIONS } from './route.ts';
import { DECK } from './told.ts';
import type { TrainScene } from './train-scene.ts';

/** How long a line about it stays up, and between two looks at where you stand, in seconds. */
const SAID = 5;
const OFTEN = 0.5;
/** How far along the line from its middle a platform goes, and how far from there anywhere else at a station is. */
const PLATFORM = 10;
const AROUND = 11;
const middles = STATIONS.map(s => on(s.at, newOn()));

/** Which station someone is on the platform of, or else is about, at the height of its platforms, or -1. */
function stationAt({ x, y, z }: Spot) {
  const spot = beside(x, z);
  const onPlatform = STATIONS.findLastIndex(s => {
    if (!spot || Math.abs(spot.y + DECK - y) >= 0.3) return false;
    const along = ((s.at - spot.s + LENGTH * 1.5) % LENGTH) - LENGTH / 2;
    return Math.abs(along) < PLATFORM && spot.off * s.side < 0;
  });
  if (onPlatform >= 0) return onPlatform;
  return middles.findLastIndex(m => Math.hypot(m.x - x, m.z - z) < AROUND && Math.abs(m.y + DECK - y) < 0.3);
}

export class Timetable {
  private readonly scene: TrainScene;
  private looked = 0;
  /** The station you stand at, or -1, since when, and the tick the next train is there. */
  private station = -1;
  private since = -9;
  private due = Infinity;
  constructor(scene: TrainScene) {
    this.scene = scene;
  }
  /** `you` are where you stand, if you do and not on the train. */
  step(plan: Plan, you: Spot | null) {
    const { time, clock } = this.scene;
    if (time - this.looked <= OFTEN) return;
    this.looked = time;
    const station = you ? stationAt(you) : -1;
    if (station !== this.station) {
      this.station = station;
      this.since = time;
    }
    this.due = station < 0 ? Infinity : plan.due(station, Math.floor(clock));
  }
  /** For whoever has been on it since `boarded`. */
  askAboard(boarded: number): string | null | undefined {
    const { time, now } = this.scene;
    if (time - boarded >= SAID) return undefined;
    const next = now.at < 0 ? now.run?.leg.to : undefined;
    if (next !== undefined) return `Next stop: ${STATIONS[next].name}`;
    return now.leaves === Infinity ? 'This train goes no further' : null;
  }
  askWaiting(): string | null {
    const { time, clock } = this.scene;
    if (this.station < 0 || time - this.since > SAID) return null;
    if (this.due === Infinity) return 'No more trains today';
    const seconds = Math.round((this.due - clock) * TICK);
    return seconds > 2 ? `The next train is due in ${seconds} s` : null;
  }
}
