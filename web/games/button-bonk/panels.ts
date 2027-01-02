import { nameOf } from './names.ts';
import type { Input, Player, Settings, View } from './rules.ts';
import type { Context } from '../../kit/game.ts';
import { ranked } from '../../kit/match/standings.ts';
import { dot, el, show, text } from '../../kit/ui/dom.ts';

function heading(v: View, me?: Player) {
  if (me?.waiting) return 'In next round';
  switch (v.phase) {
    case 'ready':
      return 'Get ready';
    case 'aim':
      return me ? (me.locked ? 'Locked in' : 'Aim your shot') : 'Taking aim';
    case 'slide':
      return 'Bonk!';
    case 'score':
      return me ? (me.gain ? '+' + me.gain + (me.gain === 1 ? ' point' : ' points') : 'Just outside') : 'Round scores';
  }
}

export function panels(ctx: Context<Settings, Input>, board: HTMLCanvasElement) {
  const round = el('p', 'bb-round');
  const status = el('h2');
  status.setAttribute('role', 'status');
  const level = el('i');
  const strength = el('strong');
  const meter = el('div', 'bb-power', el('span', '', 'Power'), el('div', '', level), strength);
  const headingBox = el('header', '', round, status);
  const list = el('ol');
  list.ariaLabel = 'Scores';
  const ticket = el('section', 'bb-ticket', headingBox, meter, list);
  let last = '';
  let power = -1;
  return {
    ticket,
    show(v: View, me?: Player) {
      const watching = !!ctx.broadcast;
      const label = 'Round ' + v.round + ' of ' + ctx.settings.rounds;
      const done = v.phase === 'score' && v.round === ctx.settings.rounds;
      const names = v.players.map(p => nameOf(ctx, p.id));
      const key = [
        v.phase,
        v.round,
        ...v.players.flatMap((p, i) => [p.id, names[i], p.color, p.score, p.locked, p.waiting]),
      ].join('|');
      const changed = key !== last;
      const sorted = () => ranked(v.players, p => p.score);
      if (watching) {
        ctx.broadcast?.({
          phase: done ? 'over' : v.phase === 'ready' ? 'ready' : 'play',
          title: label + ' · ' + heading(v),
          rows: sorted().map(p => ({
            id: p.id,
            name: nameOf(ctx, p.id),
            color: p.color,
            stat: String(p.score) + ' pts',
          })),
          board,
        });
      }
      if (!changed) return false;
      last = key;
      if (watching) return true;
      text(round, label);
      text(status, heading(v, me));
      const playing = me && !me.waiting && v.phase === 'aim';
      show(meter, !!playing);
      const rows = sorted().map(p => {
        const mine = ctx.myId === p.id;
        const name = el('span', '', nameOf(ctx, p.id));
        const points = el('strong', '', String(p.score));
        const mark = el('small');
        if (v.phase === 'aim' && p.locked) {
          mark.textContent = '✓';
          mark.ariaLabel = 'Ready';
        }
        if (v.phase === 'score' && p.gain) mark.textContent = '+' + p.gain;
        const row = el('li', mine ? 'bb-me' : '', dot(p.color, 'bb-swatch'), name, mark, points);
        if (mine) row.setAttribute('aria-current', 'true');
        return row;
      });
      list.replaceChildren(...rows);
      ctx.marks(new Map(v.players.map(p => [p.id, { note: String(p.score) }])));
      return true;
    },
    power(f: number) {
      const n = Math.round(f * 100);
      if (n === power) return;
      power = n;
      text(strength, n + '%');
      level.style.width = n + '%';
    },
  };
}
