// The dark ink of the day, which all that is said on screen is printed in or on (style.css goes by `--day`), and the paper that whatever is drawn there is cut out of.
import { paper } from '../../kit/three/sketch.ts';
import { CHART } from './chart.ts';
import { PAPER } from './paper.ts';
import type { Show } from './parts.ts';
import { parsed } from './poster/families.ts';
import { now, sheetsOf } from './poster/today.ts';

/** In how many steps it goes from one weather's ink to the next, as each has the whole screen styled again. */
const STEPS = 6;
/** The ink on one of DAYS (skies/days.ts), `turned` of the way into its later weather. */
export function inkOn(day: number, turned: number): string {
  const { from, to } = sheetsOf(day), t = Math.round(turned * STEPS) / STEPS;
  if (!to || !t) return from.hud;
  const a = parsed(from.hud), b = parsed(to.hud);
  return '#' + a.map((v, i) => Math.round((v + (b[i] - v) * t) * 255).toString(16).padStart(2, '0')).join('');
}
export const showInk: Show = ({ view, signal }) => {
  const { style } = document.body;
  let shown = '', day = -1, step = -1;
  paper.now = PAPER;
  signal.addEventListener('abort', () => { paper.now = null; style.removeProperty('--day'); });
  return {
    frame() {
      const v = view(), s = Math.round(now.turned * STEPS);
      if (!v || v.sky[0] === day && s === step) return;
      day = v.sky[0]; step = s;
      const ink = inkOn(day, now.turned);
      if (ink !== shown) { shown = CHART.ink = ink; style.setProperty('--day', ink); }
    },
  };
};
