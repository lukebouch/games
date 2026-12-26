// What the browser draws, plays and says of chests, and of what lies under water.
import { still } from '../../../kit/canvas/motion.ts';
import { clamp, lerp } from '../../../kit/math.ts';
import { C } from '../../../engine/look.ts';
import { KINDS, type Kind } from '../gear.ts';
import { floating, find } from '../models.ts';
import { Glow } from './glow.ts';
import { CHEST, HOP, isAt, isGilded, isUnder, marksOf } from './hoard.ts';
import { chest, key } from './model.ts';
import { HUM, creak, fanfare, hop, hum, land, locked, unlock } from './sounds.ts';
import type { Mark, World } from '../../../engine/world.ts';
import type { Show } from '../parts.ts';

/** How far off chests are drawn at all, and with their small parts, in metres. */
const SEEN = 110;
const NEAR = 28;
/** How far off one is heard humming. */
const HEARD = { plain: 11, gilded: 26 };
/**
 * Seconds from a chest opening to its lid starting to lift, how long that takes, and to the first thing hopping out. A
 * gilded one is unlocked first. Its server lets go of what is in it after chests.ts EMPTIED.
 */
const PLAIN = { lid: 0.1, out: 0.55 };
const GILDED = { lid: 0.42, out: 0.85 };
const LIFT = 0.55;
const EACH = 0.12;
const FLIGHT = 0.6;
const GOLD = '#ffd75a';
const WARM = '#ffedb0';
const LAMP = [0.8, 0.8, 0.8, 0] as const;
const BUBBLE = '#dff6ff';

/** A chest as this browser knows it: when it opened, by its own clock, and what light falls on it. */
type Box = Mark & { gold: boolean; under: boolean; open: number; light: Float32Array; heard: number };
/** Something on its way out of one, `n` being which. */
type Out = { from: Box; kind: Kind; n: number; x: number; y: number; z: number; down: boolean };

/** Up fast, a little too far, and back. */
const swing = (u: number) => (u <= 0 ? 0 : u >= 1 ? 1 : 1 - (1 - u) ** 2 * (1 - 2.2 * u));

export const showChests: Show = s => {
  let of: World | null = null;
  let boxes: Box[] = [];
  let glow: Glow | null = null;
  let time = 0;
  let humming = 0;
  let told = -9;
  let rattled = -9;
  let out: Out[] = [];
  let hops = '';
  /** What is still to be heard, and when. */
  let due: { at: number; play: () => void }[] = [];
  const later = (after: number, play: () => void) => {
    due.push({ at: time + after, play });
  };
  const spots: { x: number; y: number; z: number; under: boolean }[] = [];
  const cam = () => s.field.cam.position;
  /** Once there is a world, everything in it that is ours. */
  function know() {
    const w = s.world();
    if (!w || w === of) return !!w;
    of = w;
    out = [];
    hops = '';
    due = [];
    boxes = marksOf(w, 'chest').map(m => {
      const light = new Float32Array(4);
      s.field.light(m.x, m.y + 1, m.z, light);
      return { ...m, gold: isGilded(m), under: isUnder(w, m), open: Infinity, light, heard: Math.random() };
    });
    spots.length = 0;
    for (const m of marksOf(w, 'loot')) spots.push({ x: m.x, y: m.y, z: m.z, under: isUnder(w, m) });
    glow ??= new Glow(s.field);
    return true;
  }
  function opened(c: Box, seen: boolean) {
    // One that was open before they came has been open for ever.
    c.open = seen ? time : -Infinity;
    if (!seen) return;
    const at = c.gold ? GILDED : PLAIN;
    const y = c.y + 0.6;
    if (c.gold) s.sound(unlock, c.x, y, c.z);
    later(at.lid, () => s.sound(creak, c.x, y, c.z, 0.9));
    later(at.out - 0.06, () => {
      s.sound(fanfare(c.gold), c.x, y, c.z, c.gold ? 1.3 : 1);
      if (!c.under) s.burst([c.x, y, c.z], [0, 1, 0], GOLD, c.gold ? 40 : 16, c.gold ? 1.3 : 1, false);
    });
  }
  const since = (c: Box) => time - c.open;
  const begun = (c: Box) => (c.gold ? GILDED : PLAIN).out;
  /** Shafts of light, a pool of it on the ground and a flare in the middle, `k` strong. */
  function pour(c: Box, k: number, now: number) {
    const g = glow!;
    const y = c.y + 0.42;
    const eye = cam();
    for (let i = 0; i < (c.gold ? 9 : 7); i++) {
      const a = i * 2.4 + Math.sin(now * 0.7 + i) * 0.12;
      const lean = 0.12 + 0.3 * ((i * 0.618) % 1);
      const h = (c.gold ? 3.4 : 2.3) * (0.65 + 0.35 * ((i * 0.37) % 1)) * k;
      g.shafts.rig
        .reset()
        .move(c.x, y, c.z)
        .ry(c.yaw)
        .move((((i * 0.29) % 1) - 0.5) * 0.7, 0, (((i * 0.53) % 1) - 0.5) * 0.3)
        .ry(a)
        .rx(lean)
        .up((0.2 + 0.28 * ((i * 0.71) % 1)) * (0.5 + 0.5 * k), h, 0.004, i % 3 ? WARM : GOLD);
    }
    g.pools.rig
      .reset()
      .move(c.x, c.y + 0.03, c.z)
      .ry(c.yaw)
      .box(5.5 * k, 0.002, 5 * k, GOLD);
    facing(c.x, y + 0.35, c.z, (c.gold ? 3.6 : 2.6) * k, WARM, eye, 0.4);
  }
  /**
   * A round flare turned to whoever looks, `behind` metres further off, so that what it is round stands out against it.
   */
  function facing(
    x: number,
    y: number,
    z: number,
    size: number,
    c: string,
    eye: { x: number; y: number; z: number },
    behind = 0,
  ) {
    const dx = eye.x - x;
    const dy = eye.y - y;
    const dz = eye.z - z;
    glow!.pools.rig
      .reset()
      .move(x, y, z)
      .ry(Math.atan2(dx, dz))
      .rx(-Math.atan2(dy, Math.hypot(dx, dz)))
      .box(size, size, 0.002, c, 0, 0, -behind);
  }
  /** Specks of gold, or bubbles under water, that drift up from round something and are gone. */
  function motes(x: number, y: number, z: number, n: number, wide: number, high: number, now: number, c: string) {
    const t = s.field.things;
    const r = t.rig;
    for (let i = 0; i < n; i++) {
      const u = (now * (0.22 + 0.05 * (i % 3)) + i * 0.618) % 1;
      const a = i * 2.4 + now * 0.3;
      const size = 0.07 * Math.sin(u * Math.PI);
      r.reset()
        .move(x + Math.cos(a) * wide, y + u * high, z + Math.sin(a) * wide)
        .ry(a * 3)
        .rz(a)
        .box(size, size, size, c);
    }
  }
  function drawChest(c: Box, d: number, now: number) {
    const t = s.field.things;
    const r = t.rig;
    const dt = since(c);
    const at = c.gold ? GILDED : PLAIN;
    const near = d < NEAR;
    const shut = c.open === Infinity;
    const lid = shut ? 0 : still() ? 1 : swing((dt - at.lid) / LIFT);
    const k = shut || !(dt < 9) ? 0 : clamp((dt - at.lid) * 4, 0, 1) * clamp((4.2 - dt) / 1.6, 0, 1);
    // It is lit by what comes out of it, and one with a key in its lock shakes.
    if (k || (shut && c.gold)) {
      warm.set(c.light);
      const own = shut ? 0.12 : 0.4 * k;
      warm[0] += own;
      warm[1] += own * 0.85;
      warm[2] += own * 0.45;
      t.light = warm;
    } else {
      t.light = c.light;
    }
    const shake = !still() && !shut && dt < at.lid ? Math.sin(dt * 70) * 0.02 : 0;
    r.reset().move(c.x, c.y, c.z).ry(c.yaw).rz(shake);
    chest(r, c.gold, lid, shut ? 1 : clamp(1 - (dt - at.out) / 0.5, 0, 1), near);
    if (c.gold && dt < at.lid + LIFT && dt >= 0 && !shut) {
      r.push()
        .move(0, 0.34, CHEST.d + 0.24)
        .rx(Math.PI / 2)
        .ry((clamp(dt / 0.34, 0, 1) * Math.PI) / 2);
      key(r, 0.42);
      r.pop();
    }
    t.light = LAMP;
    if (shut) {
      // Light leaks out under the lid, and specks of gold drift off it.
      const beat = 0.75 + 0.25 * Math.sin(now * 2.4 + c.x);
      if (d < 60) {
        r.reset()
          .move(c.x, c.y + 0.505, c.z)
          .ry(c.yaw);
        r.box(CHEST.w * 2 - 0.12, c.gold ? 0.035 : 0.022, CHEST.d * 2 + 0.012, c.gold ? '#fff0a8' : '#ffd98a');
      }
      if (d < (c.gold ? 75 : 40))
        motes(
          c.x,
          c.y + 0.35,
          c.z,
          c.gold ? 9 : 3,
          c.gold ? 0.95 : 0.75,
          c.gold ? 1.7 : 1,
          now,
          c.under && !c.gold ? BUBBLE : GOLD,
        );
      if (c.gold) {
        facing(c.x, c.y + 0.6, c.z, 3.4 * beat + Math.min(2.2, d * 0.03), GOLD, cam(), 0.85);
        if (d < 60)
          glow!.pools.rig
            .reset()
            .move(c.x, c.y + 0.025, c.z)
            .ry(c.yaw)
            .box(3.4 * beat, 0.002, 3 * beat, GOLD);
        for (let i = 0; i < 2; i++)
          glow!.shafts.rig
            .reset()
            .move(c.x, c.y + 0.55, c.z)
            .ry(c.yaw + (i * Math.PI) / 2)
            .up(i ? 0.6 : 1.1, 1.9 * beat, 0.004, GOLD);
      } else if (c.light[3] < 0.5 || c.under) facing(c.x, c.y + 0.55, c.z, 2.3 * beat, WARM, cam(), 0.75);
    } else if (k > 0.02) {
      pour(c, k, now);
      if (c.under) motes(c.x, c.y + 0.5, c.z, 14, 0.45, 3.2, now * 2, BUBBLE);
    }
  }
  const warm = new Float32Array(4);
  /** Everything on its way out: up in a curve and down where it will lie, growing as it comes. */
  function drawOut(o: Out, now: number) {
    const c = o.from;
    const r = s.field.things.rig;
    const u = still() ? 1 : clamp((since(c) - begun(c) - o.n * EACH) / FLIGHT, 0, 1);
    if (!u) return;
    if (u >= 1) {
      if (!o.down) {
        o.down = true;
        s.sound(land, o.x, o.y, o.z, 0.8);
        if (!c.under) s.burst([o.x, o.y + 0.1, o.z], [0, 1, 0], WARM, 7, 0.9, false);
      }
      find(r.reset().move(o.x, o.y, o.z), o.kind, now);
      return;
    }
    const k = 0.35 + 0.65 * u;
    const peak = c.under ? 0.7 : 1.5;
    const y = lerp(c.y + 0.35, o.y + 0.95 * k, u) + peak * 4 * u * (1 - u);
    r.reset()
      .move(lerp(c.x, o.x, u), y - 0.95 * k, lerp(c.z, o.z, u))
      .ry(c.under ? 0 : (1 - u) * 7)
      .scale(k);
    floating(r, o.kind, now);
  }
  return {
    view(v) {
      if (!know()) return;
      const first = told < 0;
      v.chests.forEach((n, i) => {
        const c = boxes[i];
        if (!c) return;
        if (n && c.open === Infinity) opened(c, !first);
        else if (!n && c.open !== Infinity) c.open = Infinity;
      });
      told = time;
      const now = v.hops.join();
      if (now === hops) return;
      hops = now;
      const was = out;
      out = [];
      for (let i = 0, n = 0; i < v.hops.length; i += HOP, n++) {
        const [c, kind, x, y, z] = v.hops.slice(i, i + HOP);
        const from = boxes[c];
        if (!i || v.hops[i - HOP] !== c) n = 0;
        const old = was.find(o => o.from === from && o.n === n);
        out.push(old ?? { from, kind: KINDS[kind - 1], n, x, y, z, down: false });
        if (!old && since(from) < 0.3) {
          const nth = n;
          later(begun(from) + n * EACH, () => s.sound(hop(nth), from.x, from.y + 0.6, from.z, 0.8));
        }
      }
    },
    frame(dt) {
      time += dt;
      humming -= dt;
      if (due.length) {
        const now = due.filter(d => d.at <= time);
        if (now.length) {
          due = due.filter(d => d.at > time);
          for (const d of now) d.play();
        }
      }
      if (humming > 0 || !boxes.length) return;
      humming = HUM / 2;
      const c = cam();
      let loud = 0;
      let near: Box | null = null;
      for (const b of boxes) {
        if (b.open !== Infinity) continue;
        const far = b.gold ? HEARD.gilded : HEARD.plain;
        const k = 1 - Math.hypot(b.x - c.x, (b.y - c.y) * 1.5, b.z - c.z) / far;
        if (k > loud) {
          loud = k;
          near = b;
        }
      }
      const b = near;
      if (b) s.sound(hum(b.gold), b.x, b.y + 0.5, b.z, 0.35 + 0.65 * loud, { follow: () => b });
    },
    draw(now, light) {
      if (!know() || (!boxes.length && !spots.length && !out.length)) return;
      const g = glow!;
      const c = cam();
      const t = still() ? 0 : now;
      const things = s.field.things;
      const v = s.view();
      g.begin();
      for (const b of boxes) {
        const d = Math.hypot(b.x - c.x, b.y - c.y, b.z - c.z);
        if (d < SEEN && s.field.inView(b.x, b.y + 0.8, b.z, 2.6)) drawChest(b, d, t);
      }
      things.light = light;
      for (const o of out) drawOut(o, t);
      // What lies under water glints, to be seen through the murk.
      things.light = LAMP;
      v?.sunk.forEach((n, i) => {
        const p = spots[i];
        if (!n || !p?.under) return;
        const d = Math.hypot(p.x - c.x, p.y - c.y, p.z - c.z);
        if (d > 60 || !s.field.inView(p.x, p.y + 1, p.z, 2)) return;
        motes(p.x, p.y + 0.3, p.z, 4, 0.5, 2.2, t + i, '#fff3b8');
        facing(p.x, p.y + 1, p.z, 1.9 + 0.35 * Math.sin(t * 2.6 + i), WARM, c);
      });
      things.light = light;
      g.end();
    },
    lies(f) {
      const v = s.view();
      const t = s.now();
      if (v && know())
        v.sunk.forEach((n, i) => {
          const p = spots[i];
          if (n && p) f(KINDS[n - 1], p.x, p.y + (p.under ? 0.07 + 0.07 * Math.sin(t * 1.3 + i) : 0), p.z);
        });
    },
    ask() {
      const m = s.me();
      const w = of;
      if (!m || !w || m.key) return null;
      for (const c of boxes) {
        if (c.gold && c.open === Infinity && Math.abs(c.x - m.x) < 3 && Math.abs(c.z - m.z) < 3) {
          if (isAt(w, c, m, 0.35) && time - rattled > 1.6) {
            rattled = time;
            s.sound(locked, c.x, c.y + 0.4, c.z);
          }
          if (isAt(w, c, m, 1.5)) return 'Locked: find a golden key';
        }
      }
      return null;
    },
    /** Whoever has a key sees on their map what it is for. */
    pins() {
      return s.me()?.key
        ? boxes
            .filter(c => c.gold && c.open === Infinity)
            .map(c => ({ x: c.x, z: c.z, c: C.yellow, kind: 'spot' as const, name: 'Gilded chest' }))
        : [];
    },
  };
};
