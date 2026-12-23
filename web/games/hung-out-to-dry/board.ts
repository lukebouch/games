// The time and how everyone stands, on a cloth hung from the corner, and at the end the whole result on a larger one.
import * as G from './rules.ts';
import { Rope } from './ink.ts';
import { COLORS } from '../../shared/protocol.ts';
import { mmss, nth } from '../../kit/format.ts';
import type { Context } from '../../kit/game.ts';
import { leaders, outcome, placeOf, ranked } from '../../kit/match/standings.ts';
import { mount } from '../../kit/ui/mount.ts';
import { Scores, h, type Column } from '../../kit/ui/parts.ts';

type Who = (id: number) => string;
/** Whose a row is: a round of their color, or in teams the team's own mark, square for Red and round for Blue. */
const Mark = ({ color, team = -1 }: { color?: number; team?: number }) => h('i', { class: team < 0 ? 'hd-mark' : `hd-mark t${team}`, style: { background: team < 0 ? COLORS[color ?? 0] : G.TEAM_COLORS[team] }, 'aria-hidden': 'true' });
/** A cloth's own rope, out of the top of the screen on one side and off the edge on the other. */
const Hung = ({ w }: { w: number }) => h('svg', { class: 'hd-over', viewBox: `0 0 ${w * 16} 40`, style: { width: `${w}em` }, 'aria-hidden': 'true' }, h(Rope, { d: `M-14 -20Q${w * 7} 34 ${w * 16} 14L${w * 16 + 140} 4` }));

/** The most rows there is room for. Whoever leads is always there, and so are you. */
function shown(all: G.Plane[], myId: number, most: number) {
  const table = ranked(all, p => p.score), me = table.findIndex(p => p.id === myId);
  if (table.length <= most || me < most && most > 2 || me < 0) return table.slice(0, most);
  // Of two, you and whoever you are after.
  if (most === 2) return me ? [table[me - 1], table[me]] : table.slice(0, 2);
  return [...table.slice(0, most - 1), table[me]];
}
type Row = { id: number; name: string; score: number; color: number; team: number; at: number; gain: number };
export function board(into: HTMLElement, ctx: Context<G.Settings, G.Input>, who: Who) {
  const { myId, signal } = ctx;
  const box = mount<{ clock: string; hurry: boolean; rows: Row[]; n: number; long: boolean }>(into, signal, m => [
    h(Hung, { w: 25 }),
    h('div', { class: m.long ? 'hd-cloth long' : 'hd-cloth' },
      h('b', { class: m.hurry ? 'hd-clock hurry' : 'hd-clock', key: m.hurry ? m.clock : 'clock', role: 'timer', 'aria-label': 'Time left' }, m.clock),
      // Always in the same order on the page, and moved to their places, so that they slide past each other.
      h('div', { class: 'hd-rows', style: { '--n': m.n } }, m.rows.map(r => h('p', { key: r.id, class: r.at < 0 ? 'me' : '', style: { '--at': Math.abs(r.at) - 1 } }, h(Mark, { color: r.color, team: r.team }), h('span', null, r.name), h('b', { key: r.score }, r.score), r.gain > 0 && h('em', { key: `+${r.score}`, 'aria-hidden': 'true' }, `+${r.gain}`))))),
  ], { cls: 'hd-board' });
  return {
    /** `most` is how many rows there is room for, and `gain` what you have only just delivered. */
    show(v: G.View, most: number, gain: number) {
      const going = v.phase === 'play', mine = v.players.find(p => p.id === myId);
      const rows: Row[] = v.teams.length ? ranked(v.teams.map((score, team) => ({ score, team })), t => t.score).map((t, i) => ({ id: t.team, name: G.TEAM_NAMES[t.team], score: t.score, color: 0, team: t.team, at: (i + 1) * (t.team === mine?.team ? -1 : 1), gain: t.team === mine?.team ? gain : 0 }))
        : shown(v.players, myId, most).map((p, i) => ({ id: p.id, name: p.id === myId ? 'You' : who(p.id), score: p.score, color: p.color, team: -1, at: (i + 1) * (p.id === myId ? -1 : 1), gain: p.id === myId ? gain : 0 }));
      box.show(v.phase === 'over' ? null : { clock: mmss(going ? v.left : ctx.settings.minutes * 60), hurry: going && v.left <= G.HURRY, n: rows.length, rows: rows.sort((a, b) => a.id - b.id), long: !v.teams.length && v.players.some(p => who(p.id).length > 10) });
    },
  };
}

type Final = { id: number; place: number; name: string; color: number; score: number; team: number; best: number; cuts: number };
/** What each did, counted as it happened, for the result. */
class Deeds {
  best = new Map<number, number>(); cuts = new Map<number, number>();
  /** Nothing was missed, by joining late or losing the connection. */
  whole: boolean | null = null;
  see(v: G.View, minutes: number) {
    this.whole ??= v.phase === 'ready' || v.left > minutes * 60 - 3;
    for (const e of v.events) if (e.e === 'bank') this.best.set(e.id, Math.max(e.n, this.best.get(e.id) ?? 0)); else if (e.e === 'cut') this.cuts.set(e.by, (this.cuts.get(e.by) ?? 0) + 1);
  }
}
function headline(v: G.View, myId: number, who: Who) {
  const win = (names: string[]) => (names.length === 1 && names[0] === 'You' ? 'You win!' : outcome(names)), name = (id: number) => (id === myId ? 'You' : who(id));
  if (!v.players.some(p => p.score) && !v.teams.some(n => n)) return 'Nobody delivered anything!';
  if (v.teams.length) return v.teams[0] === v.teams[1] ? 'Red and Blue tie!' : `${G.TEAM_NAMES[+(v.teams[1] > v.teams[0])]} team wins!`;
  return v.players.length === 1 ? `${v.players[0].score} delivered` : win(leaders(v.players, p => p.score).map(p => name(p.id)));
}
/**
 * The result, on one cloth with the room's own buttons (#end) once they come: it leaves room for them at its foot and says how far down
 * that is, in --at and --end, and style.css puts them there.
 */
export function result(ctx: Context<G.Settings, G.Input>, who: Who) {
  const { myId, signal, stage } = ctx, deeds = new Deeds(), end = document.getElementById('end'), over = stage.parentElement!;
  const sheet = mount<{ head: string; teams: { n: number; team: number }[]; rows: Final[]; deeds: boolean }>(stage, signal, m => [
    h(Hung, { w: 42 }),
    h('div', { class: 'hd-cloth' }, h('div', { class: 'hd-sum' },
      h('h2', null, m.head),
      m.teams.length > 0 && h('div', { class: 'hd-teams' }, m.teams.map(t => h('p', { key: t.team, class: t.n > Math.min(...m.teams.map(o => o.n)) ? 'won' : '' }, h(Mark, { team: t.team }), G.TEAM_NAMES[t.team], h('b', null, t.n)))),
      h('div', { class: 'hd-table' }, Scores({
        rows: m.rows, id: r => r.id, me: r => r.id === myId,
        columns: [
          { cls: 'place', cell: r => (m.teams.length || !m.rows.some(q => q.score) ? null : nth(r.place)) },
          { name: true, cell: r => [h(Mark, { color: r.color, team: r.team }), h('span', null, r.name)] },
          ...(m.deeds ? [{ head: 'Cuts', cell: r => r.cuts || '–' }, { head: 'Best trip', cell: r => r.best || '–' }] satisfies Column<Final>[] : []),
          { head: m.deeds ? 'Delivered' : undefined, cls: 'score', cell: r => r.score },
        ],
      })))),
  ], { cls: 'hd-result' });
  sheet.root.hidden = true;
  const fit = () => {
    const sum = sheet.root.querySelector<HTMLElement>('.hd-sum');
    if (!sum || sheet.root.hidden || !end) return;
    // The room for it first, as that is what decides how tall the table may be.
    over.style.setProperty('--end', `${end.offsetHeight}px`); over.style.setProperty('--at', `${sum.parentElement!.offsetTop + sum.offsetTop + sum.offsetHeight}px`);
  };
  const eye = new ResizeObserver(fit);
  eye.observe(sheet.root); eye.observe(over); if (end) eye.observe(end);
  signal.addEventListener('abort', () => { eye.disconnect(); for (const k of ['--at', '--end']) over.style.removeProperty(k); });
  return {
    /** It missed some of what happened. */
    missed() { deeds.whole = false; },
    show(v: G.View) {
      deeds.see(v, ctx.settings.minutes);
      if (v.phase !== 'over') { sheet.show(null); return; }
      const teams = ranked(v.teams.map((n, team) => ({ n, team })), t => t.n), all = teams.length ? ranked(v.players, p => v.teams[p.team], p => -p.team, p => p.score) : ranked(v.players, p => p.score);
      if (sheet.show({ head: headline(v, myId, who), teams, deeds: !!deeds.whole && all.some(p => p.score) && all.every(p => !p.score || deeds.best.has(p.id)), rows: all.map(p => ({ id: p.id, color: p.color, score: p.score, team: p.team, name: who(p.id), place: placeOf(v.players, p, q => q.score), best: deeds.best.get(p.id) ?? 0, cuts: deeds.cuts.get(p.id) ?? 0 })) })) fit();
    },
  };
}
