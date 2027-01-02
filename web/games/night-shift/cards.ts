// The cards that lie over the museum: who you are before the night, and the report after it.
import icon from './icon.svg';
import type { Controls } from './controls.ts';
import { maps } from './maps/index.ts';
import { nameOf } from './names.ts';
import { OVER, type Input, type Report, type Settings } from './rules.ts';
import type { Snap } from './snap.ts';
import type { Context } from '../../kit/game.ts';
import { mmss } from '../../kit/format.ts';
import { device, forDevice } from '../../kit/input/device.ts';
import { mount } from '../../kit/ui/mount.ts';
import { Icon, Scores, h } from '../../kit/ui/parts.ts';

type Night = {
  role: Snap['own']['role'];
  map: string;
  target: number;
  /** Whether there are several raccoons. */
  many: boolean;
  /** What they play with, so the words are drawn again when that changes. */
  with: string;
};
type Card = { title: string; words: string; items?: string[] };
type Row = Report['rows'][number] & { who: string; color: number };

export function cards(ctx: Context<Settings, Input>, room: HTMLElement, input: Controls) {
  const { signal } = ctx;
  const intro = mount<Night>(
    room,
    signal,
    night => {
      const { title, words, items } = introCard(ctx, input, night);
      return [
        Icon({ svg: icon, cls: 'ns-icon' }),
        h('b', null, title),
        h('small', null, words),
        items
          ? h(
              'ul',
              null,
              items.map(t => h('li', null, t)),
            )
          : null,
      ];
    },
    { cls: 'ns-card' },
  );
  const report = mount<Omit<Report, 'rows' | 'next'> & { rows: Row[]; next: string }>(
    room,
    signal,
    r => [
      h('b', null, r.title),
      Scores({
        rows: r.rows,
        id: p => p.id,
        color: p => p.color,
        columns: [{ name: true, cell: p => p.who }, { cell: p => p.text }],
      }),
      h(
        'div',
        null,
        r.clips.map(c => h('p', { class: 'next' }, nearMiss(nameOf(ctx, c.id), c))),
        r.awards.map(a => h('p', null, a)),
        h('p', null, r.tally),
        r.next ? h('p', { class: 'next' }, `Next on guard: ${r.next}`) : null,
      ),
    ],
    { cls: 'ns-card ns-report' },
  );
  intro.show(null);
  report.root.tabIndex = 0;
  report.root.setAttribute('role', 'region');
  report.root.setAttribute('aria-label', 'Night report');
  report.show(null);

  const withName = (r: Report['rows'][number]): Row => ({
    ...r,
    who: r.id ? nameOf(ctx, r.id) : 'Night manager',
    color: ctx.players().find(p => p.id === r.id)?.color ?? 6,
  });
  return function show({ v, own }: Snap) {
    // The near misses are shown first.
    const { report: result } = v.left > OVER ? { report: null } : v;
    const night = {
      role: own.role,
      map: maps[v.map].name,
      target: v.target,
      many: v.thieves.length > 1,
      with: device(),
    };
    intro.show(v.phase === 'intro' ? night : null);
    report.show(
      result && {
        ...result,
        rows: result.rows.map(withName),
        next: result.next ? nameOf(ctx, result.next) : '',
      },
    );
  };
}

const nearMiss = (who: string, { left, distance }: Report['clips'][number]) =>
  `At ${mmss(left)}, the guard passed within ${distance.toFixed(1)} tiles of ${who} posing.`;

function introCard(ctx: Context<Settings, Input>, input: Controls, night: Night): Card {
  switch (night.role) {
    case 'guard':
      return guardCard(ctx.settings, input, night);
    case 'thief':
      return thiefCard(ctx.settings, input, night);
    case 'spectator':
      return {
        title: night.map,
        words: ctx.spectating
          ? 'You see what the guard sees. The rest stays in the dark until it is over.'
          : 'You are watching tonight. You will play in the next match.',
      };
  }
}

function guardCard({ lights }: Settings, input: Controls, { map, target }: Night): Card {
  const aiming = forDevice({
    keys: 'Aim it with the mouse, walk with WASD.',
    pad: 'Aim it with the right stick, walk with the left.',
    touch: 'Aim it with your right thumb, walk with your left.',
  });
  const grab = forDevice({ keys: 'Click or Space', pad: input.name('a'), touch: 'Grab' });
  const light = forDevice({ keys: 'E or right click', pad: input.name('b'), touch: 'Lights' });
  const cameras = forDevice({ keys: 'Q', pad: input.name('c'), touch: 'CCTV' });
  return {
    title: 'You are the guard',
    words: `${map}. Keep the raccoons from stealing ${target} treasures before dawn.`,
    items: [
      `Only your light shows what is there. ${aiming}`,
      `${grab} grabs whatever is in front of you.`,
      'Raccoons pose on empty plinths. Remember which were empty: grabbing real art stuns you.',
      ...(lights
        ? [`${light} lights your gallery. ${cameras} at the CCTV post shows every gallery twice per night.`]
        : []),
    ],
  };
}

function thiefCard({ decoys, rescue }: Settings, input: Controls, { map, target, many }: Night): Card {
  const [a, b, c] = [input.name('a'), input.name('b'), input.name('c')];
  const jail = () => {
    if (!rescue) return 'Getting caught is for good.';
    return many ? `Hold ${a} at the cell door to free everyone in it.` : 'You can pick the cell’s lock once.';
  };
  return {
    title: 'You are a raccoon',
    words: `${map}. Steal ${target} treasures between you.`,
    items: [
      `Hold ${a} beside a case to steal, then carry it to a green exit. A used exit jams for a while.`,
      `${b} beside an empty plinth turns you into a statue. ${b} again to hop down.`,
      ...(decoys ? [`${c} leaves a decoy when posing. Hold it at a case for a silent swap.`] : []),
      jail(),
    ],
  };
}
