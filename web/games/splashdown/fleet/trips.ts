// Robots that would rather not walk: one bound for somewhere far off takes something that stands by its way, goes as
// near as that gets, and walks the rest. How they drive is in chauffeur.ts, and how they ride in steeds/riders.ts.
import { mod } from '../../../kit/math.ts';
import { isRobot } from '../../../kit/robots.ts';
import { sees } from '../../../engine/world.ts';
import type { Player } from '../fight/players.ts';
import { jumper, type Host, type Spot } from '../parts.ts';

export type Trip = {
  /** Where they are bound for. */
  to: Spot;
  /** Which one they are after or in, and until when, in ticks. */
  id: number;
  till: number;
  aboard: boolean;
  /** The nearest to there they have been, and when. */
  best: number;
  at: number;
};
export type Habits = {
  /** How far off a place must be to be worth it, in metres. */
  far: number;
  /** How much longer it may make their way. */
  longer: number;
  /** How often they think of it, from 0 to 1. */
  fancy: number;
  /** Seconds they go on for at the most, may go without getting any nearer, and leave them all alone after. */
  lasts: number;
  slow: number;
  rests: number;
};

/** Seconds they try to get to one. */
const WALK = 14;
/** How near to where they are going they get out, and how near one of the other side in sight makes them. */
const THERE = 9;
const FOE = 26;
/** How far it has to have got, in metres, to count as nearer. */
const NEARER = 1.5;

type Flat = { x: number; z: number };
export const apart = (a: Flat, b: Flat) => Math.hypot(a.x - b.x, a.z - b.z);

export class Trips<T extends Trip> {
  private readonly host: Host;
  private readonly habits: Habits;
  private readonly trips = new Map<number, T>();
  /** Until when each leaves them alone, and the last place each thought of going to with one. */
  private readonly tired = new Map<number, number>();
  private readonly asked = new Map<number, Spot>();

  constructor(host: Host, habits: Habits) {
    this.host = host;
    this.habits = habits;
  }

  private after(seconds: number) {
    return this.host.ticks + seconds * 60;
  }
  of(p: Player) {
    return this.trips.get(p.id);
  }
  /** Sets off for the one by that id. `more` is what else there is to know of how they go. */
  start(p: Player, to: Spot, id: number, more: Omit<T, keyof Trip>) {
    const trip: Trip = { to, id, till: this.after(WALK), aboard: false, best: 1e9, at: 0 };
    this.trips.set(p.id, { ...trip, ...more } as T);
  }
  /** They have got in. */
  board(p: Player) {
    const trip = this.of(p);
    if (!trip) return;
    trip.aboard = true;
    trip.till = this.after(this.habits.lasts);
    trip.best = 1e9;
    trip.at = this.host.ticks;
  }
  done(p: Player) {
    this.trips.delete(p.id);
    this.tired.set(p.id, this.after(this.habits.rests));
  }
  forget(p: Player) {
    this.trips.delete(p.id);
  }
  /** Which one they mean to get into, or -1. */
  wants(p: Player): number {
    const trip = this.of(p);
    return trip && !trip.aboard ? trip.id : -1;
  }
  /** Whether somebody is after that one, or in it. */
  claimed(id: number): boolean {
    for (const trip of this.trips.values()) if (trip.id === id) return true;
    return false;
  }

  /** Whether they would rather not walk to there. */
  tempted(p: Player, to: Spot): boolean {
    const { host, habits } = this;
    const b = jumper(p);
    const last = this.asked.get(p.id);
    if (apart(b, to) < habits.far || b.tide || host.ticks < (this.tired.get(p.id) ?? 0)) return false;
    if (last && apart(last, to) < 1) return false;
    // Once for each place they set out for, so that not everyone always does.
    this.asked.set(p.id, to);
    return host.rnd() <= habits.fancy;
  }
  /** Whether going there by way of something at `by` isn't too far round. */
  onTheWay(from: Spot, by: Spot, to: Spot): boolean {
    return apart(from, by) + apart(by, to) <= apart(from, to) * this.habits.longer;
  }

  /** Notes how far off they are still, once they are aboard. */
  follow(trip: T, far: number) {
    if (far >= trip.best - NEARER) return;
    trip.best = far;
    trip.at = this.host.ticks;
  }
  /** They are as good as there, or have been at it too long. */
  over(trip: T, far: number): boolean {
    const { ticks } = this.host;
    return far < THERE || ticks > trip.till || ticks - trip.at > this.habits.slow * 60;
  }
  /** Ends it, but for as many ticks as they need to come to a stop. False once those are over. */
  stopping(trip: T, ticks: number): boolean {
    trip.till = Math.min(trip.till, this.host.ticks);
    return this.host.ticks - trip.till < ticks;
  }
  /** Whether there is somebody of the other side to see to, from where they are. Each looks every tenth tick. */
  foeInSight(p: Player, from: Spot): boolean {
    const { host } = this;
    if (host.ticks % 10 !== mod(p.id, 10)) return false;
    const eye = { x: from.x, y: from.y + 1.6, z: from.z };
    return host.players.some(
      o =>
        o.alive &&
        o !== p &&
        !(host.teams && o.team === p.team) &&
        apart(o.body, from) < FOE &&
        !jumper(o).aboard &&
        !host.hid(p, eye, o) &&
        sees(host.world, eye.x, eye.y, eye.z, o.body.x, o.body.y + 1.2, o.body.z),
    );
  }
}
/** Whether a robot is on its feet, and so may be told to go to something first. */
export function onFoot(p: Player): boolean {
  const b = jumper(p);
  return isRobot(p.id) && !b.drive && !b.seat && !b.rail && !b.swim;
}
