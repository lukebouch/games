// What the screen says of how the match goes and how it goes for whoever is looking, in words.
import { mmss } from '../../kit/format.ts';
import type { Who } from '../../engine/screen/hud/who.ts';
import { beatFor, orderFor, siteOf } from './hud-rounds.ts';
import {
  BLUE,
  CAPTURE_SECONDS,
  EXPLORE,
  FREEZE_TAG,
  THAW,
  MODE_NAMES,
  ROUND_SECONDS,
  SETS_TO_WIN,
  TEAM_NAMES,
  isHill,
  isTeams,
  playSeconds,
  type Settings,
} from './rules.ts';
import { ALIVE, AWAY, type FlagView, type Own, type PlayerView, type View } from './protocol.ts';

/** Seconds of play that Go! stays up. */
const GO = 0.9;
/** Ticks to a second. */
const TICKS = 60;

export type Looking = {
  v: View;
  own: Own;
  myId: number;
  spectating: boolean;
  alive: boolean;
  /** In a base. */
  safe: boolean;
  settings: Settings;
  me: PlayerView | undefined;
  name: (id: number) => string;
  who: (id: number) => Who;
};

// ---- the line under the scores ----

export function statusLine(s: Looking): string {
  const { v } = s;
  if (v.round && v.phase !== 'over') {
    const line = roundLine(v, v.round, s.me);
    const n = s.own.respawns;
    if (v.phase !== 'play' || n === undefined) return line;
    return line + (n ? ` · ${n + 1} lives left` : ' · Last life');
  }
  if (v.phase === 'ready') return MODE_NAMES[v.mode];
  if (v.phase === 'over') return '';
  if (v.mode === FREEZE_TAG) return freezeLine(s);
  if (v.overtime && !v.hill && !v.flags) return 'Overtime: the next splat wins';
  if (v.hill) return hillLine(v, v.hill, s);
  if (v.ring) return ringLine(v, v.ring.s);
  const flags = v.flags && flagLine(v.flags, s);
  if (flags) return flags;
  if (s.safe) return 'Safe: no paint gets in or out';
  return s.own.shield && s.me && s.alive ? 'Protected until you shoot' : '';
}
const warming = (ticks: number) => `${Math.floor((100 * ticks) / THAW)}%`;
function freezeLine({ v, me, myId, name, spectating, alive, safe }: Looking) {
  if (!spectating && me?.ice) return 'Teammates can bring you back';
  const rescue = alive ? v.players.find(p => p.ice?.by === myId) : undefined;
  if (rescue?.ice) return `Thawing ${name(rescue.id)} · ${warming(rescue.ice.warm)}`;
  if (v.overtime) return 'Overtime · First team ahead wins';
  if (safe) return 'Safe in base · Step out to thaw';
  if (alive && me && v.players.some(p => p.team === me.team && p.ice && !(p.f & AWAY)))
    return 'Stay close to the ice for 1s';
  return '1 point per frozen rival each second';
}
function roundLine(v: View, { number, attack, capture }: NonNullable<View['round']>, me: PlayerView | undefined) {
  if (v.phase === 'switch') return '';
  if (v.phase === 'ready') return `Round ${number} · ${roundRule(v, attack, me)}`;
  const role = () => {
    if (!me) return `${TEAM_NAMES[attack]} attacks`;
    return me.team === attack ? 'Attack' : 'Defend';
  };
  const status = () => {
    const left = Math.ceil(CAPTURE_SECONDS - capture);
    if (capture) return me && me.team !== attack ? `They capture in ${left}s!` : `Capture in ${left}s`;
    if (v.hill?.state === 'contested') return 'Contested';
    const n = v.players.filter(p => p.team !== attack && p.f & ALIVE).length;
    return `${n} defender${n === 1 ? '' : 's'} in`;
  };
  return `Round ${number} · ${role()} · ${status()}`;
}
function roundRule(v: View, attack: number, me: PlayerView | undefined) {
  if (!me) return `First to ${SETS_TO_WIN} sets`;
  const beat = v.round?.beat;
  if (beat) return beatFor(beat, siteOf(v.map))[me.team === attack ? 'attack' : 'defend'];
  return me.team === attack ? `Hold the ${siteOf(v.map)} for ${CAPTURE_SECONDS}s` : 'Keep them off until time runs out';
}
function hillLine(v: View, { by, state }: NonNullable<View['hill']>, { myId, name }: Looking) {
  if (state === 'contested') return 'The hill is contested';
  if (by === null) return 'Nobody holds the hill';
  const you = !isTeams(v.mode) && by === myId;
  const who = isTeams(v.mode) ? TEAM_NAMES[by] : you ? 'You' : name(by);
  return state === 'held' ? `${who} ${you ? 'hold' : 'holds'} the hill` : `${who} held the hill`;
}
function ringLine(v: View, closes: number) {
  const left = isTeams(v.mode) ? '' : `${v.players.filter(p => p.f & ALIVE).length} left · `;
  return left + (v.left <= closes ? 'The ring is closing' : `The ring closes in ${mmss(v.left - closes)}`);
}
/** What there is to do about the flags, or nothing while both are home. */
function flagLine(flags: [FlagView, FlagView], { myId, spectating, me, name }: Looking): string {
  const mine = me?.team === BLUE ? 1 : 0;
  const theirs = 1 - mine;
  if (!spectating && flags[theirs].by === myId) return carryLine(flags[mine]);
  const called = (t: number) => {
    if (spectating || !me) return `the ${TEAM_NAMES[t]} flag`;
    return t === me.team ? 'your flag' : 'their flag';
  };
  for (const t of [mine, theirs]) {
    const f = flags[t];
    const flag = called(t);
    if (f.state === 'carried') return `${name(f.by!)} has ${flag}`;
    if (f.state === 'dropped')
      return `${flag[0].toUpperCase()}${flag.slice(1)} is on the ground, home in ${Math.ceil(f.left ?? 0)} s`;
  }
  return '';
}
/** What to do with theirs on your back, which goes by where your own is. */
function carryLine(own: FlagView) {
  if (own.state === 'home') return 'Take their flag to your stand';
  if (own.state === 'dropped') return `Your flag goes home in ${Math.ceil(own.left ?? 0)} s, then you can score`;
  return 'You can’t score while they have your flag';
}

// ---- the middle of the screen ----

/** `sub` goes under `big`, and `by` after it. */
export type Middle = { big: string; sub: string; by?: Who };
/** Seconds of play the clock started from. */
const lengthOf = ({ v, settings }: Looking) =>
  v.round ? (v.round.beat?.captured ?? ROUND_SECONDS) : playSeconds(settings);
const seconds = (ticks: number) => Math.max(1, Math.ceil(ticks / TICKS));

export function middleWords(s: Looking): Middle {
  const { v, own, alive, spectating } = s;
  if (v.phase === 'ready') return { big: String(Math.max(1, Math.ceil(v.left))), sub: startWords(s) };
  if (!spectating && own.out && v.round) return { big: 'Out for this round', ...outWords(s, own.out) };
  if (!spectating && own.out) return { big: own.out === 'late' ? 'Watching' : 'Out', ...outWords(s, own.out) };
  if (own.outside && alive)
    return { big: `Get inside the ring! ${seconds(own.outside)}`, sub: 'Head for the middle of the map' };
  if (!spectating && s.me?.ice) {
    const { left, warm, by } = s.me.ice;
    return {
      big: `Frozen · ${seconds(left)}`,
      sub: by ? `${s.name(by)} is thawing you · ${warming(warm)}` : 'Back at base when the ice melts',
    };
  }
  if (!spectating && own.back !== undefined)
    return { big: `Back in ${seconds(own.back)}`, ...(own.by ? splatWords(s) : { sub: 'You were away too long' }) };
  return { big: v.left > lengthOf(s) - GO ? 'Go!' : '', sub: '' };
}
function outWords(s: Looking, how: NonNullable<Own['out']>): Omit<Middle, 'big'> {
  if (how === 'late') return { sub: 'This match had begun. You’ll play in the next one' };
  if (how === 'ring') return { sub: 'Caught outside the ring' };
  return how === 'away' ? { sub: 'You were away too long' } : splatWords(s);
}
const splatWords = ({ own, myId, who }: Looking): Omit<Middle, 'big'> =>
  own.by === myId ? { sub: 'Your own paint!' } : { sub: 'Splatted by ', by: who(own.by!) };

/** What they are about to play. */
function startWords(s: Looking) {
  const { v, me, settings } = s;
  const { round } = v;
  const goal = round ? orderFor(round.attack, s.spectating ? undefined : me?.team, siteOf(v.map)) : goalOf(v, me);
  // The host chose one team for all of them, and there were too many (rules.ts `crowded`).
  const parted =
    me &&
    isTeams(v.mode) &&
    settings.together === 1 &&
    (!round || round.number === 1) &&
    v.players.some(p => !p.bot && p.team !== me.team);
  return parted ? `${goal}. Too many for one team, so you’re split in two` : goal;
}
function goalOf(v: View, me: PlayerView | undefined) {
  if (v.mode === EXPLORE) return 'Paint can’t splat anyone';
  if (v.mode === FREEZE_TAG) return (me ? TEAM_NAMES[me.team] + ' · ' : '') + 'Freeze rivals and thaw teammates';
  if (me && isTeams(v.mode)) return `You’re on ${TEAM_NAMES[me.team]}`;
  if (isHill(v.mode)) return 'Hold the hill';
  return v.ring ? 'One life: stay inside the ring' : 'Everyone for themselves';
}
