// The time and how everyone stands, on a cloth hung from the corner, and at the end the whole result on a larger one.
import * as rules from '../rules.ts';
import { Rope } from './ink.ts';
import { mmss, nth } from '../../../kit/format.ts';
import type { Context } from '../../../kit/game.ts';
import { placeOf, ranked } from '../../../kit/match/standings.ts';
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
  const table = ranked(all, p => p.score);
  const me = table.findIndex(p => p.id === myId);
  if (table.length <= most || (me < most && most > 2) || me < 0) return table.slice(0, most);
  // Of two, you and whoever you are after.
  if (most === 2) return me ? [table[me - 1], table[me]] : table.slice(0, 2);
  return [...table.slice(0, most - 1), table[me]];
}
/** `at` is its place from the top, from 0. */
type Row = { id: number; me: boolean; name: string; score: number; color: number; team: number; at: number };
export function board(into: HTMLElement, ctx: Context<rules.Settings, rules.Input>, who: Who) {
  const { myId, signal } = ctx;
  const box = mount<{ clock: string; hurry: boolean; rows: Row[]; long: boolean; gain: number }>(
    into,
    signal,
    m => [
      h(Hung, { w: 25 }),
      h(
        'div',
        { class: m.long ? 'hd-cloth long' : 'hd-cloth' },
        h(
          'b',
          {
            class: m.hurry ? 'hd-clock hurry' : 'hd-clock',
            key: m.hurry ? m.clock : 'clock',
            role: 'timer',
            'aria-label': 'Time left',
          },
          m.clock,
        ),
        // Always in the same order on the page, and moved to their places, so that they slide past each other.
        h(
          'div',
          { class: 'hd-rows', style: { '--n': m.rows.length } },
          m.rows.map(r =>
            h(
              'p',
              { key: r.id, class: r.me ? 'me' : '', style: { '--at': r.at } },
              h(Mark, r),
              h('span', null, r.name),
              h('b', { key: r.score }, r.score),
              r.me && m.gain > 0 && h('em', { key: `+${r.score}`, 'aria-hidden': 'true' }, `+${m.gain}`),
            ),
          ),
        ),
      ),
    ],
    { cls: 'hd-board' },
  );
  return {
    /** `most` is how many rows there is room for, and `gain` what you have only just delivered. */
    show(v: rules.View, most: number, gain: number) {
      const going = v.phase === 'play';
      const mine = v.players.find(p => p.id === myId);
      const rows: Row[] = v.teams.length
        ? ranked(
            v.teams.map((score, team) => ({ score, team })),
            t => t.score,
          ).map((t, at) => ({
            ...t,
            id: t.team,
            me: t.team === mine?.team,
            name: rules.TEAM_NAMES[t.team],
            color: 0,
            at,
          }))
        : shown(v.players, myId, most).map((p, at) => ({
            id: p.id,
            me: p.id === myId,
            name: p.id === myId ? 'You' : who(p.id),
            score: p.score,
            color: p.color,
            team: rules.SOLO,
            at,
          }));
      box.show(
        v.phase === 'over'
          ? null
          : {
              clock: mmss(going ? v.left : ctx.settings.minutes * 60),
              hurry: going && v.left <= rules.HURRY,
              gain,
              rows: rows.sort((a, b) => a.id - b.id),
              long: !v.teams.length && v.players.some(p => who(p.id).length > 10),
            },
      );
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
};
/**
 * The result, on one cloth with the room's own buttons (#end) once they come: it leaves room for them at its foot and
 * says how far down
 * that is, in --at and --end, and style.css puts them there.
 */
export function result(ctx: Context<rules.Settings, rules.Input>, who: Who) {
  const { myId, signal, stage } = ctx;
  const end = document.getElementById('end');
  const over = stage.parentElement!;
  const sheet = mount<{ head: string; teams: { n: number; team: number }[]; rows: Final[]; deeds: boolean }>(
    stage,
    signal,
    m => [
      h(Hung, { w: 42 }),
      h(
        'div',
        { class: 'hd-cloth' },
        h(
          'div',
          { class: 'hd-sum' },
          h('h2', null, m.head),
          m.teams.length > 0 &&
            h(
              'div',
              { class: 'hd-teams' },
              m.teams.map(t =>
                h(
                  'p',
                  { key: t.team, class: t.n > Math.min(...m.teams.map(o => o.n)) ? 'won' : '' },
                  h(Mark, { team: t.team, color: 0 }),
                  rules.TEAM_NAMES[t.team],
                  h('b', null, t.n),
                ),
              ),
            ),
          h(
            'div',
            { class: 'hd-table' },
            Scores({
              rows: m.rows,
              id: r => r.id,
              me: r => r.id === myId,
              columns: [
                {
                  cls: 'place',
                  cell: r => (m.teams.length || m.rows.length < 2 || !m.rows.some(q => q.score) ? null : nth(r.place)),
                },
                { name: true, cell: r => [h(Mark, r), h('span', null, r.name)] },
                // Alone there is nobody to cut.
                ...(m.deeds && m.rows.length > 1
                  ? ([{ head: 'Cuts', cell: r => r.cuts || '–' }] satisfies Column<Final>[])
                  : []),
                ...(m.deeds
                  ? ([{ head: 'Best trip', cls: 'best', cell: r => r.best || '–' }] satisfies Column<Final>[])
                  : []),
                { head: m.deeds ? 'Delivered' : undefined, cls: 'score', cell: r => r.score },
              ],
            }),
          ),
        ),
      ),
    ],
    { cls: 'hd-result' },
  );
  sheet.root.hidden = true;
  const fit = () => {
    const sum = sheet.root.querySelector<HTMLElement>('.hd-sum');
    if (!sum || sheet.root.hidden || !end) return;
    // The room for it first, as that is what decides how tall the table may be.
    over.style.setProperty('--end', `${end.offsetHeight}px`);
    over.style.setProperty('--at', `${sum.parentElement!.offsetTop + sum.offsetTop + sum.offsetHeight}px`);
  };
  const eye = new ResizeObserver(fit);
  eye.observe(sheet.root);
  eye.observe(over);
  if (end) eye.observe(end);
  signal.addEventListener('abort', () => {
    eye.disconnect();
    for (const k of ['--at', '--end']) over.style.removeProperty(k);
  });
  return {
    show(v: rules.View) {
      if (v.phase !== 'over') {
        sheet.show(null);
        return;
      }
      const teams = ranked(
        v.teams.map((n, team) => ({ n, team })),
        t => t.n,
      );
      const all = teams.length
        ? ranked(
            v.players,
            p => v.teams[p.team],
            p => -p.team,
            p => p.score,
          )
        : ranked(v.players, p => p.score);
      const rows = all.map((p): Final => ({
        id: p.id,
        color: p.color,
        score: p.score,
        team: p.team,
        name: who(p.id),
        place: placeOf(v.players, p, q => q.score),
        best: 0,
        cuts: 0,
        ...v.deeds?.find(d => d.id === p.id),
      }));
      if (
        sheet.show({
          head: rules.headline(v.teams, v.players, id => (id === myId ? 'You' : who(id))),
          teams,
          deeds: !!v.deeds && all.some(p => p.score),
          rows,
        })
      )
        fit();
    },
  };
}
