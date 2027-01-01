// What is pointed out in the world, and when: the hoop, the others, whoever is after your line, and for somebody new,
// laundry to take. tags.ts finds the room.
import * as rules from '../rules.ts';
import { gate, GATES } from '../rally.ts';
import * as land from '../land.ts';
import type { Drawn } from '../flying/drawn.ts';
import { SPAN, lean, type Body } from '../physics.ts';
import { Tags, type Room } from './tags.ts';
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
/** And no more than this many at once, or one fewer on a phone. */
const MOST = 3;
/** Whoever is named already keeps it until they are this much further off. */
const KEPT = 40;
/** And whoever was in sight does for this long after, in milliseconds. */
const LINGER = 400;
/** Someone out of sight and this near your line, coming for it, is pointed out, for this long at least. */
const HUNT = 95;
const CLOSE = 45;
const HUNTED = 500;
/** Nearer than this, something is plain to see, and about to be flown through. */
const HERE = 32;
/** How long somebody new is sent to one washing line before another is looked for. */
const AIMED = 700;

/** How much someone is heading that way: 1 is straight at it, and -1 straight away. */
const heading = (plane: Drawn, x: number, z: number) =>
  (-Math.sin(plane.yaw) * x - Math.cos(plane.yaw) * z) / (Math.hypot(x, z) || 1);
/** How near someone is to your line, if they are coming for it. */
function hunting(plane: Drawn, hang: readonly number[]) {
  let least = HUNT * HUNT;
  let dx = 0;
  let dz = 0;
  for (let i = 3; i + 2 < hang.length; i += 3) {
    const x = hang[i] - plane.x;
    const y = hang[i + 1] - plane.y;
    const z = hang[i + 2] - plane.z;
    const far = x * x + y * y + z * z;
    if (far < least) {
      least = far;
      dx = x;
      dz = z;
    }
  }
  const far = Math.sqrt(least);
  return far < HUNT && (far < CLOSE || heading(plane, dx, dz) > 0.75) ? far : Infinity;
}
/** Whether the straight way there is through a mountain, or with less than so much room over one. */
const hidden = (from: Place, { x, y, z }: Place, room = 2) => {
  for (let i = 1; i < 12; i++) {
    const f = i / 12;
    if (land.surface(from.x + (x - from.x) * f, from.z + (z - from.z) * f) > from.y + (y - from.y) * f - room)
      return true;
  }
  return false;
};
const side = (p: rules.Plane) => (p.team === rules.SOLO ? '' : ` t${p.team}`);

export class Signs {
  private tags: Tags;
  private ctx: Context<rules.Settings, rules.Input>;
  /** Where the camera is. */
  private eye: Place;
  private who: (id: number) => string;
  /** They are new, and shown what to do. */
  private learning: boolean;
  /** Who is named. */
  private named = new Set<number>();
  /** When each of the others was last in sight. */
  private sighted = new Map<number, number>();
  /** Who was last after your line, how near to it, and until when they are pointed out. */
  private hunter = { id: 0, far: Infinity, till: 0 };
  /** Which washing line somebody new is sent to, and until when. */
  private aimed = { line: -1, till: 0 };
  constructor(
    into: HTMLElement,
    ctx: Context<rules.Settings, rules.Input>,
    { cam, eye, who }: { cam: PerspectiveCamera; eye: Place; who: (id: number) => string },
    learning: boolean,
  ) {
    this.tags = new Tags(into, cam);
    this.ctx = ctx;
    this.eye = eye;
    this.who = who;
    this.learning = learning;
  }
  private away({ x, y, z }: Place) {
    const { eye } = this;
    return Math.hypot(x - eye.x, y - eye.y, z - eye.z);
  }
  private metres(at: Place) {
    return `${Math.round(this.away(at) / 10) * 10} m`;
  }

  /** `brought` is whether you have delivered anything. */
  frame(room: Room, dt: number, now: number, seen: Seen, brought: boolean) {
    const { tags, ctx } = this;
    const { snap, all, watched, me } = seen;
    const flying = all.get(watched);
    tags.begin(room, dt);
    // Nothing is pointed out over the start, or while there is a crash to look at.
    const started = snap.phase === 'play' && snap.left < ctx.settings.minutes * 60 - 1;
    if (started && (ctx.spectating || flying?.on)) {
      const mine = ctx.spectating ? undefined : snap.players.find(p => p.id === ctx.myId);
      const full = !!mine?.kinds;
      if (flying?.on) this.keepPlane(flying, seen.apart);
      // Somebody new is only shown where there is washing to take, until they have some to bring home.
      const seeking = !snap.rally && this.learning && !!me && !brought && !full;
      if (snap.rally) this.course(snap.players.find(p => p.id === watched)?.score ?? 0);
      else this.hoops(seen, full, seeking);
      if (seeking && flying) this.washing(flying, snap.pegs, now);
      const others = this.inSight(seen, now);
      if (me && mine && full && !(mine.f & rules.SAFE)) this.hunted(mine, seen, now);
      this.name(others, Math.min(room.w, room.ht) < 480 ? MOST - 1 : MOST);
    } else {
      this.named.clear();
    }
    tags.end(key => key[0] !== 'p' || snap.players.some(p => `p${p.id}` === key));
  }
  /** Keeps clear of a plane, and of its line as far as it is near enough to be looked at. */
  private keepPlane(plane: Drawn, apart: boolean) {
    const { tags } = this;
    const { x, y, z, hang } = plane;
    const tilt = lean(plane);
    const up = Math.abs(Math.sin(tilt));
    tags.keep(x, y, z, (SPAN / 2) * Math.abs(Math.cos(tilt)) + up, (SPAN / 2) * up + 1.8);
    // From the hoop it isn't, and would only leave no room for the name.
    if (apart) return;
    for (let i = 6; i + 2 < hang.length && i < 36; i += 6) tags.keep(hang[i], hang[i + 1] - 0.8, hang[i + 2], 1.2, 1.2);
  }
  /** Only the next gate counts. Leave the pale one unlabelled so there is just one arrow to follow. */
  private course(score: number) {
    const at = gate(score);
    const { x, y, z } = at;
    this.tags.keep(x, y, z, land.HOOP + 1, land.HOOP + 1);
    if (this.away(at) <= HERE) return;
    const words = `Gate ${(score % GATES.length) + 1} · ${this.metres(at)}`;
    this.tags.put('hoop', { cls: 'sun', words, edge: true }, x, y + land.HOOP + 3, z);
  }
  /** The hoop, and where it goes next once that is known. */
  private hoops({ snap: { hoop }, apart }: Seen, full: boolean, seeking: boolean) {
    const { tags } = this;
    const { spectating } = this.ctx;
    const at = land.spots()[hoop.at];
    const next = land.spots()[hoop.next];
    const leaving = hoop.left < rules.WARN;
    // Whoever looks on from the hoop can see that it is one, and is told who comes through it instead.
    if (!apart) tags.keep(at.x, at.y, at.z, land.HOOP + 1, land.HOOP + 1);
    if (seeking) return;
    if (!apart && this.away(at) > HERE) {
      const look = {
        cls: full || spectating ? 'sun' : '',
        words: spectating ? 'Hoop' : `${full ? 'Deliver' : 'Hoop'} ${this.metres(at)}`,
        ring: leaving ? hoop.left / rules.WARN : 1,
        inside: leaving ? String(Math.ceil(hoop.left)) : '',
        edge: true,
      };
      tags.put('hoop', look, at.x, at.y + land.HOOP + 3, at.z);
    }
    if (!leaving) return;
    const words = spectating ? 'Next hoop' : `Next hoop ${this.metres(next)}`;
    tags.put('next', { cls: '', words, edge: true }, next.x, next.y + land.HOOP + 3, next.z);
    tags.keep(next.x, next.y, next.z, land.HOOP + 1, land.HOOP + 1);
  }
  /**
   * The middle of the washing line that is quickest got to, for somebody new. It isn't left for one that is hardly
   * better.
   */
  private washing(plane: Drawn, pegs: string, now: number) {
    const { aimed } = this;
    const lines = land.strung();
    const bare = (i: number) => !lines[i].pegs.slice(1, -1).some(p => rules.hung(pegs, p.id));
    const middle = (i: number) => {
      const { a, b } = lines[i];
      return { x: (a[0] + b[0]) / 2, y: a[1], z: (a[2] + b[2]) / 2 };
    };
    if (now >= aimed.till || aimed.line < 0 || bare(aimed.line)) {
      const was = aimed.line;
      let least = Infinity;
      aimed.till = now + AIMED;
      for (let i = 0; i < lines.length; i++) {
        if (bare(i)) continue;
        const to = middle(i);
        const x = to.x - plane.x;
        const z = to.z - plane.z;
        const round = 1.7 - heading(plane, x, z);
        const cost = Math.hypot(x, to.y - plane.y, z) * round * (i === was ? 0.6 : 1) * (hidden(plane, to) ? 4 : 1);
        if (cost < least) {
          least = cost;
          aimed.line = i;
        }
      }
    }
    if (aimed.line < 0) return;
    const to = middle(aimed.line);
    if (this.away(to) <= HERE) return;
    this.tags.put('washing', { cls: 'sun', words: `Laundry ${this.metres(to)}`, edge: true }, to.x, to.y + 2, to.z);
  }
  /** Whoever is after your line, where you can't see them. */
  private hunted(mine: rules.Plane, { snap, all, watched, apart }: Seen, now: number) {
    const { hunter } = this;
    const hang = all.get(mine.id)?.hang;
    if (!hang) return;
    hunter.far = Infinity;
    for (const p of snap.players) {
      const plane = all.get(p.id);
      if (!plane?.on || (p.id === watched && !apart) || !rules.rivals(p, mine)) continue;
      const far = hunting(plane, hang);
      if (far >= hunter.far) continue;
      hunter.far = far;
      hunter.id = p.id;
      hunter.till = now + HUNTED;
    }
    if (now >= hunter.till) return;
    const p = snap.players.find(p => p.id === hunter.id);
    const plane = p && all.get(p.id);
    if (!p || !plane?.on) return;
    const look = {
      cls: `ink name hunter${hunter.far < CLOSE ? ' close' : ''}${side(p)}`,
      color: rules.colorOf(p),
      words: this.who(p.id),
      edge: true,
      away: true,
    };
    this.tags.put('hunter', look, plane.x, plane.y, plane.z);
  }
  /** Whoever is near, and whoever has a lot, those most worth naming first. */
  private inSight({ snap, all, watched, apart }: Seen, now: number) {
    const { named, sighted } = this;
    const others: { p: rules.Plane; plane: Drawn; worth: number }[] = [];
    for (const p of snap.players) {
      const plane = all.get(p.id);
      const theirs = p.id === watched;
      if (!plane?.on || (theirs && !apart)) continue;
      const far = theirs ? -Infinity : this.away(plane);
      const rich = p.kinds.length >= RICH;
      // A name on a bare mountain is nobody's, unless what is behind it is worth going round for.
      if (rich || theirs || !hidden(plane, this.eye, -1)) sighted.set(p.id, now);
      // One already named keeps it a little longer.
      const kept = named.has(p.id) ? KEPT : 0;
      if (now - (sighted.get(p.id) ?? -Infinity) < LINGER && far < (rich ? SEEN : NEAR) + kept)
        others.push({ p, plane, worth: far - p.kinds.length * 14 - kept });
    }
    return others.sort((a, b) => a.worth - b.worth);
  }
  /** As many of them as there is room for. */
  private name(others: ReturnType<Signs['inSight']>, most: number) {
    const { named } = this;
    named.clear();
    for (const { p, plane } of others) {
      if (named.size >= most) return;
      const n = p.kinds.length;
      const look = {
        cls: `name${side(p)}`,
        color: rules.colorOf(p),
        words: this.who(p.id),
        count: n ? String(n) : '',
        rich: n >= RICH,
        gives: true,
      };
      if (this.tags.put(`p${p.id}`, look, plane.x, plane.y + 3.2, plane.z)) named.add(p.id);
    }
  }
}
