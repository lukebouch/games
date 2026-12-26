// The game's colours, for what isn't part of a map.
import { COLORS } from '../../../shared/protocol.ts';
import { TEAM_COLORS } from '../fight/numbers.ts';

/** What a golden gun is painted. */
export const GOLD = '#ffc21a';
/** The colour of a Paint.c, with sides or without: a team's, or a room colour. */
export const paintColor = (teams: boolean, c: number) => (teams ? TEAM_COLORS[c] : COLORS[c]) ?? COLORS[0];
export const colorOf = (p: { team: number; color: number } | undefined) =>
  (!p ? '#f4ecd6' : p.team >= 0 ? TEAM_COLORS[p.team] : COLORS[p.color]) ?? '#f4ecd6';
