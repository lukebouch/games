// The browser's side of being a seagull: flies your own ahead of the server, and draws everybody's.
import { still } from '../../../kit/canvas/motion.ts';
import { forDevice } from '../../../kit/input/device.ts';
import { angle as turn, clamp, lerp } from '../../../kit/math.ts';
import { TICK } from '../../../shared/protocol.ts';
import { cast } from '../../paintball/world.ts';
import { bird } from '../../paintball/roost.ts';
import { glimpse } from '../guide/glimpse.ts';
import type { Show } from '../parts.ts';
import type { View } from '../protocol.ts';
import { lookOf } from '../wardrobe/deal.ts';
import { hatOf } from '../wardrobe/hats.ts';
import { fly, type Gull } from './fly.ts';
import { SOAKED } from '../../paintball/streams.ts';
import { bandana, drip, fries } from './models.ts';
import { DIZZIED, DOWN, FALL, FLAPPING, GULL } from './server.ts';
import { flap, munch, plip, squark, squawk } from './sounds.ts';

/** One as drawn: `spread` is how far its wings are out, `beat` how far through a stroke they are, and `spin` how far head over heels. */
type Bird = { x: number; y: number; z: number; yaw: number; pitch: number; roll: number; spread: number; beat: number; spin: number; f: number; seen: number };
/** How far behind and above itself your camera is, on the wing and on its feet. */
const BACK = 3.6, UP = 1.15;
/** Seconds that what a gull can do stays up, how far off they are heard and drawn, in metres, and how much bigger they are than the island's own. */
const TAUGHT = 14, HEARD = 60, SEEN = 170, SIZE = 1.5;
/** How many of your last places are kept to hold against what the server says, and how far out is a jump. */
const KEPT = 64, JUMP = 6;
const GOLD = '#ffcf3f';

export const showGulls: Show = ({ field, myId, world, colour, tell, say, sound }) => {
  let v: View | null = null, mine: Gull | null = null, clock = 0, shown = 0, since = 0, had: [number, number] | null = null, cam = { x: 0, y: 0, z: 0 }, eased = false;
  /** Where the last tick had it, for drawing between ticks, and how your controls had it facing. */
  let was = { x: 0, y: 0, z: 0 }, look = { yaw: 0, pitch: 0 }, bank = 0;
  const places: { seq: number; x: number; y: number; z: number }[] = [], birds = new Map<number, Bird>(), heard = new Set<number>();
  /** Which hat they wore last, or were dealt. */
  const hatOn = (id: number) => { const l = v!.hats; for (let i = 0; i < l.length; i += 2) if (l[i] === id) return l[i + 1]; return lookOf(v!.outfits, id).hat; };
  const from = (x: number, y: number, z: number) => { const c = field.cam.position; return Math.hypot(x - c.x, y - c.y, z - c.z); };
  /** Yours is wherever your own controls have taken it, put right by however far out it was when the server last ran one. */
  function right(x: number, y: number, z: number, down: boolean, ack: number) {
    if (!mine) { mine = { x, y, z, vx: 0, vy: 0, vz: 0, s: 8, down, flap: true, dizzy: 0, up: 30 }; was = { x, y, z }; places.length = 0; since = clock; eased = false; tell(squawk, 0, 0.9); return; }
    const p = places.find(q => q.seq === ack);
    if (!p) return;
    const dx = x - p.x, dy = y - p.y, dz = z - p.z, k = Math.hypot(dx, dy, dz) > JUMP ? 1 : 0.25;
    for (const q of [mine, was, ...places]) { q.x += dx * k; q.y += dy * k; q.z += dz * k; }
  }
  return {
    turns: 'Be a seagull',
    view(next, o) {
      v = next;
      const g = v.gulls ?? [];
      let me = false;
      for (let i = 0; i < g.length; i += GULL) {
        const [id, x, y, z, yaw, pitch, f] = g.slice(i, i + GULL);
        if (id === myId) { me = true; right(x, y, z, !!(f & DOWN), o.ack); if (f & DIZZIED && !mine!.dizzy) { mine!.dizzy = 60; mine!.vy = 3; } }
        const b = birds.get(id);
        if (!b) birds.set(id, { x, y, z, yaw, pitch, roll: 0, spread: 1, beat: 0, spin: 0, f, seen: clock });
        else { if (f & DIZZIED && !(b.f & DIZZIED)) sound(squark, x, y, z, 1); b.f = f; b.seen = clock; if (Math.hypot(x - b.x, y - b.y, z - b.z) > 15) Object.assign(b, { x, y, z }); }
      }
      if (!me) mine = null;
      for (const d of v.dabs ?? []) if (!heard.has(d.id)) { heard.add(d.id); if (d.by === myId) { tell(plip, 0, 0.7); if (d.id % 3 === 0) tell(squawk, 0, 0.6); } else if (from(...d.p) < HEARD) sound(d.id % 3 ? plip : squawk, ...d.p, 0.8); }
      if (o.gull) {
        if (had && o.gull[0] > had[0]) { tell(munch); say(o.gull[0] === 1 ? 'Fries! You are a natural' : `${o.gull[0]} helpings of fries`, false); }
        if (had && o.gull[1] > had[1]) { tell(squawk); say(o.gull[1] === 1 ? 'Right on the head!' : `Right on the head! That is ${o.gull[1]}`, true); }
        had = [o.gull[0], o.gull[1]];
      }
    },
    after(k, seq) {
      const w = world();
      if (!mine || !w) return false;
      was = { x: mine.x, y: mine.y, z: mine.z };
      look = { yaw: k.yaw, pitch: k.pitch };
      fly(w, mine, k);
      places.push({ seq, x: mine.x, y: mine.y, z: mine.z });
      if (places.length > KEPT) places.shift();
      return true;
    },
    frame(dt, tick, part) {
      clock += dt; shown = tick + part;
      const g = v?.gulls ?? [];
      for (let i = 0; i < g.length; i += GULL) {
        const b = birds.get(g[i]);
        if (!b) continue;
        const own = b && g[i] === myId && mine, [x, y, z, yaw, pitch] = own ? [mine!.x, mine!.y, mine!.z, look.yaw, look.pitch] : g.slice(i + 1, i + 6);
        const down = own ? mine!.down : !!(b.f & DOWN), flaps = own ? mine!.flap : !!(b.f & FLAPPING), dizzy = own ? mine!.dizzy > 0 : !!(b.f & DIZZIED);
        const k = 1 - Math.exp(-dt * (own ? 40 : 11)), slow = 1 - Math.exp(-dt * 8), turned = turn(yaw - b.yaw);
        b.x += (x - b.x) * k; b.y += (y - b.y) * k; b.z += (z - b.z) * k;
        b.yaw = turn(b.yaw + turned * k); b.pitch += ((down ? 0 : pitch) - b.pitch) * slow;
        b.roll += (clamp(dt ? turned * k / dt * 0.35 : 0, -0.9, 0.9) * +!down - b.roll) * slow;
        b.spread += (+!down - b.spread) * slow;
        const before = Math.floor(b.beat);
        b.beat += dt * (flaps ? 3.4 : 0.35);
        if (flaps && !down && Math.floor(b.beat) !== before) { if (own) tell(flap, 0, 0.4); else if (from(b.x, b.y, b.z) < 25) sound(flap, b.x, b.y, b.z, 0.5); }
        b.spin = dizzy ? b.spin + dt * 11 : b.spin + (Math.round(b.spin / 6.2832) * 6.2832 - b.spin) * slow;
        if (own) bank = b.roll;
      }
      for (const [id, b] of birds) if (b.seen < clock - 0.5) birds.delete(id);
    },
    soul(dt) {
      const w = world();
      if (!mine || !w || v?.phase === 'ready') return null;
      const b = birds.get(myId), at = b ?? mine, s = Math.sin(look.yaw), c = Math.cos(look.yaw), cp = Math.cos(look.pitch), sp = Math.sin(look.pitch);
      // Behind it and over its back, or as near as whatever is behind it lets it be.
      const y = at.y + UP, h = cast(w, at.x, y, at.z, s * cp, -sp, c * cp, BACK + 0.3), far = h ? Math.max(0.2, h.dist - 0.3) : BACK;
      const to = { x: at.x + s * cp * far, y: y - sp * far, z: at.z + c * cp * far }, k = eased ? 1 - Math.exp(-dt * 26) : 1;
      eased = true;
      cam = { x: lerp(cam.x, to.x, k), y: lerp(cam.y, to.y, k), z: lerp(cam.z, to.z, k) };
      return { ...cam, yaw: look.yaw, pitch: look.pitch, roll: bank * 0.25 };
    },
    draw(now) {
      if (!v) return;
      const r = field.things.rig, t = still() ? 0 : now;
      for (const [id, b] of birds) {
        if (from(b.x, b.y, b.z) > SEEN || !field.inView(b.x, b.y + 0.3, b.z, 1.6)) continue;
        // Wings come down hard and up easily.
        const u = b.beat % 1, flaps = id === myId && mine ? mine.flap : !!(b.f & FLAPPING), beat = (u < 0.4 ? Math.cos(u / 0.4 * Math.PI) : -Math.cos((u - 0.4) / 0.6 * Math.PI)) * (flaps ? 0.75 : 0.12);
        const set = () => r.reset().move(b.x, b.y + 0.3, b.z).ry(b.yaw).rx(b.pitch * 0.8 + b.spin).rz(b.roll).move(0, -0.3, 0).scale(SIZE);
        // It leaves them holding the bird's head, where a small one of their own hat goes.
        bird(set(), 'gulls', id, t, b.spread, beat, 0); if (id !== myId && glimpse('gull', b.x, b.y + 0.3, b.z, 1.2)) glimpse('gull/hat', b.x, b.y + 0.3, b.z, 1.2);
        hatOf(hatOn(id)).draw(r.move(0, 0.095, 0.01).scale(0.47), colour(id), t);
        bandana(set(), colour(id), b.spread);
      }
      for (const d of v.dabs ?? []) {
        const a = Math.max(0, shown - d.t) * TICK, x = d.p[0] + d.v[0] * a, y = d.p[1] + d.v[1] * a - FALL / 2 * a * a, z = d.p[2] + d.v[2] * a;
        if (field.inView(x, y, z, 0.5)) drip(r.reset().move(x, y, z), SOAKED);
      }
      // Only gulls care where there are fries.
      if (mine) for (let i = 0, f = v.fries ?? []; i < f.length; i += 3) if (field.inView(f[i], f[i + 1] + 0.6, f[i + 2], 2)) { fries(r.reset().move(f[i], f[i + 1], f[i + 2]), t + i); beam(f[i], f[i + 1], f[i + 2]); }
    },
    ask: () => mine && clock - since < TAUGHT ? forDevice({ keys: 'Look to steer · Space or W to flap · Click drops water · E to watch instead', pad: 'Look to steer · A to flap · RT drops water · RB to watch instead', touch: 'Look to steer · Jump to flap · Fire drops water' }) : null,
    gadget: () => (mine ? 'Watch' : null),
    pins: () => mine ? Array.from({ length: (v?.fries?.length ?? 0) / 3 }, (_, i) => ({ x: v!.fries![i * 3], z: v!.fries![i * 3 + 2], c: GOLD, kind: 'spot' as const, name: 'Fries' })) : [],
  };
  /** So that fries are seen from far off. */
  function beam(x: number, y: number, z: number) {
    const far = from(x, y, z);
    if (far < 14) return;
    const r = field.things.rig, wide = Math.min(0.5, far / 240);
    r.reset().move(x, y + 1.6, z).up(wide, 9, wide, GOLD);
  }
};
