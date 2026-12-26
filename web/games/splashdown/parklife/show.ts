// The browser's side of things to do in the park: what stands about, whoever is at it, and what they see, hear and are
// told.
import { still } from '../../../kit/canvas/motion.ts';
import { forDevice } from '../../../kit/input/device.ts';
import { angle as turn, clamp, lerp } from '../../../kit/math.ts';
import { TICK } from '../../../shared/protocol.ts';
import type { Hang } from '../screen/given.ts';
import type { Meter } from '../screen/hud.ts';
import type { Pin } from '../screen/minimap.ts';
import type { Rig } from '../../../kit/three/rig.ts';
import { KINDS, isGold } from '../gear.ts';
import { LOOT } from '../places.ts';
import type { Show, Spot } from '../parts.ts';
import { DOWNWIND } from '../skies/today.ts';
import type { Own, View } from '../protocol.ts';
import { CATCHES, sizeOf } from './fish.ts';
import { GLOWS, catching } from './fishes.ts';
import { POST, afloat, watching } from './ground.ts';
import * as M from './models.ts';
import * as N from './sounds.ts';
import * as S from './stand.ts';
import { FIRE, JUG, USE } from './stand.ts';
import type { Doing, Kind, Stand } from './stand.ts';
import './style.css';

/** Someone at something, as last told, and as drawn. */
type Use = {
  id: number;
  n: number;
  what: Doing;
  at: number;
  fish: number;
  yaw: number;
  pitch: number;
  /** Where the tip of their rod, or their end of a kite string, was last drawn. */ tip: Spot;
  heard: boolean;
};
/** How far off each is drawn, in metres. Smoke and kites are seen from anywhere. */
const RANGE: Record<Kind, number> = { rod: 95, viewer: 130, fire: 110, spring: 120, stall: 160, kite: 140 };
const ANYWHERE = 520;
const LIT = [0.8, 0.8, 0.8, 0] as const;
const HEARD = 26;
const smooth = (u: number) => {
  const k = clamp(u, 0, 1);
  return k * k * (3 - 2 * k);
};
/** How far they sink to sit, in metres: on a log, and on the bottom of a pool. */
const SAT = 0.36;
const SUNK = 0.58;
/**
 * How far over their eyes the camera is, and how far back, in metres: over the rail of a pier to watch the float, and
 * low down to look up at a catch or a kite.
 */
const STANDS_BACK: Partial<Record<Doing, { up: number; back: number }>> = {
  [S.WAIT]: { up: 0.35, back: 4.6 },
  [S.HOLD]: { up: -0.4, back: 3.9 },
  [S.LIGHT]: { up: 0.4, back: 4.6 },
  [S.TOAST]: { up: 0.35, back: 4.3 },
  [S.SOAK]: { up: 0.35, back: 4.6 },
  [S.DRINK]: { up: -0.2, back: 4.4 },
  [S.FLY]: { up: -0.8, back: 6 },
};
const HANDS: Partial<Record<Doing, NonNullable<Hang['hands']>>> = {
  [S.HOLD]: [
    [-0.27, 1.3, -0.12],
    [0.27, 1.3, -0.12],
  ],
  [S.LOOK]: [
    [-0.32, 0.36, -0.42],
    [0.32, 0.36, -0.42],
  ],
  [S.LIGHT]: [
    [-0.1, 0.02, -0.5],
    [0.12, 0.08, -0.48],
  ],
  [S.TOAST]: [
    [-0.42, 0.12, -0.3],
    [0.2, 0.22, -0.44],
  ],
  [S.SOAK]: [
    [-0.66, 0.4, 0.06],
    [0.66, 0.4, 0.06],
  ],
  [S.DRINK]: [
    [-0.46, 0.02, -0.08],
    [0.1, 0.6, -0.36],
  ],
  [S.FLY]: [
    [-0.24, 0.42, -0.42],
    [0.24, 0.42, -0.42],
  ],
};
const FISHING: NonNullable<Hang['hands']> = [
  [0.0, 0.2, -0.24],
  [0.12, 0.3, -0.42],
];
const press = () => forDevice({ keys: 'Press G', pad: 'Press Left', touch: 'Tap Take' });
const DO: Record<Kind, string> = {
  rod: 'to fish',
  viewer: 'to look through the viewfinder',
  fire: 'to light the campfire',
  spring: 'for a soak',
  stall: 'for a lemonade',
  kite: 'to fly the kite',
};
/** Which way someone at a fire or in a pool faces: its middle. */
const toward = (s: Stand, p: Spot) => Math.atan2(p.x - s.x, p.z - s.z);

export const showPark: Show = ({ field, myId, me, world, tell, say, news, name: whose, sound, splash, now }) => {
  let v: View | null = null;
  let own: Own = { ack: 0 };
  let clock = 0;
  let crackled = 0;
  let bubbled = 0;
  let ticked = 0;
  let near = 0;
  const using = new Map<number, Use>();
  const where = new Map<number, { x: number; z: number }>();
  const lights = new Map<number, Float32Array>();
  const idleTip: Spot = { x: 0, y: 0, z: 0 };
  const water: Spot = { x: 0, y: 0, z: 0 };
  /** How the camera stands while you are at something: how far it has turned you to face it, of how far it means to. */
  const view = { yaw: 0, pitch: 0, roll: 0, up: 0, back: 0 };
  const given = [{ ...view }, { ...view }];
  let facing = 0;
  let tilt = 0;
  let seen = false;
  let spied = new Set<number>();
  let had = { steady: 0, clean: 0, zip: 0 };
  let charts: { x: number; z: number; /** Which of LOOT. */ i: number }[] = [];
  let charted = 0;
  const stands = () => {
    const w = world();
    return w ? S.standsOf(w) : [];
  };
  const mine = () => using.get(myId);
  const since = (u: Use) => (clock - u.at) * TICK;
  // What is seen through a viewfinder, over the field and under everything that is said.
  const mask = document.createElement('div');
  mask.className = 'park-lens';
  mask.ariaHidden = 'true';
  /** What the ends of a list of pairs say of one of them. */
  const of = (list: readonly number[], step: number, n: number) => {
    for (let i = 0; i < list.length; i += step) {
      if (list[i] === n) return list[i + 1];
    }
    return undefined;
  };
  const lightAt = (n: number, s: Stand) => {
    let l = lights.get(n);
    if (!l) {
      l = new Float32Array(4);
      field.light(s.x, s.y + 1, s.z, l);
      lights.set(n, l);
    }
    return l;
  };
  /** Which way you are turned to see it all, a little to one side so that you are not in the way yourself. */
  function faces(s: Stand) {
    const m = me();
    return s.kind === 'kite'
      ? Math.atan2(-DOWNWIND[0], -DOWNWIND[1]) + 0.12
      : (m && (s.kind === 'fire' || s.kind === 'spring') ? toward(s, m) : s.yaw) + 0.42;
  }
  /** Told of what someone has just begun. */
  function begun(u: Use, was: Doing | null, fresh: boolean) {
    const s = stands()[u.n];
    const my = u.id === myId;
    if (!s) return;
    if (my && was === null) {
      const stood = STANDS_BACK[u.what] ?? STANDS_BACK[S.WAIT]!;
      const w = world();
      const [by, down] = (s.float && w && watching(w, s, stood)) ?? [0, 0];
      facing = turn(s.float ? s.yaw + by - u.yaw : faces(s) - u.yaw);
      tilt = s.float ? down - u.pitch : 0;
      view.yaw = view.pitch = 0;
      seen = false;
      Object.assign(view, stood);
    }
    const y = s.y + 1.2;
    if (u.what === S.WAIT) {
      if (was === S.BITE) {
        if (my) {
          tell(N.away);
        }
      } else if (fresh) sound(N.cast, s.x, y, s.z, 0.7);
    } else if (u.what === S.BITE) {
      const f = s.float!;
      splash(f.x, f.y, f.z, 0.35);
      if (my) tell(N.dip);
      else sound(N.plop, f.x, f.y, f.z, 0.8);
    } else if (u.what === S.REEL) sound(N.haul, s.x, y, s.z, 0.9);
    else if (u.what === S.HOLD) {
      const grand = !!CATCHES[u.fish] && (GLOWS.has(CATCHES[u.fish].id) || sizeOf(u.at) > 0.7);
      if (my) tell(N.tada(grand));
      else sound(N.tada(grand), s.x, y, s.z, 0.8);
    } else if (u.what === S.LOOK) {
      if (my) tell(N.coin);
      else sound(N.coin, s.x, y, s.z, 0.6);
    } else if (u.what === S.LIGHT) sound(N.strike, s.x, s.y + 0.3, s.z, 0.9);
    else if (u.what === S.DRINK) sound(N.pour, s.x, y, s.z, 0.9);
    else if (u.what === S.FLY) sound(N.flutter, s.x, y + 1, s.z, 0.9);
    else if (u.what === S.SOAK) splash(s.x, s.y + M.POOL, s.z, 0.3);
  }
  function helped(o: Own) {
    const is = { steady: o.steady ?? 0, clean: o.clean ?? 0, zip: o.zip ?? 0 };
    if (is.steady > had.steady + 1) say('A perfect marshmallow: your aim is steadier for a while', true);
    if (is.clean > had.clean + 1) {
      say('Squeaky clean: the next hit runs right off you', true);
      tell(N.fresh);
    }
    if (is.zip > had.zip + 1) say('Lemonade! You run quicker for a while', true);
    if (!is.clean && had.clean > 1 && me()) {
      tell(N.fresh);
    }
    had = is;
    const seen = new Set(o.spotted ?? []);
    const more = [...seen].filter(id => !spied.has(id)).length;
    if (more && me()) {
      tell(N.spotted, 0, 0.8);
    }
    spied = seen;
    // The nearest gold to where the bottle came up, or whatever else is worth going for.
    for (const n of (o.charts ?? []).slice(charted)) {
      const s = stands()[n];
      const worth = v!.loot.flatMap((k, i) =>
        k && (isGold(KINDS[k - 1]) || ['rpg', 'jets', 'hook', 'key'].includes(KINDS[k - 1]))
          ? [{ x: LOOT[i][0], z: LOOT[i][2], k: isGold(KINDS[k - 1]) ? 0 : 90, i }]
          : [],
      );
      if (s)
        charts.push(
          ...worth
            .map(p => ({ ...p, d: Math.hypot(p.x - s.x, p.z - s.z) + p.k }))
            .sort((a, b) => a.d - b.d)
            .filter(p => !charts.some(c => c.x === p.x && c.z === p.z))
            .slice(0, 2),
        );
    }
    charted = o.charts?.length ?? 0;
  }
  /** Where its float lies on the water as that stands now, or null while there is none. */
  function lying(s: Stand): Spot | null {
    const w = world();
    const y = w ? afloat(w, s.float!) : undefined;
    if (y === undefined) return null;
    water.x = s.float!.x;
    water.y = y;
    water.z = s.float!.z;
    return water;
  }
  /** Where the float is, and a fish on its way up out of the water to whoever hooked it. */
  function onLine(u: Use, s: Stand, r: Rig, t: number) {
    const f = lying(s);
    const at = since(u);
    const T = S.THROW * TICK;
    const calm = still();
    if (!f || u.what === S.HOLD || !u.tip.y) return;
    if (u.what === S.WAIT && at < T) {
      const k = clamp((at / T - 0.45) / 0.55, 0, 1);
      if (k <= 0) return;
      const p = {
        x: lerp(u.tip.x, f.x, k),
        y: lerp(u.tip.y, f.y, k * k) + Math.sin(k * Math.PI) * 1.3,
        z: lerp(u.tip.z, f.z, k),
      };
      M.line(r, u.tip, p, 0.3 * k);
      M.bobber(
        r
          .reset()
          .move(p.x, p.y, p.z)
          .rx(k * 7),
      );
      return;
    }
    if (u.what === S.WAIT) {
      if (!u.heard) {
        u.heard = true;
        splash(f.x, f.y, f.z, 0.22);
        sound(N.plop, f.x, f.y, f.z, 0.7);
        field.ripples.add(f.x, f.z, 0.4);
      }
      // It bobs, and something has a nibble at it every now and then.
      const n = calm ? 0 : Math.max(0, Math.sin(at * 1.7 + u.n) - 0.93) * 14 * Math.abs(Math.sin(at * 23));
      const p = { x: f.x, y: f.y + (calm ? 0 : Math.sin(t * 2.1) * 0.025) - n * 0.09, z: f.z };
      if (n > 0.5 && Math.random() < 0.06) field.ripples.add(f.x, f.z, 0.2);
      M.line(r, u.tip, { ...p, y: p.y + 0.3 }, 0.42);
      M.bobber(
        r
          .reset()
          .move(p.x, p.y, p.z)
          .rz(calm ? 0 : Math.sin(t * 1.4) * 0.1 + n * 0.2)
          .ry(u.n),
      );
      return;
    }
    const pull = calm ? 0 : Math.sin(at * 27);
    const x = f.x + pull * 0.14;
    const z = f.z + (calm ? 0 : Math.cos(at * 22)) * 0.14;
    if (u.what === S.BITE) {
      if (!calm && Math.random() < 0.12) field.ripples.add(f.x, f.z, 0.45);
      M.line(r, u.tip, { x, y: f.y - 0.05, z }, 0.02);
      M.bobber(
        r
          .reset()
          .move(x, f.y - 0.3 + pull * 0.05, z)
          .rz(0.5),
      );
      return;
    }
    const k = at / (S.REELING * TICK);
    const out = clamp((k - 0.5) / 0.5, 0, 1);
    const c = CATCHES[u.fish];
    if (!c) return;
    if (!out) {
      const n = 1 - k * 0.5;
      const px = lerp(s.x, x, n);
      const pz = lerp(s.z, z, n);
      if (!calm && Math.random() < 0.25) splash(px, f.y, pz, 0.3);
      M.line(r, u.tip, { x: px, y: f.y, z: pz }, 0);
      return;
    }
    if (!u.heard) {
      u.heard = true;
      splash(lerp(s.x, x, 0.72), f.y, lerp(s.z, z, 0.72), 0.8);
    }
    const from = 0.72 * (1 - out);
    const px = s.x + (f.x - s.x) * from;
    const pz = s.z + (f.z - s.z) * from;
    const py = lerp(f.y, s.y + 1.95, smooth(out)) + Math.sin(out * Math.PI) * 1.1;
    M.line(r, u.tip, { x: px, y: py, z: pz }, 0);
    if (GLOWS.has(c.id)) field.things.light = LIT;
    catching(
      r
        .reset()
        .move(px, py, pz)
        .ry(s.yaw)
        .rx(1.3 - out * 1.3)
        .ry((out * Math.PI) / 2),
      u.fish,
      sizeOf(u.at + S.REELING),
      calm ? 0 : Math.sin(at * 30) * 0.5,
    );
  }
  /** Where a kite flies, `t` seconds after it was let go. */
  function aloft(s: Stand, at: number, t: number) {
    const up = smooth(at / S.KITE.rise);
    const calm = still();
    const sway = calm ? 0 : Math.sin(t * 0.7 + s.x) * 2.4;
    return {
      x: s.x + S.KITE.back * DOWNWIND[0] * up + sway * 0.3,
      y: s.y + 1.6 + (S.KITE.up - 1.6) * up + (calm ? 0 : Math.sin(t * 1.1 + s.z) * 0.9),
      z: s.z + S.KITE.back * DOWNWIND[1] * up + sway,
      up,
    };
  }
  /** Whose is it, if anybody has it. */
  const by = (n: number) => {
    for (const u of using.values()) {
      if (u.n === n) return u;
    }
    return null;
  };
  function prop(n: number, s: Stand, r: Rig, t: number, far: number) {
    const u = by(n);
    const place = () => r.reset().move(s.x, s.y, s.z).ry(s.yaw);
    const shade = (w: number, d = w, z = 0) => {
      if (far < 45)
        field.shades.rig
          .reset()
          .move(s.x, s.y + 0.012, s.z)
          .ry(s.yaw)
          .box(w, 0.004, d, '#000', 0, 0, z);
    };
    if (s.kind === 'rod') {
      const free = !u;
      M.pitch(place(), n, free, idleTip);
      shade(1.7, 1.5);
      const f = free && far < 60 ? lying(s) : null;
      if (f) {
        const y = f.y + (still() ? 0 : Math.sin(t * 2 + n) * 0.025);
        M.line(r, idleTip, { x: f.x, y: y + 0.3, z: f.z }, 0.5);
        M.bobber(
          r
            .reset()
            .move(f.x, y, f.z)
            .ry(n)
            .rz(still() ? 0 : Math.sin(t * 1.3 + n) * 0.1),
        );
      }
    } else if (s.kind === 'viewer') {
      // Not while it is all they see.
      if (u?.id === myId) return;
      const c = field.cam.position;
      const yaw = u ? u.yaw - s.yaw : Math.sin(n * 2.1) * 0.5;
      const at = Math.atan2(-(c.x - s.x), -(c.z - s.z));
      const off = u ? Math.abs(turn(u.yaw - at)) : 9;
      const flash =
        u && far > 14
          ? smooth(1 - off / 0.5) * (still() ? 0.8 : 0.75 + 0.25 * Math.sin(t * 9)) * clamp(far / 45, 0.6, 5)
          : 0;
      M.viewfinder(place().move(0, 0, -POST), turn(yaw), u ? u.pitch : -0.06, flash);
      shade(0.95, 0.95, -POST);
    } else if (s.kind === 'fire') {
      const lit = of(v!.lit, FIRE, n);
      const burning = lit === undefined ? -1 : Math.max(0, (clock - lit) * TICK);
      const left = 1 - burning / S.BURNS;
      if (far < RANGE.fire) {
        M.campfire(place(), n, burning, left, t);
        shade(2, 2);
        if (burning >= 0) {
          field.things.light = LIT;
          M.flames(place(), burning, left, t);
        }
      }
      if (burning >= 0 && field.inView(s.x + 6, s.y + 20, s.z, 26)) {
        field.things.light = lightAt(n, s);
        M.smoke(r.reset().move(s.x, s.y, s.z), burning, left, t);
      }
    } else if (s.kind === 'spring') {
      shade(4.3, 4.3);
      M.spring(place(), n, t);
      field.things.light = LIT;
      M.steam(r.reset().move(s.x, s.y, s.z), n, t);
    } else if (s.kind === 'stall') {
      M.stall(place(), of(v!.jugs, JUG, n) ?? S.CUPS, S.CUPS, t);
      shade(2.4, 1.4, -0.75);
    } else {
      if (far < RANGE.kite) {
        M.mast(place(), n, t, !u, Math.atan2(DOWNWIND[0], DOWNWIND[1]) - s.yaw);
        shade(0.8, 0.8);
      }
      if (!u) return;
      const k = aloft(s, since(u), t);
      if (u.tip.y && field.inView((k.x + s.x) / 2, k.y / 2 + s.y / 2, (k.z + s.z) / 2, 20)) {
        const c = field.cam.position;
        M.line(r, u.tip, k, 2.2 * k.up, 0.014 + 0.0016 * Math.hypot(k.x - c.x, k.y - c.y, k.z - c.z));
      }
      if (field.inView(k.x, k.y - 1, k.z, 4))
        M.kite(
          r
            .reset()
            .move(k.x, k.y, k.z)
            .ry(Math.atan2(k.x - s.x, k.z - s.z))
            .rx(-0.5)
            .rz(still() ? 0 : Math.sin(t * 0.9 + n) * 0.22)
            .scale(2),
          n,
          t,
          1,
        );
    }
  }
  return {
    is: 'camp',
    view(next, o) {
      v = next;
      own = o;
      const gone = new Set(using.keys());
      for (let i = 0; i < v.using.length; i += USE) {
        const [id, n, what, at, fish] = v.using.slice(i, i + USE) as [number, number, Doing, number, number];
        const was = using.get(id);
        gone.delete(id);
        if (was && was.n === n && was.what === what && was.at === at) continue;
        const p = v.players.find(q => q.id === id)?.p;
        const u: Use = {
          id,
          n,
          what,
          at,
          fish,
          yaw: was?.yaw ?? p?.[3] ?? 0,
          pitch: was?.pitch ?? 0,
          tip: was?.tip ?? { x: 0, y: 0, z: 0 },
          heard: what === S.WAIT && was?.what === S.BITE,
        };
        using.set(id, u);
        begun(u, was?.what ?? null, v.tick - at < 40);
      }
      for (const id of gone) {
        const u = using.get(id)!;
        if (id === myId && u.what === S.LOOK) tell(N.shutter);
        using.delete(id);
      }
      if (v.phase === 'play') helped(o);
    },
    frame(dt, tick, part) {
      clock = tick + part;
      const all = stands();
      const c = field.cam.position;
      const k = 1 - Math.exp(-dt * 16);
      for (const p of v?.players ?? []) {
        const u = using.get(p.id);
        if (u && p.p) {
          u.yaw = turn(u.yaw + turn(p.p[3] - u.yaw) * k);
          u.pitch += (p.p[4] - u.pitch) * k;
        }
      }
      const u = mine();
      const on = u?.what === S.LOOK && since(u) > 0.25;
      if (u && seen) {
        const ease = still() ? 1 : 1 - Math.exp(-dt * 4);
        const to = STANDS_BACK[u.what] ?? STANDS_BACK[S.WAIT]!;
        view.yaw += (facing - view.yaw) * ease;
        view.pitch += (tilt - view.pitch) * ease;
        view.up += (to.up - view.up) * ease;
        view.back += (to.back - view.back) * ease;
      }
      near += ((on ? 1 : 0) - near) * (still() ? 1 : 1 - Math.exp(-dt * 9));
      if (near < 0.01) near = 0;
      if (u?.what === S.LOOK && !mask.isConnected) field.canvas.after(mask);
      if (mask.isConnected) {
        mask.classList.toggle('open', on);
        if (!on && !near) mask.remove();
      }
      crackled -= dt;
      bubbled -= dt;
      ticked -= dt;
      if (on && ticked <= 0) {
        const left = S.LOOKING * TICK - since(u);
        ticked = left < 5 ? 0.25 : 0.5;
        tell(N.tick, 0, left < 5 ? 0.9 : 0.35);
      }
      if (v?.phase !== 'play') return;
      if (crackled <= 0) {
        crackled = N.PIECE;
        for (let i = 0; i < v.lit.length; i += FIRE) {
          const s = all[v.lit[i]];
          if (s && Math.hypot(s.x - c.x, s.z - c.z) < HEARD) sound(N.crackle, s.x, s.y + 0.4, s.z, 0.8);
        }
      }
      if (bubbled <= 0) {
        bubbled = N.PIECE;
        for (const n of v.park) {
          const s = all[n];
          if (s?.kind === 'spring' && Math.hypot(s.x - c.x, s.z - c.z) < HEARD * 0.7)
            sound(N.bubble, s.x, s.y + 0.4, s.z, 0.7);
        }
      }
    },
    seat(id) {
      const u = using.get(id);
      if (!u || (u.what !== S.TOAST && u.what !== S.SOAK)) return null;
      const b = id === myId ? me() : null;
      const p = v?.players.find(q => q.id === id)?.p;
      const at = b ?? (p ? { x: p[0], y: p[1], z: p[2] } : null);
      return at ? { x: at.x, y: at.y - (u.what === S.TOAST ? SAT : SUNK) * smooth(since(u) / 0.35), z: at.z } : null;
    },
    hang(id) {
      const u = using.get(id);
      const s = u && stands()[u.n];
      if (!u || !s) return null;
      const b = id === myId ? me() : null;
      const p = v?.players.find(q => q.id === id)?.p;
      const at = b ?? (p ? { x: p[0], y: p[1], z: p[2] } : s);
      const sits = u.what === S.TOAST || u.what === S.SOAK;
      const yaw = s.kind === 'fire' || s.kind === 'spring' ? toward(s, at) : u.what === S.LOOK ? u.yaw : s.yaw;
      const t = since(u);
      let hands = HANDS[u.what] ?? FISHING;
      if (u.what === S.DRINK) {
        const up = smooth((t - 0.8) / 0.3);
        hands = [hands[0], [lerp(0.3, 0.1, up), lerp(0.2, 0.62, up), lerp(-0.44, -0.34, up)]];
      }
      // Both hands come up over their shoulder for a throw.
      if (u.what === S.WAIT) {
        const k = t / (S.THROW * TICK);
        const up = k < 0.32 ? smooth(k / 0.32) : 1 - smooth((k - 0.32) / 0.16);
        hands = [
          [lerp(0, 0.16, up), lerp(0.2, 0.72, up), lerp(-0.24, -0.16, up)],
          [lerp(0.12, 0.3, up), lerp(0.3, 0.86, up), lerp(-0.42, -0.1, up)],
        ];
      }
      if (u.what === S.REEL && !still()) {
        const w = t * 34;
        hands = [[-0.06 + Math.cos(w) * 0.06, 0.2 + Math.sin(w) * 0.06, -0.34], hands[1]];
      }
      return {
        yaw,
        pitch: u.what === S.LIGHT ? -0.3 : u.what === S.FLY ? 0.06 : u.what === S.REEL ? 0.14 : 0,
        roll: 0,
        hands,
        ...(sits ? { sit: true } : {}),
      };
    },
    air() {
      const u = mine();
      if (!u || u.what === S.LOOK) return null;
      seen = true;
      given.reverse();
      return Object.assign(given[0], view);
    }, // Never the one it was given last, which it goes by to tell how far that has turned.
    lens() {
      const u = mine();
      const s = u && stands()[u.n];
      return s && u.what === S.LOOK ? { near: 1 + (S.NEARER - 1) * near, yaw: s.yaw, ...S.TURN } : null;
    },
    wear(id, r) {
      const u = using.get(id);
      const t = u ? since(u) : 0;
      const calm = still();
      const light = field.things.light;
      if (u && u.what <= S.REEL) {
        const k = u.what === S.WAIT ? t / (S.THROW * TICK) : 9;
        const back = k < 0.32 ? smooth(k / 0.32) : 1 - smooth((k - 0.32) / 0.16);
        r.push();
        if (u.what === S.WAIT)
          r.move(lerp(0.09, 0.24, back), lerp(0.88, 1.42, back), lerp(-0.32, -0.12, back)).rx(lerp(0.5, 2.1, back));
        else r.move(0.09, 0.9, -0.32).rx(0.85 + (calm ? 0 : Math.sin(t * 26) * 0.05));
        M.rod(
          r,
          M.rodColour(u.n),
          u.what === S.WAIT ? 0.1 - 0.5 * back + (k > 0.32 && k < 0.62 ? 0.5 : 0) : 1,
          u.tip,
          u.what === S.REEL ? -t * 34 : 0,
        );
        r.pop();
      } else if (u?.what === S.HOLD && CATCHES[u.fish]) {
        if (GLOWS.has(CATCHES[u.fish].id)) field.things.light = LIT;
        const up = 1 + (calm ? 0 : Math.abs(Math.sin(t * 7)) * 0.05 * Math.max(0, 1.4 - t));
        r.push()
          .move(0, 2.2 * up, -0.1)
          .ry(Math.PI / 2);
        catching(r, u.fish, sizeOf(u.at), calm ? 0 : Math.sin(t * 17) * Math.max(0.12, 0.55 - t * 0.18));
        r.pop();
        field.things.light = light;
      } else if (u?.what === S.TOAST) {
        r.push()
          .move(0.19, 0.84, -0.42)
          .rx(-0.12 + (calm ? 0 : Math.sin(t * 1.3) * 0.03));
        M.marshmallow(r, smooth(t / (S.TOASTING * TICK)));
        r.pop();
      } else if (u?.what === S.LIGHT) {
        r.push().move(0.02, 0.62, -0.56);
        r.box(0.08, 0.06, 0.06, '#5b6478', -0.07, 0, 0).box(0.05, 0.05, 0.14, '#c9ced8', 0.05, 0.02, 0);
        const f = [0.1, 0.62, 1.1].some(a => t > a && t < a + 0.12);
        if (f) {
          field.things.light = LIT;
          for (let i = 0; i < 6; i++)
            r.push()
              .ry(i)
              .rx(i * 1.7)
              .box(0.03, 0.03, 0.26, '#ffe27a', 0, 0, -0.12)
              .pop();
          field.things.light = light;
        }
        r.pop();
      } else if (u?.what === S.DRINK) {
        const up = smooth((t - 0.8) / 0.3);
        r.push()
          .move(lerp(0.28, 0.1, up), lerp(0.84, 1.24, up), lerp(-0.44, -0.4, up))
          .rx(up * 0.35);
        M.cup(r, 1 - clamp((t - 1) / 0.9, 0, 1));
        r.pop();
      } else if (u?.what === S.FLY) {
        r.push().move(0, 1.03, -0.42);
        M.reel(r, calm ? 0 : t < S.KITE.rise ? -t * 22 : Math.sin(t * 0.8) * 1.2);
        u.tip.x = r.m[9];
        u.tip.y = r.m[10];
        u.tip.z = r.m[11];
        r.pop();
      } else if (u?.what === S.SOAK) {
        r.push()
          .move(0, 1.86, -0.02)
          .rz(0.1)
          .box(0.34, 0.08, 0.3, '#fffaf0')
          .box(0.36, 0.03, 0.31, '#f0503c', 0, 0.02, 0)
          .pop();
      }
      // Shining clean, with a wisp of steam still coming off them.
      if (v?.clean.includes(id)) {
        const w = now();
        field.things.light = LIT;
        for (let i = 0; i < 5; i++) {
          const a = i * 1.26 + w * 1.4;
          const k = 0.055 * Math.abs(Math.sin(w * 3 + i * 1.7));
          r.push()
            .move(Math.cos(a) * 0.5, 0.5 + ((i * 0.37 + w * 0.3) % 1.4), Math.sin(a) * 0.5)
            .ry(-a)
            .box(k * 3.4, k * 0.6, k * 0.6, '#dffaff')
            .box(k * 0.6, k * 3.4, k * 0.6, '#ffffff')
            .pop();
        }
        field.things.light = light;
      }
      if (v?.zippy.includes(id)) {
        const w = now();
        for (let i = 0; i < 3; i++) {
          const a = w * 5 + i * 2.1;
          r.push()
            .move(Math.cos(a) * 0.42, 0.16 + i * 0.05, Math.sin(a) * 0.42)
            .ry(a)
            .box(0.1, 0.05, 0.05, '#ffe14a')
            .pop();
        }
      }
    },
    draw(_now, _light, at) {
      if (!v) return;
      const all = stands();
      const c = field.cam.position;
      const r = field.things.rig;
      const t = now();
      for (const p of v.players) {
        const b = p.id === myId ? undefined : at(p.id);
        if (b) {
          const q = where.get(p.id);
          if (q) {
            q.x = b.x;
            q.z = b.z;
          } else {
            where.set(p.id, { x: b.x, z: b.z });
          }
        }
      }
      for (const n of v.park) {
        const s = all[n];
        if (!s) continue;
        const far = Math.hypot(s.x - c.x, s.y - c.y, s.z - c.z);
        const high = (s.kind === 'fire' && of(v.lit, FIRE, n) !== undefined) || (s.kind === 'kite' && !!by(n));
        if (
          far > (high ? ANYWHERE : RANGE[s.kind]) ||
          (!high && !field.inView(s.x, s.y + 1, s.z, s.kind === 'rod' ? 8 : 3.4))
        )
          continue;
        field.things.light = lightAt(n, s);
        prop(n, s, r, t, far);
      }
      for (const u of using.values()) {
        const s = all[u.n];
        if (s?.kind === 'rod' && field.inView((s.x + s.float!.x) / 2, s.y + 1, (s.z + s.float!.z) / 2, 8)) {
          field.things.light = lightAt(u.n, s);
          onLine(u, s, r, t);
        }
      }
      // Over whoever has been spotted, for whoever is looking through the glass.
      if (near > 0.5) {
        for (const id of spied) {
          const p = at(id);
          if (!p) continue;
          const k = Math.hypot(p.x - c.x, p.z - c.z) / 60;
          field.things.light = LIT;
          r.reset()
            .move(p.x, p.y + 2.3 + k * 0.4 + (still() ? 0 : Math.sin(t * 5) * 0.08 * k), p.z)
            .ry(Math.atan2(c.x - p.x, c.z - p.z));
          for (const s of [-1, 1])
            r.push()
              .rz(s * 0.8)
              .box(0.09 * k, 0.42 * k, 0.05, '#ff4f5e', 0, 0.16 * k, 0)
              .pop();
        }
      }
      field.things.light = _light;
    },
    finds(x, z) {
      for (const id of spied) {
        const p = where.get(id);
        if (p && Math.abs(p.x - x) < 0.02 && Math.abs(p.z - z) < 0.02) return true;
      }
      return false;
    },
    idle: () => !!mine(),
    worn: () =>
      [own.clean && 'Clean', own.steady && 'Steady aim', own.zip && 'Quick feet'].filter(s => typeof s === 'string'),
    meters() {
      const u = mine();
      const out: Meter[] = [];
      const t = u ? since(u) : 0;
      if (u?.what === S.LOOK) {
        const n = 1 - t / (S.LOOKING * TICK);
        out.push({ label: 'Coin', n: clamp(n, 0, 1), c: '#ffcf3f', low: n < 0.2 });
      }
      if (u?.what === S.TOAST) out.push({ label: 'Toasting', n: clamp(t / (S.TOASTING * TICK), 0, 1), c: '#ffb02e' });
      if (u?.what === S.SOAK) out.push({ label: 'Bathing', n: clamp(t / (S.SOAKING * TICK), 0, 1), c: '#4fd0c4' });
      return out;
    },
    pins: () =>
      charts
        .filter(c => v?.loot[c.i])
        .map(({ x, z }): Pin => ({ x, z, c: '#ffc21a', kind: 'spot', name: 'Rare find' })),
    ask() {
      const m = me();
      const u = mine();
      if (!v || !m) return null;
      if (u) {
        if (u.what === S.WAIT) return since(u) < 1 ? null : 'Wait for the float to go under';
        if (u.what === S.BITE) return `${press()} now!`;
        if (u.what === S.HOLD) return `${press()} to throw it in again`;
        if (u.what === S.LOOK) return 'Look about: whoever you find shows on your side’s map';
        if (u.what === S.LIGHT) return 'Lighting it: everyone will see the smoke';
        if (u.what === S.TOAST) return 'Toasting a marshmallow: keep still';
        if (u.what === S.SOAK) return 'Bathing: when you are clean, the next hit runs off you';
        if (u.what === S.FLY) return 'Your kite shows whoever is about on your side’s map';
        return null;
      }
      if (!m.ground || m.swim || m.drive || m.seat || m.mount || m.rail) return null;
      const all = stands();
      let best = -1;
      let close = Infinity;
      for (const n of v.park) {
        const s = all[n];
        if (!s) continue;
        const d = Math.hypot(s.x - m.x, s.z - m.z);
        if (d < close && d < S.REACH[s.kind] && Math.abs(s.y - m.y) < 1.3) {
          best = n;
          close = d;
        }
      }
      const s = all[best];
      if (!s) return null;
      if ((S.ALONE.includes(s.kind) && by(best)) || (s.float && !lying(s))) return null;
      if (s.kind === 'stall') {
        if (of(v.jugs, JUG, best) === 0) return 'The jug is empty';
        if (own.zip) return null;
      }
      if (s.kind === 'spring' && own.clean) return null;
      if (s.kind === 'fire' && of(v.lit, FIRE, best) !== undefined) return `${press()} to toast a marshmallow`;
      return `${press()} ${DO[s.kind]}`;
    },
  };
};
