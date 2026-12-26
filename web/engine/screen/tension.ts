// How intense the match is for one player, which decides how much of the music they hear. Everyone hears the same moment
// of the same song, but not the same amount of it.
import { clamp, lerp } from '../../kit/math.ts';

/** The most each thing adds. What is left over is always there. */
export const WEIGHTS = { game: 0.87, streak: 0.26, danger: 0.34 };
export const CALM = 0.08;
/** Until the closing stages the music goes no higher than this, which keeps the last layer for them. */
export const CAP = 0.66;
/**
 * Seconds from the end: when the closing stages begin (or halfway through a short match), when the finale does, and
 * when it is all there.
 */
export const LATE = 120;
export const FINALE = 60;
export const FULL = 20;
/** Enemies nearer than this, in metres, are felt, more the nearer they are. */
export const NEAR = 24;
/** Seconds among enemies until it is felt most of the way, and away from them until that has mostly worn off. */
const DUG_IN = 20;
const RECOVER = 10;
/**
 * Seconds for what is heard to come most of the way to what it should be, louder and quieter. Nobody should notice it
 * move.
 */
export const RISE = 6;
export const FALL = 10;

/** 0 at the start to 1 in the closing seconds: slowly at first, then through the last minutes. */
export function gameWeight(left: number, total: number) {
  const late = Math.min(LATE, total / 2);
  const final = Math.min(FINALE, late / 1.5);
  if (left > late) return lerp(0, 0.12, clamp((total - left) / (total - late), 0, 1));
  if (left > final) return lerp(0.12, 0.5, (late - left) / (late - final));
  return lerp(0.5, 1, clamp((final - left) / (final - Math.min(FULL, final / 3)), 0, 1));
}
/** The first few splats in a row count for most. */
export const streakWeight = (streak: number) => 1 - Math.exp(-streak / 4);
/** How close the enemies are. One in your face is most of it, and a crowd is all of it. */
export const nearness = (distances: number[]) =>
  1 - Math.exp(-1.6 * distances.reduce((n, d) => n + Math.max(0, 1 - d / NEAR), 0));
/** Staying among them tells as much as how many there are. */
export const dangerWeight = (near: number, dug: number) => near * (0.5 + 0.5 * dug);

export function intensity(game: number, streak: number, danger: number) {
  const all = CALM + WEIGHTS.game * game + WEIGHTS.streak * streak + WEIGHTS.danger * danger;
  return Math.min(1, all, lerp(CAP, 1, clamp((game - 0.12) / 0.38, 0, 1)));
}

type Seen = { id: number; team: number; p?: readonly number[] };
/** How far every enemy of player `me` is from `at`. Those with no side have a team below 0, and are everyone's enemy. */
export function enemiesFrom(at: { x: number; y: number; z: number }, players: readonly Seen[], me: number): number[] {
  const mine = players.find(p => p.id === me)?.team;
  return players
    .filter(p => p.p && p.id !== me && (p.team < 0 || p.team !== mine))
    .map(p => Math.hypot(p.p![0] - at.x, p.p![1] - at.y, p.p![2] - at.z));
}

/** Keeps track for one player, and moves slowly. */
export class Mood {
  private at = 0;
  private dug = 0;
  private level = 0;
  /** At `now`, in seconds: how much the game itself weighs, how many they have in a row, and how far their enemies are. */
  feel(now: number, game: number, streak: number, enemies: number[]): number {
    const dt = this.at ? clamp(now - this.at, 0, 1) : 0;
    this.at = now;
    const near = nearness(enemies);
    this.dug += (near - this.dug) * (1 - Math.exp(-dt / (near > this.dug ? DUG_IN : RECOVER)));
    const want = intensity(game, streakWeight(streak), dangerWeight(near, this.dug));
    this.level += (want - this.level) * (1 - Math.exp(-dt / (want > this.level ? RISE : FALL)));
    return this.level;
  }
}
