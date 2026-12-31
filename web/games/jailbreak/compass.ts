import { h } from '../../kit/ui/parts.ts';
import { mount } from '../../kit/ui/mount.ts';
import type { point } from './pointer.ts';

// The arrow points up for straight ahead, down for behind you.
const turns = ['Straight ahead', 'Ahead right', 'Right', 'Back right', 'Behind you', 'Back left', 'Left', 'Ahead left'];

export function compass(stage: HTMLElement, signal: AbortSignal) {
  return mount<ReturnType<typeof point>>(
    stage,
    signal,
    ({ turn, words }) => [
      turn === null
        ? h('span', { class: 'ld-here' }, '●')
        : h('span', {
            class: 'ld-needle',
            role: 'img',
            'aria-label': turns[((Math.round((turn * 4) / Math.PI) % 8) + 8) % 8],
            style: { transform: `rotate(${turn}rad)` },
          }),
      words,
    ],
    { cls: 'ld-compass' },
  );
}
