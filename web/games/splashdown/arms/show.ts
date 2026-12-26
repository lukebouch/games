// The browser's side of what is thrown or set down, and of whoever is a bush.
import { still } from '../../../kit/canvas/motion.ts';
import { TICK } from '../../../shared/protocol.ts';
import { quack } from '../../../engine/sounds.ts';
import { toss } from '../screen/sounds.ts';
import { GRENADE, SENTRY } from '../fight/numbers.ts';
import type { Pocket } from '../screen/given.ts';
import type { Nade } from '../fight/thrown.ts';
import type { World } from '../../../engine/world.ts';
import type { Light } from '../../../kit/three/boxes.ts';
import { CROUCHED } from '../fight/messages.ts';
import { NAMES, type Thing } from '../gear.ts';
import { itemOf, thingIn } from '../slots.ts';
import type { Show } from '../parts.ts';
import type { View } from '../protocol.ts';
import { RADAR } from '../rules.ts';
import {
  HITS,
  PAD,
  PROP,
  SPRINKLER,
  THINGS,
  TOSSED,
  ageOf,
  cloudAt,
  clouds,
  cloth,
  flies,
  isThrown,
  spotFor,
  stops,
  thrown,
  type Prop,
  type Tossed,
} from './rules.ts';
import { boing, collapse, inflate, pitch, pour, raspberry, rustle, squeak, thwap } from './sounds.ts';
import { bush, duck, haze, inHand, noise, pad, pot, smoke, sprigs, sprinkler, tent } from './things.ts';

/** How far off each is drawn, in metres, and how far off a duck is heard. */
const SEEN = 150;
const HEARD = 55;
/** Seconds that a thing takes to go once it is done for, and a tent lies there flat. */
const GOING = 1.1;
const FLAT = 5;
/** Ticks between a duck's quacks. */
const QUACK = 200;
/** As it is drawn: when it came, and when paint or feet last did something to it, in this browser's seconds. */
type Drawn = { p: Prop; came: number; hit: number; quacked: number };
/** Something in the air, worked out from how it was thrown, as many ticks along as `n`. */
type Going = { t: Tossed; ball: Nade; n: number; x: number; y: number; z: number; down: boolean };
/** Each as it is held, made once so that nothing is made each frame. */
const HOLDS = Object.fromEntries(
  THINGS.map(k => [k, (r, c) => inHand(r, k, c)] satisfies [Thing, Pocket['hold']]),
) as Record<Thing, NonNullable<Pocket['hold']>>;
const GLOW = [0.5, 0.5, 0.5, 1] as const;
/** Swings past where it is going and back again, for `t` from 0 to 1. */
const spring = (t: number) => (t >= 1 ? 1 : 1 - Math.cos(t * 10) * Math.exp(-t * 5));

export const showArms: Show = s => {
  const { field, myId, world, tell, sound, say, burst } = s;
  let v: View | null = null;
  let tick = 0;
  let time = 0;
  let first = true;
  let was: { props: number[]; tossed: number[] } | null = null;
  let kit = { grenades: 0, sentries: 0 };
  let sprang = -Infinity;
  let rose = 0;
  let hidden = false;
  /** What smoke is lit by in this world. */
  let lit: { w: World | null; light: Light } | null = null;
  let bushes = new Set<number>();
  let leafy = new Set<number>();
  const out = new Map<number, Drawn>();
  const air = new Map<number, Going>();
  const left: { p: Prop; at: number }[] = [];
  const each = (l: readonly number[], n: number, f: (i: number) => void) => {
    for (let i = 0; i < l.length; i += n) f(i);
  };
  const propAt = (l: readonly number[], i: number): Prop => ({
    id: l[i],
    kind: THINGS[l[i + 1]],
    by: l[i + 2],
    at: l[i + 3],
    x: l[i + 4],
    y: l[i + 5],
    z: l[i + 6],
    yaw: l[i + 7],
    n: l[i + 8],
  });
  /** Thrown things are drawn as far behind as everyone else, so what comes of one waits for it to get there. */
  const here = (p: Prop) => !isThrown(p.kind) || tick >= p.at;
  const near = (p: { x: number; z: number }) => {
    const c = field.cam.position;
    return Math.hypot(p.x - c.x, p.z - c.z);
  };
  const mate = (by: number) => {
    const l = v?.players;
    const me = l?.find(p => p.id === myId);
    const o = l?.find(p => p.id === by);
    return by === myId || (!!me && !!o && me.team >= 0 && me.team === o.team);
  };
  function come(p: Prop) {
    const [x, y, z] = [p.x, p.y + 0.6, p.z];
    if (p.kind === 'smoke') {
      sound(pour, x, y, z, 1);
      burst([x, y, z], [0, 1, 0], s.colour(p.by), 16, 1, false);
    } else {
      sound(p.kind === 'duck' ? inflate : p.kind === 'tent' ? pitch : p.kind === 'pad' ? squeak : thwap, x, y, z, 0.8);
    }
  }
  function go(d: Drawn) {
    const { p } = d;
    left.push({ p, at: time });
    if (p.kind === 'duck') sound(raspberry, p.x, p.y + 0.8, p.z, 1);
    else if (p.kind === 'tent') sound(collapse, p.x, p.y + 1, p.z, 1);
    else if (p.kind !== 'smoke') sound(raspberry, p.x, p.y + 0.3, p.z, 0.6);
  }
  function touched(d: Drawn, p: Prop) {
    d.hit = time;
    if (p.kind === 'duck') sound(squeak, p.x, p.y + 0.8, p.z, 0.9);
    else if (p.kind === 'tent' || p.kind === 'sprinkler') sound(thwap, p.x, p.y + 1, p.z, 0.8);
    else if (p.kind === 'pad') {
      const m = s.me();
      if (!(m && time - sprang < 1 && Math.hypot(m.x - p.x, m.z - p.z) < 9)) sound(boing, p.x, p.y + 0.3, p.z, 0.9);
    }
  }
  /** Which way a duck looks: about, now here and now there, all of them each their own way. */
  const looks = (p: Prop, t: number) => p.yaw + Math.sin(t * 0.7 + p.id) * 0.8 + Math.sin(t * 0.31 + p.id * 2) * 0.7;
  function draws(p: Prop, d: Drawn | null, going: number, now: number) {
    const r = field.things.rig;
    const c = s.colour(p.by);
    const age = time - (d?.came ?? -9);
    const hit = d ? Math.min(9, time - d.hit) : 9;
    const end = Math.min(1, going / GOING);
    r.reset().move(p.x, p.y, p.z);
    if (p.kind === 'duck') {
      const full = d ? spring(age * 1.6) : 1 - end;
      const wob = Math.exp(-hit * 4) * Math.sin(hit * 24) * 0.3;
      const q = ((tick + p.id * 67) % QUACK) / QUACK;
      const open = d && q < 0.09 ? Math.sin((q / 0.09) * Math.PI) : 0;
      // Let go of, it goes up and round as the air comes out.
      if (!d)
        r.move(Math.sin(going * 9) * end * 1.2, end * 2.6 * (1 - end * 0.6), Math.cos(going * 7) * end * 1.2)
          .rz(going * 9)
          .rx(going * 6);
      r.move(0, Math.abs(Math.sin(now * 2.6 + p.id)) * 0.1, 0)
        .ry(looks(p, now))
        .rz(Math.sin(now * 2.6 + p.id) * 0.09 + wob)
        .rx(wob * 0.6);
      duck(r, c, full, open + Math.exp(-hit * 3) * 0.8, open);
      if (open > 0.2) noise(r.move(0, 0.95, -0.85), open);
    } else if (p.kind === 'pad') {
      if (!d) {
        if (end < 1) pad(r.rz(end * 0.2), c, 0.9, 1);
        return;
      }
      pad(r.ry(p.yaw), c, hit < 1.2 ? -Math.exp(-hit * 3.5) * Math.cos(hit * 26) * 1.2 : 0, p.n / PAD.times);
    } else if (p.kind === 'tent') {
      const worn = p.n / HITS.tent!;
      const up = d ? spring(age * 2) * (1 - worn * 0.12) : Math.max(0.04, 1 - (going / 0.7) ** 2);
      if (!d && going > GOING) r.move(0, (-(going - GOING) / FLAT) * 0.12, 0);
      tent(
        r.ry(p.yaw),
        c,
        up,
        worn * 0.09 * (p.id & 1 ? 1 : -1) +
          Math.exp(-hit * 5) * Math.sin(hit * 30) * 0.03 +
          (d ? 0 : Math.min(1, going) * 0.1),
        p.n,
        now + p.id,
      );
    } else if (p.kind === 'sprinkler') {
      const t = ageOf(p, tick);
      if (!d) r.move(0, 0.1, 0).rz(end * 1.5);
      sprinkler(r, c, p.yaw + Math.max(0, t) * SPRINKLER.turn, d ? p.n / SPRINKLER.hits : 1, !!d && t > 0.6);
    }
  }
  return {
    view(next, o) {
      v = next;
      if (o.kit) kit = o.kit;
      const known = first;
      first = false;
      if (was?.props !== v.props) {
        const seen = new Set<number>();
        each(v.props, PROP, i => {
          const p = propAt(v!.props, i);
          const d = out.get(p.id);
          seen.add(p.id);
          if (!d) {
            out.set(p.id, { p, came: known ? -Infinity : NaN, hit: -Infinity, quacked: 0 });
            return;
          }
          if (p.n > d.p.n) touched(d, p);
          d.p = p;
        });
        for (const [id, d] of out) {
          if (!seen.has(id)) {
            out.delete(id);
            if (!known) go(d);
          }
        }
      }
      if (was?.tossed !== v.tossed)
        each(v.tossed, TOSSED, i => {
          const l = v!.tossed;
          const t: Tossed = {
            id: l[i],
            kind: THINGS[l[i + 1]],
            by: l[i + 2],
            at: l[i + 3],
            x: l[i + 4],
            y: l[i + 5],
            z: l[i + 6],
            vx: l[i + 7],
            vy: l[i + 8],
            vz: l[i + 9],
          };
          if (air.has(t.id)) return;
          air.set(t.id, { t, ball: thrown(t), n: 0, x: t.x, y: t.y, z: t.z, down: false });
          if (!known) sound(toss, t.x, t.y, t.z, 0.8);
        });
      was = { props: v.props, tossed: v.tossed };
      bushes = new Set();
      leafy = new Set();
      each(v.bushes, 2, i => {
        (v!.bushes[i + 1] ? bushes : leafy).add(v!.bushes[i]);
      });
      const mine = bushes.has(myId);
      if (mine !== hidden) {
        hidden = mine;
        tell(rustle, 0, 0.8);
      }
    },
    frame(dt, at) {
      time += dt;
      tick = at;
      const m = s.me();
      const w = world();
      // Your own goes off as you do, without waiting for word of it.
      if (m && m.vy > PAD.up - 2 && rose < PAD.up - 2 && m.pads) {
        sprang = time;
        tell(boing, 0, 0.9);
      }
      rose = m?.vy ?? 0;
      for (const [id, g] of air) {
        if (w) {
          while (!g.down && g.n < at - g.t.at) {
            g.x = g.ball.x;
            g.y = g.ball.y;
            g.z = g.ball.z;
            g.down = flies(w, g.ball);
            g.n++;
          }
        }
        if (g.down && (out.has(id) || g.n < at - g.t.at - 60)) air.delete(id);
      }
      for (const d of out.values()) {
        const { p } = d;
        if (Number.isNaN(d.came) && here(p)) {
          d.came = time;
          come(p);
        }
        if (p.kind !== 'duck') continue;
        const n = Math.floor((at + p.id * 67) / QUACK);
        if (n !== d.quacked) {
          if (d.quacked && near(p) < HEARD) sound(quack, p.x, p.y + 1, p.z, 1);
          d.quacked = n;
        }
      }
      while (left.length && time - left[0].at > (left[0].p.kind === 'tent' ? GOING + FLAT : GOING)) left.shift();
    },
    draw(now, light, at) {
      if (!v) return;
      const things = field.things;
      const film = field.streaks;
      const r = things.rig;
      const t = still() ? 0 : now;
      const cam = field.cam.position;
      things.light = light;
      for (const g of air.values()) {
        if (g.down || !field.inView(g.ball.x, g.ball.y, g.ball.z, 0.6)) continue;
        const k = Math.max(0, Math.min(1, 1 - (g.n - (tick - g.t.at))));
        const x = g.x + (g.ball.x - g.x) * k;
        const y = g.y + (g.ball.y - g.y) * k;
        const z = g.z + (g.ball.z - g.z) * k;
        r.reset()
          .move(x, y + 0.12, z)
          .ry(g.t.id + g.n * TICK * 4)
          .rx(-g.n * TICK * 8)
          .move(0, -0.16, 0);
        if (g.t.kind === 'smoke') pot(r, s.colour(g.t.by), g.n * TICK);
        else duck(r.scale(0.36), s.colour(g.t.by));
      }
      for (const d of out.values()) {
        const { p } = d;
        if (!here(p) || p.kind === 'smoke' || near(p) > SEEN || !field.inView(p.x, p.y + 1, p.z, 2.4)) continue;
        draws(p, d, 0, t);
      }
      for (const { p, at: since } of left) {
        if (p.kind !== 'smoke' && near(p) < SEEN && field.inView(p.x, p.y + 1, p.z, 3)) draws(p, null, time - since, t);
      }
      // Whoever is a bush, though not round your own eyes.
      for (const id of bushes) {
        const p = at(id);
        if (!p || !field.inView(p.x, p.y + 1, p.z, 1.6)) continue;
        if (Math.hypot(p.x - cam.x, p.z - cam.z) < 0.6 && cam.y - p.y < 1.9) {
          sprig(t);
          continue;
        }
        // The eyes in it are open for two seconds in every six or so.
        const blink = (t + id * 1.7) % 6.3;
        const peek = t ? (blink < 2 ? Math.min(1, blink * 6, (2 - blink) * 6) : 0) : 1;
        const q = v.players.find(o => o.id === id);
        bush(
          r
            .reset()
            .move(p.x, p.y, p.z)
            .ry(q?.p?.[3] ?? 0),
          id,
          t,
          q && q.f & CROUCHED ? 1 : 0,
          peek,
        );
      }
      ghost();
      if (lit?.w !== world()) lit = { w: world(), light: haze(world()) };
      things.light = film.light = lit!.light;
      const high = Math.tan((field.cam.fov * Math.PI) / 360);
      for (const d of out.values()) {
        const { p } = d;
        if (p.kind !== 'smoke' || !here(p)) continue;
        const c = cloudAt(p, tick);
        if (c.k > 0.03 && field.inView(c.x, c.y, c.z, 6))
          smoke(
            r.reset().move(c.x, c.y, c.z),
            film.rig.reset().move(c.x, c.y, c.z),
            s.colour(p.by),
            c.k,
            t,
            cam.x - c.x,
            cam.y - c.y,
            cam.z - c.z,
            field.cam.rotation.y,
            field.cam.rotation.x,
            high * field.cam.aspect,
            high,
          );
      }
      things.light = film.light = light;
    },
    wear(id, r) {
      if (leafy.has(id)) sprigs(r);
    },
    worn: () => (s.me()?.bush ? ['Bush'] : []),
    things() {
      const m = s.me();
      const out: Pocket[] = [];
      if (!m) return out;
      if (kit.grenades) out.push({ item: GRENADE, name: NAMES.grenades, n: kit.grenades, act: 'Throw' });
      if (kit.sentries) out.push({ item: SENTRY, name: NAMES.sentry, n: kit.sentries, act: 'Place' });
      if (m.things) {
        for (const kind of THINGS) {
          const n = m.things[kind];
          if (n)
            out.push({
              item: itemOf(kind),
              name: NAMES[kind],
              n,
              act: isThrown(kind) ? 'Throw' : 'Place',
              hold: HOLDS[kind],
            });
        }
      }
      return out;
    },
    used() {
      const m = s.me();
      const w = world();
      const kind = inHand();
      if (m && w && kind && !isThrown(kind) && !spotFor(w, m, s.yaw(), kind)) say('No room for it here', false);
    },
    veils: (...way) => {
      for (const { p } of out.values()) {
        if (
          p.kind === 'smoke'
            ? here(p) && clouds(p, tick, ...way)
            : p.kind === 'tent' &&
              cloth(p, way[0], way[1], way[2], way[3] - way[0], way[4] - way[1], way[5] - way[2]) !== null
        )
          return true;
      }
      return false;
    },
    hides: id => bushes.has(id),
    /** A duck is somebody, to a radar. */
    dots() {
      const m = s.me();
      return !m?.radar
        ? []
        : [...out.values()]
            .filter(({ p }) => p.kind === 'duck' && here(p) && !mate(p.by) && Math.hypot(p.x - m.x, p.z - m.z) < RADAR)
            .map(({ p }) => ({ x: p.x, z: p.z, yaw: looks(p, time), c: s.colour(p.by), kind: 'foe' as const }));
    },
    blocks(...way) {
      let least: number | null = null;
      for (const { p } of out.values()) {
        const f = stops(p, ...way);
        if (f !== null && (least === null || f < least)) least = f;
      }
      return least;
    },
  };
  /** Leaves at the edges of your own sight while you are a bush. */
  function sprig(t: number) {
    const { position: c, rotation: a } = field.cam;
    const r = field.things.rig;
    for (let i = 0; i < 16; i++) {
      const q = (i * Math.PI) / 8;
      const wide = field.cam.aspect * 0.6;
      r.reset()
        .move(c.x, c.y, c.z)
        .ry(a.y)
        .rx(a.x)
        .move(Math.cos(q) * wide * 0.72, Math.sin(q) * 0.46 + Math.sin(t * 1.3 + i) * 0.012, -0.6)
        .rz(q + 0.5)
        .ry(0.4 + i)
        .box(0.22 + 0.05 * (i % 3), 0.17, 0.03, ['#3f9148', '#4faa52', '#66bd5c'][i % 3]);
    }
  }
  /** The kind of Splashdown's own that is in hand, if they have any left. */
  function inHand() {
    const kind = thingIn(s.holding());
    return kind && s.me()?.things?.[kind] ? kind : null;
  }
  /** Where what is in hand would stand, if it is set down. */
  function ghost() {
    const m = s.me();
    const w = world();
    const kind = inHand();
    if (!m || !w || !kind || isThrown(kind) || v!.phase !== 'play') return;
    const p = spotFor(w, m, s.yaw(), kind);
    if (!p) return;
    const r = field.things.rig.reset().move(p.x, p.y, p.z).ry(s.yaw());
    const c = s.colour(myId);
    field.things.light = GLOW;
    if (kind === 'pad') pad(r, c);
    else if (kind === 'sprinkler') {
      sprinkler(r, c);
    } else {
      // Only its feet and its ridge, so as not to hide what it is wanted against.
      for (const x of [-1, 1]) {
        r.box(0.06, 0.04, 2.5, '#ffcf3f', x * 1.4, 0.04, 0);
        for (const z of [-1, 1])
          r.limb(x * 1.4, 0, z * 1.25, x * 1.4, 1.05, z * 1.25, 0.05, '#ffcf3f').limb(
            x * 1.4,
            1.05,
            z * 1.25,
            0,
            2.2,
            z * 1.25,
            0.05,
            '#ffcf3f',
          );
      }
      r.box(2.8, 0.04, 0.06, '#ffcf3f', 0, 0.04, -1.25).box(0.06, 0.06, 2.5, '#ffcf3f', 0, 2.2, 0);
    }
  }
};
