import { INK, GOLD, PAPER, letters, line, oval, polygon, round, upright, type G } from './paint.ts';
import { district, type Arrival } from './rail.ts';
import { badge, LETTERS } from './rolling.ts';
import type { View } from './rules.ts';

export function report(a: Arrival) {
  if (a.platform === null) return 'Missed ' + (a.destination + 1);
  return a.platform === a.destination
    ? 'Delivered ' + (a.platform + 1)
    : `At ${a.platform + 1} · Wanted ${a.destination + 1}`;
}
/** A small destination board in the middle of the loop. */
export function cabin(g: G, v: View, total: number, turned: boolean) {
  upright(g, 500, 350, turned, () => {
    oval(g, 8, 94, 142, 20, '#29473852');
    for (const x of [-122, 105]) {
      round(g, x, -66, 17, 164, 4, '#795138');
      round(g, x, -66, 7, 164, 4, '#bb855a');
    }
    round(g, -148, -91, 296, 166, 14, '#86492e');
    round(g, -148, -96, 296, 166, 14, '#ffdf9a');
    round(g, -141, -89, 282, 152, 10, INK);
    polygon(g, '#703d34', -160, -84, -136, -113, 136, -113, 160, -84, 160, -76, -160, -76);
    polygon(g, '#d45536', -160, -85, -136, -115, 136, -115, 160, -85);
    for (let x = -132; x <= 132; x += 24) line(g, '#9b4435', 3, x, -113, x * 1.12, -85);
    line(g, '#ff9065', 6, -136, -114, 136, -114);
    if (v.phase === 'ready') {
      const n = v.next ?? 0;
      letters(g, 'Signal Cabin', 0, -42, 37, PAPER);
      letters(g, 'A → B →', -26, 15, 35, GOLD);
      g.save();
      g.translate(79, 16);
      badge(g, n, 29);
      g.restore();
      return;
    }
    if (v.phase === 'over') {
      letters(
        g,
        v.delivered === total ? 'Perfect shift!' : v.delivered >= total * 0.75 ? 'On track!' : 'Shift over',
        0,
        -45,
        33,
        GOLD,
      );
      letters(g, `${v.delivered} of ${total}`, 0, -4, 45, PAPER);
      letters(g, `Best streak  ${v.best}`, 0, 38, 25, '#a2e8d8');
      return;
    }
    letters(g, 'Delivered', -48, -52, 23, '#a2e8d8');
    letters(g, `${v.delivered}/${total}`, -48, -12, 46, PAPER);
    line(g, '#5d827e', 2, 41, -57, 41, 12);
    letters(g, 'Next', 90, -53, 22, '#a2e8d8');
    if (v.next === null) letters(g, '–', 90, -11, 30, PAPER);
    else {
      g.save();
      g.translate(90, -11);
      badge(g, v.next, 24);
      g.restore();
    }
    const a = v.last;
    if (a && v.time - a.at < 105) {
      const ok = a.destination === a.platform;
      letters(g, report(a), 0, 37, 24, ok ? '#96eca2' : '#ffad88');
    } else if (!a && v.trains[0]?.to === 0) {
      const f = v.trains[0];
      const exit = district(f.destination);
      letters(g, `${LETTERS[exit]} → ${LETTERS[exit + 1]} → ${f.destination + 1}`, 0, 37, 27, GOLD);
    } else {
      letters(g, v.streak > 1 ? 'Streak  ×' + v.streak : 'Goal  ' + Math.ceil(total * 0.75), 0, 37, 25, GOLD);
    }
  });
}
