// The night manager: guards in solo practice, and covers for a guard who leaves. It sees only what a guard would.
import * as G from './rules.ts';
import { RADIUS, type Museum, type Vec } from './map.ts';

type Sight = Pick<G.Own, 'seen' | 'statues' | 'alarm'>;
/** The direction keys to press to get closer to wherever these distances lead. */
export function steer(m: Museum, at: Vec, dist: readonly number[], to: Vec): { dx: number; dy: number } {
  const x = Math.floor(at.x);
  const y = Math.floor(at.y);
  const here = dist[y * m.W + x];
  let goal = to;
  if (here > 0) {
    const options = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]
      .map(([a, b]) => ({ x: x + a, y: y + b }))
      .filter(c => !m.solid(c.x, c.y) && dist[c.y * m.W + c.x] < here);
    if (options[0]) goal = { x: options[0].x + 0.5, y: options[0].y + 0.5 };
  }
  // Squeezing past a corner means lining up with the next square before moving into it.
  const dx = goal.x - at.x;
  const dy = goal.y - at.y;
  const key = (v: number) => (Math.abs(v) < 0.06 ? 0 : Math.sign(v));
  if (here > 0) {
    if (Math.abs(dx) >= Math.abs(dy) && Math.abs(dy) > 0.5 - RADIUS) return { dx: 0, dy: key(dy) };
    if (Math.abs(dy) > Math.abs(dx) && Math.abs(dx) > 0.5 - RADIUS) return { dx: key(dx), dy: 0 };
  }
  return { dx: key(dx), dy: key(dy) };
}

/**
 * What the night manager is about: chase (a thief it can see), search (where it last saw one, or a statue it
 * suspected), check (a statue it saw an empty plinth for), alarm (a gallery whose alarm went), patrol (a gallery picked
 * at random).
 */
export type Doing = 'chase' | 'search' | 'check' | 'alarm' | 'patrol';

export function guardRobot() {
  let goal: Vec | null = null;
  let dist: readonly number[] = [];
  let chasing = 0;
  let alarm = -1;
  let since = 0;
  let tries = 0;
  let last: (Vec & { at: number }) | null = null;
  const bare = new Set<number>(); // plinths it has seen empty
  // Only for its journal: what it is about, and whom or what.
  let doing: Doing = 'patrol';
  let about = -1;
  let stunned = false;
  const decide = (m: Museum, s: G.Settings, v: G.View, own: Sight, time: number): Partial<G.Input> => {
    const g = v.guard;
    const near = (p: Vec) => Math.hypot(p.x - g.x, p.y - g.y);
    const go = (p: Vec) => {
      goal = p;
      dist = m.distances(p);
      since = time;
    };
    const prey = own.seen.filter(t => !t.safe).sort((a, b) => near(a) - near(b))[0];
    const full = new Map(own.statues);
    let suspect = -1;
    m.plinths.forEach((p, i) => {
      if (!G.inLight(m, g, p, s.beam)) return;
      if (!full.has(i)) bare.add(i);
      else if (bare.has(i) && (suspect < 0 || near(p) < near(m.plinths[suspect]))) suspect = i;
    });
    stunned = g.stun > 0;
    if (stunned) {
      bare.clear();
      last = null;
      return {};
    } // too embarrassed to trust its memory
    if (prey) {
      doing = 'chase';
      about = prey.id;
      last = { x: prey.x, y: prey.y, at: time };
      if (time > chasing + 0.2) {
        go(last);
        chasing = time;
      }
    } else if (suspect >= 0) {
      const p = m.plinths[suspect];
      doing = 'check';
      about = suspect;
      // Walk to whichever side of it is closest on foot.
      const side = [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]
        .map(([a, b]) => ({ x: p.x + a, y: p.y + b }))
        .filter(q => !m.solid(Math.floor(q.x), Math.floor(q.y)))
        .sort((a, b) => near(a) - near(b))[0];
      if (side && time > chasing + 0.2) {
        go(side);
        chasing = time;
      }
      if (near(p) < G.GRAB_STATUE - 0.1) return { aim: Math.atan2(p.y - g.y, p.x - g.x), a: ++tries % 2 === 0 };
    } else if (own.alarm >= 0 && own.alarm !== alarm) {
      const [, x, y, w, h] = m.galleries[own.alarm];
      go(openIn(m, x, y, w, h));
      doing = 'alarm';
      about = own.alarm;
    } else if (doing === 'chase' || doing === 'check') {
      doing = 'search';
      about = -1;
    }
    alarm = own.alarm;
    if (!goal || (!prey && suspect < 0 && (near(goal) < 0.4 || time > since + 12))) {
      const pick = Math.floor(Math.random() * m.galleries.length);
      const [, x, y, w, h] = m.galleries[pick];
      go(openIn(m, x, y, w, h));
      doing = 'patrol';
      about = pick;
    }
    const { dx, dy } = steer(m, g, dist, goal!);
    const sweep = Math.sin(time * 1.9) * 0.8;
    const heading = dx || dy ? Math.atan2(dy, dx) : g.aim;
    const want = prey
      ? Math.atan2(prey.y - g.y, prey.x - g.x)
      : last && time < last.at + 1
        ? Math.atan2(last.y - g.y, last.x - g.x)
        : heading + sweep;
    const aim = g.aim + Math.max(-0.12, Math.min(0.12, G.turn(g.aim, want)));
    const here = m.galleryAt(g);
    return {
      dx,
      dy,
      aim,
      c: !prey && time > 15 && g.scans > 0 && !g.camera && G.atPost(m, g),
      a: !!prey && near(prey) < G.GRAB_THIEF - 0.1 && ++tries % 2 === 0,
      b: !prey && here >= 0 && here === own.alarm && g.lightsIn === 0 && ++tries % 2 === 0,
    };
  };
  /**
   * What it is about, for the journal: whom it chases, the plinth it checks, or the gallery it heads for; where it is
   * going; whether it is stunned.
   */
  const facts = () => ({
    doing,
    ...(about >= 0 && { about }),
    ...(goal && { goal: [Math.round(goal.x * 10) / 10, Math.round(goal.y * 10) / 10] }),
    ...(stunned && { stunned }),
  });
  return Object.assign(decide, { facts });
}
function openIn(m: Museum, x: number, y: number, w: number, h: number): Vec {
  for (;;) {
    const c = { x: x + Math.floor(Math.random() * w), y: y + Math.floor(Math.random() * h) };
    if (!m.solid(c.x, c.y)) return { x: c.x + 0.5, y: c.y + 0.5 };
  }
}
