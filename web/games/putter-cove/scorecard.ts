import { courseOf, numberAt } from './courses.ts';
import { MISS } from './course.ts';
import { nameOf } from './names.ts';
import { relative } from './score.ts';
import { postcard } from './postcard.ts';
import type { Input, Settings, View } from './rules.ts';
import type { Context } from '../../kit/game.ts';
import { ranked } from '../../kit/match/standings.ts';
import { el, keyed, show, text } from '../../kit/ui/dom.ts';
import { COLORS } from '../../shared/protocol.ts';
import './scorecard.css';

/** A scorecard for the whole round, available while playing and once the results come up. */
export function scorecard(ctx: Context<Settings, Input>) {
  const course = courseOf(ctx.settings);
  const holes = course.holes.slice(0, ctx.settings.holes);
  const single = holes.length === 1;
  const live = el('div', 'pc-now');
  const title = el('h2', '', 'Scorecard');
  title.id = 'pc-title';
  const close = el('button', 'go', 'Done');
  const save = el('button', '', 'Save PNG');
  const bar = el('header', '', el('div', '', title, live), save, close);
  const top = el('tr', '', el('th', '', 'Hole'));
  const pars = el('tr', '', el('th', '', 'Par'));
  for (const [i, h] of holes.entries()) {
    const n = numberAt(course, i);
    const th = el('th', '', String(n));
    th.title = h.name;
    th.setAttribute('aria-label', n + ' · ' + h.name);
    top.append(th);
    pars.append(el('td', '', String(h.par)));
  }
  if (!single) {
    top.append(el('th', '', 'All'));
    pars.append(el('td', '', String(holes.reduce((sum, h) => sum + h.par, 0))));
  }
  top.append(el('th', '', '±'));
  pars.append(el('td', '', ''));
  const rows = el('tbody');
  const table = el('table', '', el('thead', '', top, pars), rows);
  const note = el('p');
  const key = el('p', '', 'E means even par. A miss counts as seven.');
  const book = el('dialog', 'pc-book', bar, table, el('footer', '', note, key));
  book.setAttribute('aria-labelledby', title.id);
  close.autofocus = true;
  close.onclick = () => book.close();
  ctx.signal.addEventListener('abort', () => book.remove());
  let latest: View | undefined;
  const update = keyed();
  save.onclick = () => {
    if (!latest || latest.players[0]?.card.length !== holes.length) return;
    const link = el('a');
    const prefix = course.night ? 'putter-cove-lantern-bay-' : 'putter-cove-';
    link.download = prefix + (single ? 'hole-' + numberAt(course, 0) : holes.length + '-holes') + '.png';
    link.href = postcard(latest.players, id => nameOf(ctx, id), course).toDataURL('image/png');
    link.click();
  };

  function draw(v: View) {
    const through = v.players[0]?.card.length ?? 0;
    const complete = through === holes.length;
    show(save, complete);
    const hole = holes[v.hole].name;
    text(
      live,
      complete ? course.name + ' · Final scores' : v.phase === 'play' ? hole + ' · ' + Math.ceil(v.left) + 's' : hole,
    );
    text(
      note,
      single
        ? complete
          ? hole
          : course.name
        : complete
          ? 'All ' + through + ' holes'
          : through
            ? 'Through hole ' + numberAt(course, through - 1)
            : 'Waiting for the first hole.',
    );
    update(
      'scores',
      v.players.map(p => [p.id, p.card]),
      () => {
        const order = ranked(v.players, p => -p.score);
        rows.replaceChildren(
          ...order.map(p => {
            const name = el('th', '', nameOf(ctx, p.id));
            name.scope = 'row';
            name.title = name.textContent!;
            name.style.borderColor = COLORS[p.color];
            const scores = holes.map((h, i) => {
              const n = p.card[i];
              const cls = n === MISS ? 'miss' : n < h.par ? 'under' : '';
              return el('td', cls, String(n ?? '·'));
            });
            return el(
              'tr',
              through && p.score === order[0].score ? 'lead' : '',
              name,
              ...scores,
              ...(single ? [] : [el('td', '', through ? String(p.score) : '–')]),
              el('td', '', relative(p, holes)),
            );
          }),
        );
      },
    );
  }
  function open() {
    if (!latest || book.open || ctx.signal.aborted) return;
    draw(latest);
    ctx.stage.append(book);
    book.showModal();
  }
  return {
    open,
    view(v: View) {
      latest = v;
      if (book.open) draw(v);
    },
    get resultAction() {
      if (latest?.players[0]?.card.length) return { label: 'Scorecard', open };
    },
  };
}
