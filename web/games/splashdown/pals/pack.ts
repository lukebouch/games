// The small animals of one match as the server keeps them: who is with whom, what each is about, and what browsers are
// told of that.
import { ticks } from '../../../engine/numbers.ts';
import type { World } from '../../../engine/world.ts';
import type { Kind as Find } from '../gear.ts';
import type { Host } from '../parts.ts';
import { strew } from '../toys/toy.ts';
import { landOf, type Land } from '../wildlife/land.ts';
import { KINDS } from './kinds.ts';
import { newPal, put, type Pal } from './pal.ts';
import type { Dealt } from './place.ts';
import { postsAt, seatIn } from './scenes.ts';
import { AWAY, GLAD, WAIT, tenth, type Act, type Told } from './told.ts';

export type One = {
  n: number;
  dealt: Dealt;
  pal: Pal;
  /** Where it waits in its scene. */
  home: { x: number; y: number; z: number; yaw: number };
  /** Whom it is with, or 0. */
  by: number;
  act: Act;
  /** The tick it was last soaked at, or 0. */
  wet: number;
  /** What it shows, and the tick it began to (told.ts signs). */
  sign: readonly [what: number, at: number];
  /** Somebody has been kind to it, this match. */
  met: boolean;
  /** The ticks that what it is about ends at, that it may next do what it is good at, and that it went out of sight. */
  till: number;
  next: number;
  gone: number;
  /** For how many ticks a dog has smelt each person, by id, and which chests it has pointed at, or places rooted in. */
  sniffed: Map<number, number>;
  known: Set<number>;
  /** What a parrot last heard, and when. */
  heard: readonly [what: number, at: number];
  /** What a raccoon has in its mouth, and whether it is off to get something. */
  brings: Find | null;
  owes: boolean;
};
const newOne = (dealt: Dealt, n: number): One => {
  const home = seatIn(dealt.kind, dealt.x, dealt.y, dealt.z, dealt.yaw);
  const pal = newPal(KINDS[dealt.kind], n);
  put(pal, home.x, home.y, home.z, home.yaw);
  pal.act = [WAIT, 0];
  return {
    n,
    dealt,
    pal,
    home,
    by: 0,
    act: [WAIT, 0],
    wet: 0,
    sign: [0, 0],
    met: false,
    till: 0,
    next: 0,
    gone: 0,
    sniffed: new Map(),
    known: new Set(),
    heard: [0, 0],
    brings: null,
    owes: false,
  };
};

/** Seconds it is glad for, once it has been patted. */
const PATTED = 1.3;

export class Pack {
  readonly host: Host;
  readonly land: Land;
  readonly all: readonly One[];
  /** What everyone is told, and whether that is out of date. */
  private told: Told['pals'];
  private changed = false;
  private readonly who: number[];

  constructor(host: Host, dealt: readonly Dealt[]) {
    this.host = host;
    this.land = landOf(host.world);
    this.all = dealt.map(newOne);
    standsAbout(host.world, dealt);
    this.who = dealt.flatMap(d => [d.look, tenth(d.x), tenth(d.y), tenth(d.z), Math.round(d.yaw * 100)]);
    this.told = this.says();
  }

  // ---- What browsers are told
  private says(): Told['pals'] {
    const { all, who } = this;
    return {
      who,
      with: all.map(o => o.by),
      acts: all.map(o => o.act),
      signs: all.flatMap(o => o.sign),
      wets: all.map(o => o.wet),
      met: all.map(o => (o.met ? 1 : 0)),
    };
  }
  /** The same again until something changes. */
  get view(): Told['pals'] {
    return this.told;
  }
  settle() {
    if (!this.changed) return;
    this.changed = false;
    this.told = this.says();
  }

  // ---- What one is about
  act(o: One, what: number, ...more: number[]) {
    o.act = [what, this.host.ticks, ...more];
    this.changed = true;
  }
  sign(o: One, what: number) {
    o.sign = [what, this.host.ticks];
    this.changed = true;
  }
  soaks(o: One) {
    o.wet = this.host.ticks;
    this.changed = true;
  }
  /** Ticks since it was last soaked. */
  dryFor(o: One): number {
    return this.host.ticks - o.wet;
  }
  /** It is nowhere to be seen from now on. */
  vanishes(o: One) {
    this.act(o, AWAY);
    o.gone = this.host.ticks;
  }
  /** It is glad for a moment of a pat, or of having brought something. */
  gladdens(o: One) {
    this.act(o, GLAD);
    o.till = this.after(PATTED);
  }
  /** It is nobody's any more. */
  parts(o: One) {
    o.by = 0;
    o.sign = [0, 0];
    o.brings = null;
    o.owes = false;
  }
  /** Whichever goes along with somebody. */
  of(id: number): One | undefined {
    return this.all.find(o => o.by === id);
  }

  // ---- When
  after(seconds: number): number {
    return this.host.ticks + ticks(seconds);
  }
  /** Somewhere between two numbers of seconds from now. */
  within([least, most]: readonly [number, number]): number {
    return this.after(least + this.host.rnd() * (most - least));
  }
}
/** Puts what is solid of each scene on the island, for people and robots to go round. */
function standsAbout(w: World, dealt: readonly Dealt[]) {
  const posts = dealt.flatMap(d => postsAt(d.kind, d.x, d.y, d.z, d.yaw));
  strew(w, posts, 'pals');
  // Robots go round whatever they are told of before the match starts, like everything else that stands about.
  if (w.posts) (w.posts as typeof posts).push(...posts);
}
