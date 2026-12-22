// What Splashdown draws into Paintball's field and says over it: the plane, the way down, the finds and the ring here, and then each part's own (parts.ts).
import type { Extra, Hang } from '../paintball/arena.ts';
import { TICK } from '../../shared/protocol.ts';
import { still } from '../../kit/canvas/motion.ts';
import { forDevice } from '../../kit/input/device.ts';
import { aheadOf, circleOf, isClosing } from '../paintball/ring.ts';
import { mmss } from '../../kit/format.ts';
import { clamp, lerp, angle as turn } from '../../kit/math.ts';
import { ALIVE } from '../paintball/protocol.ts';
import { bagOf } from '../paintball/physics.ts';
import { colorOf } from '../paintball/look.ts';
import { canopy, heap, hung, lying, type Heap, type Shape } from './chute.ts';
import { canJump, heightOver } from './drop.ts';
import { showChests } from './chests/show.ts';
import { showFleet } from './fleet/show.ts';
import { showGadgets } from './gadgets/show.ts';
import { showHorizon } from './horizon/show.ts';
import { showLife } from './sea/life.ts';
import { showLog } from './log/show.ts';
import { showRides } from './rides/show.ts';
import { showSwimmers } from './sea/show.ts';
import type { Mine, Shown, Stage } from './parts.ts';
import { BEYOND, PACE, planeAt, headingOf, secondsOf, standAt } from './flight.ts';
import { GUN_OF, KINDS, NAMES, SLOTS, inAll, isGold, kindOf, type Kind } from './gear.ts';
import { find, plane, smock } from './models.ts';
import { PIECE, crumple, engines, rush, unfurl } from './sounds.ts';
import { LOOT } from './places.ts';
import { NAMED } from './stock.ts';
import { showDrops } from './drops/show.ts';
import { AIR, type Chute, type Own, type View } from './protocol.ts';
import { RADAR, REACH } from './rules.ts';

/** How far off finds are drawn, in metres, and the most at once. */
const SEEN = 75, MOST = 28;
/** Seconds the plane goes on past the far shore before it is gone. */
const GONE = 9;
/** Seconds that how to fly stays up once a canopy is open, and how low it says to flare, in metres. */
const TAUGHT = 9, FLARE = 16;
/** How far up over the jumper the camera looks from, and how far back: falling, then under a canopy. */
const CLOSE = { up: 0.5, back: 4.5 }, WIDE = { up: 2.6, back: 10.5 };
/** Someone in the air as drawn: eased from one view to the next. */
type Flyer = Shape & { seen: number };

/** What each find does for whoever has just picked it up, where its name doesn't say. */
const does = (kind: Kind): string => isGold(kind) ? `${NAMES[kind]}! It holds twice as much and reloads twice as fast` : ({
  paint: 'Paint tin: more for every gun you carry', smock: 'Paint smock: it takes one hit for you',
  wings: `Wings: ${forDevice({ keys: 'press Space', pad: 'press A', touch: 'tap Jump' })} in the air, high up, to fly`,
  boots: 'Spring boots: you jump more than twice as high', radar: `Radar: ${forDevice({ keys: 'your map (Y)', pad: 'your map', touch: 'your map' })} shows everyone within ${RADAR} m`,
  scuba: 'Scuba tank: stay under water as long as you like', fins: 'Fins: you swim nearly twice as fast', key: 'Golden key: it opens a gilded chest',
  jets: `Jetpack: ${forDevice({ keys: 'hold Space', pad: 'hold A', touch: 'hold Jump' })} in the air to fly`, hook: `Grappling hook: ${forDevice({ keys: 'press E', pad: 'press RB', touch: 'tap Hook' })} to throw it at a wall and be pulled there`,
} as Partial<Record<Kind, string>>)[kind] ?? NAMES[kind];
const RARE: readonly Kind[] = ['rpg', 'smock', 'sentry', 'wings', 'boots', 'radar', 'scuba', 'fins', 'jets', 'hook', 'key'];
/** In the order each is asked, whenever only one can answer: match.ts has the same parts in the same order. Those only for looks come last. */
const SHOWS = [showFleet, showRides, showChests, showDrops, showSwimmers, showGadgets, showLog, showLife, showHorizon];

export const ride: Extra['open'] = given => {
  const { field, me, myId, world, left, tell, say } = given;
  let v: View | null = null, t = 0, time = 0;
  const flyers = new Map<number, Flyer>(), heaps = new Map<number, Heap & { at: number }>(), colours = new Map<number, string>();
  /** When the next piece of each noise that goes on is due, and when your canopy opened. */
  let hum = 0, blow = 0, openedAt = 0;
  /** How far round your canopy has taken you. */
  let round = 0;
  /** How many finds they had when last told. */
  let got: number | null = null;
  const mine = () => me() as Mine | null;
  const stage: Stage = { ...given, me: mine, view: () => v, colour: id => colours.get(id) ?? '#f4ecd6', now: () => (still() ? 0 : time) };
  const parts: Shown[] = SHOWS.map(open => open(stage));
  /** The first answer any of them has. */
  const first = <T>(ask: (p: Shown) => T | null | undefined): T | null => { for (const p of parts) { const a = ask(p); if (a !== null && a !== undefined) return a; } return null; };
  /** Which of the ring's circles they have been told of, or null before the first view. */
  let circle: number | null = null;
  /** Eases how someone is drawn toward how they are, `k` of the way. */
  function ease(id: number, a: Shape, k: number) {
    let f = flyers.get(id);
    if (!f) flyers.set(id, f = { ...a, seen: time });
    f.seen = time;
    f.head = turn(f.head + turn(a.head - f.head) * k);
    for (const n of ['open', 'nose', 'bank', 'left', 'right'] as const) f[n] += (a[n] - f[n]) * k;
  }
  /** Down where they landed. It falls if they were seen coming down, and otherwise has been there a while. */
  function lay(c: Chute) {
    const w = world();
    if (heaps.has(c.by) || !w) return;
    const from = flyers.get(c.by);
    heaps.set(c.by, { ...heap(w, c, from ? { ...from } : null), at: from && !still() ? time : -Infinity });
    if (c.by === myId && from) tell(crumple, 0, 0.8);
  }
  function noises(dt: number, m: Mine | null) {
    hum -= dt; blow -= dt;
    if (m?.aboard && hum <= 0) { hum = PIECE / 2; tell(engines, 0, 0.5); }
    if (m?.air && blow <= 0) { blow = PIECE / 2; tell(rush(Math.hypot(m.vx, m.vy, m.vz)), clamp(m.air.bank * 0.4, -0.4, 0.4), 0.8); }
    if (m?.air?.open && !openedAt) { openedAt = time; tell(unfurl); } else if (!m?.air) openedAt = 0;
  }
  const near: { d: number; kind: Kind; x: number; y: number; z: number }[] = [];
  /** Everything lying about. */
  const each = (f: (kind: Kind, x: number, y: number, z: number) => void) => {
    v!.loot.forEach((n, i) => { if (n) f(KINDS[n - 1], ...LOOT[i] as [number, number, number]); });
    for (const d of v!.dropped) f(d.kind, ...d.p);
  };
  return {
    view(next, o) {
      v = next as View;
      for (const p of v.players) colours.set(p.id, colorOf(p));
      const last = (o as Own).got, n = last?.n ?? 0;
      if (last && got !== null && n > got) { const gun = GUN_OF[last.kind]; if (last.more && gun !== undefined) say(`More paint for your ${NAMES[last.kind]}`, false); else say(does(last.kind), isGold(last.kind) || RARE.includes(last.kind)); }
      got = n;
      for (const p of parts) p.view?.(v, o as Own);
      if (v.phase !== 'play') return;
      const ahead = aheadOf(v.ring!, v.left)?.n ?? 0;
      if (circle !== null && ahead > circle) say(`The next ring is on your map${forDevice({ keys: ' (Y)', pad: '', touch: '' })}`, false);
      circle = ahead;
    },
    worn() {
      const m = mine();
      return !m ? [] : [v?.smocks.includes(myId) && 'Smock', m.wings && 'Wings', m.boots && 'Boots', m.radar && 'Radar', m.key && 'Golden key', ...parts.flatMap(p => p.worn?.() ?? [])].filter(s => typeof s === 'string');
    },
    finds(x, z) { const m = mine(); return !!m?.radar && Math.hypot(x - m.x, z - m.z) < RADAR; },
    wings(id) { const m = id === myId ? mine() : null; return m ? !!m.glide : !!v?.gliding.includes(id); },
    frame(dt, tick, part) {
      if (!v) return;
      time += dt;
      const m = mine(), a = m?.aboard;
      // Aboard, it goes by your own controls, otherwise by the moment everyone else is drawn at, and in the countdown it is on its way in. Easing between them, it never jumps.
      const to = v.phase === 'ready' ? -v.left : a ? (a.t - 1 + part) * TICK : Math.max(0, v.aloft - (v.tick - tick)) * TICK;
      t = Math.abs(to - t) > 1 ? to : t + dt + (to - t - dt) * (a && v.phase !== 'ready' ? 1 : Math.min(1, dt * 3));
      for (let i = 0; i < v.air.length; i += AIR) {
        const [id, open, head, nose, bank, left, right] = v.air.slice(i, i + AIR);
        if (id !== myId || !m) ease(id, { open, head, nose, bank, left, right }, 1 - Math.exp(-dt * 11));
      }
      if (m?.air) {
        const was = flyers.get(myId)?.head;
        ease(myId, m.air, 1 - Math.exp(-dt * 28));
        // Falling, they turn to face the way they look, so only a canopy takes the view round with it.
        if (m.air.open && was !== undefined) round += turn(flyers.get(myId)!.head - was);
      }
      for (const c of v.chutes) lay(c);
      // Yours is down as soon as you are, without waiting for word of it.
      if (m?.laid) lay({ by: myId, p: [m.laid[0], m.laid[1], m.laid[2]], yaw: m.laid[3] });
      for (const [id, f] of flyers) if (f.seen < time - 0.5) flyers.delete(id);
      noises(dt, v.phase === 'over' ? null : m);
      for (const p of parts) p.frame?.(dt, tick, part);
    },
    seat(id) {
      const n = v?.aboard.indexOf(id) ?? -1;
      // Once it is under way, your own controls say where you are in it.
      return n >= 0 ? id === myId && v!.phase !== 'ready' ? null : standAt(v!.flight, n, t) : first(p => p.seat?.(id));
    },
    hang(id) {
      const f = flyers.get(id);
      if (!f || f.seen < time) return first(p => p.hang?.(id));
      // Flat on their front, arms out, until the canopy pulls them upright.
      const flat = 1 - clamp(f.open * 2.2, 0, 1), reach = (s: -1 | 1, pulled: number) => [s * lerp(0.36, 0.72, flat), lerp(1.12 - 0.72 * pulled, 0.72, flat), lerp(-0.12, -0.2, flat)] as const;
      return { yaw: f.head, pitch: f.nose - 1.35 * flat, roll: f.bank, hands: [reach(-1, f.left), reach(1, f.right)] } satisfies Hang;
    },
    air() {
      const f = flyers.get(myId);
      if (!mine()?.air || !f) return first(p => p.air?.());
      return { yaw: round, roll: f.open ? f.bank : 0, up: lerp(CLOSE.up, WIDE.up, f.open), back: lerp(CLOSE.back, WIDE.back, f.open) };
    },
    wear(id, r) { if (v?.smocks.includes(id)) smock(r); for (const p of parts) p.wear?.(id, r); },
    draw(now, light, at) {
      if (!v) return;
      const things = field.things, r = things.rig, c = field.cam.position;
      things.light = light;
      if (t < secondsOf(v.flight) + GONE) {
        const p = planeAt(v.flight, t);
        if (field.inView(p.x, p.y + 2, p.z, 18)) plane(r.reset().move(p.x, p.y, p.z).ry(headingOf(v.flight)), still() ? 0.02 : now, v.phase === 'play' && t * PACE > BEYOND);
      }
      for (const [id, f] of flyers) {
        if (!f.open || f.seen < time) continue;
        const p = at(id);
        if (p && field.inView(p.x, p.y + 4, p.z, 7)) canopy(hung(r, p.x, p.y + 1.25, p.z, f), f, colours.get(id) ?? '#f4ecd6', still() ? 0 : now);
      }
      for (const [id, q] of heaps) if (field.inView(q.x, q.y + 2, q.z, 9)) lying(r, q, colours.get(id) ?? '#f4ecd6', time - q.at);
      near.length = 0;
      each((kind, x, y, z) => { const d = Math.hypot(x - c.x, y - c.y, z - c.z); if (d < SEEN && field.inView(x, y + 0.7, z, 1.2)) near.push({ d, kind, x, y, z }); });
      near.sort((p, q) => p.d - q.d);
      things.light = light;
      for (const f of near.slice(0, MOST)) find(r.reset().move(f.x, f.y, f.z), f.kind, still() ? 0 : now);
      for (const p of parts) { things.light = light; p.draw?.(now, light, at); }
      things.light = light;
    },
    ask() {
      const m = mine();
      if (!v || !m || v.phase === 'over') return null;
      if (m.aboard) return canJump(m.aboard) && v.phase === 'play' ? `${forDevice({ keys: 'Press Space', pad: 'Press A', touch: 'Tap Jump' })} to jump out` : 'Jumping starts over the island';
      if (m.air) {
        if (!m.air.open) return `${forDevice({ keys: 'Press Space', pad: 'Press A', touch: 'Tap Jump' })} to open your parachute`;
        const w = world();
        if (w && m.vy < 0 && heightOver(w, m, FLARE) < FLARE) return `${forDevice({ keys: 'Hold S', pad: 'Pull the left stick back', touch: 'Drag back on the left' })} to flare and land softly`;
        return time - openedAt < TAUGHT ? forDevice({ keys: 'A and D steer · W dives · S brakes', pad: 'Left stick steers · Up dives · Down brakes', touch: 'Drag on the left to steer · Up dives · Down brakes' }) : null;
      }
      let here = first(p => p.ask?.());
      if (here) return here;
      const bag = bagOf(m);
      each((kind, x, y, z) => {
        const gun = GUN_OF[kind];
        if (Math.abs(x - m.x) < REACH && Math.abs(z - m.z) < REACH && Math.abs(y - m.y) < 1.3 && gun !== undefined && bag.length >= SLOTS && !bag.some(h => h.gun === gun)) here = `${forDevice({ keys: 'Press G', pad: 'Press Left', touch: 'Tap Take' })} to swap your ${NAMES[kindOf(m)]} for the ${NAMES[kind]}`;
      });
      if (here || inAll(m)) return here;
      return bag.some(inAll) ? forDevice({ keys: 'Out of paint: press Q for another gun', pad: 'Out of paint: press LB for another gun', touch: 'Out of paint: tap another gun' }) : 'Out of paint: find a paint tin or another gun';
    },
    status() {
      if (!v) return '';
      if (v.phase === 'ready') return 'Pick a place to land';
      const alive = v.players.filter(p => p.f & ALIVE).length, ring = v.ring!, sec = left(), next = aheadOf(ring, sec);
      const m = mine(), w = world(), high = m?.air && w ? `${Math.round(heightOver(w, m))} m up · ` : '';
      // How far they have to go to be inside the circle it closes to. The last is only a point, which nobody can be inside.
      const go = m && next?.r ? Math.ceil(Math.hypot(m.x - next.x, m.z - next.z) - next.r) : 0;
      return `${high}${alive} left · ${isClosing(ring, sec) || !circleOf(ring, sec).r ? 'The ring is closing' : `The ring closes in ${mmss(next ? next.wait : sec - ring.s)}`}${go > 0 ? ` · Get ${go} m further in` : ''}`;
    },
    idle() { const m = mine(); return !!m && (!!(m.aboard || m.air) || parts.some(p => p.idle?.())); },
    names: NAMED,
    meters: () => parts.flatMap(p => p.meters?.() ?? []),
    pins: () => parts.flatMap(p => p.pins?.() ?? []),
    gadget: () => first(p => p.gadget?.()),
    blocks: (...way) => { let near: number | null = null; for (const p of parts) { const at = p.blocks?.(...way) ?? null; if (at !== null && (near === null || at < near)) near = at; } return near; },
  };
};
