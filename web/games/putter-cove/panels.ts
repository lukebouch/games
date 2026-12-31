import { courseOf, numberAt } from './courses.ts';
import { LIMIT, MISS } from './course.ts';
import { relative } from './score.ts';
import { nameOf } from './names.ts';
import type { Input, Player, Settings, View } from './rules.ts';
import { resting, type Shot } from './roll.ts';
import type { Context } from '../../kit/game.ts';
import { el, keyed, show, text } from '../../kit/ui/dom.ts';
import { ranked } from '../../kit/match/standings.ts';
import { COLORS } from '../../shared/protocol.ts';

export function panels(ctx: Context<Settings, Input>, open: () => void) {
  const course = courseOf(ctx.settings);
  const single = ctx.settings.holes === 1;
  const round = el('b'),
    place = el('strong'),
    par = el('span');
  const sign = el(ctx.broadcast ? 'div' : 'button', 'pc-sign', round, place, par);
  if (!ctx.broadcast) {
    sign.append(el('i', '', 'Card'));
    sign.title = 'Scorecard · C or X on a controller';
    sign.setAttribute('aria-haspopup', 'dialog');
    sign.onclick = () => {
      sign.blur();
      open();
    };
  }
  const turn = el('b'),
    bar = el('i'),
    power = el('span');
  const foot = el('div', 'pc-foot', turn, el('div', 'pc-meter', bar), power);
  const countdown = el('div', 'pc-count');
  const card = el('div', 'pc-card');
  const extent = el('div', 'pc-extent', sign, foot, countdown, card);
  ctx.stage.append(extent);
  card.role = 'status';
  turn.role = 'status';
  const update = keyed();

  function scores(v: View) {
    const row = (...items: HTMLElement[]) => el('div', 'pc-row', ...items);
    const last = v.hole === ctx.settings.holes - 1;
    const title = single
      ? course.holes[0].name
      : last
        ? 'Final scorecard'
        : `Up next · ${course.holes[v.hole + 1].name}`;
    const rows = ranked(v.players, s => -s.score);
    const holes = course.holes.slice(0, v.hole + 1);
    card.replaceChildren(
      el('h2', '', title),
      row(
        el('b', '', 'Hole'),
        ...holes.map((_, i) => el('span', '', String(numberAt(course, i)))),
        el('strong', '', single ? '±' : 'All'),
      ),
      ...rows.map(p => {
        const name = el('b', '', nameOf(ctx, p.id));
        name.style.borderColor = COLORS[p.color];
        return row(
          name,
          ...p.card.map((n, i) => el('span', n === MISS ? 'miss' : n < holes[i].par ? 'under' : '', String(n))),
          el('strong', '', single ? relative(p, holes) : String(p.score)),
        );
      }),
    );
  }
  return {
    extent,
    view(v: View, me: Player | undefined) {
      const h = course.holes[v.hole];
      text(round, single ? `#${numberAt(course, 0)}` : `${v.hole + 1} / ${ctx.settings.holes}`);
      text(place, h.name);
      text(par, 'Par ' + h.par);
      update('name', v.hole, () => {
        if (!ctx.broadcast) sign.ariaLabel = 'Scorecard · ' + h.name + ', par ' + h.par;
      });
      show(countdown, v.phase === 'ready');
      if (v.phase === 'ready') text(countdown, String(Math.ceil(v.left)));
      show(card, v.phase === 'card');
      show(sign, v.phase === 'play' || v.phase === 'ready');
      show(foot, v.phase === 'play' && !!me);
      if (v.phase === 'card') update('card', v.players, () => scores(v));
      const marks = v.players.map(p => ({ id: p.id, score: p.score, done: p.ball.in }));
      update('marks', marks, () =>
        ctx.marks(new Map(marks.map(p => [p.id, { note: p.score + ' total' + (p.done ? ' ✓' : '') }]))),
      );
      if (!me) return;
      const waiting = v.players.filter(p => !p.ball.in && (p.strokes < LIMIT || !resting(p.ball))).length;
      const done = me.ball.in || (me.strokes === LIMIT && resting(me.ball));
      const call = me.ball.in ? (me.strokes === 1 ? 'Hole in one!' : 'In for ' + me.strokes) : 'Seven strokes';
      text(turn, done ? call : `Shot ${Math.min(LIMIT, me.strokes + Number(resting(me.ball)))} of ${LIMIT}`);
      if (done) text(power, waiting ? `${waiting} still playing` : 'All in');
      else if (!resting(me.ball)) text(power, 'Rolling…');
      foot.classList.toggle('waiting', done || !resting(me.ball));
    },
    aim(shot: Shot | null) {
      if (!shot) return;
      const percent = Math.round(100 * shot.power);
      if (power.textContent === percent + '%') return;
      text(power, percent + '%');
      bar.style.width = percent + '%';
    },
  };
}
