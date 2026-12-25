// What is pointed out in the world, and when: the hoop, the others, whoever is after your line, and for somebody new,
// laundry to take. tags.ts finds the room.
import * as rules from '../rules.ts';
import * as land from '../land.ts';
import type { Drawn } from '../flying/drawn.ts';
import { SPAN, lean, type Body } from '../physics.ts';
import { tagging, type Room } from './tags.ts';
import type { PerspectiveCamera } from 'three';
import type { Context } from '../../../kit/game.ts';

type Place = { x: number; y: number; z: number };
/**
 * This frame: what is known, who is watched, whether from so far that they need pointing out, and your own plane as it
 * is on this side, if you have one up.
 */
export type Seen = {
  snap: rules.View;
  all: ReadonlyMap<number, Drawn>;
  watched: number;
  apart: boolean;
  me: Body | null;
};
/** Others are named from this near, and from this much further with a line this long. */
const NEAR = 280;
const SEEN = 620;
const RICH = 8;
/** And no more than this many at once, or one fewer on a phone. */ const MOST = 3;
/** Someone out of sight and this near your line, coming for it, is pointed out. */
const HUNT = 95;
const CLOSE = 45;
/** Nearer than this, something is plain to see, and about to be flown through. */
const HERE = 32;

/** How much someone is heading that way: 1 is straight at it, and -1 straight away. */
const heading = (d: Drawn, x: number, z: number) =>
  (-Math.sin(d.yaw) * x - Math.cos(d.yaw) * z) / (Math.hypot(x, z) || 1);
/** How near someone is to your line, if they are coming for it. */
function hunting(d: Drawn, hang: readonly number[]) {
  let best = HUNT * HUNT;
  let dx = 0;
  let dz = 0;
  for (let i = 3; i + 2 < hang.length; i += 3) {
    const x = hang[i] - d.x;
    const y = hang[i + 1] - d.y;
    const z = hang[i + 2] - d.z;
    const q = x * x + y * y + z * z;
    if (q < best) {
      best = q;
      dx = x;
      dz = z;
    }
  }
  const far = Math.sqrt(best);
  return far < HUNT && (far < CLOSE || heading(d, dx, dz) > 0.75) ? far : Infinity;
}
/** Whether the straight way there is through a mountain, or with less than so much room over one. */
const hidden = (d: Drawn, { x, y, z }: Place, room = 2) => {
  for (let k = 1; k < 12; k++) {
    const f = k / 12;
    if (land.surface(d.x + (x - d.x) * f, d.z + (z - d.z) * f) > d.y + (y - d.y) * f - room) return true;
  }
  return false;
};
const side = (p: rules.Plane) => (p.team === rules.SOLO ? '' : ` t${p.team}`);

/** `eye` is where `cam` is. */
export function signs(
  into: HTMLElement,
  ctx: Context<rules.Settings, rules.Input>,
  cam: PerspectiveCamera,
  eye: Place,
  who: (id: number) => string,
  learning: boolean,
) {
  const { myId, spectating } = ctx;
  const tags = tagging(into, cam);
  const shown = new Set<number>();
  /** When each of the others was last in sight. */ const sighted = new Map<number, number>();
  let hunted = 0;
  let huntTill = 0;
  let aimed = -1;
  let aimedTill = 0;
  const away = (s: Place) => Math.hypot(s.x - eye.x, s.y - eye.y, s.z - eye.z);
  const metres = (s: Place) => `${Math.round(away(s) / 10) * 10} m`;

  /**
   * The middle of the washing line that is quickest got to, for somebody new. It isn't left for one that is hardly
   * better.
   */
  function washing(d: Drawn, pegs: string, now: number): Place | undefined {
    const lines = land.strung();
    const was = aimed;
    const bare = (i: number) => !lines[i].pegs.slice(1, -1).some(p => rules.hung(pegs, p.id));
    const middle = (i: number) => {
      const { a, b } = lines[i];
      return { x: (a[0] + b[0]) / 2, y: a[1], z: (a[2] + b[2]) / 2 };
    };
    if (now >= aimedTill || aimed < 0 || bare(aimed)) {
      let least = Infinity;
      aimedTill = now + 700;
      for (let i = 0; i < lines.length; i++) {
        if (bare(i)) continue;
        const m = middle(i);
        const x = m.x - d.x;
        const z = m.z - d.z;
        const cost =
          Math.hypot(x, m.y - d.y, z) * (1.7 - heading(d, x, z)) * (i === was ? 0.6 : 1) * (hidden(d, m) ? 4 : 1);
        if (cost < least) {
          least = cost;
          aimed = i;
        }
      }
    }
    return aimed < 0 ? undefined : middle(aimed);
  }
  /** `brought` is whether you have delivered anything. */
  return function frame(
    room: Room,
    dt: number,
    now: number,
    { snap, all, watched, apart, me }: Seen,
    brought: boolean,
  ) {
    const { hoop } = snap;
    const flying = all.get(watched);
    const mine = spectating ? undefined : snap.players.find(p => p.id === myId);
    const full = !!mine?.kinds;
    tags.begin(room, dt);
    // Nothing is pointed out over the start, or while there is a crash to look at.
    const on = snap.phase === 'play' && snap.left < ctx.settings.minutes * 60 - 1 && (spectating || !!flying?.on);
    if (on && flying?.on) {
      const a = lean(flying);
      const up = Math.abs(Math.sin(a));
      tags.keep(flying.x, flying.y, flying.z, (SPAN / 2) * Math.abs(Math.cos(a)) + up, (SPAN / 2) * up + 1.8);
      // And its line, as far as it is near enough to be looked at. From the hoop it isn't, and would only leave no room
      // for the name.
      if (!apart) {
        for (let i = 6; i + 2 < flying.hang.length && i < 36; i += 6)
          tags.keep(flying.hang[i], flying.hang[i + 1] - 0.8, flying.hang[i + 2], 1.2, 1.2);
      }
    }
    // Somebody new is only shown where there is washing to take, until they have some to bring home.
    const seeking = on && learning && !!me && !brought && !full;
    if (on) {
      const at = land.spots()[hoop.at];
      const to = land.spots()[hoop.next];
      const soon = hoop.left < rules.WARN;
      // Whoever looks on from the hoop can see that it is one, and is told who comes through it instead.
      if (!apart) tags.keep(at.x, at.y, at.z, land.HOOP + 1, land.HOOP + 1);
      if (!seeking && !apart && away(at) > HERE)
        tags.put(
          'hoop',
          {
            cls: full || spectating ? 'sun' : '',
            words: spectating ? 'Hoop' : `${full ? 'Deliver' : 'Hoop'} ${metres(at)}`,
            ring: soon ? hoop.left / rules.WARN : 1,
            inside: soon ? String(Math.ceil(hoop.left)) : '',
            edge: true,
          },
          at.x,
          at.y + land.HOOP + 3,
          at.z,
        );
      if (soon && !seeking) {
        tags.put(
          'next',
          { cls: '', words: spectating ? 'Next hoop' : `Next hoop ${metres(to)}`, edge: true },
          to.x,
          to.y + land.HOOP + 3,
          to.z,
        );
        tags.keep(to.x, to.y, to.z, land.HOOP + 1, land.HOOP + 1);
      }
    }
    const to = seeking && flying ? washing(flying, snap.pegs, now) : undefined;
    if (to && away(to) > HERE)
      tags.put('washing', { cls: 'sun', words: `Laundry ${metres(to)}`, edge: true }, to.x, to.y + 2, to.z);
    // Whoever is after your line, where you can't see them.
    const hang = on && me && mine && full && !(mine.f & rules.SAFE) ? all.get(myId)?.hang : undefined;
    const others: { p: rules.Plane; d: Drawn; worth: number }[] = [];
    let how = Infinity;
    if (on) {
      for (const p of snap.players) {
        const d = all.get(p.id);
        if (!d?.on || (p.id === watched && !apart)) continue;
        const far = p.id === watched ? -Infinity : away(d);
        const rich = p.kinds.length >= RICH;
        // A name on a bare mountain is nobody's, unless what is behind it is worth going round for.
        if (rich || p.id === watched || !hidden(d, eye, -1)) sighted.set(p.id, now);
        // Whoever is near, and whoever has a lot. One already named keeps it a little longer.
        if (now - (sighted.get(p.id) ?? -Infinity) < 400 && far < (rich ? SEEN : NEAR) + (shown.has(p.id) ? 40 : 0))
          others.push({ p, d, worth: far - p.kinds.length * 14 - (shown.has(p.id) ? 40 : 0) });
        if (hang && rules.rivals(p, mine!)) {
          const f = hunting(d, hang);
          if (f < how) {
            how = f;
            hunted = p.id;
            huntTill = now + 500;
          }
        }
      }
    }
    const h = hang && now < huntTill ? snap.players.find(p => p.id === hunted) : undefined;
    const after = h && all.get(h.id);
    if (h && after?.on)
      tags.put(
        'hunter',
        {
          cls: `ink name hunter${how < CLOSE ? ' close' : ''}${side(h)}`,
          color: rules.colorOf(h),
          words: who(h.id),
          edge: true,
          away: true,
        },
        after.x,
        after.y,
        after.z,
      );
    others.sort((a, b) => a.worth - b.worth);
    const most = Math.min(room.w, room.ht) < 480 ? MOST - 1 : MOST;
    shown.clear();
    for (const { p, d } of others) {
      const n = p.kinds.length;
      if (
        shown.size < most &&
        tags.put(
          `p${p.id}`,
          {
            cls: `name${side(p)}`,
            color: rules.colorOf(p),
            words: who(p.id),
            count: n ? String(n) : '',
            rich: n >= RICH,
            gives: true,
          },
          d.x,
          d.y + 3.2,
          d.z,
        )
      )
        shown.add(p.id);
    }
    tags.end(key => key[0] !== 'p' || snap.players.some(p => `p${p.id}` === key));
  };
}
