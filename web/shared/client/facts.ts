// What follows from what the server says about a room.
import { applies, type GameInfo, type RoomView } from '../protocol.ts';

type In = { room: RoomView; id: number; admin: boolean };
/**
 * Whether they may do what the host can: the host, and any admin playing. Nobody runs Quick Play, which has no host.
 */
export const runs = ({ room, id, admin }: In) => !!room.host && (room.host === id || admin);
export const hostName = (r: RoomView) => r.players.find(p => p.id === r.host)?.name ?? 'the host';
export const headcount = (r: RoomView) => r.players.filter(p => p.connected).length;
/**
 * Why this many people can't play it, if they can't. Once it is the room's game, a choice in its settings may seat
 * fewer.
 */
export function blocked(r: RoomView, g: GameInfo | undefined) {
  if (!g) return '';
  const [min, max] = g.players;
  const n = headcount(r);
  if (n < min) return `Needs ${min} players`;
  if (n > max) return `Only fits ${max} players`;
  if (r.game !== g.id) return '';
  for (const [k, { options }] of Object.entries(g.settings)) {
    if (!applies(g.settings, r.settings, k)) continue;
    const [, words, most] = options.find(o => o[0] === r.settings[k]) ?? [];
    if (most !== undefined && n > most) return `${words} only fits ${most} players`;
  }
  return '';
}
/** Whether they are in the room but have no seat in its match, so only watch it. */
export const benched = (r: RoomView, id: number) => !!r.seated && !r.seated.includes(id);
export const range = ([a, b]: GameInfo['players']) =>
  (a === b ? `${a}` : `${a}–${b}`) + (b === 1 ? ' player' : ' players');
export const crowd = (r: RoomView) => (r.spectators ? `${r.spectators} spectating` : '');
const inLobby = (r: RoomView) => r.phase === 'pick' || r.phase === 'setup';
export const inGame = (r: RoomView) => r.phase === 'match' || r.phase === 'ended';
/** Who could take over as host, whether or not they are here now. For an admin, that includes themselves. */
export const heirs = (r: RoomView) => r.players.filter(p => p.id !== r.host);
export const canHandOver = (o: In) => inLobby(o.room) && runs(o) && heirs(o.room).some(p => p.connected);
/** Whether the room went on to something else, such as a match or another game. */
export const moved = (was: RoomView | null, now: RoomView) =>
  was?.phase !== now.phase || was.matches !== now.matches || was.game !== now.game;
