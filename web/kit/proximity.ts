// Proximity chat: who in the voice call hears whom, by where they stand. A game only hands ctx.hearing its Ears, which
// say where
// everyone is. The room's settings say whether that matters and how far voices carry, and the page asks `hear` with
// both.
import type { RoomSettings } from '../shared/protocol.ts';
import type { Hearing } from '../shared/client/game.ts';

/** In the game's own units, which it should treat as metres. */
export type Spot = { x: number; y: number; z: number };
/** Someone in the match, where their head is. `team` is -1 without teams. Someone `out` neither hears nor is heard. */
export type Body = Spot & { team: number; out?: boolean };
/** A speaker without a position can still reach teammates over the radio. */
export type Speaker = Body | { team: number; radioOnly: true };
/**
 * The listener. `yaw` is which way they face, for left and right: as a three.js camera turns, so at 0 they look along
 * -z
 * with +x on their right.
 */
export type Ear = Body & { yaw: number };
/** What a game says for its players to be heard from where they stand. */
export type Ears = {
  /** Who listens. null, as once the match is over, hears everyone. */
  ear(): Ear | null;
  /** That player. null, as for someone not in the match, isn't heard. */
  mouth(id: number): Speaker | null;
  /** How much is in the way between two heads, 0 to 1. Only asked about those near enough to hear. */
  walls?(a: Spot, b: Spot): number;
};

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
 * isn't in the match (null) isn't heard. `walls` is as for Ears.
 */
export function hear(s: RoomSettings, ear: Ear | null, mouth: Speaker | null, walls?: Ears['walls']): Hearing {
  if (!s.proximity || !ear) return 1;
  if (ear.out || !mouth) return 0;
  const radio = !!s.radio && ear.team >= 0 && ear.team === mouth.team;
  if ('radioOnly' in mouth) return radio ? { gain: 1, radio: true } : 0;
  if (mouth.out) return 0;
  const dx = mouth.x - ear.x;
  const dz = mouth.z - ear.z;
  const d = Math.hypot(dx, mouth.y - ear.y, dz);
  const far = s.carry;
  const t = Math.min(1, Math.max(0, (far - d) / (far * (1 - CLOSE))));
  const near = t * t;
  if (radio && near < OVER_RADIO) return { gain: 1, radio: true };
  if (!near) return 0;
  const muffle = walls ? Math.min(1, Math.max(0, walls(ear, mouth))) : 0;
  const flat = Math.hypot(dx, dz);
  return {
    gain: near * (1 - (1 - THROUGH) * muffle),
    muffle,
    pan: flat < 1 ? 0 : (SIDE * (dx * Math.cos(ear.yaw) - dz * Math.sin(ear.yaw))) / flat,
  };
}
