// What is drawn into the field and said over it that a level hasn't: the plane, the way down, the finds and the ring
// here, and then each part's own (parts.ts).
import type { Aloft, Given, Hang } from './screen/given.ts';
import type { Solid } from '../../engine/behind.ts';
import type { Light } from '../../kit/three/boxes.ts';
import type { Rig } from '../../kit/three/rig.ts';
import type { World } from '../../engine/world.ts';
import type { Control, Vec } from '../../engine/control.ts';
import type { Item } from './fight/numbers.ts';
import { showSoak } from './soak/show.ts';
import { TICK } from '../../shared/protocol.ts';
import { still } from '../../kit/canvas/motion.ts';
import { forDevice } from '../../kit/input/device.ts';
import { aheadOf, circleOf, isClosing } from './fight/ring.ts';
import { mmss } from '../../kit/format.ts';
import { clamp, lerp, angle as turn } from '../../kit/math.ts';
import { ALIVE } from './fight/messages.ts';
import { bagOf } from './fight/guns.ts';
import { colorOf } from './screen/look.ts';
import { canopy, heap, hung, lying, type Heap, type Shape } from './chute.ts';
import { canJump, heightOver, over } from './drop.ts';
import { showArms } from './arms/show.ts';
import { showBalloons } from './balloons/show.ts';
import { showBand } from './band/show.ts';
import { showCompass } from './compass.ts';
import { showChests } from './chests/show.ts';
import { showRailway } from './railway/show.ts';
import { showFleet } from './fleet/show.ts';
import { showFolk } from './folk/show.ts';
import { showForage } from './forage/show.ts';
import { showGadgets } from './gadgets/show.ts';
import { showHorizon } from './horizon/show.ts';
import { showHunt } from './hunt/show.ts';
import { showLife } from './sea/life.ts';
import { showRides } from './rides/show.ts';
import { showSteeds } from './steeds/show.ts';
import { showSwimmers } from './sea/show.ts';
import { showWildlife } from './wildlife/show.ts';
import { showWave } from './wave/show.ts';
import { showAvalanche } from './tempest/avalanche-show.ts';
import { showTwister } from './tempest/twister-show.ts';
import { showToys } from './toys/show.ts';
import { plainly, type Mine, type Seat, type Shown, type Spot, type Stage } from './parts.ts';
import { fromHold, planeAt, headingOf, rampAt, secondsOf } from './flight.ts';
import { GUN_OF, KINDS, NAMES, ODD_GUNS, inAll, isGold, isPocketed, kindOf, type Kind } from './gear.ts';
import { around } from './hold.ts';
import { find, plane, smock } from './models.ts';
import { PIECE, crumple, engines, rush, unfurl } from './sounds.ts';
import { LOOT } from './places.ts';
import { NAMED } from './stock.ts';
import { showDrops } from './drops/show.ts';
import { showPark } from './parklife/show.ts';
import { DAYS, isCalled } from './twists/days.ts';
import { showTwist } from './twists/show.ts';
import { showVisitors } from './visitors/show.ts';
import { showDress } from './dress/show.ts';
import { showTrip } from './finale/show.ts';
import { showSkies } from './skies/show.ts';
import { DAYS as SKIES } from './skies/days.ts';
import { Air } from './radio/air.ts';
import { voice } from './radio/sounds.ts';
import { showGulls } from './gull/show.ts';
import { showSound } from './sound/show.ts';
import { showWardrobe } from './wardrobe/show.ts';
import { showPals } from './pals/show.ts';
import { ABOARD, AIR, USE_FIND, type Chute, type Own, type View } from './protocol.ts';
import { RADAR, REACH } from './rules.ts';
import { itemOf, kindIn } from './slots.ts';
import { like, likes } from './order.ts';

/** Each eighth of a turn, from straight ahead round to the right: an arrow for it, and words. */
const WAYS = [
  ['↑', 'straight ahead'],
  ['↗', 'ahead, to your right'],
  ['→', 'to your right'],
  ['↘', 'behind you, to your right'],
  ['↓', 'right behind you'],
  ['↙', 'behind you, to your left'],
  ['←', 'to your left'],
  ['↖', 'ahead, to your left'],
];
/** How far off finds are drawn, in metres, and the most at once. */
const SEEN = 75;
const MOST = 28;
/** Seconds the plane goes on past the far shore before it is gone. */
const GONE = 9;
/** Seconds that how to fly stays up once a canopy is open, and how low it says to nose up, in metres. */
const TAUGHT = 9;
const FLARE = 16;
/**
 * How far up over the jumper the camera looks from, and how far back: just out of the plane, then under a full canopy.
 */
const CLOSE = { up: 0.5, back: 4.5 };
const WIDE = { up: 2.6, back: 10.5 };
/** Someone in the air as drawn: eased from one view to the next. */
type Flyer = Shape & { seen: number };
/** Someone in the plane as drawn: where they are in its hold, and how fast they go about in it. */
type Rider = { x: number; y: number; z: number; vx: number; vz: number; seen: number };

/** What each find does for whoever has just picked it up, where its name doesn't say. */
const does = (kind: Kind): string =>
  isGold(kind)
    ? `${NAMES[kind]}! It holds twice as much and reloads twice as fast`
    : ((
        {
          paint: 'Water jug: more for every gun you carry',
          smock: 'Raincoat: it takes the first of a soaking for you',
          wings: `Wings: ${forDevice({ keys: 'press Space', pad: 'press A', touch: 'tap Jump' })} in the air, high up, to fly`,
          boots: 'Spring boots: you jump more than twice as high',
          radar: `Radar: ${forDevice({ keys: 'your map (Y)', pad: 'your map (View button)', touch: 'your map' })} shows everyone within ${RADAR} m`,
          scuba: 'Scuba tank: stay under water as long as you like',
          fins: 'Fins: you swim nearly twice as fast',
          key: `Golden key: ${forDevice({ keys: 'your map (Y) shows what it opens', pad: 'your map (View button) shows what it opens', touch: 'your map shows what it opens' })}`,
          jets: `Jetpack: ${forDevice({ keys: 'hold Space', pad: 'hold A', touch: 'hold Jump' })} in the air to fly`,
          hook: `Grappling hook: ${forDevice({ keys: 'press E', pad: 'press RB', touch: 'tap Hook' })} to throw it at a wall and be pulled there`,
          blunderbuss: 'Blunderbuss: get close',
          bouncer: 'Bouncer: shoot it round corners',
          bubbles: 'Bubble Blower: leave some where they will walk',
          slingshot: 'Slingshot: nobody hears it',
          smoke: 'Smoke pots: nobody sees through the cloud',
          duck: 'Decoy ducks: robots and radars take one for you',
          pad: 'Bounce pads: they throw whoever steps on them',
          tent: 'Pop-up tent: it stops water for a while',
          sprinkler: 'Sprinkler: set it down and stand back',
          bush: 'Bush: keep still and you are one',
        } as Partial<Record<Kind, string>>
      )[kind] ?? NAMES[kind]);
const RARE: readonly Kind[] = [
  'rpg',
  'smock',
  'sentry',
  'wings',
  'boots',
  'radar',
  'scuba',
  'fins',
  'jets',
  'hook',
  'key',
  ...ODD_GUNS,
  'smoke',
  'duck',
  'pad',
  'tent',
  'sprinkler',
  'bush',
];
/**
 * In the order each is asked, whenever only one can answer: match.ts has the same parts in the same order. Those only
 * for looks come last.
 */
const shows = [
  showBalloons,
  showFolk,
  showRailway,
  showSteeds,
  showFleet,
  showRides,
  showChests,
  showDrops,
  showSwimmers,
  showGadgets,
  showPark,
  showWildlife,
  showTwist,
  showVisitors,
  showDress,
  showTrip,
  showGulls,
  showLife,
  showHorizon,
  showWardrobe,
  showToys,
  showSkies,
  showSound,
  showWave,
  showTwister,
  showAvalanche,
  showArms,
  showForage,
  showSoak,
  showBand,
  showHunt,
  showPals,
  showCompass,
];

export function ride(given: Given) {
  const { field, me, myId, world, left, tell, say, yaw, holding } = given;
  let v: View | null = null;
  let t = 0;
  let time = 0;
  const riders = new Map<number, Rider>();
  const flyers = new Map<number, Flyer>();
  const heaps = new Map<number, Heap & { at: number }>();
  const colours = new Map<number, string>();
  /** When the next piece of each noise that goes on is due, and when your canopy opened. */
  let hum = 0;
  let blow = 0;
  let openedAt = 0;
  /**
   * Whoever is walking about in the plane is eased from one view to the next in its hold, as it takes them all along at
   * once.
   */
  function walk(id: number, x: number, y: number, z: number, dt: number) {
    const q = riders.get(id);
    const k = 1 - Math.exp(-dt * 14);
    if (!q) {
      riders.set(id, { x, y, z, vx: 0, vz: 0, seen: time });
      return;
    }
    const dx = (x - q.x) * k;
    const dz = (z - q.z) * k;
    q.x += dx;
    q.y += (y - q.y) * k;
    q.z += dz;
    q.seen = time;
    if (dt) {
      q.vx = dx / dt;
      q.vz = dz / dt;
    }
  }
  /** How far round your canopy has taken you. */
  let round = 0;
  /** How many finds they had when last told. */
  let got: number | null = null;
  /** What the server says a press of G is for (protocol.ts Own). */
  let use: string | undefined;
  const mine = () => me() as Mine | null;
  const air = new Air();
  const stage: Stage = {
    ...given,
    news: (words, urgent) => air.news(words, urgent),
    radio: () => air.on,
    me: mine,
    view: () => v,
    colour: id => colours.get(id) ?? '#f4ecd6',
    now: () => (still() ? 0 : time),
    veiled: (...way) => parts.some(p => p.veils?.(...way)),
    heave: (x, z) => first(p => p.heave?.(x, z)) ?? 0,
    laden: id => wings(id) || parts.some(p => p.back?.(id)),
  };
  const parts: Shown[] = shows.map(open => open(stage));
  /** The first answer any of them has. */
  const first = <T>(ask: (p: Shown) => T | null | undefined): T | null => {
    for (const p of parts) {
      const a = ask(p);
      if (a !== null && a !== undefined) return a;
    }
    return null;
  };
  /** Those a ball may hit something of, asked about for every ball in the air. */
  const solid = parts.filter(p => p.blocks);
  const things = () => parts.flatMap(p => p.things?.() ?? []);
  function wings(id: number) {
    const m = id === myId ? mine() : null;
    return m ? !!m.glide : !!v?.gliding.includes(id);
  }
  const cloth = (id: number) => first(p => p.cloth?.(id)) ?? undefined;
  /** Eases how someone is drawn toward how they are, `k` of the way. */
  function ease(id: number, a: Shape, k: number) {
    let f = flyers.get(id);
    if (!f) flyers.set(id, (f = { ...a, seen: time }));
    f.seen = time;
    f.head = turn(f.head + turn(a.head - f.head) * k);
    for (const n of ['open', 'nose', 'bank', 'left', 'right'] as const) f[n] += (a[n] - f[n]) * k;
  }
  /** Down where they landed. It falls if they were seen coming down, and otherwise has been there a while. */
  function lay(c: Chute) {
    const w = world();
    const had = heaps.get(c.by);
    if (!w || (had && Math.hypot(had.x - c.p[0], had.z - c.p[2]) < 0.5)) return;
    const from = flyers.get(c.by);
    heaps.set(c.by, { ...heap(w, c, from ? { ...from } : null), at: from && !still() ? time : -Infinity });
    if (c.by === myId && from) tell(crumple, 0, 0.8);
  }
  function noises(dt: number, m: Mine | null) {
    hum -= dt;
    blow -= dt;
    if (m?.aboard && hum <= 0) {
      hum = PIECE / 2;
      tell(engines, 0, 0.5);
    }
    if (m?.air && blow <= 0) {
      blow = PIECE / 2;
      tell(rush(Math.hypot(m.vx, m.vy, m.vz)), clamp(m.air.bank * 0.4, -0.4, 0.4), 0.8);
    }
    if (m?.air?.open && !openedAt) {
      openedAt = time;
      tell(unfurl);
    } else if (!m?.air) openedAt = 0;
  }
  /** What lies at their feet that they would have to put something down for. */
  function swap(m: Mine): string | null {
    // Anything there is room for is theirs already.
    if (m.mount || !m.slots || m.slots.includes(null)) return null;
    const bag = bagOf(m);
    const kind = kindIn(holding());
    const hand = kind && m.slots.includes(holding()) ? kind : null;
    const eyes = { body: m, yaw: yaw() };
    let best: string | null = null;
    let least = Infinity;
    each((kind, x, y, z) => {
      if (Math.abs(x - m.x) > REACH || Math.abs(z - m.z) > REACH || Math.abs(y - m.y) > 1.3) return;
      // Their only gun is never put down for something to throw, so any gun lying there comes before that.
      const gun = GUN_OF[kind];
      const stuck = gun === undefined && !hand && bag.length < 2;
      const d = plainly(eyes, { x, z }) + (stuck ? 100 : 0);
      if (
        d >= least ||
        (gun !== undefined ? bag.some(h => h.gun === gun) : !isPocketed(kind) || m.slots!.includes(itemOf(kind)))
      )
        return;
      least = d;
      best = stuck
        ? `Hold something else to swap it for the ${NAMES[kind]}`
        : `${forDevice({ keys: 'Press G', pad: 'Press Left', touch: 'Tap Take' })} to swap your ${NAMES[hand ?? kindOf(m)]} for the ${NAMES[kind]}`;
    });
    return best;
  }
  /** Which way a place is from the way they look, in eighths of a turn to the right, from 0 to 7. */
  const bearing = (m: Mine, x: number, z: number) => {
    const dx = x - m.x;
    const dz = z - m.z;
    const c = Math.cos(yaw());
    const s = Math.sin(yaw());
    return (Math.round(Math.atan2(dx * c - dz * s, -dx * s - dz * c) / (Math.PI / 4)) + 8) % 8;
  };
  const near: { d: number; kind: Kind; x: number; y: number; z: number }[] = [];
  /** Everything lying about. */
  const each = (f: (kind: Kind, x: number, y: number, z: number) => void) => {
    v!.loot.forEach((n, i) => {
      if (n) {
        const at = LOOT[i];
        f(KINDS[n - 1], at[0], at[1], at[2]);
      }
    });
    for (const d of v!.dropped) f(d.kind, ...d.p);
    for (const p of parts) p.lies?.(f);
  };
  return {
    world: (w: World, next: View) => parts.reduce((a, p) => p.world?.(a, next) ?? a, w),
    view(next: View, o: Own) {
      v = next;
      for (const p of v.players) colours.set(p.id, colorOf(p));
      const last = o.got;
      const n = last?.n ?? 0;
      if (last && got !== null && n > got) {
        const gun = GUN_OF[last.kind];
        if (last.more && gun !== undefined) say(`More water for your ${NAMES[last.kind]}`, false);
        else say(does(last.kind), isGold(last.kind) || RARE.includes(last.kind));
      }
      got = n;
      use = o.use;
      for (const p of parts) p.view?.(v, o);
    },
    worn() {
      const m = mine();
      return !m
        ? []
        : [
            v?.smocks.includes(myId) && 'Raincoat',
            m.wings && 'Wings',
            m.boots && 'Boots',
            m.radar && 'Radar',
            m.key && 'Golden key',
            ...parts.flatMap(p => p.worn?.() ?? []),
          ].filter(s => typeof s === 'string');
    },
    finds(x: number, z: number) {
      const m = mine();
      return (
        (!!m?.radar && Math.hypot(x - m.x, z - m.z) < RADAR) ||
        (!!m && !!v && DAYS[v.day]?.goes === 'rollcall' && v.phase === 'play' && isCalled(left())) ||
        parts.some(p => p.finds?.(x, z))
      );
    },
    soft: (at: Vec) => parts.some(p => p.soft?.(at)),
    wings,
    dress(id: number) {
      const o = first(p => p.dress?.(id));
      return first(p => p.alter?.(id, o)) ?? o;
    },
    frame(dt: number, tick: number, part: number) {
      if (!v) return;
      time += dt;
      const m = mine();
      const a = m?.aboard;
      // Aboard, it goes by your own controls, otherwise by the moment everyone else is drawn at, and in the countdown
      // it is on its way in. Easing between them, it never jumps.
      const to =
        v.phase === 'ready' ? -v.left : a ? (a.t - 1 + part) * TICK : Math.max(0, v.aloft - (v.tick - tick)) * TICK;
      t = Math.abs(to - t) > 1 ? to : t + dt + (to - t - dt) * (a && v.phase !== 'ready' ? 1 : Math.min(1, dt * 3));
      for (let i = 0; i < v.aboard.length; i += ABOARD)
        walk(v.aboard[i], v.aboard[i + 1], v.aboard[i + 2], v.aboard[i + 3], dt);
      for (let i = 0; i < v.air.length; i += AIR) {
        const [id, open, head, nose, bank, left, right] = v.air.slice(i, i + AIR);
        if (id !== myId || !m) ease(id, { open, head, nose, bank, left, right }, 1 - Math.exp(-dt * 11));
      }
      if (m?.air) {
        const was = flyers.get(myId)?.head;
        ease(myId, m.air, 1 - Math.exp(-dt * 28));
        if (was !== undefined) round += turn(flyers.get(myId)!.head - was);
      }
      for (const c of v.chutes) {
        if (c.by !== myId || !m?.laid) lay(c);
      }
      // Yours is down as soon as you are, without waiting for word of it.
      if (m?.laid) lay({ by: myId, p: [m.laid[0], m.laid[1], m.laid[2]], yaw: m.laid[3] });
      for (const all of [flyers, riders]) {
        for (const [id, f] of all) {
          if (f.seen < time - 0.5) all.delete(id);
        }
      }
      noises(dt, v.phase === 'over' ? null : m);
      for (const p of parts) p.frame?.(dt, tick, part);
      if (air.tick(dt) && air.on && v.phase === 'play') tell(voice(air.on), 0, 0.5);
    },
    seat(id: number): Seat | null {
      const q = riders.get(id);
      if (!v || !q || q.seen < time) return first(p => p.seat?.(id));
      const h = headingOf(v.flight);
      const s = Math.sin(h);
      const c = Math.cos(h);
      return { ...fromHold(v.flight, t, q.x, q.y, q.z), vx: q.vx * c + q.vz * s, vz: -q.vx * s + q.vz * c };
    },
    around(): Solid | null {
      return v && (v.phase === 'ready' || mine()?.aboard) ? around(v.flight, t) : first(p => p.around?.());
    },
    hang(id: number): Hang | null {
      const f = flyers.get(id);
      if (!f || f.seen < time) return first(p => p.hang?.(id));
      // Flat on their front, arms out, until the canopy pulls them upright.
      const flat = 1 - clamp(f.open * 2.2, 0, 1);
      const reach = (s: -1 | 1, pulled: number) =>
        [s * lerp(0.36, 0.72, flat), lerp(1.12 - 0.72 * pulled, 0.72, flat), lerp(-0.12, -0.2, flat)] as const;
      return {
        yaw: f.head,
        pitch: f.nose - 1.35 * flat,
        roll: f.bank,
        hands: [reach(-1, f.left), reach(1, f.right)],
      } satisfies Hang;
    },
    air(): Aloft | null {
      const f = flyers.get(myId);
      if (!mine()?.air || !f) return first(p => p.air?.());
      return {
        yaw: round,
        roll: f.bank,
        up: lerp(CLOSE.up, WIDE.up, f.open),
        back: lerp(CLOSE.back, WIDE.back, f.open),
      };
    },
    wear(id: number, r: Rig) {
      if (v?.smocks.includes(id)) smock(r);
      for (const p of parts) p.wear?.(id, r);
    },
    draw(now: number, light: Light, at: (id: number) => Spot | undefined) {
      if (!v) return;
      const things = field.things;
      const r = things.rig;
      const c = field.cam.position;
      things.light = light;
      if (t < secondsOf(v.flight) + GONE) {
        const p = planeAt(v.flight, t);
        if (field.inView(p.x, p.y + 3, p.z, 32))
          plane(r.reset().move(p.x, p.y, p.z).ry(headingOf(v.flight)), still() ? 0.02 : now, rampAt(t));
      }
      for (const [id, f] of flyers) {
        if (f.seen < time) continue;
        const p = at(id);
        if (p && field.inView(p.x, p.y + 4, p.z, 7))
          canopy(hung(r, p.x, p.y + 1.25, p.z, f), f, colours.get(id) ?? '#f4ecd6', still() ? 0 : now, cloth(id));
      }
      for (const [id, q] of heaps) {
        if (field.inView(q.x, q.y + 2, q.z, 9)) lying(r, q, colours.get(id) ?? '#f4ecd6', time - q.at, cloth(id));
      }
      near.length = 0;
      each((kind, x, y, z) => {
        const dx = x - c.x;
        const dy = y - c.y;
        const dz = z - c.z;
        const d = dx * dx + dy * dy + dz * dz;
        if (d < SEEN * SEEN && field.inView(x, y + 0.7, z, 1.2)) near.push({ d, kind, x, y, z });
      });
      near.sort((p, q) => p.d - q.d);
      things.light = light;
      for (const f of near.slice(0, MOST)) find(r.reset().move(f.x, f.y, f.z), f.kind, still() ? 0 : now);
      for (const p of parts) {
        things.light = light;
        p.draw?.(now, light, at);
      }
      things.light = light;
    },
    ask(): string | null {
      const m = mine();
      if (!v || v.phase === 'over') return null;
      if (!m) return first(p => p.ask?.());
      if (m.aboard)
        return v.phase !== 'play' || !canJump(m.aboard)
          ? 'Walk about: the ramp comes down over the island'
          : over(m.aboard)
            ? 'Everybody out!'
            : 'Run off the ramp at the back to jump';
      if (m.air) {
        const w = world();
        if (w && m.vy < 0 && heightOver(w, m, FLARE) < FLARE)
          return `${forDevice({ keys: 'Hold S', pad: 'Pull the left stick back', touch: 'Drag back on the left' })} to land softly`;
        return time - openedAt < TAUGHT
          ? forDevice({
              keys: 'A and D steer · W dives · S slows',
              pad: 'Left stick steers · Push to dive · Pull to slow',
              touch: 'Drag on the left to steer · Up dives · Down slows',
            })
          : null;
      }
      const warning = first(p => p.warn?.());
      if (warning) return warning;
      // Until the server has said what G is for, each part says what it makes of it, and from then on only the one it
      // would go to.
      const bag = bagOf(m);
      const here =
        (use && first(p => (p.is === use ? p.ask?.() : null))) ||
        (use === USE_FIND && swap(m)) ||
        first(p => (use && p.is && p.is !== use ? null : p.ask?.())) ||
        (!use && swap(m));
      if (here || inAll(m)) return here || null;
      return bag.some(inAll)
        ? forDevice({
            keys: 'Out of water: stand in some, or press Q for another gun',
            pad: 'Out of water: stand in some, or press LB for another gun',
            touch: 'Out of water: stand in some, or tap another gun',
          })
        : 'Out of water: stand in some, or find a jug or another gun';
    },
    status() {
      if (!v) return '';
      if (v.phase === 'ready')
        return `${SKIES[v.sky[0]].name} · ${v.day ? `Today: ${DAYS[v.day]?.name}` : 'Pick a place to land'}`;
      const alive = v.players.filter(p => p.f & ALIVE).length;
      const ring = v.ring!;
      const sec = left();
      const next = aheadOf(ring, sec);
      const m = mine();
      const w = world();
      const high =
        (m?.air || (m?.rail?.on === 'balloon' && !m.rail.q.down)) && w ? `${Math.round(heightOver(w, m))} m up · ` : '';
      const final = !next && sec <= ring.s;
      const target = final ? circleOf(ring, sec) : next;
      const go = m && target ? Math.ceil(Math.hypot(m.x - target.x, m.z - target.z) - target.r) : 0;
      const status =
        v.left === 0
          ? 'Overtime'
          : final
            ? 'Final circle'
            : isClosing(ring, sec)
              ? 'The ring is closing'
              : `The ring closes in ${mmss(next ? next.wait : sec - ring.s)}`;
      return `${high}${alive} left · ${status}${go > 0 ? ` · Get ${go} m further in ${WAYS[bearing(m!, target!.x, target!.z)][0]}` : ''}`;
    },
    way() {
      const m = mine();
      const ring = v?.ring;
      const to = ring && (aheadOf(ring, left()) ?? circleOf(ring, left()));
      return m && to ? `It is ${WAYS[bearing(m, to.x, to.z)][1]}` : '';
    },
    idle() {
      const m = mine();
      return !!m && (!!(m.aboard || m.air) || parts.some(p => p.idle?.()));
    },
    carried() {
      const m = mine();
      return (
        !!m &&
        !!(m.drive || m.seat || m.rail || m.mount || m.swim || m.glide || m.tumble || m.whirl || m.snow || m.line)
      );
    },
    names: NAMED,
    meters: () => parts.flatMap(p => p.meters?.() ?? []),
    radio: () => air.on,
    pins: () => parts.flatMap(p => p.pins?.() ?? []),
    flood: () => first(p => p.flood?.()),
    gadget: () => first(p => p.gadget?.()),
    lens: () => first(p => p.lens?.()),
    things,
    row: (): readonly (Item | null)[] | null => mine()?.slots ?? null,
    likes,
    like,
    used() {
      for (const p of parts) p.used?.();
    },
    veils: (...way: Parameters<NonNullable<Shown['veils']>>) => parts.some(p => p.veils?.(...way)),
    hides: (id: number) => parts.some(p => p.hides?.(id)),
    dots: () => parts.flatMap(p => p.dots?.() ?? []),
    after: (k: Control, seq: number) => parts.some(p => p.after?.(k, seq)),
    soul: (dt: number) => first(p => p.soul?.(dt)),
    turns: parts.find(p => p.turns)?.turns ?? null,
    keepsake: () => first(p => p.keepsake?.()),
    blocks: (...way: Parameters<NonNullable<Shown['blocks']>>) => {
      let near: number | null = null;
      for (const p of solid) {
        const at = p.blocks?.(...way) ?? null;
        if (at !== null && (near === null || at < near)) near = at;
      }
      return near;
    },
  };
}
