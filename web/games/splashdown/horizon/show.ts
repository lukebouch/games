// What moves out past the edge of play: ships, a whale, a volcano that goes up now and then. Only for looks, all in one
// draw call, and all of it worked out from the match's own clock.
import type { Color, Material, Mesh } from 'three';
import { still } from '../../../kit/canvas/motion.ts';
import { Boxes } from '../../../kit/three/boxes.ts';
import { TICK } from '../../../shared/protocol.ts';
import { facing } from '../../../engine/far/far.ts';
import { outfall } from '../../../engine/far/isles.ts';
import { farMat } from '../../../engine/far/look.ts';
import { STACK_LAMP } from '../../../engine/far/works.ts';
import { hash } from '../../../engine/kit.ts';
import { BELOW, sea as deep } from '../../../engine/sea.ts';
import type { Sight } from '../../../engine/surroundings.ts';
import type { World } from '../../../engine/world.ts';
import type { Show } from '../parts.ts';
import type { View } from '../protocol.ts';
import { bang } from './eruption.ts';
import {
  GLOW,
  LAVA,
  SOFT,
  SOLID,
  WAGON,
  airship,
  balloon,
  bird,
  cargo,
  castaway,
  duck,
  engine,
  galleon,
  leap,
  liner,
  sail,
  serpent,
  snore,
  wagon,
  whale,
} from './models.ts';
import { LANES, WHALES, along, type At } from './routes.ts';
import { eruption, horn, slap } from './sounds.ts';

const { cos, exp, floor, hypot, max, min, sin, sqrt, PI } = Math;
/** How far sound goes in a second, in metres. */
const SOUND = 343;
/** Seconds from one whale to the next, that its leap takes, and between the liner's horns. */
const DIVE = 41;
const LEAP = 3.4;
const HORN = 97;
/** Smoke, from where it comes out to where it is lost. */
const SMOKE = ['#e0764a', '#8d6a68', '#8a7b80', '#a39aa0', '#bdb7bd', '#d3d0d5', '#e2e2e6'];
const ASH = ['#8f4636', '#54474c', '#5a4f55', '#6b6167', '#80777d', '#9a9299', '#b3adb3'];
const shade = (of: readonly string[], u: number) => of[max(0, min(of.length - 1, floor(u * of.length)))];
const mod = (a: number, n: number) => a - floor(a / n) * n;
type Of<K extends Sight['kind']> = Sight & { kind: K };

export const showHorizon: Show = ({ field, world, view, tell }) => {
  let boxes: Boxes | null = null;
  let drawn: World | null = null;
  let seen: readonly Sight[] = [];
  let sea = 0;
  let v: View | null = null;
  let t = 0;
  let was = 0;
  let seed = 0;
  /** The islands themselves, hidden with all this from under the water. */
  let land: Mesh[] = [];
  const at: At = { x: 0, z: 0, yaw: 0 };
  const spot: At = { x: 0, z: 0, yaw: 0 };
  function each<K extends Sight['kind']>(kind: K, f: (s: Of<K>) => void) {
    for (const s of seen) {
      if (s.kind === kind) f(s as Of<K>);
    }
  }
  /** The rig at an island, turned as it is. */
  const on = (f: Sight, y = 0) =>
    boxes!.rig
      .reset()
      .move(f.x, sea + y, f.z)
      .ry(facing(f));
  function begin(w: World) {
    const l = w.backdrop.land;
    boxes?.mesh.removeFromParent();
    boxes?.dispose();
    boxes = null;
    drawn = w;
    seen = l?.far?.seen ?? [];
    sea = l?.water ?? 0;
    land = [];
    if (!seen.length) return;
    const made = (o: Mesh) =>
      (o.material as Material | undefined)?.userData?.ultra as { kind: string; sky: Color } | undefined;
    land = (field.stage.children as Mesh[]).filter(o => made(o)?.kind === 'far');
    if (!land.length) {
      drawn = null;
      return;
    }
    boxes = new Boxes(1100, farMat(made(land[0])!.sky, true));
    boxes.mesh.renderOrder = 1;
    field.stage.add(boxes.mesh);
  }
  /**
   * Heard in your own ears, from the way it lies and as long after as it takes to get here. `then` is when it happened.
   * Only told of the once.
   */
  function hear(s: typeof eruption, x: number, z: number, then: number, loud: number) {
    const c = field.cam.position;
    const e = field.cam.matrixWorld.elements;
    const dx = x - c.x;
    const dz = z - c.z;
    const d = hypot(dx, dz) || 1;
    const due = then + d / SOUND;
    if (was < due && t >= due && t - was < 1) tell(s, ((dx * e[0] + dz * e[2]) / d) * 0.75, loud);
  }

  function lanes() {
    const b = boxes!;
    const r = b.rig;
    let n = 0;
    for (const l of LANES) {
      for (let i = 0; i < l.n; i++, n++) {
        const s = t * l.pace + ((i + hash(n, seed, 401) * (l.n > 1 ? 0.6 : 1)) / l.n) * l.way.length;
        along(l.way, s, at);
        const y = l.y ?? 0;
        if (l.kind === 'liner') hear(horn, at.x, at.z, floor(t / HORN) * HORN, 0.13);
        if (!field.inView(at.x, sea + y, at.z, l.long)) continue;
        const roll = sin(t * 0.9 + n * 2) * (l.kind === 'sail' ? 0.1 : l.kind === 'galleon' ? 0.05 : 0);
        r.reset()
          .move(at.x, sea + y + (y ? sin(t * 0.3 + n) * 3 : 0), at.z)
          .ry(at.yaw)
          .rz(roll);
        switch (l.kind) {
          case 'liner':
            liner(b, t);
            break;
          case 'cargo':
            cargo(b, t);
            break;
          case 'galleon':
            galleon(b, t, i);
            break;
          case 'sail':
            sail(b, n);
            break;
          case 'airship':
            airship(b, t);
            break;
          case 'balloon':
            balloon(b, t, n);
            break;
          case 'serpent':
            serpent(b, t, d => along(l.way, s - d, spot), sea);
            break;
          case 'geese':
            b.light = SOLID;
            for (let k = -4; k <= 4; k++) {
              r.push().move(k * 7, sin(t + k) * 1.2, Math.abs(k) * 7);
              bird(b, 3.4, sin(t * 5 + k * 1.3), '#6d6a70');
              r.pop();
            }
        }
      }
    }
  }
  /** It leaps out over there, comes down flat, and shows its tail. */
  function whales() {
    const b = boxes!;
    const r = b.rig;
    const n = floor(t / DIVE);
    const e = mod(t, DIVE);
    const p = WHALES[floor(hash(n, seed, 402) * WHALES.length)];
    const yaw = hash(n, seed, 403) * 6.3;
    hear(slap, p.x, p.z, n * DIVE + 6 + LEAP * 0.86, 0.3);
    if (e > 16 || !field.inView(p.x, sea + 8, p.z, 40)) return;
    // First it blows, so that whoever is looking that way has time to see it come.
    b.light = SOFT;
    if (e < 3) {
      for (let i = 0; i < 5; i++) {
        const a = e / 3 - i * 0.07;
        if (a > 0)
          r.reset()
            .move(p.x, sea, p.z)
            .up(
              1.6 + a * 2.4,
              2.2,
              1.6 + a * 2.4,
              '#eef8fc',
              sin(i * 2) * a * 2,
              a * 12 * (1 - i * 0.12) - a * a * 6,
              0,
            );
      }
    }
    const u = (e - 6) / LEAP;
    const k = leap(u);
    if (u > 0 && u < 1)
      whale(b, p.x - sin(yaw) * (u - 0.5) * 22, sea + k.y, p.z - cos(yaw) * (u - 0.5) * 22, yaw, k.nose, k.roll);
    // Water thrown up as it goes out, and far more as it comes back.
    b.light = SOFT;
    for (let i = 0; i < 26; i++) {
      const big = i > 7;
      const a = e - 6 - (big ? LEAP * 0.86 : 0.1) - (i % 4) * 0.05;
      const up = (big ? 15 : 9) * (0.5 + 0.7 * hash(i, 1, 404));
      const life = up / 4.9;
      if (a < 0 || a > life) continue;
      const way = i * 2.4;
      const out = (big ? 3 + 5.5 * a : 2 + 2 * a) * (0.6 + 0.6 * hash(i, 2, 404));
      const s = (big ? 4.6 : 2.6) * (1 - (a / life) * 0.7);
      const f = big ? -9 : 9;
      r.reset()
        .move(p.x - sin(yaw) * f + sin(way) * out, sea - 1 + up * a - 4.9 * a * a, p.z - cos(yaw) * f + cos(way) * out)
        .ry(way)
        .box(s, s, s, i % 3 ? '#f3fbfd' : '#c8ebf4');
    }
    // Its tail last, straight up and then gone.
    const w = (e - 11) / 4;
    if (w > 0 && w < 1) {
      b.light = SOLID;
      const y = 11 * sin(w * PI) - 8;
      r.reset()
        .move(p.x - sin(yaw) * 20, sea + y, p.z - cos(yaw) * 20)
        .ry(yaw)
        .up(2.4, 9, 2, '#3f5570')
        .up(4.4, 2.6, 1.6, '#3f5570', -2.6, 7.6)
        .up(4.4, 2.6, 1.6, '#3f5570', 2.6, 7.6)
        .up(2, 1.6, 1.6, '#3f5570', -5.4, 9.6)
        .up(2, 1.6, 1.6, '#3f5570', 5.4, 9.6);
    }
  }

  function volcano(f: Of<'volcano'>) {
    const b = boxes!;
    const r = b.rig;
    const top = sea + f.h * 0.93;
    const mouth = f.r * 0.1;
    const e = bang(t);
    const wind = 5.5;
    if (e !== null) hear(eruption, f.x, f.z, t - e, 0.9);
    if (!field.inView(f.x, top + 160, f.z, f.r + 200)) return;
    // It smokes all day, leaning with the wind that the clouds go by.
    b.light = SOFT;
    for (let i = 0; i < 26; i++) {
      const a = mod(t / 88 + i / 26, 1);
      const s = mouth * (0.42 + 1.15 * sqrt(a)) * min(1, (1 - a) * 3.4) * (0.75 + 0.5 * hash(i, 1, 405));
      const wide = mouth * (0.3 + a * 0.9);
      r.reset()
        .move(
          f.x + a * 88 * wind * 0.94 * (0.4 + a) + sin(i * 2.4) * wide,
          top + 300 * a ** 0.7,
          f.z + a * 88 * wind * 0.33 * (0.4 + a) + cos(i * 2.4) * wide,
        )
        .ry(i)
        .box(s, s * 0.8, s, shade(SMOKE, a * 1.5));
    }
    // Steam where the lava meets the sea.
    const o = outfall(f);
    const g = facing(f);
    const ox = f.x + o.x * cos(g) + o.z * sin(g);
    const oz = f.z - o.x * sin(g) + o.z * cos(g);
    for (let i = 0; i < 18; i++) {
      const a = mod(t / 19 + i / 18, 1);
      const s = (13 + 34 * a) * min(1, (1 - a) * 3);
      r.reset()
        .move(ox + sin(i * 2.4) * (34 + 30 * a) + a * 70, sea + 4 + 120 * a, oz + cos(i * 2.4) * (34 + 30 * a))
        .ry(i)
        .box(s, s * 0.8, s, i % 4 ? '#f6fafc' : '#dfe8ee');
    }
    if (e === null) return;
    // And now and then it goes up: red hot stones, and a column of ash that spreads out at the top.
    if (e < 13) {
      b.light = GLOW;
      const glare = mouth * (1.1 + 0.25 * hash(floor(t * 9), 1, 406)) * min(1, (13 - e) / 5);
      r.reset()
        .move(f.x, top - 14, f.z)
        .up(glare, 24, glare, '#ffb648');
      b.light = LAVA;
      for (let i = 0; i < 64; i++) {
        const a = e - i * 0.1;
        const up = 66 + 46 * hash(i, 2, 407);
        const out = 9 + 26 * hash(i, 3, 407);
        const way = i * 2.4;
        if (a < 0) continue;
        const d = out * a;
        const y = up * a - 6.5 * a * a;
        const ground = f.h * max(0, 1 - d / f.r) ** 1.6 - f.h * 0.93;
        if (y < ground) continue;
        const s = 9 + 13 * hash(i, 4, 407);
        r.reset()
          .move(f.x + sin(way) * d, top + y, f.z + cos(way) * d)
          .ry(a * 2 + i)
          .rx(a * 3)
          .box(s, s, s, '#ff8a2a');
      }
    }
    for (let i = 0; i < 44; i++) {
      const a = e - i * 0.27;
      const life = 46 + 12 * hash(i, 5, 408);
      if (a < 0 || a > life) continue;
      const high = 1 - exp(-a / 6.5);
      const y = (240 + 190 * (1 - i / 44)) * high;
      const cap = max(0, y / 430 - 0.45);
      const wide = mouth * (0.35 + 0.5 * high + 3.4 * cap);
      const s = mouth * (0.45 + 0.8 * high + 0.7 * cap) * (0.7 + 0.6 * hash(i, 7, 408)) * min(1, (life - a) / 14);
      // It comes out alight, and is soot before it is halfway up. No two puffs side by side are quite one grey, or they
      // would run together into a slab.
      const lit = a < 2.6;
      b.light = lit ? GLOW : SOFT;
      r.reset()
        .move(
          f.x + sin(i * 2.4) * wide * (0.5 + 0.5 * hash(i, 6, 408)) + a * wind * 0.94,
          top + y - a * 0.7,
          f.z + cos(i * 2.4) * wide * (0.5 + 0.5 * hash(i, 6, 408)) + a * wind * 0.33,
        )
        .ry(i * 1.7 + a * 0.05)
        .box(
          s,
          s * 0.86,
          s,
          lit ? (a < 1.2 ? '#ffa02e' : '#f0601c') : shade(ASH, (a - 2.6) / 34 + hash(i, 8, 408) * 0.42),
        );
    }
  }

  /** Back and forth all day, in and out of the hill at either end. */
  function train(f: Of<'viaduct'>) {
    if (!field.inView(f.x, sea + f.h, f.z, f.l)) return;
    const b = boxes!;
    const far = f.l / 2 + 96;
    const run = far * 2 + 8 * WAGON;
    const way = floor(t / 58) % 2 ? -1 : 1;
    const s = (mod(t, 58) / 44) * run - far;
    for (let i = 0; i < 8; i++) {
      const x = s - i * WAGON;
      if (x < -far || x > far) continue;
      on(f, f.h)
        .move(x * way, 0, 0)
        .ry((way * -PI) / 2);
      if (i) wagon(b, i);
      else engine(b);
    }
    b.light = SOFT;
    // Puffs are left where they were let out.
    for (let i = 0; i < 12; i++) {
      const a = (i + mod(t, 1)) * 0.75;
      const x = s + 5 - (a * run) / 44;
      if (x < -far || x > far) continue;
      const k = 3 + a * 1.5;
      const z = k * min(1, (9.5 - a) / 3);
      on(f, f.h + 15 + a * 2.6)
        .move(x * way, 0, 0)
        .box(z, z, z, '#f6f8fa');
    }
  }
  /** Gulls that go round and round something high. */
  function gulls(f: Sight, y: number, r0: number, n: number, k: number) {
    if (!field.inView(f.x, sea + y, f.z, r0 * 2)) return;
    const b = boxes!;
    b.light = SOLID;
    for (let i = 0; i < n; i++) {
      const a = t * (0.16 + 0.05 * hash(i, 1, 409)) + i * 2.4;
      const d = r0 * (0.6 + 0.8 * hash(i, 2, 409));
      b.rig
        .reset()
        .move(f.x + sin(a) * d, sea + y + 12 * hash(i, 3, 409) + 3 * sin(t * 0.7 + i), f.z + cos(a) * d)
        .ry(a + PI / 2)
        .rz(-0.3);
      bird(b, k, sin(t * 6 + i * 2) * (sin(t * 0.6 + i) > 0 ? 1 : 0.25), '#fbfbf7');
    }
  }
  function lamp(f: Of<'stack'>) {
    const y = f.h + STACK_LAMP;
    const a = mod(t, 6);
    const k = a < 0.7 ? sin((a / 0.7) * PI) : a > 1.1 && a < 1.5 ? sin(((a - 1.1) / 0.4) * PI) * 0.7 : 0;
    if (!k || !field.inView(f.x, sea + y, f.z, 12)) return;
    boxes!.light = GLOW;
    on(f, y)
      .box(7 * k, 5 * k, 7 * k, '#fff6cf')
      .box(30 * k, 1.3, 1.3, '#fff6cf')
      .box(1.3, 22 * k, 1.3, '#fff6cf');
  }

  return {
    view(next) {
      v = next;
    },
    frame(dt, tick, part) {
      if (!v) return;
      if (still()) {
        t = was = 0;
        return;
      }
      // From when the plane set off, by the moment everyone is drawn at: before that it counts up to it.
      const to = v.phase === 'ready' ? -v.left : (tick - v.since + part) * TICK;
      was = t;
      t = Math.abs(to - t) > 1 ? to : t + dt + (to - t - dt) * min(1, dt * 3);
      seed = floor(hash(Math.round(v.flight.x0), Math.round(v.flight.z0), 400) * 997);
    },
    draw() {
      const w = world();
      if (w && (w !== drawn || (land.length && !land[0].parent))) begin(w);
      const b = boxes;
      if (!w || !b) return;
      // From under the water there is only water.
      const under = deep.mode.value === BELOW;
      b.mesh.visible = !under;
      for (const m of land) m.visible = !under;
      b.begin();
      if (!under) {
        lanes();
        whales();
        each('volcano', volcano);
        each('viaduct', train);
        each('stack', f => {
          lamp(f);
          gulls(f, f.h + 20, 26, 9, 3);
        });
        each('statue', f => gulls(f, 150, 46, 7, 3.4));
        each('karst', f => gulls(f, f.h, f.r, 9, 3.6));
        each('atoll', f => {
          if (field.inView(f.x, sea + 8, f.z, 20)) {
            on(f).move(-f.r * 0.12, 0, f.r * 0.1);
            duck(b, t);
          }
        });
        each('castaway', f => {
          if (!field.inView(f.x, sea + 25, f.z, 45)) return;
          on(f, 2).move(2.5, 0.4, 3);
          castaway(b, t);
          // A fire to be seen by.
          b.light = SOFT;
          for (let i = 0; i < 9; i++) {
            const a = mod(t / 13 + i / 9, 1);
            const s = (0.8 + 4 * a) * min(1, (1 - a) * 3);
            on(f, 3 + a * 42)
              .move(-7 + a * a * 15, 0, 0)
              .ry(i)
              .box(s, s, s, i % 3 ? '#8f8a8c' : '#a8a3a5');
          }
        });
        each('giant', f => {
          if (field.inView(f.x + f.l * 0.3, sea + f.h * 1.5, f.z, f.l * 0.4)) {
            for (let i = 0; i < 3; i++) {
              const a = mod(t / 15 + i / 3, 1);
              on(f, f.h * (0.8 + a * 0.95))
                .move(f.l * (0.32 + a * 0.1), 0, 0)
                .rz(sin(a * 9 + i) * 0.16);
              snore(b, f.h * (0.16 + 0.26 * a) * min(1, a * 8, (1 - a) * 6));
            }
          }
        });
      }
      b.end();
    },
  };
};
