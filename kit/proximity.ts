// Proximity chat: who in the voice call hears whom, by where they stand. A game adds PROXIMITY (and TEAM_RADIO, with teams)
// to its settings, and hands ctx.hearing a function that asks `hear` about the listener and whoever is speaking.
import type { Setting, Settings } from '../shared/protocol.ts';
import type { Hearing } from '../shared/client/game.ts';

/** Distances are in the game's own units, which it should treat as metres. The host can change all of them mid-match. */
export const PROXIMITY = {
  proximity: { label: 'Proximity chat', value: 1, options: [[1, 'On'], [0, 'Off']], live: true },
  carry: { label: 'Voices carry', value: 30, options: [[15, 'Not far'], [30, 'Some way'], [50, 'Far']], live: true },
} satisfies Record<string, Setting>;
export const TEAM_RADIO = {
  radio: { label: 'Team radio', value: 1, options: [[1, 'On'], [0, 'Off']], live: true },
} satisfies Record<string, Setting>;

export type Spot = { x: number; y: number; z: number };
/** Someone in the match, where their head is. `team` is -1 without teams. Someone `out` neither hears nor is heard. */
export type Body = Spot & { team: number; out?: boolean };
/** A speaker without a position can still reach teammates over the radio. */
export type Speaker = Body | { team: number; radioOnly: true };
/**
 * The listener. `yaw` is which way they face, for left and right: as a three.js camera turns, so at 0 they look along -z
 * with +x on their right.
 */
export type Ear = Body & { yaw: number };

/** Within this much of how far voices carry, they are as loud as they get. */
const CLOSE = 0.2;
/** Through the most walls, this much of a voice is left before it is muffled. */
const THROUGH = 0.5;
/** Never wholly in one ear. */
const SIDE = 0.8;
/** A teammate is heard over the radio, unless near enough to be heard better without it. */
const OVER_RADIO = 0.5;

/**
 * How `mouth` sounds to `ear`. Nobody to listen as (null) hears everyone, as do all while proximity is off. Someone who
 * isn't in the match (null) isn't heard. `walls` says how much is in the way between two heads, 0 to 1: only asked about
 * those near enough to hear.
 */
export function hear(s: Settings, ear: Ear | null, mouth: Speaker | null, walls?: (a: Spot, b: Spot) => number): Hearing {
  if (!s.proximity || !ear) return 1;
  if (ear.out || !mouth) return 0;
  const radio = !!s.radio && ear.team >= 0 && ear.team === mouth.team;
  if ('radioOnly' in mouth) return radio ? { gain: 1, radio: true } : 0;
  if (mouth.out) return 0;
  const dx = mouth.x - ear.x, dz = mouth.z - ear.z, d = Math.hypot(dx, mouth.y - ear.y, dz), far = s.carry || PROXIMITY.carry.value;
  const t = Math.min(1, Math.max(0, (far - d) / (far * (1 - CLOSE)))), near = t * t;
  if (radio && near < OVER_RADIO) return { gain: 1, radio: true };
  if (!near) return 0;
  const muffle = walls ? Math.min(1, Math.max(0, walls(ear, mouth))) : 0, flat = Math.hypot(dx, dz);
  return { gain: near * (1 - (1 - THROUGH) * muffle), muffle, pan: flat < 1 ? 0 : SIDE * (dx * Math.cos(ear.yaw) - dz * Math.sin(ear.yaw)) / flat };
}
