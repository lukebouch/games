// Choosing a game's settings, in whichever way they are shown.
import type { RoomView, Setting } from '../protocol.ts';
import { runs } from './facts.ts';
import type { Manifest } from './game.ts';
import { picks } from './memory.ts';
import type { Session } from './session.ts';

/** What the lobby draws from. Its parts are only drawn once there is a room. */
export type In = { s: Session; room: RoomView };
export type Choice = Setting['options'][number];

export const mayChange = ({ s, room }: In) => runs({ room, id: s.id, admin: s.admin });
/** Whether a choice is too small for this many. */
export const tooFew = (o: Choice, n: number) => o[2] !== undefined && n > o[2];
/** The host changes a setting, and it is remembered for next time. */
export const choose = (s: Session, info: Manifest['info'], k: string, value: number) => {
  picks(info).set({ ...picks(info).get(), [k]: value });
  s.send({ t: 'set', key: k, value });
};
