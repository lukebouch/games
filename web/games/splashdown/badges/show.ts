// The browser's side of ranger badges: the list of what there is to do, and word of each one earned.
import { forDevice } from '../../../kit/input/device.ts';
import type { Show } from '../parts.ts';
import type { View } from '../protocol.ts';
import { isDone, progress, words, type Task } from './tasks.ts';

/** Seconds that the list stays up once they are down, and again whenever they get on with one. */
const FIRST = 16, AGAIN = 5;
const EARNED = ['Your first ranger badge!', 'Two ranger badges!', 'All three ranger badges!'];

export const showBadges: Show = ({ me, say }) => {
  let v: View | null = null, tasks: Task[] = [], had: number | null = null, clock = 0, until = 0, down = false;
  return {
    view(next, o) {
      v = next;
      const was = tasks; tasks = o.badges ?? [];
      const n = tasks.filter(isDone).length;
      if (had !== null && n > had) { say(`${EARNED[n - 1]} Your reward is at your feet`, true); until = clock + AGAIN; }
      // Seconds going by are not worth showing it for each time, but something begun is.
      else if (tasks.some((t, i) => was[i] && (t[3] && !was[i][3]))) until = Math.max(until, clock + AGAIN);
      if (tasks.length) had = n;
    },
    frame(dt) {
      clock += dt;
      const m = me();
      if (!down && m && !m.aboard && !m.air && v?.phase === 'play') { down = true; until = clock + FIRST; }
    },
    card(open) {
      if (!tasks.length || !v || v.phase === 'over' || !open && (clock > until || !me())) return null;
      return { title: 'Ranger badges', note: open ? '' : forDevice({ keys: 'On your map (Y)', pad: 'On your map (View button)', touch: '' }), lines: tasks.map(t => ({ say: words(t), how: progress(t) ?? '', done: isDone(t) })) };
    },
  };
};
