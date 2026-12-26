// The night manager: guards in solo practice, and covers for a guard who leaves. It sees only what a guard would.
import {
  GRAB_STATUE,
  GRAB_THIEF,
  atPost,
  inLight,
  turn,
  type Input,
  type Own,
  type SeenThief,
  type Settings,
  type View,
} from './rules.ts';
import { RADIUS, type Museum, type Vec } from './map.ts';

/** Seconds into the night before it thinks of the cameras. */
const SETTLED = 15;
const HEADINGS = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];
const RETHINK = 0.2; // seconds between new paths to something that moves
const GIVE_UP = 12; // seconds it takes at most to get anywhere
const REMEMBER = 1; // seconds it keeps looking where a raccoon was
const TURNING = 0.12; // radians it turns its light in a tick
const ALMOST = 0.1; // how much closer than its reach it gets before it grabs

/** The direction keys to press to get closer to wherever these distances lead. */
export function steer(m: Museum, at: Vec, dist: readonly number[], to: Vec): { dx: number; dy: number } {
  const x = Math.floor(at.x);
  const y = Math.floor(at.y);
  const here = dist[y * m.W + x];
  let goal = to;
  if (here > 0) {
    const closer = HEADINGS.map(([a, b]) => ({ x: x + a, y: y + b })).find(
      c => !m.solid(c.x, c.y) && dist[c.y * m.W + c.x] < here,
    );
    if (closer) goal = { x: closer.x + 0.5, y: closer.y + 0.5 };
  }
  const dx = goal.x - at.x;
  const dy = goal.y - at.y;
  const key = (v: number) => (Math.abs(v) < 0.06 ? 0 : Math.sign(v));
  // Squeezing past a corner means lining up with the next square before moving into it.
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

type Sight = Pick<Own, 'seen' | 'statues' | 'alarm'>;
type Scene = { museum: Museum; settings: Settings; guard: View['guard']; own: Sight; time: number };

export class NightManager {
  /** Where it is walking, how far everywhere is from there, and since when. */
  private goal: Vec | null = null;
  private dist: readonly number[] = [];
  private since = 0;
  /** When it last looked for a path to something it is after. */
  private thought = 0;
  /** The gallery of the alarm it last heard. */
  private alarm = -1;
  /** Buttons only work when pressed anew, so it holds them every other try. */
  private tries = 0;
  /** Where and when it last saw a raccoon. */
  private last: (Vec & { at: number }) | null = null;
  /** Plinths it has seen empty. */
  private bare = new Set<number>();
  // Only for the journal: what it is about, and whom or what.
  private doing: Doing = 'patrol';
  private about = -1;
  private stunned = false;

  /** What it presses this tick. */
  decide(museum: Museum, settings: Settings, { guard }: View, own: Sight, time: number): Partial<Input> {
    const scene = { museum, settings, guard, own, time };
    const near = (p: Vec) => Math.hypot(p.x - guard.x, p.y - guard.y);
    const prey: SeenThief | undefined = own.seen.filter(t => !t.safe).sort((a, b) => near(a) - near(b))[0];
    const suspect = this.suspicious(scene, near);
    this.stunned = guard.stun > 0;
    if (this.stunned) {
      // Too embarrassed to trust its memory.
      this.bare.clear();
      this.last = null;
      return {};
    }
    if (prey) {
      this.busyWith('chase', prey.id);
      this.last = { x: prey.x, y: prey.y, at: time };
      this.follow(scene, this.last);
    } else if (suspect >= 0) {
      const grab = this.check(scene, suspect, near);
      if (grab) return grab;
    } else if (own.alarm >= 0 && own.alarm !== this.alarm) {
      this.go(scene, somewhereIn(museum, own.alarm));
      this.busyWith('alarm', own.alarm);
    } else if (this.doing === 'chase' || this.doing === 'check') {
      this.busyWith('search');
    }
    this.alarm = own.alarm;
    const after = prey || suspect >= 0;
    if (!this.goal || (!after && (near(this.goal) < 0.4 || time > this.since + GIVE_UP))) this.patrol(scene);
    return this.walk(scene, this.goal!, prey);
  }

  /** The nearest statue on a plinth it has seen empty, or -1. Whatever it sees, it remembers. */
  private suspicious({ museum, settings, guard, own }: Scene, near: (p: Vec) => number) {
    const full = new Map(own.statues);
    let suspect = -1;
    museum.plinths.forEach((p, i) => {
      if (!inLight(museum, guard, p, settings.beam)) return;
      if (!full.has(i)) this.bare.add(i);
      else if (this.bare.has(i) && (suspect < 0 || near(p) < near(museum.plinths[suspect]))) suspect = i;
    });
    return suspect;
  }

  /** Walks to whichever side of a statue is closest, and grabs it once it can. */
  private check(scene: Scene, plinth: number, near: (p: Vec) => number): Partial<Input> | null {
    const { museum, guard } = scene;
    const p = museum.plinths[plinth];
    this.busyWith('check', plinth);
    const side = museum.beside(p).sort((a, b) => near(a) - near(b))[0];
    if (side) this.follow(scene, side);
    if (near(p) >= GRAB_STATUE - ALMOST) return null;
    return { aim: Math.atan2(p.y - guard.y, p.x - guard.x), a: this.press() };
  }

  private patrol(scene: Scene) {
    const gallery = Math.floor(Math.random() * scene.museum.galleries.length);
    this.go(scene, somewhereIn(scene.museum, gallery));
    this.busyWith('patrol', gallery);
  }

  private walk({ museum, guard, own, time }: Scene, goal: Vec, prey: SeenThief | undefined): Partial<Input> {
    const { last } = this;
    const { dx, dy } = steer(museum, guard, this.dist, goal);
    const toward = (p: Vec) => Math.atan2(p.y - guard.y, p.x - guard.x);
    const sweep = Math.sin(time * 1.9) * 0.8;
    let want = (dx || dy ? Math.atan2(dy, dx) : guard.aim) + sweep;
    if (prey) want = toward(prey);
    else if (last && time < last.at + REMEMBER) want = toward(last);
    const aim = guard.aim + Math.max(-TURNING, Math.min(TURNING, turn(guard.aim, want)));
    const here = museum.galleryAt(guard);
    const inReach = !!prey && Math.hypot(prey.x - guard.x, prey.y - guard.y) < GRAB_THIEF - ALMOST;
    const ringing = !prey && here >= 0 && here === own.alarm && guard.lightsIn === 0;
    const c = !prey && time > SETTLED && guard.scans > 0 && !guard.camera && atPost(museum, guard);
    return { dx, dy, aim, c, a: inReach && this.press(), b: ringing && this.press() };
  }

  private press() {
    return ++this.tries % 2 === 0;
  }

  private busyWith(doing: Doing, about = -1) {
    this.doing = doing;
    this.about = about;
  }

  private go({ museum, time }: Scene, goal: Vec) {
    this.goal = goal;
    this.dist = museum.distances(goal);
    this.since = time;
  }

  private follow(scene: Scene, goal: Vec) {
    if (scene.time <= this.thought + RETHINK) return;
    this.go(scene, goal);
    this.thought = scene.time;
  }

  /**
   * What it is about, for the journal: whom it chases, the plinth it checks, or the gallery it heads for; where it is
   * going; whether it is stunned.
   */
  facts() {
    const { doing, about, goal, stunned } = this;
    return {
      doing,
      ...(about >= 0 && { about }),
      ...(goal && { goal: [Math.round(goal.x * 10) / 10, Math.round(goal.y * 10) / 10] }),
      ...(stunned && { stunned }),
    };
  }
}

/** The middle of a random square of a gallery that can be stood on. */
function somewhereIn(m: Museum, gallery: number): Vec {
  const [, x, y, w, h] = m.galleries[gallery];
  for (;;) {
    const c = { x: x + Math.floor(Math.random() * w), y: y + Math.floor(Math.random() * h) };
    if (!m.solid(c.x, c.y)) return { x: c.x + 0.5, y: c.y + 0.5 };
  }
}
