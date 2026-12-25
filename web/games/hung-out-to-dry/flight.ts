// The game on screen. Fetched with three.js the first time it is opened, so nothing else may import it.
import * as rules from './rules.ts';
import * as L from './land.ts';
import * as physics from './physics.ts';
import * as sounds from './sound/sounds.ts';
import { Aloft } from './flying/aloft.ts';
import { Eye } from './watching/camera.ts';
import { Colors } from './line/colors.ts';
import { Director, reaching } from './watching/director.ts';
import type { Drawn } from './flying/drawn.ts';
import { Ears } from './sound/ears.ts';
import { Engine } from './sound/engine.ts';
import { panels } from './hud/hud.ts';
import { build, type Built } from './scene/island.ts';
import { aim } from './line/line.ts';
import { Moments } from './scene/moments.ts';
import { HOLD, Parade } from './watching/parade.ts';
import { World } from './scene/scene.ts';
import { steering } from './flying/steer.ts';
import { TICK } from '../../shared/protocol.ts';
import { effect, type Kit } from '../../shared/client/audio.ts';
import { padReader } from '../../shared/client/pad.ts';
import { replaying } from '../../shared/client/replay.ts';
import { still } from '../../kit/canvas/motion.ts';
import type { Context, Screen } from '../../kit/game.ts';
import { onKey } from '../../kit/input/guard.ts';
import { clamp, lerp } from '../../kit/math.ts';
import { isRobot, robotName } from '../../kit/robots.ts';
import { el } from '../../kit/ui/dom.ts';

/** Your own laundry shrinks away from here to here as it nears the camera. */
const HIDE = [7, 13] as const;
/**
 * `off` is how far it is drawn from its real way, which it soon joins, and `guess` whether it was fired here and the
 * server hasn't said yet where it really goes.
 */
type Shot = {
  by: number;
  x: number;
  y: number;
  z: number;
  v: rules.Vec;
  t: number;
  said: boolean;
  off: rules.Vec;
  guess: boolean;
};
/**
 * On its way into the hoop. `by` is whose it was, if they are seen from behind: it goes on ahead through the hoop with
 * them, `p` being from their plane, as whoever is that near is past the hoop before it could get there.
 */
type Flying = {
  n: number;
  wait: number;
  p: rules.Vec;
  kind: number;
  seed: number;
  t: number;
  to: number;
  by: number | null;
};
/** On its way from where it hung, or fell, to piece `i` of someone's line. */
type Whisk = { id: number; i: number; p: rules.Vec; t: number };
const WHISK = 0.42;
const POUR = 0.55;
/** How far ahead of the plane it goes, and how wide round it. */ const ON = 17;
const ROUND = 7.5;
/** The lap of honor, and until it starts, how everyone flies on. */
type Lap = { t: number; parade: Parade; bodies: Map<number, physics.Body>; on: boolean };

export async function flight(
  ctx: Context<rules.Settings, rules.Input>,
  say: (words: string | null, part?: number) => void,
): Promise<Screen<rules.View, rules.Own> | null> {
  const { myId, signal, spectating } = ctx;
  // ---- the world, a slice at a time, so the page stays alive ----
  const canvas = document.createElement('canvas');
  canvas.tabIndex = -1;
  canvas.setAttribute('aria-label', 'Planes over an island');
  const world = new World(canvas, on => say(on ? 'The graphics stopped. Waiting for them to come back…' : null));
  signal.addEventListener('abort', () => world.dispose());
  say('Hanging out the washing…');
  sounds.rehearse();
  const it = build();
  let land: Built | null = null;
  for (let t = performance.now(); !land;) {
    const r = it.next();
    if (r.done) {
      land = r.value;
      break;
    }
    if (performance.now() - t > 24) {
      say('Hanging out the washing…', r.value);
      await new Promise(f => setTimeout(f));
      t = performance.now();
      if (signal.aborted) return null;
    }
  }
  if (signal.aborted) return null;
  world.setLand(land);
  const box = el('div', 'hd-box', canvas);
  ctx.stage.append(box);
  // ---- state ----
  const engine = new Engine(signal);
  const ears = new Ears(signal, engine);
  const director = new Director();
  const pegs = L.pegs();
  const colors = new Colors();
  let snap: rules.View | null = null;
  let own: rules.Own = { ack: 0, me: null, pins: 0, pinIn: 0, out: 0, life: 0 };
  let lap: Lap | null = null;
  const shots: Shot[] = [];
  const flying: Flying[] = [];
  const whisks: Whisk[] = [];
  /**
   * Our own pins that were over here before the server said a word about them, on a very slow connection. They have
   * been seen and heard already.
   */
  let unsaid = 0;
  let lastTick = 0;
  let wasBoost = false;
  let wasRoll = 0;
  let wasDry = false;
  let wasPins = rules.PINS;
  let wasSafe = false;
  let wrecked = false;
  let pinAt = 0;
  let watched = 0;
  let ready = false;
  let started = false;
  const eye = new Eye(world.cam);
  const cam = eye.at;
  const moments = new Moments(world);
  const sky = new Aloft(spectating ? null : myId, {
    happened(e, was, held) {
      snap = sky.shown;
      happen(e, was, held);
    },
    renamed(from, to) {
      for (const a of [colors, moments, world.planes, world.washing]) a.renamed(from, to);
    },
    gone(id) {
      moments.gone(id);
    },
  });
  const { all, ahead } = sky;
  const who = (id: number) =>
    isRobot(id)
      ? robotName(rules.NAMES, id)
      : (ctx.players().find(p => p.id === id)?.name ?? (snap?.deeds?.find(d => d.id === id)?.name || 'Someone'));
  const you = (id: number) => (id === myId ? 'You' : who(id));
  const plane = (id: number) => snap?.players.find(p => p.id === id);
  const steer = steering(
    ctx,
    canvas,
    box,
    () => !spectating && !!snap && snap.phase !== 'over',
    words => hud.say(words),
  );
  const hud = panels(
    ctx,
    canvas,
    world.cam,
    cam,
    () => steer,
    who,
    (id, i, kind) => colors.worn(id, i, kind),
  );
  /** Heard at once, quieter the further off. */
  function sound(make: (vol: number) => (k: Kit) => void, p: readonly number[], reach = 260) {
    const dx = p[0] - cam.x;
    const dy = p[1] - cam.y;
    const dz = p[2] - cam.z;
    const d = Math.hypot(dx, dy, dz);
    const vol = (1 - d / reach) ** 1.5;
    if (d < reach && vol > 0.04)
      effect(make(vol), snap!.clock - 0.2, (dx * Math.cos(cam.yaw) - dz * Math.sin(cam.yaw)) / Math.max(1, d));
  }
  const tell = (s: (k: Kit) => void) => effect(s, snap!.clock - 0.2);
  world.wreck.landed = (wheel, sea, hard, at) =>
    sound(v => sounds.clatter(sea ? 'sea' : wheel ? 'wheel' : 'stick', hard, v), at, 160);

  /** It is larger than whatever else the page says there (style.css). */
  const go = (on: boolean) => {
    ctx.banner(on ? 'Go!' : '');
    ctx.stage.toggleAttribute('data-go', on);
  };
  function view(v: rules.View, o: rules.Own) {
    const was = snap;
    const going = v.phase === 'play';
    const { life } = ahead;
    own = o;
    sky.view(v, o, performance.now() / 1000);
    v = snap = sky.shown!;
    if (o.life !== life && o.me) {
      unsaid = 0;
      eye.cut();
      if (life) tell(sounds.back);
    }
    colors.settle(v.players, sky.loose);
    settled();
    const left = Math.ceil(v.left);
    if (((going && left <= 10) || v.phase === 'ready') && left !== lastTick) tell(sounds.tick);
    lastTick = left;
    if (was?.phase === 'ready' && going) go(true);
    else if (!going || v.left < ctx.settings.minutes * 60 - 1) go(false);
    hud.view(v, { id: watched, what: `Watching ${who(watched)}`, auto: director.auto });
    steer.show(going);
  }
  /** The newest are the last on the line. */
  function settled() {
    for (const p of snap!.players) {
      let n = p.kinds.length;
      for (let i = whisks.length - 1; i >= 0; i--) {
        if (whisks[i].id === p.id && whisks[i].i < 0) whisks[i].i = Math.max(0, --n);
      }
    }
  }
  /** The one place everything that happens is answered: what is heard, what is said, what is seen and what is felt. */
  function happen(e: rules.Event, was: rules.View | null, held: number) {
    // What nobody saw would all be seen at once by whoever looks again.
    const show = !replaying() && !document.hidden;
    const d = 'id' in e ? all.get(e.id) : undefined;
    if (e.e === 'take' || e.e === 'catch') {
      const n = plane(e.id)?.kinds.length ?? 1;
      const what = e.e === 'take' ? sounds.take : sounds.grab;
      colors.took(e.id, e.p, e.e === 'catch', snap!.time);
      if (e.id === myId) tell(what(n));
      else sound(v => what(n, v * 0.5), e.p, 120);
      if (show) {
        moments.take(e.p, e.e === 'catch');
        whisks.push({ id: e.id, i: -1, p: e.p, t: 0 });
      }
    } else if (e.e === 'cut') {
      colors.lost(e.on, e.n, sky.loose, held);
      if (e.on === myId || e.by === myId) tell(sounds.cut(e.on === myId));
      else sound(v => sounds.cut(false, v), e.p);
      if (show) {
        moments.cut(e.p, e.n, all.get(e.by));
      }
      if (e.by === myId) {
        hud.say(`You cut ${e.n} off ${who(e.on)}`, 'good');
        eye.knock(0.35);
      } else if (e.on === myId) {
        hud.say(`${who(e.by)} cut ${e.n} off you`, 'bad');
        eye.knock(0.8);
      }
      if (show) ctx.feed(`${you(e.by)} cut ${e.n} off ${e.on === myId ? 'you' : who(e.on)}`);
      director.happened(e.by);
    } else if (e.e === 'crash') {
      colors.lost(e.id, e.n, sky.loose, held);
      if (e.id !== myId) sound(sounds.crash, e.p, 340);
      if (e.id !== myId || !wrecked) wreck(e.id, e.p, e.n, show);
    } else if (e.e === 'bank') {
      if (e.id === myId) {
        tell(sounds.bank(e.n));
        hud.gain(e.n);
        eye.knock(0.4);
      } else {
        sound(v => sounds.bank(e.n, v), e.p, 400);
      }
      if (show) {
        const p = plane(e.id);
        const kinds = was?.players.find(q => q.id === e.id)?.kinds ?? '';
        const gap = Math.min(0.035, 0.5 / e.n);
        ctx.feed(`${you(e.id)} delivered ${e.n}`);
        moments.bank(e.p, e.n, d, p?.color ?? 0, L.spots()[snap!.hoop.at].yaw);
        const by = e.id === watched && chased() ? e.id : null;
        const [ox, oy, oz] = by !== null && d ? [d.x, d.y, d.z] : [0, 0, 0];
        if (d) {
          for (let i = 0; i < e.n; i++) {
            const kind = +(kinds[i] ?? i % L.KINDS);
            flying.push({
              n: i,
              wait: i * gap,
              p: [(d.hang[3 + i * 3] ?? d.x) - ox, (d.hang[4 + i * 3] ?? d.y) - oy, (d.hang[5 + i * 3] ?? d.z) - oz],
              kind,
              seed: colors.worn(e.id, i, kind),
              t: 0,
              to: snap!.hoop.at,
              by,
            });
          }
        }
      }
      colors.lost(e.id, e.n, [], held);
    } else if (e.e === 'pin') {
      const mine = e.id === myId && shots.find(s => s.guess);
      if (mine) aimed(mine, e.p, e.v);
      else if (e.id === myId && unsaid) {
        unsaid--;
      } else {
        if (e.id === myId) tell(sounds.pin());
        else sound(sounds.pin, e.p);
        if (show) shoot(e.id, e.p, e.v, false);
      }
    } else if (e.e === 'warn') tell(sounds.warn);
    else if (e.e === 'move') {
      tell(sounds.move);
      if (show && was) moments.move(L.spots()[was.hoop.at], L.spots()[snap!.hoop.at]);
    } else if (e.e === 'scrape') {
      if (e.id === myId) {
        tell(sounds.scrape());
        eye.knock(0.45);
      } else {
        sound(sounds.scrape, e.p, 140);
      }
      if (show) moments.scrape(e.p, d);
    } else if (e.e === 'splash') {
      if (e.id === myId) tell(sounds.splash());
      else sound(sounds.splash, e.p, 160);
      if (show) moments.splash(e.p, d);
    }
  }

  /** Our own is seen as soon as it happens here, as the server always says the same a moment later. */
  function wreck(id: number, at: rules.Vec, n: number, show: boolean) {
    const p = plane(id);
    if (id === myId) {
      tell(sounds.crash());
      eye.knock(1);
    }
    if (show) moments.crash(at, id, n, all.get(id), p?.color ?? 0, p?.team ?? rules.SOLO);
  }
  function shoot(by: number, p: rules.Vec, v: rules.Vec, guess: boolean) {
    moments.pin(p, v);
    shots.push({ by, x: p[0], y: p[1], z: p[2], v, t: 0, said: false, off: [0, 0, 0], guess });
  }
  /** Whoever's line we could cut. */
  const foes = () => {
    const mine = plane(myId);
    return mine
      ? snap!.players
          .filter(p => rules.rivals(mine, p) && !(p.f & rules.SAFE) && p.kinds && sky.drawn(p.id).on)
          .map(p => sky.drawn(p.id))
      : [];
  };
  /** The way our own pin really goes, by where the server had the line it goes for. */
  function aimed(s: Shot, p: rules.Vec, v: rules.Vec) {
    const now: rules.Vec = [s.x, s.y, s.z];
    s.off = now.map((q, i) => q + s.v[i] * s.t - p[i] - v[i] * s.t) as rules.Vec;
    [s.x, s.y, s.z] = p.map((q, i) => q + s.off[i]);
    s.v = v;
    s.guess = false;
  }
  const round = (v: number) => Math.round(v * 64) / 64;
  function tick() {
    const { k, fired } = steer.controls();
    if (fired && !own.pins && own.me) tell(sounds.empty);
    if (spectating) {
      const pad = pads();
      if (pad?.hit('right', 'RB')) cycle(1)();
      else if (pad?.hit('left', 'LB')) cycle(-1)();
      else if (pad?.hit('A')) free();
    }
    if (spectating || !snap) return;
    const c = { ...k, x: round(k.x), y: round(k.y) };
    const going = snap.phase === 'play';
    if (!going) return;
    ctx.send({ ...sky.tick(c), at: Math.round(sky.moment * 100) });
    settled();
    const me = ahead.me;
    // Whoever steers with the mouse comes back flying straight, not the way that they crashed.
    if (!me) {
      wasBoost = wrecked = false;
      wasRoll = 0;
      steer.center();
      return;
    }
    if (ahead.crashed && !wrecked) wreck(myId, [me.x, me.y, me.z], plane(myId)?.kinds.length ?? 0, true);
    wrecked = ahead.crashed;
    // Our own pins leave at once.
    pinAt = Math.max(0, pinAt - TICK);
    if (k.fire && !pinAt && !ahead.crashed && own.pins > shots.filter(s => s.guess).length) {
      pinAt = rules.PIN_REST;
      tell(sounds.pin());
      shoot(myId, [me.x, me.y, me.z], aim(me, foes()), true);
    }
    const on = physics.boosting(me, k);
    if (on && !wasBoost) tell(sounds.boost);
    if (me.roll > wasRoll + 0.5) tell(sounds.roll);
    if (me.dry && !wasDry) tell(sounds.spent);
    if (own.pins > wasPins) tell(sounds.reload);
    const safe = !!((plane(myId)?.f ?? 0) & rules.SAFE);
    if (wasSafe && !safe) tell(sounds.bare);
    wasBoost = on;
    wasRoll = me.roll;
    wasDry = me.dry;
    wasPins = own.pins;
    wasSafe = safe;
  }

  // ---- every frame ----
  /** Seconds until the match starts, evenly, however views come. */
  const until = () => (snap!.phase === 'ready' ? Math.max(0, snap!.time + snap!.left - sky.time) : 0);
  /** Once it is over everyone flies on for a moment, and then there is the lap of honor. */
  function honor(dt: number) {
    const { players, teams } = snap!;
    if (!lap) {
      // Whoever has only just come has seen nobody fly, and has nothing to wait for.
      lap = { t: ready ? 0 : HOLD, parade: new Parade(players, teams), bodies: new Map(), on: false };
      for (const [id, d] of all) {
        if (d.on)
          lap.bodies.set(id, {
            ...physics.newBody(d.x, d.y, d.z, d.yaw),
            pitch: d.pitch,
            w: d.w,
            v: d.v,
            roll: d.roll,
            side: d.side,
          });
      }
      wasBoost = false;
    }
    lap.t += Math.min(dt, 0.1);
    const start = !lap.on && lap.t >= HOLD;
    const t = lap.t - HOLD;
    if (start) {
      lap.on = true;
      tell(sounds.honor);
      world.hoops.hide();
      const p = lap.parade.at(lap.parade.lead, 1.5);
      if (!replaying()) {
        for (let i = 0; i < world.puffs.some(40); i++) moments.afloat(p.x, p.y, p.z, 34);
      }
    }
    for (const p of players) {
      const d = sky.drawn(p.id);
      const b = lap.bodies.get(p.id);
      d.flags = 0;
      if (!lap.on) {
        if (b && !physics.step(b, physics.IDLE, Math.min(dt, 0.05)))
          Object.assign(d, { x: b.x, y: b.y, z: b.z, yaw: b.yaw, pitch: b.pitch, w: b.w, roll: b.roll });
        d.on &&= !!b;
      } else {
        if (start) {
          d.trail.reset();
          for (let k = 100; k > 0; k--) {
            const q = lap.parade.at(p.id, t - k / 30);
            d.trail.push(q.x, q.y, q.z);
          }
          d.life = -2;
        }
        Object.assign(d, lap.parade.at(p.id, t), { roll: 0, v: physics.CRUISE, on: true });
      }
      if (!d.on) continue;
      d.trail.push(d.x, d.y, d.z);
      d.trail.hang(d.x, d.y, d.z, (lap.on ? lap.parade.line(p.id) : p.kinds).length, d.hang);
    }
    if (lap.on && !still() && Math.random() < dt * 9) {
      const p = lap.parade.at(lap.parade.lead, t + 1.4);
      moments.afloat(p.x, p.y, p.z, 26);
    }
  }
  function place(now: number, dt: number, part: number) {
    const over = snap!.phase === 'over';
    sky.frame(performance.now() / 1000, dt, part, !over);
    snap = sky.shown!;
    colors.settle(snap.players, sky.loose);
    if (over) {
      honor(dt);
      return;
    }
    const bob = still() ? 0 : clamp((until() - 0.25) * 1.6, 0, 1);
    if (bob) {
      for (const p of snap.players) {
        const d = sky.drawn(p.id);
        // Until the start they hold their places in the row like boats at a mooring, and are back in them by then.
        d.y += Math.sin(now * 1.9 + p.id * 2.1) * 0.55 * bob;
        d.x += Math.sin(now * 1.1 + p.id) * 0.5 * bob;
        d.w = Math.sin(now * 1.4 + p.id * 1.7) * 0.16 * bob;
        d.pitch = Math.cos(now * 1.9 + p.id * 2.1) * 0.05 * bob;
      }
    }
  }
  /**
   * How much of something shows, which is none right in front of the camera. `keen` is how much sooner it goes than
   * laundry on a line.
   */
  const clear = (x: number, y: number, z: number, keen = 1) =>
    clamp((Math.hypot(x - cam.x, y - cam.y, z - cam.z) - HIDE[0] * keen) / ((HIDE[1] - HIDE[0]) * keen), 0, 1);
  /** Lets go of what has been going on for longer than it lasts, in place, as this is every frame. */
  function aged(a: { t: number; wait?: number }[], dt: number, life: number) {
    let n = 0;
    for (const q of a) {
      if ((q.t += dt) < life + (q.wait ?? 0)) a[n++] = q;
    }
    a.length = n;
  }
  function whisked(id: number, i: number) {
    for (const w of whisks) {
      if (w.id === id && w.i === i) return w;
    }
    return null;
  }
  /** Which color a piece on a line is, unless it is still on its way there. */
  const dress = (id: number, i: number, kind: number) => (whisked(id, i) ? -1 : colors.worn(id, i, kind));
  function paint(now: number, dt: number) {
    // Things go where they are going, but nothing whirls for whoever would rather it didn't.
    const { washing } = world;
    const over = !!lap?.on;
    const spin = still() ? 0 : 1;
    world.begin();
    aged(whisks, dt, WHISK);
    for (const p of snap!.players) {
      const d = sky.drawn(p.id);
      if (!d.on) continue;
      const own = p.id === watched && !over;
      const fast = !!(d.flags & rules.BOOSTING) || (own && !spectating && wasBoost);
      const kinds = over ? lap!.parade.line(p.id) : p.kinds;
      world.wreck.gone(p.id);
      world.planes.put(p, d, physics.lean(d), fast, dt);
      moments.fly(p.id, d, dt, fast, own && chased());
      washing.trail(p.id, d, kinds, own || over ? HIDE : null, fast, dt, dress);
      for (const w of whisks) {
        if (w.id === p.id && w.i >= 0 && w.i < kinds.length) {
          // Snatched to the front of the line, and then down it to its place.
          const i = w.i;
          const kind = +kinds[i];
          const u = w.t / WHISK;
          const g = 1 - (1 - Math.min(1, u * 1.5)) ** 2;
          const j = lerp(Math.min(i, 1), i, clamp((u - 0.45) / 0.55, 0, 1) ** 2);
          const a = 3 + Math.floor(j) * 3;
          const b = Math.min(3 + i * 3, a + 3);
          const f = j % 1;
          const X = lerp(w.p[0], lerp(d.hang[a], d.hang[b], f), g);
          const Y = lerp(w.p[1], lerp(d.hang[a + 1], d.hang[b + 1], f), g) + Math.sin(g * Math.PI) * 1.6;
          const Z = lerp(w.p[2], lerp(d.hang[a + 2], d.hang[b + 2], f), g);
          const q = clear(X, Y, Z);
          if (q > 0.02)
            washing.laundry({
              kind,
              x: X,
              y: Y,
              z: Z,
              yaw: Math.atan2(cam.x - X, cam.z - Z) + (1 - u) * 7 * spin,
              roll: Math.sin(u * Math.PI) * 1.3 * spin,
              size: lerp(2.6, 1.5, u) * q,
              seed: colors.worn(p.id, i, kind),
              blow: -1.6 * (1 - u) - 0.5,
              held: true,
            });
        }
      }
    }
    const { hoop, pegs: bits } = snap!;
    for (let i = 0; i < pegs.length; i++) {
      if (rules.hung(bits, i)) washing.peg(i, now, dt);
    }
    if (!over) {
      for (const l of sky.loose) washing.drop(l, sky.fall(l), colors.dropped(l));
    }
    aged(flying, dt, POUR);
    for (const f of flying) {
      // In a spiral, along with the plane that brought it to a place ahead of that, or if nobody did, to the middle of
      // the hoop. Without the spiral it goes under the wing, not through it.
      const d = f.by === null ? null : all.get(f.by);
      const to = L.spots()[f.to];
      const yaw = d?.yaw ?? to.yaw;
      if (d === undefined || (d && !d.on)) continue;
      const u = clamp((f.t - f.wait) / POUR, 0, 1);
      const g = u * u * (3 - 2 * u);
      const a = f.n * 0.9 + u * 7;
      const r = Math.sin(u * Math.PI) * (d ? ROUND : 4.5) * spin;
      const ox = d?.x ?? 0;
      const oy = d?.y ?? 0;
      const oz = d?.z ?? 0;
      const up = d ? (spin ? 0 : -4) : 2;
      const x = lerp(ox + f.p[0], d ? ox - Math.sin(yaw) * ON : to.x, g) + Math.cos(a) * r * Math.cos(yaw);
      const y = lerp(oy + f.p[1], d ? oy : to.y, g) + Math.sin(u * Math.PI) * up + Math.sin(a) * r;
      const z = lerp(oz + f.p[2], d ? oz - Math.cos(yaw) * ON : to.z, g) - Math.cos(a) * r * Math.sin(yaw);
      const k = clear(x, y, z, d ? 1.2 : 1.9);
      if (k > 0.02)
        washing.laundry({
          kind: f.kind,
          x,
          y,
          z,
          yaw: now * 6 * spin + f.n,
          roll: u * 5 * spin,
          size: (1.5 + Math.sin(u * Math.PI) * 0.7) * (1 - u ** 4) * k,
          seed: f.seed,
          blow: 0.6,
        });
    }
    for (const s of shots) {
      if (s.guess && s.t + dt >= rules.PIN_LIFE) unsaid++;
    }
    aged(shots, dt, rules.PIN_LIFE);
    for (const s of shots) {
      const j = 1 - Math.exp(-dt * 12);
      s.x -= s.off[0] * j;
      s.y -= s.off[1] * j;
      s.z -= s.off[2] * j;
      for (let i = 0; i < 3; i++) s.off[i] -= s.off[i] * j;
      const k = s.t;
      const x = s.x + s.v[0] * k;
      const y = s.y + s.v[1] * k + 1.8 * Math.exp(-k * 7);
      const z = s.z + s.v[2] * k;
      const d = all.get(s.by);
      const out = Math.min(1, k * 12);
      washing.clothespin(
        x,
        y,
        z,
        Math.atan2(-s.v[0], -s.v[2]),
        Math.atan2(s.v[1], Math.hypot(s.v[0], s.v[2])),
        now * 14 * spin,
      );
      moments.twang(s, k, out, d);
    }
    if (!over) {
      const me = plane(watched);
      const n = me?.kinds.length ?? 0;
      const at = L.spots()[hoop.at];
      const going = hoop.left < rules.WARN;
      world.hoops.put(at, going ? L.spots()[hoop.next] : null, hoop.left, n > 0, now, dt);
      if (!replaying()) moments.lather(at, going ? 5 + (rules.WARN - hoop.left) * 1.6 : n ? 5 : 0, dt);
    }
    moments.update(dt);
  }
  /** Whoever is watched is seen from behind. */
  const chased = () => !spectating || director.shot === 'chase';
  const subjects = () =>
    snap!.players.map(p => {
      const d = all.get(p.id);
      return { id: p.id, n: p.kinds.length, on: !!d?.on, soon: d ? reaching(d, L.spots()[snap!.hoop.at]) : Infinity };
    });
  const nobody = new Map<number, Drawn>();
  function look(now: number, dt: number) {
    const hoop = L.spots()[snap!.hoop.at];
    const choosing = spectating && !lap?.on && snap!.phase !== 'over';
    const choose = () => {
      if (eye.lost) {
        eye.lost = false;
        director.lost();
      }
      director.watch(subjects(), hoop, now);
      watched = director.who;
    };
    const see = (dt: number) => {
      const d = all.get(watched);
      eye.look(dt, {
        who: watched,
        d,
        fast: watched === myId && !spectating ? wasBoost : !!((d?.flags ?? 0) & rules.BOOSTING),
        hoop,
        shot: spectating ? director.shot : 'chase',
        others: spectating ? all : nobody,
        fallen: d?.on ? null : world.wreck.pilot(watched),
        left: spectating ? 0 : until(),
        lap: lap?.on ? lap.parade.front : 0,
      });
    };
    if (lap?.on) watched = lap.parade.lead;
    else if (!spectating) watched = myId;
    if (choosing) choose();
    see(dt);
    // Another shot takes over at once from one that can't be had any more, or there would be a flash of the view from
    // behind.
    if (choosing && eye.lost) {
      choose();
      see(0);
    }
  }
  // ---- over it all ----
  const gaps = new Map<number, { far: number; said: boolean }>();
  function frame(now: number, dt: number, part: number) {
    if (!snap || signal.aborted) return;
    const w = box.clientWidth;
    const ht = box.clientHeight;
    place(now, dt, part);
    look(now, dt);
    paint(now, dt);
    world.render(dt, w, ht);
    hud.frame(w, ht, { snap, all, watched, apart: spectating && director.hoop, me: ahead.me, own });
    const d = all.get(watched);
    const left = until();
    const idle = snap.phase === 'ready';
    if (idle && !started && !spectating && left < 2.75) {
      started = true;
      tell(sounds.start);
    }
    engine.set(
      d?.on && !director.hoop && (snap.phase === 'play' || (idle && left < 1.35)) ? d.v / physics.CRUISE : 0,
      wasBoost || !!((d?.flags ?? 0) & rules.BOOSTING),
      plane(watched)?.kinds.length ?? 0,
      idle,
    );
    ears.frame(dt, cam, snap, all, director.hoop || snap.phase === 'over' ? 0 : watched, watched);
    for (const p of snap.players) {
      // Heard as it goes by, at its nearest.
      const o = all.get(p.id);
      if (!o?.on || p.id === watched) {
        gaps.delete(p.id);
        continue;
      }
      const far = Math.hypot(o.x - cam.x, o.y - cam.y, o.z - cam.z);
      const was = gaps.get(p.id);
      if (was && was.far < 42 && far > was.far && !was.said) {
        was.said = true;
        sound(v => sounds.pass(Math.min(1, v * 1.3)), [o.x, o.y, o.z], 70);
      }
      gaps.set(p.id, { far, said: !!was?.said && far < 80 });
    }
    for (const q of shots) {
      if (!q.said && q.by !== myId) {
        const k = q.t;
        const x = q.x + q.v[0] * k;
        const y = q.y + q.v[1] * k;
        const z = q.z + q.v[2] * k;
        if (Math.hypot(x - cam.x, y - cam.y, z - cam.z) < 22) {
          q.said = true;
          sound(sounds.whizz, [x, y, z], 60);
        }
      }
    }
    if (!ready) {
      ready = true;
      say(null);
    }
  }
  const cycle = (by: number) => () => {
    if (snap) director.step(subjects(), by);
  };
  const free = () => director.free();
  if (spectating) {
    onKey(signal, { ArrowRight: cycle(1), KeyD: cycle(1), ArrowLeft: cycle(-1), KeyA: cycle(-1), Space: free });
    canvas.addEventListener('click', cycle(1), { signal });
  }
  const pads = padReader();
  // For measuring and looking from outside (scripts/hung-out-visit.ts).
  (globalThis as { hungOutToDry?: unknown }).hungOutToDry = {
    sky,
    cam,
    stats: () => world.stats(),
    from: (at: number[] | null) => {
      eye.from = at;
    },
  };
  return { view, tick, frame, /** Back on a new connection to the same match. */ rejoined: () => sky.rejoined() };
}
