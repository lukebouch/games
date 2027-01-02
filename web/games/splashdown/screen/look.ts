// The game's colours, for what isn't part of a map.
import { COLORS } from '../../../shared/protocol.ts';
import type { View } from '../fight/messages.ts';
import { campColor, TEAM_COLORS, TEAM_NAMES } from '../fight/numbers.ts';

/** What a golden gun is painted. */
export const GOLD = '#ffc21a';
/** The colour of a Paint.c, with sides or without: a team's, or a room colour. */
export const paintColor = (teams: boolean, c: number) => (teams ? TEAM_COLORS[c] : COLORS[c]) ?? COLORS[0];
export const colorOf = (p: { team: number; color: number } | undefined) =>
  (p && (TEAM_COLORS[p.team] ?? COLORS[campColor(p.team) ?? p.color])) ?? '#f4ecd6';
/** What a team is drawn with besides its colour: only the two have a badge and a pattern of their own. */
export const badgeOf = (p: { team: number } | undefined) => (p && p.team < 2 ? p.team : -1);
/** What the side somebody is on is called, or null if they have none. */
export const sideOf = ({ teams, camps }: Pick<View, 'teams' | 'camps'>, { team }: { team: number }) =>
  teams ? TEAM_NAMES[team] : (camps?.find(c => c.team === team)?.name ?? null);
