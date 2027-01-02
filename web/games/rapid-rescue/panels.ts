import { h } from 'preact';
import { Icon } from '../../kit/ui/parts.ts';
import icon from './icon.svg';
import { target, type Input, type Phase, type Settings, type View } from './rules.ts';
import { plural } from '../../kit/format.ts';
import type { Context } from '../../kit/game.ts';
import { mount } from '../../kit/ui/mount.ts';

type Stats = { phase: Phase; left: number; saved: number; missed: number; mask: number; best: number; bumps: number };

export function panels(ctx: Context<Settings, Input>) {
  const total = ctx.settings.pups;
  const goal = target(total);
  const over = mount<Stats>(
    ctx.stage,
    ctx.signal,
    ({ phase, left, saved, missed, mask, best, bumps }) => {
      if (phase === 'play') {
        const count = saved + missed;
        return h(
          'div',
          { class: 'rr-score' },
          Icon({ svg: icon }),
          h(
            'div',
            {},
            h('strong', { 'aria-live': 'polite' }, saved + ' / ' + total + ' safe'),
            h('small', {}, 'Goal ' + goal),
            h(
              'div',
              { class: 'rr-track', 'aria-hidden': true },
              Array.from({ length: total }, (_, i) =>
                h('i', { key: i, class: i >= count ? '' : mask & (1 << i) ? 'safe' : 'lost' }),
              ),
            ),
          ),
        );
      }
      const intro = phase === 'ready';
      const result =
        saved === total
          ? bumps === 0
            ? 'Perfect run!'
            : 'All aboard!'
          : saved >= goal
            ? 'Rescue complete!'
            : 'Back at camp';
      return h(
        'div',
        { class: 'rr-sign' },
        Icon({ svg: icon }),
        h('small', {}, intro ? 'Rapid Rescue' : result),
        h('strong', {}, intro ? 'Bring ' + goal + ' pups home' : saved + ' of ' + total + ' pups safe'),
        h(
          'span',
          {},
          intro
            ? ctx.spectating
              ? 'One raft for the whole crew'
              : 'Paddle together. Throw when a pup glows.'
            : 'Best streak ' + best + '  ·  ' + plural(bumps, 'bump'),
        ),
        intro ? h('b', {}, left) : null,
      );
    },
    { cls: 'rr-over' },
  );
  return ({ phase, left, raft: { saved, missed, mask, best, bumps } }: View) =>
    over.show({ phase, left: phase === 'ready' ? Math.ceil(left) : 0, saved, missed, mask, best, bumps });
}
