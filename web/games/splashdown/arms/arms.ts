// The server's side of what is thrown or set down, and of whoever is a bush: where each thing is, what it does to
// people, paint and sight, and when robots reach for one.
import { GADGET, FIRE, USE, itemOf } from '../fight/messages.ts';
import { JUMP, mm, IDLE, type Control } from '../../../engine/control.ts';
import { USE_TICKS } from '../fight/numbers.ts';
import { ticks } from '../../../engine/numbers.ts';
import { toss, type Nade } from '../fight/thrown.ts';
import { eyeOf } from '../../../engine/body.ts';
import { sees } from '../../../engine/world.ts';
import { isRobot } from '../../../kit/robots.ts';
import type { Player } from '../fight/players.ts';
import { jumper, type Host, type Part } from '../parts.ts';
import type { Thing } from '../gear.ts';
import { thingIn } from '../slots.ts';
import { DROPS } from './guns.ts';
import { manyOf, pocket } from './pocket.ts';
import {
  BUSH,
  HITS,
  LASTS,
  OUT,
  PAD,
  SPRINKLER,
  TENT,
  THINGS,
  ageOf,
  clouds,
  cloth,
  flies,
  isThrown,
  rests,
  spotFor,
  stops,
  thrown,
  type Prop,
  type Tossed,
} from './rules.ts';

export type Told = {
  /** Everything of anyone's that is out, PROP numbers each (rules.ts). */
  props: number[];
  /** Everything thrown that is still going, TOSSED numbers each. */
  tossed: number[];
  /** Whoever wears a bush, two numbers each: their id, and 1 while they are being one or 0. */
  bushes: number[];
};
/** How near a pad has to be for their browser to be told of it, in metres. */
const ABOUT = 16;
/** Ticks between a robot's uses, and how long paint that came close is on its mind. */
const AGAIN = ticks(12);
const SCARED = ticks(1.5);

export const arms = (h: Host): Part => {
  let props: Prop[] = [];
  let going: { t: Tossed; n: Nade }[] = [];
  let made = 0;
  let met: Prop | null = null;
  // As they are sent, made again only when something changes.
  let flat: number[] = [];
  let air: number[] = [];
  let bushes: number[] = [];
  /** How long each who wears a bush has kept still, in ticks. */
  const still = new Map<number, number>();
  /** For robots: when paint last came close, and when each may use something again. */
  const scared = new Map<number, number>();
  const ready = new Map<number, number>();
  const changed = () => {
    flat = props.flatMap(p => [p.id, THINGS.indexOf(p.kind), p.by, p.at, p.x, p.y, p.z, p.yaw, p.n]);
  };
  const gone = (p: Prop) => {
    props = props.filter(o => o !== p);
    changed();
  };
  /** Whether that is on the other side from them. */
  const against = (p: Player, by: number) => by !== p.id && !(h.teams && h.find(by)?.team === p.team);
  function put(id: number, kind: Thing, by: number, at: { x: number; y: number; z: number }, yaw: number) {
    const mine = props.filter(p => p.by === by && p.kind === kind);
    if (mine.length >= OUT) props = props.filter(p => p !== mine[0]);
    props = [...props, { id, kind, by, at: h.ticks, x: mm(at.x), y: mm(at.y), z: mm(at.z), yaw: mm(yaw), n: 0 }];
    changed();
  }
  /** Throws or sets down one of a kind they have. False if there is no room for it. */
  function use(p: Player, k: Control, kind: Thing): boolean {
    const id = ++made;
    if (isThrown(kind)) {
      const g = toss(p.body, k, id, p.id);
      const t: Tossed = {
        id,
        kind,
        by: p.id,
        at: h.ticks,
        x: mm(g.x),
        y: mm(g.y),
        z: mm(g.z),
        vx: mm(g.vx),
        vy: mm(g.vy),
        vz: mm(g.vz),
      };
      going.push({ t, n: thrown(t) });
      sail();
    } else {
      const at = spotFor(h.world, p.body, k.yaw, kind);
      if (!at) return false;
      put(id, kind, p.id, at, k.yaw);
    }
    pocket(p, kind, manyOf(p, kind) - 1);
    p.busy = USE_TICKS;
    p.shield = 0;
    return true;
  }
  const sail = () => {
    air = going.flatMap(({ t }) => [t.id, THINGS.indexOf(t.kind), t.by, t.at, t.x, t.y, t.z, t.vx, t.vy, t.vz]);
  };
  function hurt(p: Prop, n: number) {
    p.n += n;
    if (p.n >= (HITS[p.kind] ?? Infinity)) gone(p);
    else changed();
  }
  function run(p: Prop) {
    const by = h.find(p.by);
    const t = h.ticks - p.at;
    if (!by) return gone(p);
    if (t < ticks(0.6) || t % SPRINKLER.every) return;
    // One nozzle and then the other, each drop flung further or nearer than the last.
    const i = t / SPRINKLER.every;
    const yaw = p.yaw + ageOf(p, h.ticks) * SPRINKLER.turn + (i & 1) * Math.PI;
    h.squirt(
      by,
      p.x - Math.sin(yaw) * SPRINKLER.out,
      p.y + SPRINKLER.up,
      p.z - Math.cos(yaw) * SPRINKLER.out,
      yaw,
      0.15 + ((i * 0.618) % 1) * 0.65,
      DROPS,
    );
  }
  /** Their body has the pads about them, so that their browser throws them just as the server does. */
  function pads() {
    const all = props.filter(p => p.kind === 'pad');
    for (const p of h.players) {
      const b = jumper(p);
      if (!all.length && !b.pads) continue;
      const near = all.filter(o => Math.hypot(o.x - b.x, o.z - b.z) < ABOUT).flatMap(o => [o.x, o.y, o.z]);
      if (near.join() === (b.pads ?? []).join()) continue;
      if (near.length) b.pads = near;
      else delete b.pads;
    }
  }
  function hush() {
    const now: number[] = [];
    for (const p of h.players) {
      if (p.alive && jumper(p).bush) now.push(p.id, +((still.get(p.id) ?? 0) >= BUSH.still));
    }
    if (now.join() !== bushes.join()) bushes = now;
  }
  const veils = (ax: number, ay: number, az: number, bx: number, by: number, bz: number) =>
    props.some(p =>
      p.kind === 'smoke'
        ? clouds(p, h.ticks, ax, ay, az, bx, by, bz)
        : p.kind === 'tent' && cloth(p, ax, ay, az, bx - ax, by - ay, bz - az) !== null,
    );
  /**
   * A robot in a fight uses what it has by what that is good for: smoke or a tent once it is shot at from afar, a duck
   * off to one side, and a sprinkler up close.
   */
  function think(p: Player) {
    const b = jumper(p);
    const m = p.weapon;
    const hot = h.ticks - (scared.get(p.id) ?? -Infinity) < SCARED;
    if (p.busy || !b.ground || !(hot || m.cool || m.reload) || (ready.get(p.id) ?? 0) > h.ticks) return;
    let foe: Player | null = null;
    let d = 45;
    const eye = eyeOf(b);
    for (const o of h.players) {
      const far = Math.hypot(o.body.x - b.x, o.body.z - b.z);
      if (
        o.alive &&
        far < d &&
        against(p, o.id) &&
        sees(h.world, b.x, eye, b.z, o.body.x, o.body.y + 1.2, o.body.z) &&
        !veils(b.x, eye, b.z, o.body.x, o.body.y + 1.2, o.body.z)
      ) {
        d = far;
        foe = o;
      }
    }
    const kind =
      foe && THINGS.find(k => b.things?.[k] && (k === 'sprinkler' ? d < 11 : k === 'duck' ? d > 12 : hot && d > 9));
    if (!foe || !kind) return;
    // Thrown so that it comes down that far off.
    const reach = kind === 'duck' ? 9 : Math.min(8, d / 2);
    const yaw = Math.atan2(b.x - foe.body.x, b.z - foe.body.z) + (kind === 'duck' ? (h.rnd() < 0.5 ? -0.8 : 0.8) : 0);
    if (use(p, { ...IDLE, yaw, pitch: Math.asin(Math.min(1, (reach * 16) / 289)) / 2 - 0.15 }, kind)) {
      ready.set(p.id, h.ticks + AGAIN);
      m.cool = Math.max(m.cool, ticks(0.4));
    }
  }
  return {
    tick() {
      const down = going.filter(g => flies(h.world, g.n));
      if (down.length) {
        going = going.filter(g => !down.includes(g));
        sail();
        for (const { t, n } of down) put(t.id, t.kind, t.by, rests(h.world, n), Math.atan2(-t.vx, -t.vz));
      }
      for (const p of props) {
        if (ageOf(p, h.ticks) >= (LASTS[p.kind] ?? Infinity)) gone(p);
        else if (p.kind === 'sprinkler') run(p);
      }
      if (h.ticks % 3 === 0) {
        pads();
        hush();
      }
      for (const p of h.players) {
        if ((h.ticks + p.id) % 12 === 0 && p.alive && isRobot(p.id) && jumper(p).things) think(p);
      }
    },
    moved(p, k) {
      const b = jumper(p);
      if (b.bush)
        still.set(
          p.id,
          !b.ground ||
            b.drive ||
            b.seat ||
            b.mount ||
            b.rail ||
            b.swim ||
            k.side ||
            k.fwd ||
            k.b & (FIRE | USE | JUMP | GADGET)
            ? 0
            : (still.get(p.id) ?? 0) + 1,
        );
      // Only a pad ever gives them just that speed.
      if (b.pads && b.vy === PAD.up) {
        const on = props.find(
          o => o.kind === 'pad' && Math.hypot(o.x - b.x, o.z - b.z) < PAD.half * 1.5 && Math.abs(o.y - b.y) < 1,
        );
        if (on) {
          if (++on.n >= PAD.times) gone(on);
          else changed();
        }
      }
      const kind = k.b & USE ? thingIn(itemOf(k)) : null;
      if (kind && b.things?.[kind] && !p.busy && !b.aboard && !b.air && !b.rail) use(p, k, kind);
    },
    blocks(...way) {
      let near: number | null = null;
      for (const p of props) {
        const at = stops(p, ...way);
        if (at !== null && (near === null || at < near)) {
          near = at;
          met = p;
        }
      }
      return near;
    },
    /** Their own side's paint is stopped, and does no harm. */
    hit(by) {
      if (met && props.includes(met) && against(by, met.by)) hurt(met, 1);
    },
    boom(by, [x, y, z], reach) {
      for (const p of props) {
        if (
          HITS[p.kind] &&
          against(by, p.by) &&
          Math.hypot(p.x - x, p.y + 0.7 - y, p.z - z) < reach + 0.5 &&
          sees(h.world, x, y + 0.2, z, p.x, p.y + 0.9, p.z)
        )
          hurt(p, reach > 5 ? Infinity : 5);
      }
    },
    soaked(rough) {
      for (const p of props) {
        if (p.kind !== 'smoke' && rough(p.x, p.y, p.z)) gone(p);
      }
    },
    painted(by, [x, y, z]) {
      for (const p of h.players) {
        if (
          isRobot(p.id) &&
          jumper(p).things &&
          against(p, by) &&
          Math.hypot(p.body.x - x, p.body.y + 1 - y, p.body.z - z) < 4
        )
          scared.set(p.id, h.ticks);
      }
    },
    out(p) {
      still.delete(p.id);
      delete jumper(p).things;
    },
    veils,
    hides: (o, p) =>
      !!jumper(o).bush &&
      (still.get(o.id) ?? 0) >= BUSH.still &&
      Math.hypot(o.body.x - p.body.x, o.body.z - p.body.z) > BUSH.near,
    /** Ducks and sprinklers of the other side's, and tents with one of them in or behind. */
    baits: p =>
      props
        .filter(
          o =>
            (o.kind === 'duck' ||
              o.kind === 'sprinkler' ||
              (o.kind === 'tent' &&
                h.players.some(
                  q => q.alive && against(p, q.id) && Math.hypot(q.body.x - o.x, q.body.z - o.z) < TENT.w * 0.8,
                ))) &&
            against(p, o.by),
        )
        .map(o => ({ id: -o.id, by: o.by, x: o.x, y: o.y, z: o.z })),
    view: () => ({ props: flat, tossed: air, bushes }),
  };
};
