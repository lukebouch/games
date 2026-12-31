// The time and how everyone stands, on a cloth hung from the corner, and at the end the whole result on a larger one.
import * as rules from '../rules.ts';
import { GATES, lapTime } from '../rally.ts';
import { Rope } from './ink.ts';
import { mmss, nth } from '../../../kit/format.ts';
import type { Context } from '../../../kit/game.ts';
import { placeOf, ranked } from '../../../kit/match/standings.ts';
import { text } from '../../../kit/ui/dom.ts';
import { mount } from '../../../kit/ui/mount.ts';
import { Scores, h, type Column } from '../../../kit/ui/parts.ts';

type Who = (id: number) => string;
/** Whose a row is: a round of their color, or in teams the team's own mark, square for Red and round for Blue. */
const Mark = (p: { color: number; team: number }) =>
  h('i', {
    class: p.team === rules.SOLO ? 'hd-mark' : `hd-mark t${p.team}`,
    style: { background: rules.colorOf(p) },
    'aria-hidden': 'true',
  });
/** A cloth's own rope, out of the top of the screen on one side and off the edge on the other. */
const Hung = ({ w }: { w: number }) =>
  h(
    'svg',
    { class: 'hd-over', viewBox: `0 0 ${w * 16} 40`, style: { width: `${w}em` }, 'aria-hidden': 'true' },
    h(Rope, { d: `M-14 -20Q${w * 7} 34 ${w * 16} 14L${w * 16 + 140} 4` }),
  );

/** The most rows there is room for. Whoever leads is always there, and so are you. */
function shown(all: rules.Plane[], myId: number, most: number) {
  const table = ranked(all, p => p.score, rules.earlier);
  const me = table.findIndex(p => p.id === myId);
  if (table.length <= most || (me < most && most > 2) || me < 0) return table.slice(0, most);
  // Of two, you and whoever you are after.
  if (most === 2) return me ? [table[me - 1], table[me]] : table.slice(0, 2);
  return [...table.slice(0, most - 1), table[me]];
}
/** `at` is its place from the top, from 0. */
type Row = { id: number; me: boolean; name: string; score: number; color: number; team: number; at: number };
type Board = {
  clock: string;
  hurry: boolean;
  rows: Row[];
  /** Somebody's name is a long one. */
  long: boolean;
  /** What you have only just delivered. */
  gain: number;
};
const clockOf = ({ clock, hurry }: Board) =>
  h(
    'b',
    {
      class: hurry ? 'hd-clock hurry' : 'hd-clock',
      key: hurry ? clock : 'clock',
      role: 'timer',
      'aria-label': 'Time left',
    },
    clock,
  );
/** Always in the same order on the page, and moved to their places, so that they slide past each other. */
const rowsOf = ({ rows, gain }: Board) =>
  h(
    'div',
    { class: 'hd-rows', style: { '--n': rows.length } },
    rows.map(row =>
      h(
        'p',
        { key: row.id, class: row.me ? 'me' : '', style: { '--at': row.at } },
        h(Mark, row),
        h('span', null, row.name),
        h('b', { key: row.score }, row.score),
        row.me && gain > 0 && h('em', { key: `+${row.score}`, 'aria-hidden': 'true' }, `+${gain}`),
      ),
    ),
  );

export function board(into: HTMLElement, ctx: Context<rules.Settings, rules.Input>, who: Who) {
  const { myId, signal } = ctx;
  const box = mount<Board>(
    into,
    signal,
    shown => [
      h(Hung, { w: 25 }),
      h('div', { class: shown.long ? 'hd-cloth long' : 'hd-cloth' }, clockOf(shown), rowsOf(shown)),
    ],
    { cls: 'hd-board' },
  );
  const byTeam = ({ teams, players }: rules.View): Row[] => {
    const mine = players.find(p => p.id === myId);
    const scores = teams.map((score, team) => ({ score, team }));
    return ranked(scores, t => t.score).map(({ score, team }, at) => ({
      score,
      team,
      id: team,
      me: team === mine?.team,
      name: rules.TEAM_NAMES[team],
      color: 0,
      at,
    }));
  };
  const byPlayer = ({ players }: rules.View, most: number): Row[] =>
    shown(players, myId, most).map(({ id, score, color }, at) => ({
      id,
      me: id === myId,
      name: id === myId ? 'You' : who(id),
      score,
      color,
      team: rules.SOLO,
      at,
    }));
  return {
    /** `most` is how many rows there is room for, and `gain` what you have only just delivered. */
    show(view: rules.View, most: number, gain: number) {
      if (view.phase === 'over') {
        box.show(null);
        return;
      }
      const going = view.phase === 'play';
      const inTeams = view.teams.length > 0;
      const rows = inTeams ? byTeam(view) : byPlayer(view, most);
      box.show({
        clock: mmss(going ? view.left : ctx.settings.minutes * 60),
        hurry: going && view.left <= rules.HURRY,
        gain,
        rows: rows.sort((a, b) => a.id - b.id),
        long: !inTeams && view.players.some(p => who(p.id).length > 10),
      });
    },
  };
}

/** Each pilot has their own gate, clock and best time, even on the big screen. */
export function raceCard(into: HTMLElement, signal: AbortSignal) {
  let timer: HTMLElement | null = null;
  const box = mount<{ lap: number; through: number; best: string }>(
    into,
    signal,
    ({ lap, through, best }) => [
      h(Hung, { w: 19 }),
      h(
        'div',
        { class: 'hd-cloth' },
        h('p', null, h('b', null, `Lap ${lap}`), h('span', null, `Gate ${through + 1}/${GATES.length}`)),
        h(
          'div',
          { class: 'hd-course', 'aria-hidden': 'true' },
          GATES.map((_, i) => h('i', { key: i, class: i < through ? 'passed' : i === through ? 'next' : '' })),
        ),
        h('time', {
          ref: (el: HTMLElement | null) => {
            timer = el;
          },
        }),
        best && h('small', { role: 'status' }, best),
      ),
    ],
    { cls: 'hd-race' },
  );
  return {
    show(view: rules.View, pilot?: rules.Plane, split?: string) {
      if (!pilot?.rally || view.phase !== 'play') return box.show(null);
      const { since, best } = pilot.rally;
      box.show({
        lap: Math.floor(pilot.score / GATES.length) + 1,
        through: pilot.score % GATES.length,
        best: split ?? (best ? 'Best ' + lapTime(best) : ''),
      });
      if (timer) text(timer, lapTime(Math.max(0, view.time - since)));
    },
  };
}

type Final = {
  id: number;
  place: number;
  name: string;
  color: number;
  score: number;
  team: number;
  best: number;
  cuts: number;
  rally?: rules.Rally;
};
type Sheet = {
  head: string;
  teams: { n: number; team: number }[];
  rows: Final[];
  /** There is more to tell of everyone than their score. */
  deeds: boolean;
};
const teamsOf = ({ teams }: Sheet) => {
  const least = Math.min(...teams.map(t => t.n));
  return h(
    'div',
    { class: 'hd-teams' },
    teams.map(({ team, n }) =>
      h(
        'p',
        { key: team, class: n > least ? 'won' : '' },
        h(Mark, { team, color: 0 }),
        rules.TEAM_NAMES[team],
        h('b', null, n),
      ),
    ),
  );
};
/** What there is to say of each of them. */
function columns({ teams, rows, deeds }: Sheet): Column<Final>[] {
  const places = !teams.length && rows.length > 1 && rows.some(r => r.score);
  const all: Column<Final>[] = [
    { cls: 'place', cell: r => (places ? nth(r.place) : null) },
    { name: true, cell: r => [h(Mark, r), h('span', null, r.name)] },
  ];
  if (rows[0]?.rally) {
    return [
      ...all,
      { head: 'Laps', cls: 'best', cell: r => Math.floor(r.score / GATES.length) },
      { head: 'Best lap', cell: r => (r.rally?.best ? lapTime(r.rally.best) : '–') },
      { head: 'Gates', cls: 'score', cell: r => r.score },
    ];
  }
  // Alone there is nobody to cut.
  if (deeds && rows.length > 1) all.push({ head: 'Cuts', cell: r => r.cuts || '–' });
  if (deeds) all.push({ head: 'Best trip', cls: 'best', cell: r => r.best || '–' });
  all.push({ head: deeds ? 'Delivered' : undefined, cls: 'score', cell: r => r.score });
  return all;
}
/** Everyone, whoever won first. */
function finals({ players, teams, deeds }: rules.View, who: Who): Final[] {
  const all = teams.length
    ? ranked(
        players,
        p => teams[p.team],
        p => -p.team,
        p => p.score,
      )
    : ranked(players, p => p.score, rules.earlier);
  return all.map((p): Final => ({
    id: p.id,
    color: p.color,
    score: p.score,
    team: p.team,
    name: who(p.id),
    place: placeOf(players, p, q => q.score, rules.earlier),
    best: 0,
    cuts: 0,
    rally: p.rally,
    ...deeds?.find(d => d.id === p.id),
  }));
}
/** The result, on one cloth with the room's own buttons (#end) once they come. */
export function result({ myId, signal, stage }: Context<rules.Settings, rules.Input>, who: Who) {
  const sheet = mount<Sheet>(
    stage,
    signal,
    shown => [
      h(Hung, { w: 42 }),
      h(
        'div',
        { class: 'hd-cloth' },
        h(
          'div',
          { class: 'hd-sum' },
          h('h2', null, shown.head),
          shown.teams.length > 0 && teamsOf(shown),
          h(
            'div',
            { class: shown.rows[0]?.rally ? 'hd-table hd-times' : 'hd-table' },
            Scores({ rows: shown.rows, id: r => r.id, me: r => r.id === myId, columns: columns(shown) }),
          ),
        ),
      ),
    ],
    { cls: 'hd-result' },
  );
  sheet.root.hidden = true;
  const fit = roomForButtons(sheet.root, stage.parentElement!, signal);
  return {
    show(view: rules.View) {
      if (view.phase !== 'over') {
        sheet.show(null);
        return;
      }
      const { teams, players, deeds } = view;
      const changed = sheet.show({
        head: rules.headline(teams, players, id => (id === myId ? 'You' : who(id))),
        teams: ranked(
          teams.map((n, team) => ({ n, team })),
          t => t.n,
        ),
        deeds: !!deeds && players.some(p => p.score),
        rows: finals(view, who),
      });
      if (changed) fit();
    },
  };
}
/**
 * The result leaves room for the buttons at its foot and says how far down that is, in --at and --end, and style.css
 * puts them there.
 */
function roomForButtons(sheet: HTMLElement, over: HTMLElement, signal: AbortSignal) {
  const end = document.getElementById('end');
  const fit = () => {
    const sum = sheet.querySelector<HTMLElement>('.hd-sum');
    if (!sum || sheet.hidden || !end) return;
    // The room for it first, as that is what decides how tall the table may be.
    over.style.setProperty('--end', `${end.offsetHeight}px`);
    over.style.setProperty('--at', `${sum.parentElement!.offsetTop + sum.offsetTop + sum.offsetHeight}px`);
  };
  const watch = new ResizeObserver(fit);
  watch.observe(sheet);
  watch.observe(over);
  if (end) watch.observe(end);
  signal.addEventListener('abort', () => {
    watch.disconnect();
    for (const name of ['--at', '--end']) over.style.removeProperty(name);
  });
  return fit;
}
