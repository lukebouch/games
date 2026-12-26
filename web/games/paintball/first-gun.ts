// Holds the gun cards back until someone new has been splatted out once, so they start with the Rifle and nothing to
// choose.
import type { Own } from './protocol.ts';
import { oneOf, preference } from '../../kit/input/store.ts';

/**
 * `new` hasn't been splatted out yet, `due` has but hasn't been shown the cards since, as when one life was all they
 * had, and `known` has.
 */
export type Stage = 'new' | 'due' | 'known';
const kept = preference<Stage | null>('paintball:guns', null, oneOf<Stage>('new', 'due', 'known'));

/**
 * Where this browser is. Asked at the start of a match, before anything new is saved: settings from before this was
 * remembered mean they have played.
 */
export function stageNow(): Stage {
  const was = kept.get();
  if (was) return was;
  let played = false;
  try {
    played = ['paintball:prefs', 'paintball:lighting'].some(k => localStorage.getItem(k) !== null);
  } catch {
    /* nothing is stored, so they are new until the page closes */
  }
  const stage = played ? 'known' : 'new';
  kept.set(stage);
  return stage;
}
export const keepStage = (s: Stage) => kept.set(s);

/** Someone's paint put them out, rather than the ring, being away or joining late. */
export const splatted = (own: Own) => !own.me && !!own.by && (own.back !== undefined || own.out === 'splat');

/**
 * While there is a choice, whether the cards come up by themselves for a keyboard: when a choice opens while out, and
 * for someone still due them, also in a countdown.
 */
export const opensItself = (stage: Stage, now: { could: boolean; alive: boolean; ready: boolean }) =>
  stage !== 'new' && ((!now.alive && !now.could) || (stage === 'due' && (!now.alive || now.ready)));
