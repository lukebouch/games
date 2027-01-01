// The cards that lie over the museum: who you are before the night, and the report after it.
import icon from './icon.svg';
import type { Controls } from './controls.ts';
import { maps } from './maps/index.ts';
import { nameOf } from './names.ts';
import { COOP, OVER, type Input, type Report, type Settings } from './rules.ts';
import type { Snap } from './snap.ts';
import type { Context } from '../../kit/game.ts';
import { isRobot } from '../../kit/robots.ts';
import { mmss, plural } from '../../kit/format.ts';
import { device, forDevice } from '../../kit/input/device.ts';
import { mount } from '../../kit/ui/mount.ts';
import { Icon, Scores, h } from '../../kit/ui/parts.ts';

type Night = {
  role: Snap['own']['role'];
  map: string;
  target: number;
  /** Whether there are several raccoons. */
  many: boolean;
  robots: number;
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
      r.clips.map(c => h('p', { class: 'next' }, nearMiss(nameOf(ctx, c.id), c))),
      Scores({
        rows: r.rows,
        id: p => p.id,
        color: p => p.color,
        columns: [{ name: true, cell: p => p.who }, { cell: p => p.text }],
      }),
      r.awards.map(a => h('p', null, a)),
      h('p', null, r.tally),
      r.next ? h('p', { class: 'next' }, `Next on guard: ${r.next}`) : null,
    ],
    { cls: 'ns-card ns-report' },
  );
  intro.show(null);
  report.show(null);

  const withName = (r: Report['rows'][number], v: Snap['v']): Row => ({
    ...r,
    who: r.id ? nameOf(ctx, r.id) : 'Night manager',
    color: v.thieves.find(t => t.id === r.id)?.color ?? ctx.players().find(p => p.id === r.id)?.color ?? 6,
  });
  return function show({ v, own }: Snap) {
    // The near misses are shown first.
    const { report: result } = v.left > OVER ? { report: null } : v;
    const night = {
      role: own.role,
      map: maps[v.map].name,
      target: v.target,
      many: v.thieves.length > 1,
      robots: v.thieves.filter(t => isRobot(t.id)).length,
      with: device(),
    };
    intro.show(v.phase === 'intro' ? night : null);
    report.show(
      result && {
        ...result,
        rows: result.rows.map(r => withName(r, v)),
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

const crew = (n: number) => (n ? ` The crew includes ${plural(n, 'robot')}.` : '');

function guardCard({ lights }: Settings, input: Controls, { map, target, robots }: Night): Card {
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
    words: `${map}. Keep the raccoons from stealing ${target} treasures before dawn.` + crew(robots),
    items: [
      `Only your light reveals raccoons. ${aiming}`,
      `Use ${grab} to catch a raccoon in front of you.`,
      'Remember the empty plinths. Raccoons can pose there. Grabbing real art stuns you.',
      ...(lights
        ? [`Use ${light} to light your gallery. Use ${cameras} at the post to see every gallery twice a night.`]
        : []),
    ],
  };
}

function thiefCard({ decoys, rescue, guard }: Settings, input: Controls, { map, target, many, robots }: Night): Card {
  const [a, b, c] = [input.name('a'), input.name('b'), input.name('c')];
  const jail = () => {
    if (!rescue) return 'Getting caught is for good.';
    return many ? `Hold ${a} at the cell door to free everyone in it.` : 'You can pick the cell’s lock once.';
  };
  return {
    title: 'You are a raccoon',
    words:
      guard === COOP
        ? `${map}. Sneak past the night manager and get ${target} treasures out together.`
        : `${map}. Steal ${target} treasures between you.` + crew(robots),
    items: [
      `Hold ${a} beside a case to steal, then carry it to a green exit. A used exit jams for a while.`,
      `${b} beside an empty plinth turns you into a statue. ${b} again to hop down.`,
      ...(decoys ? [`${c} leaves a decoy when posing. Hold it at a case for a silent swap.`] : []),
      jail(),
    ],
  };
}
