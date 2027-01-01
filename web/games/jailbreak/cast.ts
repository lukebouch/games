// Everyone in the prison and the town, as they are drawn: walking, swinging, falling, with their names and health.
import { HURT, ring } from './blocks.ts';
import { figure, tint, type Figure } from './figures.ts';
import { ITEMS } from './items.ts';
import { fillBar, type Labels } from './labels.ts';
import { NPCS, roomAt, type Spot } from './level.ts';
import { KEEPER_OUTFITS, WARDEN_SIZE, copLook, guardLook, inmateLook, wardenLook } from './outfits.ts';
import { SPEED, SWING } from './physics.ts';
import { baton, heldItem, helmet, keys } from './props.ts';
import { HEALTH, WARDEN, type Cop, type Guard, type Inmate } from './rules.ts';
import type { World } from './scene.ts';
import { COLORS } from '../../shared/protocol.ts';
import { angle, clamp } from '../../kit/math.ts';
import { el } from '../../kit/ui/dom.ts';

type Facing = Spot & { face: number };
/**
 * `key` is what their figure was made for, and it is made anew when that changes. `hurt` and `slam` are the seconds
 * left of being shown hit and of a guard's swing, and `fall` is how far over they are, 0 to 1.
 */
type Actor = Facing & {
  fig: Figure;
  key: string;
  hurt: number;
  slam: number;
  fall: number;
  tag: HTMLElement;
  /** Their health, in the tag. */
  fill: HTMLElement;
  /** Drawn this frame. Anyone who wasn't has left. */
  seen: boolean;
};
type Table = Map<number, Actor>;
/** What it asks, and tells, of the rest of the game. */
type Told = {
  nameOf: (id: number) => string;
  /** The Warden's helmet has just come off. */
  helmetOff: (at: Spot) => void;
};

/** Seconds someone who was hit is shown in red, and that a guard's swing takes to come down. */
const SHOW_HIT = 0.12;
const SLAM = 0.25;
/** An arm over the head, ready to strike. */
const RAISED = -2.9;
const ORIGIN: Facing = { x: 0, y: 0, face: 0 };
const ease = (t: number) => 1 - (1 - t) * (1 - t);

export class Cast {
  private inmates: Table = new Map();
  private guards: Table = new Map();
  private cops: Table = new Map();
  /** The shopkeepers stand still, so they are made once. */
  private keepers: { at: Spot; tag: HTMLElement }[];
  private world: World;
  private labels: Labels;
  private told: Told;

  constructor(world: World, labels: Labels, told: Told) {
    this.world = world;
    this.labels = labels;
    this.told = told;
    this.keepers = NPCS.map(at => {
      const { root } = figure(KEEPER_OUTFITS[at.id]);
      root.position.set(at.x, 0, at.y);
      root.rotation.y = at.y > 30 ? Math.PI : 0;
      world.scene.add(root);
      return { at, tag: labels.add(el('div', 'ld-tag npc', at.name)) };
    });
  }

  inmate(id: number) {
    return this.inmates.get(id);
  }
  /** The middle of all the inmates, or null if there are none. */
  middle(): Spot | null {
    const all = [...this.inmates.values()];
    if (!all.length) return null;
    return { x: all.reduce((s, a) => s + a.x, 0) / all.length, y: all.reduce((s, a) => s + a.y, 0) / all.length };
  }
  hit(who: 'inmate' | 'guard', id: number) {
    const a = (who === 'inmate' ? this.inmates : this.guards).get(id);
    if (a) a.hurt = SHOW_HIT;
  }
  /** A guard's swing comes down. */
  slam(id: number) {
    const a = this.guards.get(id);
    if (a) a.slam = SLAM;
  }

  // ---- every frame, between `begin` and `end` ----
  begin() {
    for (const table of [this.inmates, this.guards, this.cops]) {
      for (const a of table.values()) a.seen = false;
    }
  }
  /** Drawn `off` from where they are, with their name and health over them if `named`. */
  inmateAt(s: Inmate, off: Spot, named: boolean, dt: number) {
    const key = `${s.armor}:${s.held}`;
    let a = this.inmates.get(s.id);
    if (a?.key !== key) a = this.dress(this.inmates, s.id, key, inmateFigure(s), ORIGIN);
    const x = s.x + off.x;
    const y = s.y + off.y;
    const speed = Math.hypot(x - a.x, y - a.y) / Math.max(dt, 1e-3);
    a.x = x;
    a.y = y;
    a.seen = true;
    a.fig.root.position.set(x, s.z, y);
    turn(a, s.face, dt * 18);
    stride(a.fig, clamp(speed / SPEED, 0, 1), dt);
    if (s.swing > 0) a.fig.arms[1].rotation.x = swing(1 - s.swing / SWING, s.held >= 0);
    fall(a, s.dead, dt);
    fade(a, dt);
    if (this.labels.place(a.tag, a, 2.25 + s.z, named)) fillBar(a.fill, s.hp / HEALTH);
  }
  guardAt(g: Guard, dt: number) {
    const bare = g.hp <= g.max * WARDEN.bare;
    const key = guardKey(g.warden, bare);
    let a = this.guards.get(g.id);
    const helmed = a?.key === 'warden';
    if (a?.key !== key) a = this.dress(this.guards, g.id, key, guardFigure(g, bare), g);
    if (helmed && key === 'bare warden') this.dropHelmet(a);
    follow(a, g, dt);
    a.slam -= dt;
    stride(a.fig, g.moving ? 1 : 0, dt);
    if (g.wind > 0) a.fig.arms[1].rotation.x = RAISED * ease(g.wind);
    else if (a.slam > 0) a.fig.arms[1].rotation.x = swing(1 - a.slam / SLAM, true);
    const down = g.state === 'down';
    fall(a, down, dt);
    fade(a, dt);
    if (this.labels.place(a.tag, a, g.warden ? 3.1 : 2.2, !down && g.hp < g.max)) fillBar(a.fill, g.hp / g.max);
  }
  copAt(c: Cop, dt: number) {
    const chasing = c.state === 'chase';
    const a = this.cops.get(c.id) ?? this.dress(this.cops, c.id, 'cop', copFigure(c), c);
    follow(a, c, dt);
    stride(a.fig, c.moving ? (chasing ? 1 : 0.6) : 0, dt);
    this.labels.place(a.tag, a, 2.2, chasing);
  }
  /** Takes away whoever has left. `here` is where you are, if you are playing. */
  end(here: Spot | undefined) {
    for (const table of [this.inmates, this.guards, this.cops]) {
      for (const [id, a] of table) {
        if (a.seen) continue;
        this.world.scene.remove(a.fig.root);
        a.tag.remove();
        table.delete(id);
      }
    }
    // Shopkeepers' names show only in the room you are in, never through a wall.
    for (const { at, tag } of this.keepers) this.labels.place(tag, at, 2.3, !here || roomAt(here) === roomAt(at));
  }

  /** Puts a new figure on someone, where they stand, or at `start` if they are new. */
  private dress(table: Table, id: number, key: string, fig: Figure, start: Facing): Actor {
    let a = table.get(id);
    if (a) {
      this.world.scene.remove(a.fig.root);
      fig.root.position.copy(a.fig.root.position);
      fig.root.rotation.y = a.fig.root.rotation.y;
      a.fig = fig;
      a.key = key;
      this.world.scene.add(fig.root);
      return a;
    }
    this.world.scene.add(fig.root);
    const fill = el('div');
    const bar = el('div', 'ld-bar', fill);
    const tag =
      table === this.inmates
        ? el('div', 'ld-tag', el('span', '', this.told.nameOf(id)), bar)
        : el('div', 'ld-tag guard', bar);
    // A police tag is only ever shown during a chase.
    if (table === this.cops) {
      tag.dataset.note = '!';
      bar.hidden = true;
    }
    this.labels.add(tag);
    const { x, y, face } = start;
    a = { fig, key, x, y, face, hurt: 0, slam: 0, fall: 0, tag, fill, seen: true };
    table.set(id, a);
    return a;
  }
  /** Leaves his helmet lying beside him. */
  private dropHelmet(warden: Spot) {
    const h = helmet();
    h.position.set(warden.x + 1.2, 0, warden.y + 0.6);
    h.rotation.set(0.4, 1, 0.3);
    h.scale.setScalar(WARDEN_SIZE);
    this.world.scene.add(h);
    this.told.helmetOff(warden);
  }
}

function inmateFigure(s: Inmate) {
  const f = figure(inmateLook(Math.abs(s.id), s.armor));
  if (s.held >= 0) heldItem(f.held, ITEMS[s.held].id);
  f.root.add(ring(COLORS[s.color]));
  return f;
}
function guardKey(warden: boolean, bare: boolean) {
  if (!warden) return 'guard';
  return bare ? 'bare warden' : 'warden';
}
function guardFigure(g: Guard, bare: boolean) {
  if (g.warden) {
    const f = figure(wardenLook(bare), WARDEN_SIZE);
    keys(f.held);
    return f;
  }
  const f = figure(guardLook(g.id));
  baton(f.held);
  return f;
}
function copFigure(c: Cop) {
  const f = figure(copLook(c.id));
  baton(f.held);
  return f;
}

// ---- moving: none of this makes anything new, as it runs for everyone every frame ----
/** Guards and police aren't run ahead, so they slide to where they were last seen. */
function follow(a: Actor, to: Facing, dt: number) {
  const k = Math.min(1, dt * 14);
  a.x += (to.x - a.x) * k;
  a.y += (to.y - a.y) * k;
  a.seen = true;
  a.fig.root.position.set(a.x, 0, a.y);
  turn(a, to.face, dt * 12);
}
function turn(a: Actor, face: number, most: number) {
  a.face += clamp(angle(face - a.face), -most, most);
  a.fig.root.rotation.y = a.face;
}
/** Legs and arms, swinging as far as `moving`, 0 to 1. */
function stride(f: Figure, moving: number, dt: number) {
  f.walk += dt * 11 * moving;
  const s = Math.sin(f.walk) * 0.75 * moving;
  f.legs[0].rotation.x = s;
  f.legs[1].rotation.x = -s;
  f.arms[0].rotation.x = -s * 0.8;
  f.arms[1].rotation.x = s * 0.8;
}
/** The right arm, `t` of the way through a swing: down from over the head with a tool, or out and back in a punch. */
const swing = (t: number, tool: boolean) => (tool ? RAISED + 2.7 * ease(t) : -1.6 * Math.sin(Math.PI * t));
function fall(a: Actor, down: boolean, dt: number) {
  a.fall = down ? Math.min(1, a.fall + dt * 3) : Math.max(0, a.fall - dt * 4);
  a.fig.body.rotation.x = (-Math.PI / 2) * ease(a.fall);
  a.fig.body.position.y = 0.25 * a.fall;
}
/** Out of the red of being hit. */
function fade(a: Actor, dt: number) {
  const was = a.hurt > 0;
  a.hurt -= dt;
  if (was !== a.hurt > 0) tint(a.fig, a.hurt > 0 ? HURT : null);
}
