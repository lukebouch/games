// A game fills the window, and the bar, the players and the hint lie over its edges. This says how much of it they
// cover, for what mustn't be under them.
import { $ } from './page.ts';

/** How far in from each edge something is covered, in page pixels. */
export type Covered = { top: number; right: number; bottom: number; left: number };

/** Nothing is covered where these stand beside the game, as on a TV, or aren't shown. */
export function covered(box: Element): Covered {
  const b = box.getBoundingClientRect();
  const over = (e: Element) => {
    const r = e.getBoundingClientRect();
    return r.width && r.height && r.left < b.right && r.right > b.left && r.top < b.bottom && r.bottom > b.top && r;
  };
  const bar = over($('bar'));
  const hint = over($('hint'));
  const people = over($('roster'));
  const beside = people && people.left > b.left + b.width / 2;
  const tops = [bar, !beside && people].map(r => (r && r.top < b.top + b.height / 2 ? r.bottom - b.top : 0));
  return {
    // A game may have the players in a row under the bar, rather than down the side.
    top: Math.max(...tops),
    right: beside ? b.right - people.left : 0,
    bottom: hint && hint.top > b.top + b.height / 2 ? b.bottom - hint.top : 0,
    left: 0,
  };
}

/** Keeps the same in the page's CSS, as --over-top and so on, with how tall the bar, the players' list and the result are. */
export function followOverlays() {
  const game = $('game');
  const put = (name: string, px: number) => game.style.setProperty(`--over-${name}`, `${Math.ceil(px)}px`);
  const watcher = new ResizeObserver(() => {
    put('bar', $('bar').getBoundingClientRect().height); // first, as the players go under it
    const sizes = {
      ...covered($('stagewrap')),
      people: $('roster').getBoundingClientRect().height,
      end: $('end').getBoundingClientRect().height,
    };
    for (const [name, px] of Object.entries(sizes)) put(name, px);
  });
  for (const e of [$('bar'), $('hint'), $('end'), $('stagewrap'), $('roster')]) watcher.observe(e);
}
