// The browser's side of being a seagull: flies your own ahead of the server, and draws everybody's.
import { still } from '../../../kit/canvas/motion.ts';
import { forDevice } from '../../../kit/input/device.ts';
import { angle as turn, clamp, lerp } from '../../../kit/math.ts';
import { TICK } from '../../../shared/protocol.ts';
import { cast, sunk, waterAt } from '../../../engine/world.ts';
import { bird } from '../../../engine/roost.ts';
import type { Show } from '../parts.ts';
import type { View } from '../protocol.ts';
import { lookOf } from '../wardrobe/deal.ts';
import { hatOf } from '../wardrobe/hats.ts';
import { bubbler } from '../sea/bubbles.ts';
import { bubbles, plunge, stroke, surface } from '../sea/sounds.ts';
import { BASKET, nearestFries } from './feast.ts';
import { fly, type Gull } from './fly.ts';
import { HEAD } from '../screen/models.ts';
import { POOP, bandana, drip, fries, mess, onHead, smear } from './models.ts';
import { DIZZIED, DOWN, FALL, FLAPPING, GULL, MESS, POOPED, UNDER } from './server.ts';
import { flap, munch, pfft, plop, squark, squawk } from './sounds.ts';

/**
 * One as drawn: `spread` is how far its wings are out, `beat` how far through a stroke they are, `spin` how far head
 * over heels, `under` whether it swims under water, and `breath` seconds until it next lets some go.
 */
type Bird = {
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  roll: number;
  spread: number;
  beat: number;
  spin: number;
  under: boolean;
  breath: number;
  f: number;
  seen: number;
};
/** How far behind and above itself your camera is, on the wing and on its feet. */
const BACK = 3.6;
const UP = 1.15;
/**
 * Seconds that what a gull can do stays up, and how to dive once it is first afloat, how far off they are heard and
 * drawn, in metres, and how much bigger they are than the island's own.
 */
const TAUGHT = 14;
const DIVING = 7;
const HEARD = 60;
const SEEN = 170;
const SIZE = 1.5;
/** How many of your last places are kept to hold against what the server says, and how far out is a jump. */
const KEPT = 64;
const JUMP = 6;
/**
 * Ticks after poop lands that it is still news, so that whoever joins later doesn't hear of all of it, and seconds that
 * it is on your screen.
 */
const NEWS = 30;
const SMEARED = 4.5;
const GOLD = '#ffcf3f';

export const showGulls: Show = ({ field, hud, myId, world, colour, name, tell, say, sound, splash, burst }) => {
  const air = bubbler({ field, world }, 120);
  let v: View | null = null;
  let mine: Gull | null = null;
  let clock = 0;
  let shown = 0;
  let since = 0;
  let had: [number, number] | null = null;
  let cam = { x: 0, y: 0, z: 0 };
  let eased = false;
  let floated = 0;
  let step = 0;
  /** Where the last tick had it, for drawing between ticks, and how your controls had it facing. */
  let was = { x: 0, y: 0, z: 0 };
  let look = { yaw: 0, pitch: 0 };
  let bank = 0;
  const places: { seq: number; x: number; y: number; z: number; under: boolean }[] = [];
  const birds = new Map<number, Bird>();
  /** What has been heard let go of and heard landing, and when whoever has some on their head got it. */
  let heard = new Set<number>();
  let landed = new Set<number>();
  let worn = new Map<number, number>();
  let smeared = 0;
  const veil = document.createElement('div');
  veil.className = 'sd-poop';
  veil.ariaHidden = 'true';
  veil.hidden = true;
  veil.innerHTML = smear();
  // Under everything there is to read.
  hud.prepend(veil);
  const feast = document.createElement('div');
  const score = document.createElement('span');
  const arrow = document.createElement('i');
  const range = document.createElement('span');
  feast.className = 'sd-feast';
  feast.hidden = true;
  feast.append(score, arrow, range);
  hud.append(feast);
  let total = 0;
  /** Which hat they wore last, or were dealt. */
  const hatOn = (id: number) => {
    const l = v!.hats;
    for (let i = 0; i < l.length; i += 2) {
      if (l[i] === id) return l[i + 1];
    }
    return lookOf(v!.outfits, id).hat;
  };
  const from = (x: number, y: number, z: number) => {
    const c = field.cam.position;
    return Math.hypot(x - c.x, y - c.y, z - c.z);
  };
  /**
   * Yours is wherever your own controls have taken it, put right by however far out it was when the server last ran
   * one.
   */
  function right(x: number, y: number, z: number, down: boolean, under: boolean, ack: number) {
    if (!mine) {
      mine = { x, y, z, vx: 0, vy: 0, vz: 0, s: 8, down, under, flap: true, dizzy: 0, up: 30 };
      was = { x, y, z };
      places.length = 0;
      since = clock;
      eased = false;
      tell(squawk, 0, 0.9);
      return;
    }
    const p = places.find(q => q.seq === ack);
    if (!p) return;
    // In the water or out of it is for the server to say, or the two would never meet at the surface.
    if (p.under !== under) {
      mine.under = under;
      if (under) mine.down = false;
      for (const q of places) q.under = under;
    }
    const dx = x - p.x;
    const dy = y - p.y;
    const dz = z - p.z;
    const k = Math.hypot(dx, dy, dz) > JUMP ? 1 : 0.25;
    for (const q of [mine, was, ...places]) {
      q.x += dx * k;
      q.y += dy * k;
      q.z += dz * k;
    }
  }
  return {
    turns: 'Gull fry hunt',
    view(next, o) {
      v = next;
      const g = v.gulls ?? [];
      let me = false;
      for (let i = 0; i < g.length; i += GULL) {
        const [id, x, y, z, yaw, pitch, f] = g.slice(i, i + GULL);
        if (id === myId) {
          me = true;
          right(x, y, z, !!(f & DOWN), !!(f & UNDER), o.ack);
          if (f & DIZZIED && !mine!.dizzy) {
            mine!.dizzy = 60;
            mine!.vy = 3;
          }
        }
        const b = birds.get(id);
        if (!b) {
          birds.set(id, {
            x,
            y,
            z,
            yaw,
            pitch,
            roll: 0,
            spread: 1,
            beat: 0,
            spin: 0,
            under: !!(f & UNDER),
            breath: 1,
            f,
            seen: clock,
          });
        } else {
          if (f & DIZZIED && !(b.f & DIZZIED)) sound(squark, x, y, z, 1);
          b.f = f;
          b.seen = clock;
          if (Math.hypot(x - b.x, y - b.y, z - b.z) > 15) Object.assign(b, { x, y, z });
        }
      }
      if (!me) mine = null;
      for (const d of v.poops ?? []) {
        if (!heard.has(d.id)) {
          if (d.by === myId) {
            tell(pfft, 0, 0.7);
            if (d.id % 3 === 0) tell(squawk, 0, 0.6);
          } else if (from(...d.p) < HEARD) sound(d.id % 3 ? pfft : squawk, ...d.p, 0.8);
        }
      }
      heard = new Set(v.poops?.map(d => d.id));
      const down = new Set<number>();
      const on = new Map<number, number>();
      for (let i = 0, l = v.messes ?? []; i < l.length; i += MESS) {
        const [id, t, x, y, z, nx, ny, nz] = l.slice(i, i + MESS);
        down.add(id);
        if (landed.has(id) || v.tick - t > NEWS || from(x, y, z) > HEARD) continue;
        if (nx || ny || nz) {
          sound(plop, x, y, z, 0.8);
          burst([x, y, z], [nx, ny, nz], POOP, 7, 0.7, false);
        } else {
          splash(x, y, z, 0.25);
        }
      }
      landed = down;
      for (let i = 0, l = v.pooped ?? []; i < l.length; i += POOPED) {
        const [id, by, t] = l.slice(i, i + POOPED);
        on.set(id, t);
        if (worn.get(id) === t || v.tick - t > NEWS) continue;
        if (id === myId) {
          tell(plop, 0, 1);
          say(`${name(by)} pooped on you`, false);
          smeared = SMEARED;
          veil.hidden = true;
          void veil.offsetWidth;
          veil.hidden = false;
          continue;
        }
        if (by === myId) say(`You pooped on ${name(id)}`, false);
        const b = v.players.find(p => p.id === id)?.p;
        if (b && from(b[0], b[1], b[2]) < HEARD) {
          sound(plop, b[0], b[1] + 1.7, b[2], 1);
          burst([b[0], b[1] + 1.8, b[2]], [0, 1, 0], POOP, 10, 0.8, false);
        }
      }
      // Washed off is washed off, on the screen too.
      if (!on.has(myId)) smeared = 0;
      worn = on;
      feast.hidden = !me || v.phase !== 'play' || !v.fries?.length;
      if (o.gull) {
        const n = o.flock ?? o.gull[0];
        const baskets = Math.floor(n / BASKET);
        if (!feast.hidden && had && n > total) {
          if (baskets > Math.floor(total / BASKET)) say(`Basket ${baskets} full! Keep flying`, true);
          else if (o.gull[0] === had[0]) say('Another gull found fries!', false);
        }
        total = n;
        const label = `Flock fries ${n}/${(baskets + 1) * BASKET} · You ${o.gull[0]}`;
        if (score.textContent !== label) score.textContent = label;
        if (had && o.gull[0] > had[0]) tell(munch);
        if (had && o.gull[1] > had[1]) tell(squawk);
        had = [o.gull[0], o.gull[1]];
      }
    },
    after(k, seq) {
      const w = world();
      if (!mine || !w) return false;
      was = { x: mine.x, y: mine.y, z: mine.z };
      look = { yaw: k.yaw, pitch: k.pitch };
      fly(w, mine, k);
      places.push({ seq, x: mine.x, y: mine.y, z: mine.z, under: mine.under });
      if (places.length > KEPT) places.shift();
      return true;
    },
    frame(dt, tick, part) {
      clock += dt;
      step = dt;
      shown = tick + part;
      if (!veil.hidden && (smeared -= dt) <= 0) veil.hidden = true;
      if (mine && !feast.hidden && v?.fries) {
        const { bearing, distance, height } = nearestFries(mine, look.yaw, v.fries);
        arrow.style.transform = `rotate(${bearing}rad)`;
        const label = `${distance} m${height > 3 ? ' · climb' : height < -3 ? ' · dive' : ''}`;
        if (range.textContent !== label) range.textContent = label;
      }
      const g = v?.gulls ?? [];
      for (let i = 0; i < g.length; i += GULL) {
        const b = birds.get(g[i]);
        if (!b) continue;
        const own = b && g[i] === myId && mine;
        const [x, y, z, yaw, pitch] = own ? [mine!.x, mine!.y, mine!.z, look.yaw, look.pitch] : g.slice(i + 1, i + 6);
        const down = own ? mine!.down : !!(b.f & DOWN);
        const flaps = own ? mine!.flap : !!(b.f & FLAPPING);
        const dizzy = own ? mine!.dizzy > 0 : !!(b.f & DIZZIED);
        const under = own ? mine!.under : !!(b.f & UNDER);
        const vx = b.x;
        const vy = b.y;
        const vz = b.z;
        const k = 1 - Math.exp(-dt * (own ? 40 : 11));
        const slow = 1 - Math.exp(-dt * 8);
        const turned = turn(yaw - b.yaw);
        b.x += (x - b.x) * k;
        b.y += (y - b.y) * k;
        b.z += (z - b.z) * k;
        b.yaw = turn(b.yaw + turned * k);
        b.pitch += ((down || (under && !flaps) ? 0 : pitch) - b.pitch) * slow;
        b.roll += (clamp(dt ? ((turned * k) / dt) * 0.35 : 0, -0.9, 0.9) * +!down - b.roll) * slow;
        // Under water its wings are half shut, and row.
        b.spread += ((down ? 0 : under ? 0.6 : 1) - b.spread) * slow;
        const before = Math.floor(b.beat);
        b.beat += dt * (flaps ? (under ? 1.7 : 3.4) : 0.35);
        if (flaps && !down && Math.floor(b.beat) !== before) {
          const s = under ? stroke(true) : flap;
          if (own) tell(s, 0, 0.4);
          else if (from(b.x, b.y, b.z) < 25) sound(s, b.x, b.y, b.z, 0.5);
        }
        b.spin = dizzy ? b.spin + dt * 11 : b.spin + (Math.round(b.spin / 6.2832) * 6.2832 - b.spin) * slow;
        if (own) bank = b.roll;
        wet(b, under, !!own, dt, dt ? (b.x - vx) / dt : 0, dt ? (b.y - vy) / dt : 0, dt ? (b.z - vz) / dt : 0);
      }
      for (const [id, b] of birds) {
        if (b.seen < clock - 0.5) birds.delete(id);
      }
      const w = world();
      if (mine?.under) floated = DIVING;
      else if (mine?.down && w && sunk(w, mine.x, mine.y - 1, mine.z)) floated += dt;
    },
    soul(dt) {
      const w = world();
      if (!mine || !w || v?.phase === 'ready') return null;
      const b = birds.get(myId);
      const at = b ?? mine;
      const s = Math.sin(look.yaw);
      const c = Math.cos(look.yaw);
      const cp = Math.cos(look.pitch);
      const sp = Math.sin(look.pitch);
      // Behind it and over its back, or as near as whatever is behind it lets it be.
      const y = at.y + UP;
      const h = cast(w, at.x, y, at.z, s * cp, -sp, c * cp, BACK + 0.3);
      const far = h ? Math.max(0.2, h.dist - 0.3) : BACK;
      const to = { x: at.x + s * cp * far, y: y - sp * far, z: at.z + c * cp * far };
      const k = eased ? 1 - Math.exp(-dt * 26) : 1;
      eased = true;
      cam = { x: lerp(cam.x, to.x, k), y: lerp(cam.y, to.y, k), z: lerp(cam.z, to.z, k) };
      return { ...cam, yaw: look.yaw, pitch: look.pitch, roll: bank * 0.25 };
    },
    wear(id, r) {
      if (worn.has(id)) {
        r.push().m.set(HEAD);
        onHead(r);
        r.pop();
      }
    },
    draw(now) {
      if (!v) return;
      const r = field.things.rig;
      const t = still() ? 0 : now;
      air.draw(step);
      for (const [id, b] of birds) {
        if (from(b.x, b.y, b.z) > SEEN || !field.inView(b.x, b.y + 0.3, b.z, 1.6)) continue;
        // Wings come down hard and up easily.
        const u = b.beat % 1;
        const flaps = id === myId && mine ? mine.flap : !!(b.f & FLAPPING);
        const beat =
          (u < 0.4 ? Math.cos((u / 0.4) * Math.PI) : -Math.cos(((u - 0.4) / 0.6) * Math.PI)) * (flaps ? 0.75 : 0.12);
        const set = () =>
          r
            .reset()
            .move(b.x, b.y + 0.3, b.z)
            .ry(b.yaw)
            .rx(b.pitch * 0.8 + b.spin)
            .rz(b.roll)
            .move(0, -0.3, 0)
            .scale(SIZE);
        // It leaves them holding the bird's head, where a small one of their own hat goes.
        bird(set(), 'gulls', id, t, b.spread, beat, 0);
        hatOf(hatOn(id)).draw(r.move(0, 0.095, 0.01).scale(0.47), colour(id), t);
        bandana(set(), colour(id), b.spread);
      }
      for (const d of v.poops ?? []) {
        const a = Math.max(0, shown - d.t) * TICK;
        const x = d.p[0] + d.v[0] * a;
        const y = d.p[1] + d.v[1] * a - (FALL / 2) * a * a;
        const z = d.p[2] + d.v[2] * a;
        if (field.inView(x, y, z, 0.5)) drip(r.reset().move(x, y, z));
      }
      for (let i = 0, l = v.messes ?? []; i < l.length; i += MESS) {
        const [id, , x, y, z, nx, ny, nz] = l.slice(i, i + MESS);
        if ((nx || ny || nz) && from(x, y, z) < SEEN / 2 && field.inView(x, y, z, 0.6))
          mess(
            r
              .reset()
              .move(x, y, z)
              .ry(Math.atan2(nx, nz))
              .rx(Math.acos(clamp(ny, -1, 1))),
            id,
          );
      }
      // Only gulls care where there are fries.
      if (mine) {
        for (let i = 0, f = v.fries ?? []; i < f.length; i += 3) {
          if (field.inView(f[i], f[i + 1] + 0.6, f[i + 2], 2)) {
            fries(r.reset().move(f[i], f[i + 1], f[i + 2]), t + i);
            beam(f[i], f[i + 1], f[i + 2]);
          }
        }
      }
    },
    ask: () =>
      mine?.down && floated > 0 && floated < DIVING
        ? forDevice({
            keys: 'Look down and press W, or hold C, to dive',
            pad: 'Look down and push forward, or hold B, to dive',
            touch: 'Look down and push forward, or hold Crouch, to dive',
          })
        : mine && clock - since < TAUGHT
          ? mine.under
            ? forDevice({
                keys: 'Look and hold W to swim · Space to come up',
                pad: 'Look and push forward to swim · A to come up',
                touch: 'Look and push forward to swim · Jump to come up',
              })
            : forDevice({
                keys: 'Fly to the gold beams · W or Space to flap · Click to poop · E to watch',
                pad: 'Fly to the gold beams · A to flap · RT to poop · RB to watch',
                touch: 'Fly to the gold beams · Jump to flap · Fire to poop',
              })
          : mine
            ? forDevice({ keys: 'E to watch', pad: 'RB to watch', touch: '' })
            : null,
    gadget: () => (mine ? 'Watch' : null),
    pins: () =>
      mine
        ? Array.from({ length: (v?.fries?.length ?? 0) / 3 }, (_, i) => ({
            x: v!.fries![i * 3],
            z: v!.fries![i * 3 + 2],
            c: GOLD,
            kind: 'spot' as const,
            name: 'Fries',
          }))
        : [],
  };
  /**
   * What the water does about one that goes in, comes out or swims, `vx`, `vy`, `vz` metres a second as it is drawn.
   */
  function wet(b: Bird, under: boolean, own: boolean, dt: number, vx: number, vy: number, vz: number) {
    const w = world();
    const near = from(b.x, b.y, b.z) < HEARD;
    const speed = Math.hypot(vx, vy, vz);
    if (!w || !near) {
      b.under = under;
      return;
    }
    const y = b.y + 0.25;
    const top = waterAt(w, b.x, b.y - 0.3, b.z) ?? y;
    const off = (n: number) => (Math.random() - 0.5) * 2 * n;
    const puff = (n: number, wide: number) => {
      for (let i = 0; i < n; i++)
        air.add(
          b.x + off(wide),
          Math.min(y, top - 0.15) + off(wide),
          b.z + off(wide),
          off(0.4),
          0.6 + Math.random() * 0.6,
          off(0.4),
          0.035 + Math.random() ** 2 * 0.09,
          top,
        );
    };
    if (b.under !== under) {
      const hard = clamp(speed / 22, 0.15, 0.8);
      const s = under ? plunge(hard) : surface;
      b.under = under;
      b.breath = 1.2;
      splash(b.x, top, b.z, under ? 0.3 + hard * 0.7 : 0.3);
      if (own) tell(s, 0, 0.6);
      else sound(s, b.x, b.y, b.z, 0.6);
      if (under) puff(Math.round(5 + 18 * hard), 0.3);
    }
    if (!under) return;
    if ((b.breath -= dt) < 0) {
      b.breath = 2.2 + Math.random() * 1.6;
      puff(4, 0.08);
      if (own) tell(bubbles, 0, 0.3);
      else sound(bubbles, b.x, b.y, b.z, 0.3);
    }
    if (speed > 2 && Math.random() < dt * speed * 1.2) puff(1, 0.2);
  }
  /** So that fries are seen from far off. */
  function beam(x: number, y: number, z: number) {
    const far = from(x, y, z);
    if (far < 14) return;
    const r = field.things.rig;
    const wide = Math.min(0.5, far / 240);
    r.reset()
      .move(x, y + 1.6, z)
      .up(wide, 9, wide, GOLD);
  }
};
