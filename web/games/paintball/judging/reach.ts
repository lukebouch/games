// Whether everywhere can be got to from the spawns, and got out of again.
import { check, flood, nodeAt, type Nav } from '../../../engine/nav.ts';
import type { World } from '../../../engine/world.ts';
import { around, capital, where, type Say } from './report.ts';

type Found = ReturnType<typeof check>;

/** Places to stand out of reach in bits too small to be listed with the rest, and the first of them. */
function judgeSpecks(w: World, nav: Nav, found: Found, say: Say) {
  const count = found.nodes - found.reached - found.unreachable.reduce((sum, p) => sum + p.n, 0);
  if (count <= 0) return;
  const reached = flood(
    nav,
    w.spawns.map(s => nodeAt(nav, s.x, s.y, s.z, 0.75)),
  );
  const first = nav.x.findIndex((_, i) => !nav.off[i] && !reached[i]);
  const at = first < 0 ? undefined : { x: nav.x[first], y: nav.y[first], z: nav.z[first] };
  const text = `${count} places to stand, in bits too small to show, can't be got to from the spawns`;
  say('reach', `${text}${at ? `, the first at ${where(at)}` : ''}.`, at);
}
/** Gives what it found, for the checks that go by where feet can get to. */
export function judgeReach(w: World, nav: Nav, say: Say): Found {
  const found = check(w, { nav });
  for (const text of found.spawns) {
    const n = +(/^spawn (\d+)/.exec(text)?.[1] ?? -1);
    say('spawns', `${capital(text)}.`, w.spawns[n]);
  }
  // Without spawns everywhere is out of reach, which says nothing new.
  if (!w.spawns.length) return found;
  for (const p of found.unreachable)
    say(
      'reach',
      `${p.n} places to stand ${around(w, p)} can't be got to from the spawns. ` +
        'Join them on with a ladder, ramp or stairs, or close them off.',
      p,
    );
  judgeSpecks(w, nav, found, say);
  for (const p of found.traps)
    say(
      'trap',
      `Somewhere ${around(w, p)} can be jumped or dropped into but never left to get back to a spawn. Give it a way out.`,
      p,
    );
  for (const i of found.ladders) {
    const { x0, x1, y0, z0, z1 } = w.ladders[i];
    const at = { x: (x0 + x1) / 2, y: y0, z: (z0 + z1) / 2 };
    say('ladder', `The ladder at ${where(at)} leads nowhere or can't be climbed.`, at);
  }
  return found;
}
export function judgeStoreys({ areas }: Found, say: Say) {
  for (const [level, words] of [
    ['under', 'underground'],
    ['up', 'high up'],
  ]) {
    const n = areas.filter(a => a.level === level).length;
    if (n < 6)
      say('storeys', `Only ${n} of its 8 m squares have somewhere to stand ${words}, and it needs at least 6.`);
  }
}
