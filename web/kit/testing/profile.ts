// What a game says of itself for the contract, and what every part of the contract does with it.
import assert from 'node:assert/strict';
import { SPECTATOR, TICK, type Settings } from '../../shared/protocol.ts';
import type { ServerGame } from '../../shared/server/match.ts';
import { testMatch, type Sent, type TestMatch } from './match.ts';

/** What the contract can't know about a game by itself. */
export type Profile = {
  game: ServerGame;
  /** Every kind of thing its browsers send, as they'd send it now. `seq` counts up from 1 for each browser. */
  inputs: (view: Sent, own: Sent, id: number, seq: number) => unknown[];
  /** The phase in which those inputs count, which comes by itself within a minute. */
  play: string;
  /** Everyone listed in a view with an id, robots included. */
  roster: (view: Sent) => { id: number; color?: number }[];
  /** How far the server has got with someone's numbered inputs, if it says. */
  ack?: (own: Sent) => number;
  /** Exactly what a spectator is sent on their own, where a spectator must not be sent much. */
  watching?: (own: Sent) => void;
  /** Settings that fill empty seats with as many robots as there can be. */
  robots?: Settings;
  /** Whether no two people or robots ever wear the same color. */
  colors?: boolean;
};

export const nameOf = (p: Profile) => p.game.info.id;
export const fewest = (p: Profile) => p.game.info.players[0];
export const mostPlayers = (p: Profile) => p.game.info.players[1];
export const phaseOf = (t: TestMatch): string => t.view().phase;
export const isListed = (p: Profile, t: TestMatch, id: number) => p.roster(t.view()).some(r => r.id === id);

/** A match with `n` people, or as near to it as the game allows. */
export const start = (p: Profile, n: number, settings: Settings = {}) =>
  testMatch(p.game, Math.min(mostPlayers(p), Math.max(fewest(p), n)), settings);
export function toPlay(p: Profile, t: TestMatch) {
  assert.ok(
    t.until(() => phaseOf(t) === p.play, 60),
    `${nameOf(p)} never got to ${p.play}`,
  );
}
/** Everyone plays for a while, each from their own browser. */
export function plays(
  p: Profile,
  t: TestMatch,
  seconds: number,
  ids = t.people.filter(q => q.connected).map(q => q.id),
  seq = { n: 0 },
) {
  for (let i = 0; i < seconds / TICK && !t.over; i++) {
    seq.n++;
    if (i % 2 === 0) {
      // What was seen is what is played, as in a browser.
      const seen = t.seen(...ids);
      sound(seen);
      ids.forEach((id, k) => {
        for (const input of p.inputs(seen[k].view, seen[k].own, id, seq.n)) t.input(id, input);
      });
    } else {
      ids.forEach(id => {
        for (const input of p.inputs(null, null, id, seq.n)) t.input(id, input);
      });
    }
    t.tick();
  }
}

/** Only what JSON can carry, and no number that isn't one. */
export function sound(v: unknown, path = 'view') {
  if (v === null || v === undefined || typeof v === 'string' || typeof v === 'boolean') return;
  if (typeof v === 'number') {
    if (!Number.isFinite(v)) assert.fail(`${path} is ${v}`);
    return;
  }
  if (Array.isArray(v)) {
    for (let i = 0; i < v.length; i++) {
      if (v[i] === undefined) assert.fail(`${path}[${i}] is undefined`);
      sound(v[i], `${path}[${i}]`);
    }
    return;
  }
  if (typeof v !== 'object') assert.fail(`${path} is a ${typeof v}`);
  const proto = Object.getPrototypeOf(v);
  if (proto !== Object.prototype && proto !== null) assert.fail(`${path} is a ${proto.constructor?.name}`);
  for (const k in v) sound((v as Record<string, unknown>)[k], `${path}.${k}`);
}
export function everyoneSees(t: TestMatch) {
  const ids = [...t.people.map(p => p.id), SPECTATOR, 99_999];
  t.seen(...ids).forEach((s, i) => sound(s, `what ${ids[i]} sees`));
}

export function kindOf(v: unknown) {
  if (Array.isArray(v)) return 'array';
  return v === null ? 'null' : typeof v;
}
