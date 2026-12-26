// What lives in the sea. Only for looks: the browser makes it all up from the clock, and none of it touches anybody.
// Who lives where is settled a place at a time as you come near, and only what is near is drawn.
import { MeshLambertMaterial, type Fog } from 'three';
import { Boxes } from '../../../kit/three/boxes.ts';
import { hash } from '../../../engine/kit.ts';
import { HOMES, type Home } from '../pieces/homes.ts';
import { lit } from '../../../engine/shading.ts';
import { groundAt, type World } from '../../../engine/world.ts';
import type { Show, Stage } from '../parts.ts';
import {
  cloud,
  eels,
  glider,
  jellies,
  lamplit,
  lurker,
  paddler,
  scuttler,
  shoal,
  steeds,
  worrier,
  type Dweller,
  type Now,
  type Try,
} from './life-dwellers.ts';
import { Shoals } from './life-fish.ts';
import { dolphin, whale } from './life-models.ts';
import { Motes } from './life-motes.ts';
import { depthAt, free, roofed } from './life-paths.ts';
import { bubbling, clicks, ink, snaps, song } from './life-sounds.ts';

/**
 * How wide a patch of open sea is that has its own inhabitants, how near one has to be for them to be settled, and how
 * far off they are forgotten again.
 */
const PATCH = 24;
const NEAR = 64;
const GONE = 84;
/** Nobody higher than this sees anything in the water, and from over it only what is this near shows through. */
const HIGH = 45;
const THROUGH = 30;
/** Goes at finding somewhere for each, one a frame, before they are given up on. */
const GOES = 9;
const { sin, cos, hypot, max, min, floor, abs } = Math;
const TAU = Math.PI * 2;
type Place = { x: number; y: number; z: number; r: number; h: number; kind: Home };
type Settled = { x: number; z: number; all: Dweller[] };

/** Everyone who lives in a patch of open sea: what there is depends on how deep it is, and chance. */
export function patch(w: World, i: number, j: number): Try[] {
  const r = (n: number) => hash(i * 7 + n, j, 401);
  const seed = floor(r(0) * 9000);
  const x = (i + 0.2 + 0.6 * r(1)) * PATCH;
  const z = (j + 0.2 + 0.6 * r(2)) * PATCH;
  const d = depthAt(w, x, z);
  const all: Try[] = [];
  const at = { x, z, seed };
  if (d < 1.2 || roofed(w, x, z)) return all;
  if (r(3) < 0.5) all.push(scuttler({ ...at, r: 8 }));
  if (d < 2.4) return all;
  if (r(4) < 0.5) all.push(eels(at));
  if (d > 3.4) {
    // One shoal or another, now and then two.
    const q = r(5);
    if (q < 0.3)
      all.push(
        shoal({
          ...at,
          kind: 'fusilier',
          n: 46,
          speed: 1.9,
          long: 8,
          tight: 0.75,
          r: 14,
          low: 1.6,
          high: 7,
          wide: 0.7,
          tall: 0.5,
        }),
      );
    else if (q < 0.52 && d > 6)
      all.push(
        shoal({
          ...at,
          kind: 'silver',
          n: 130,
          speed: 0.8,
          long: 0.5,
          tight: 0.95,
          r: 8,
          low: 2.4,
          high: 7,
          wide: 1.5,
          tall: 1.2,
          ball: true,
          far: 40,
        }),
      );
    else if (q < 0.72)
      all.push(
        shoal({
          ...at,
          kind: 'tang',
          n: 16,
          speed: 0.9,
          long: 4,
          tight: 0.7,
          r: 10,
          low: 0.8,
          high: 3.4,
          wide: 0.5,
          tall: 0.4,
        }),
      );
    else if (q < 0.92)
      all.push(
        shoal({
          ...at,
          kind: 'sergeant',
          n: 18,
          speed: 0.8,
          long: 4,
          tight: 0.8,
          r: 9,
          low: 1,
          high: 5,
          wide: 0.5,
          tall: 0.4,
        }),
      );
    if (r(6) < 0.22 && d > 5)
      all.push(
        shoal({
          ...at,
          seed: seed + 1,
          kind: 'barracuda',
          n: 7,
          speed: 1.1,
          long: 7,
          tight: 0.9,
          r: 15,
          low: 3,
          high: 9,
          wide: 0.9,
          tall: 0.5,
          far: 44,
        }),
      );
    if (r(7) < 0.3)
      all.push(
        glider({
          ...at,
          seed: seed + 2,
          is: 'sting',
          size: 0.8 + 0.4 * r(20),
          speed: 1,
          r: 12,
          low: 0.4,
          high: 0.9,
          wide: 0.8,
          tall: 0.25,
        }),
      );
    else if (r(7) < 0.42 && d > 5)
      all.push(
        glider({
          ...at,
          seed: seed + 3,
          is: 'eagle',
          size: 1,
          speed: 1.7,
          n: 3,
          r: 16,
          low: 1.6,
          high: 6,
          wide: 1.1,
          tall: 0.45,
        }),
      );
    if (r(8) < 0.18)
      all.push(
        paddler({ ...at, seed: seed + 4, size: 1.1, speed: 0.8, r: 12, low: 1.2, high: 9, wide: 0.9, tall: 0.5 }),
      );
    if (r(9) < 0.12) all.push(worrier({ ...at, seed: seed + 5, r: 5, low: 0.7, high: 2.5, wide: 0.45, tall: 0.35 }));
  }
  if (d > 8 && r(10) < 0.4) all.push(jellies({ ...at, seed: seed + 6, r: 6, n: 6, size: 1.15, open: true }));
  if (d > 9.5 && r(11) < 0.14)
    all.push(
      glider({
        ...at,
        seed: seed + 7,
        is: 'manta',
        size: 2.5,
        speed: 1.6,
        r: 18,
        low: 3.4,
        high: 9,
        wide: 2,
        tall: 0.8,
        far: 60,
      }),
    );
  return all;
}
/** Everyone who lives in or about one of the pieces on the sea bed. */
export function about(w: World, q: Place, id: number): Try[] {
  const { x, z, r } = q;
  const seed = 9001 + id * 17;
  const at = { x, z, seed };
  const small = r < 7;
  const d = depthAt(w, x, z);
  const all: Try[] = [];
  const dim = d > 11;
  if (q.kind === 'reef') {
    for (let i = 0; i < min(12, Math.round(2 + r * 0.6)); i++)
      all.push(
        cloud({
          ...at,
          seed: seed + i,
          kind: dim && i % 3 === 1 ? 'lantern' : i % 4 === 3 ? 'sergeant' : 'anthias',
          n: i % 4 === 3 ? 9 : 24,
          r: r * 0.9,
          high: 1.1,
          wide: 1.3,
          far: 32,
        }),
      );
    all.push(
      shoal({
        ...at,
        kind: 'tang',
        n: small ? 10 : 24,
        speed: 0.9,
        long: 4.5,
        tight: 0.7,
        r: r + 1.5,
        low: 0.7,
        high: 4,
        wide: 0.45,
        tall: 0.4,
      }),
      shoal({
        ...at,
        seed: seed + 1,
        kind: 'idol',
        n: 7,
        speed: 0.6,
        long: 2.4,
        tight: 0.6,
        r: r * 0.8,
        low: 0.9,
        high: 4.6,
        wide: 0.45,
        tall: 0.45,
      }),
      shoal({
        ...at,
        seed: seed + 2,
        kind: 'parrot',
        n: 4,
        speed: 0.7,
        long: 5,
        tight: 0.6,
        r,
        low: 0.8,
        high: 3,
        wide: 0.5,
        tall: 0.4,
      }),
      shoal({
        ...at,
        seed: seed + 3,
        kind: 'angel',
        n: 2,
        speed: 0.55,
        long: 1.4,
        tight: 0.5,
        r: r * 0.7,
        low: 1,
        high: 4,
        wide: 0.5,
        tall: 0.45,
      }),
    );
    if (!small)
      all.push(
        shoal({
          ...at,
          seed: seed + 4,
          kind: 'fusilier',
          n: 54,
          speed: 1.8,
          long: 10,
          tight: 0.75,
          r: r + 3,
          low: 3.4,
          high: 8,
          wide: 0.8,
          tall: 0.5,
        }),
        shoal({
          ...at,
          seed: seed + 5,
          kind: 'grouper',
          n: 1,
          speed: 0.45,
          long: 0.1,
          tight: 0.1,
          r,
          low: 0.8,
          high: 2.4,
          wide: 0.7,
          tall: 0.5,
          far: 40,
        }),
      );
    all.push(
      steeds({ ...at, r: r * 0.8, n: small ? 2 : 4 }),
      scuttler({ ...at, r }),
      scuttler({ ...at, seed: seed + 6, r }),
      worrier({ ...at, seed: seed + 7, r: r * 0.6, low: 0.7, high: 3, wide: 0.42, tall: 0.35 }),
    );
    if (id % 2 === 0) all.push(lurker({ ...at, r }));
  } else if (q.kind === 'anemone')
    all.push(cloud({ ...at, kind: 'clown', n: 4, r: 0, high: 0.55, wide: 0.75, exact: q.y + 0.25 }));
  else if (q.kind === 'kelp')
    all.push(
      shoal({
        ...at,
        kind: 'silver',
        n: 110,
        speed: 1,
        long: 9,
        tight: 0.8,
        r: r * 0.9,
        low: 1,
        high: q.h * 0.8,
        wide: 0.6,
        tall: 0.45,
      }),
      shoal({
        ...at,
        seed: seed + 1,
        kind: 'tang',
        n: 18,
        speed: 0.7,
        long: 4,
        tight: 0.8,
        r: r * 0.7,
        low: 0.9,
        high: q.h * 0.6,
        wide: 0.5,
        tall: 0.4,
      }),
      steeds({ ...at, r: r * 0.7, n: 5 }),
      paddler({ ...at, seed: seed + 2, size: 1, speed: 0.7, r: r + 2, low: 1.4, high: q.h, wide: 0.8, tall: 0.45 }),
      scuttler({ ...at, r }),
      lurker({ ...at, r }),
    );
  else if (q.kind === 'arch')
    all.push(
      shoal({
        ...at,
        kind: 'fusilier',
        n: 48,
        speed: 1.6,
        long: 10,
        tight: 0.7,
        r: r * 1.3 + 4,
        low: 1.2,
        high: q.h,
        wide: 0.7,
        tall: 0.5,
        by: [x, q.y + q.h * 0.36, z],
      }),
      shoal({
        ...at,
        seed: seed + 1,
        kind: 'grouper',
        n: 1,
        speed: 0.4,
        long: 0.1,
        tight: 0.1,
        r: r + 1,
        low: 0.7,
        high: 1.6,
        wide: 0.6,
        tall: 0.45,
        by: [x, q.y + 1.1, z],
        far: 40,
      }),
      lurker({ ...at, r: r + 1 }),
      worrier({ ...at, seed: seed + 2, r: r * 0.7, low: 0.7, high: 2.5, wide: 0.42, tall: 0.35 }),
    );
  else if (q.kind === 'bones')
    all.push(
      shoal({
        ...at,
        kind: dim ? 'lantern' : 'sergeant',
        n: 18,
        speed: 0.7,
        long: 5,
        tight: 0.7,
        r: r * 0.7,
        low: 0.8,
        high: q.h * 0.7,
        wide: 0.42,
        tall: 0.35,
      }),
      scuttler({ ...at, r: r * 0.7, pale: true }),
      scuttler({ ...at, seed: seed + 1, r: r * 0.7 }),
      scuttler({ ...at, seed: seed + 2, r: r * 0.7 }),
      lurker({ ...at, r: r * 0.5 }),
      shoal({
        ...at,
        seed: seed + 3,
        kind: 'barracuda',
        n: 5,
        speed: 0.9,
        long: 6,
        tight: 0.8,
        r: r + 2,
        low: 3,
        high: 8,
        wide: 0.8,
        tall: 0.5,
        far: 44,
      }),
    );
  else if (q.kind === 'clam')
    all.push(
      cloud({ ...at, kind: 'anthias', n: 9, r: 0, high: 0.8, wide: 1, exact: q.y + q.h + 0.5 }),
      steeds({ ...at, r: 3, n: 2 }),
      scuttler({ ...at, r: 4 }),
    );
  else if (q.kind === 'smoke') all.push(scuttler({ ...at, r: 4, pale: true }));
  else if (q.kind === 'cave') {
    all.push(
      shoal({
        ...at,
        kind: 'lantern',
        n: 16,
        speed: 0.5,
        long: 3,
        tight: 0.7,
        r: r * 0.7,
        low: 0.6,
        high: 2.6,
        wide: 0.4,
        tall: 0.3,
      }),
      jellies({ ...at, r: r * 0.7, n: 3, size: 0.5, low: 1.6 }),
    );
    if (id % 2) all.push(lamplit({ ...at, speed: 0.4, r: r * 0.6, low: 0.7, high: 2.2, wide: 0.45, tall: 0.45 }));
  }
  return all;
}
/** Where the pieces say something lives (pieces/homes.ts). */
export function homesIn(w: World): Place[] {
  const kinds = new Map(Object.entries(HOMES).map(([k, c]) => [c as string, k as Home]));
  return w.boxes.flatMap(b => {
    const kind = b.hide ? kinds.get(b.c) : undefined;
    return kind
      ? [
          {
            kind,
            x: (b.x0 + b.x1) / 2,
            y: b.y0,
            z: (b.z0 + b.z1) / 2,
            r: max(b.x1 - b.x0, b.z1 - b.z0) / 2,
            h: b.y1 - b.y0,
          },
        ]
      : [];
  });
}

class Sea {
  private w: World;
  private s: Stage;
  private homes: Place[];
  private vents: { x: number; y: number; z: number; top: number }[] = [];
  private smokes: Place[];
  private deep: { x0: number; z0: number; x1: number; z1: number }[];
  private settled = new Map<string, Settled>();
  private queue: { tries: Try; go: number; into: Settled }[] = [];
  private solid = new Boxes(2600, lit(new MeshLambertMaterial()));
  private soft = new Boxes(420, lit(new MeshLambertMaterial({ transparent: true, opacity: 0.5, depthWrite: false })));
  private bubbles: Motes;
  private n: Now;
  /** How long since it was last seen who is near, and since a light was looked up. */
  private look = 0;
  private lamp = 0;
  /** How dark it is where you are, 0 to 1, and when to look again. */
  private dark = 0;
  private gloom = 0;
  private hush = { vent: 0, reef: 2, clicks: 9, song: 14 };
  /** The big one far off: when it next goes by, and where it is and which way it goes while it does. */
  private giant = { wait: 25, x: 0, y: 0, z: 0, dx: 0, dz: 0, left: 0, n: 0 };
  private pod = { fast: 0, x: 0, z: 0, vx: 0, vz: 0, lx: NaN, lz: NaN, up: 0, t: 0, was: [0, 0, 0] };
  private lit4 = new Float32Array(4);
  under = false;
  near = false;
  constructor(w: World, s: Stage) {
    this.w = w;
    this.s = s;
    this.homes = homesIn(w).filter(q => q.kind !== 'smoke' || depthAt(w, q.x, q.z) > 1);
    this.smokes = this.homes.filter(q => q.kind === 'smoke');
    this.deep = w.water.filter(q => q.deep);
    const top = { y: 0 };
    for (const m of w.marks ?? []) {
      if (m.kind === 'vent' && depthAt(w, m.x, m.z, top) > 1) this.vents.push({ x: m.x, y: m.y, z: m.z, top: top.y });
    }
    const { field } = s;
    const scene = field.stage;
    this.solid.mesh.receiveShadow = true;
    this.soft.mesh.renderOrder = 2;
    scene.add(this.solid.mesh, this.soft.mesh);
    this.bubbles = new Motes(scene, 700, 0.72);
    this.bubbles.mesh.renderOrder = 2;
    this.n = {
      t: 0,
      dt: 0,
      x: 0,
      y: 0,
      z: 0,
      who: new Float32Array(24 * 3),
      many: 0,
      fish: new Shoals(scene),
      solid: this.solid,
      soft: this.soft,
      motes: this.bubbles,
      light: (x, y, z, out) => field.light(x, y, z, out),
      inView: (x, y, z, r) => field.inView(x, y, z, r),
      clear: (x, y, z, r, h) => free(w, x, y, z, r, h),
      inked: (x, y, z) => s.sound(ink, x, y, z, 0.8),
    };
  }
  /**
   * Whoever lives within reach is asked where they would like to be, nearest first, and those far behind are let go.
   */
  private survey(x: number, y: number, z: number) {
    const near =
      y < HIGH && this.deep.some(q => x > q.x0 - NEAR && x < q.x1 + NEAR && z > q.z0 - NEAR && z < q.z1 + NEAR);
    this.near = near;
    for (const [k, q] of this.settled) {
      if (!near || hypot(q.x - x, q.z - z) > GONE) {
        this.settled.delete(k);
        this.queue = this.queue.filter(o => o.into !== q);
      }
    }
    if (!near) return;
    const move = (key: string, X: number, Z: number, who: () => Try[]) => {
      if (this.settled.has(key) || hypot(X - x, Z - z) > NEAR) return;
      const into: Settled = { x: X, z: Z, all: [] };
      this.settled.set(key, into);
      for (const tries of who()) this.queue.push({ tries, go: 0, into });
    };
    this.homes.forEach((q, i) => move(`h${i}`, q.x, q.z, () => about(this.w, q, i)));
    for (let i = floor((x - NEAR) / PATCH); i <= (x + NEAR) / PATCH; i++) {
      for (let j = floor((z - NEAR) / PATCH); j <= (z + NEAR) / PATCH; j++)
        move(`${i},${j}`, (i + 0.5) * PATCH, (j + 0.5) * PATCH, () => patch(this.w, i, j));
    }
    this.queue.sort((a, b) => hypot(b.into.x - x, b.into.z - z) - hypot(a.into.x - x, a.into.z - z));
  }
  private settle() {
    const q = this.queue.at(-1);
    if (!q) return;
    const d = q.tries(this.w, q.go++);
    if (d) q.into.all.push(d);
    if (d || q.go >= GOES) this.queue.splice(this.queue.indexOf(q), 1);
  }
  frame(dt: number) {
    const { field } = this.s;
    const { x, y, z } = field.cam.position;
    const { n } = this;
    n.dt = min(dt, 0.1);
    this.look -= dt;
    this.lamp -= dt;
    if (this.look <= 0) {
      this.look = 0.4;
      this.survey(x, y, z);
    }
    if (!this.near) {
      this.under = false;
      return;
    }
    this.settle();
    this.under = field.under;
    if (this.under) this.noises(dt, x, y, z);
  }
  /** Whatever is due to be heard from here. */
  private noises(dt: number, x: number, y: number, z: number) {
    const { s, hush } = this;
    const any = (a: number, b: number) => a + Math.random() * (b - a);
    const t = Math.random() * TAU;
    for (const k of ['vent', 'reef', 'clicks', 'song'] as const) hush[k] -= dt;
    if (hush.vent <= 0) {
      hush.vent = 1;
      for (const v of this.vents) {
        if (hypot(v.x - x, v.z - z) < 24) s.sound(bubbling, v.x, min(v.top, max(v.y, y)), v.z, 0.5);
      }
    }
    if (hush.reef <= 0) {
      hush.reef = any(1.2, 3);
      const q = this.homes.find(o => (o.kind === 'reef' || o.kind === 'bones') && hypot(o.x - x, o.z - z) < o.r + 9);
      if (q) s.tell(snaps, any(-0.9, 0.9), any(0.4, 0.8));
    }
    if (hush.clicks <= 0) {
      hush.clicks = any(22, 50);
      s.sound(clicks, x + cos(t) * 26, y, z + sin(t) * 26, 1.8);
    }
    if (hush.song <= 0) {
      hush.song = any(50, 95);
      s.tell(song, any(-0.8, 0.8), 0.5);
    }
  }
  draw(time: number, at: (id: number) => { x: number; y: number; z: number } | undefined) {
    const { n, s } = this;
    const { field } = s;
    const eye = field.cam.position;
    const fish = n.fish;
    fish.begin();
    this.solid.begin();
    this.soft.begin();
    this.bubbles.begin();
    n.t = time;
    n.x = eye.x;
    n.y = eye.y;
    n.z = eye.z;
    if (this.near) {
      const { under } = this;
      if (under || eye.y < THROUGH) {
        n.many = 0;
        const add = (x: number, y: number, z: number) => {
          if (n.many < 24 && hypot(x - eye.x, z - eye.z) < 40) {
            n.who[n.many * 3] = x;
            n.who[n.many * 3 + 1] = y;
            n.who[n.many * 3 + 2] = z;
            n.many++;
          }
        };
        add(eye.x, eye.y, eye.z);
        for (const p of s.view()?.players ?? []) {
          const q = at(p.id);
          if (q && q.y < eye.y + 20) add(q.x, q.y + 0.8, q.z);
        }
        const see = under ? ((field.stage.fog as Fog | null)?.far ?? 60) + 4 : THROUGH + 6;
        let looked = this.lamp > 0;
        if (!looked) this.lamp = 0.09;
        for (const q of this.settled.values()) {
          for (const d of q.all) {
            const off = hypot(d.x - eye.x, d.y - eye.y, d.z - eye.z) - d.r;
            const far = min(d.far, see);
            if (off > far || !n.inView(d.x, d.y, d.z, d.r + 1)) continue;
            // One light looked up at a time, and each in turn.
            if (!looked && ((d.light[3] === 1 && d.light[0] === 0) || Math.random() < 0.15)) {
              looked = true;
              n.light(d.x, d.y, d.z, d.light);
            }
            d.draw(n, min(1, (far - max(0, off)) / 6));
          }
        }
        for (const q of this.smokes) this.smoke(q, time);
        if (under) {
          this.drift(time);
          this.giants(time);
        }
      }
      for (const v of this.vents) this.column(v, time);
      this.dolphins(time, s.me() ? at(s.myId) : undefined);
    }
    fish.end();
    this.solid.end();
    this.soft.end();
    this.bubbles.end();
  }
  /**
   * Air on its way up from a vent, spreading and growing, and shining a little so that it is known from far off. From
   * above, it is where the sea boils.
   */
  private column(v: { x: number; y: number; z: number; top: number }, t: number) {
    const { n } = this;
    const d = hypot(v.x - n.x, v.z - n.z);
    const high = v.top - v.y;
    if (d > 52 || !n.inView(v.x, v.y + high / 2, v.z, high / 2 + 2)) return;
    if (this.under) {
      for (let i = 0; i < 100; i++) {
        const a = hash(i, 1, 421);
        const b = hash(i, 2, 421);
        const u = ((t * (1.5 + 0.7 * a)) / high + b) % 1;
        const y = v.y + u * high;
        const wide = 0.25 + 0.75 * u;
        const size = (0.1 + 0.26 * a * a + 0.16 * u) * min(1, u * high * 2, (1 - u) * high * 3 + 0.3);
        const k = a * TAU + 0.5 * sin(t * 1.1 + i);
        this.bubbles.add(
          v.x + cos(k) * wide * (0.3 + 0.7 * b) + 0.1 * sin(t * 4 + i * 2),
          y,
          v.z + sin(k) * wide * (0.3 + 0.7 * b),
          size * 1.12,
          size,
          0.8,
          0.97,
          1,
          0.34,
          0.8,
        );
      }
    } else if (n.y < v.top + 14) {
      for (let i = 0; i < 16; i++) {
        const a = hash(i, 3, 421);
        const u = (t * (0.5 + 0.4 * a) + a * 7) % 1;
        const k = i * 2.4 + floor(t * (0.5 + 0.4 * a) + a * 7);
        const r = 0.25 + 0.75 * hash(i, 4, 421);
        const size = 0.42 * sin(u * Math.PI);
        this.bubbles.add(v.x + cos(k) * r, v.top + 0.02, v.z + sin(k) * r, size, size * 0.5, 0.92, 1, 1, 0.12, 1);
      }
    }
  }
  /** What comes out of the chimneys: black, thick at the bottom, and carried off a little as it goes up. */
  private smoke(q: Place, t: number) {
    const { n, soft } = this;
    if (hypot(q.x - n.x, q.y - n.y, q.z - n.z) > 44 || !n.inView(q.x, q.y + 2.5, q.z, 4)) return;
    const high = min(5, -0.8 - q.y);
    this.lit4.set([0, 0, 0, 1]);
    soft.light = this.lit4;
    for (let i = 0; i < 20; i++) {
      const u = (t * 0.2 + i / 20 + abs(q.x) * 0.37) % 1;
      const a = i * 2.4 + t * 0.3;
      const s = (0.45 + 1.6 * u) * q.r * 2.2 * min(1, u * 8) * (1 - u) ** 0.6;
      soft.rig
        .reset()
        .move(
          q.x + 0.5 * u * sin(t * 0.5 + i * 2.4) + 1.1 * u * u,
          q.y + u * high,
          q.z + 0.5 * u * cos(t * 0.4 + i * 2.4),
        )
        .ry(a)
        .rx(a * 0.6)
        .box(s, s, s, i % 3 ? '#17141d' : '#2b2633');
    }
  }
  /** Specks all about you. By day they only show how you move, and where it is dark they shine. */
  private drift(t: number) {
    const { n } = this;
    const wide = 14;
    if ((this.gloom -= n.dt) <= 0) {
      this.gloom = 0.3;
      n.light(n.x, n.y, n.z, this.lit4);
      this.dark = max(0, 1 - this.lit4[3] * 1.5);
    }
    const top = { y: 0 };
    const deep = depthAt(this.w, n.x, n.z, top);
    const glow = max(this.dark, min(1, max(0, (top.y - n.y - 7) / 8)) * 0.7);
    if (!deep) return;
    for (let i = 0; i < 150; i++) {
      const wrap = (a: number, b: number) => b + ((((a - b + wide / 2) % wide) + wide) % wide) - wide / 2;
      const x = wrap(hash(i, 1, 431) * wide + t * 0.12, n.x);
      const y = wrap(hash(i, 2, 431) * wide + 0.3 * sin(t * 0.3 + i), n.y);
      const z = wrap(hash(i, 3, 431) * wide + 0.4 * sin(t * 0.1 + i), n.z);
      const d = hypot(x - n.x, y - n.y, z - n.z);
      if (d < 0.7 || y > top.y - 0.1) continue;
      const blink = 0.55 + 0.45 * sin(t * (0.8 + hash(i, 4, 431)) + i);
      const s = (0.022 + 0.03 * glow * blink) * min(1, (wide / 2 - d) * 0.6, d * 0.3) * (0.6 + hash(i, 5, 431));
      if (s > 0.004) this.bubbles.add(x, y, z, s, s, i % 3 ? 0.45 : 0.75, 1, i % 3 ? 1 : 0.8, 0.5 * glow, 1 - glow);
    }
  }
  /** Now and then somebody enormous goes by, as far off as can be seen, and keeps their distance. */
  private giants(t: number) {
    const { n, giant: g, w } = this;
    g.wait -= n.dt;
    const see = min(74, (this.s.field.stage.fog as Fog | null)?.far ?? 60);
    if (g.left <= 0) {
      if (g.wait > 0) return;
      // A straight course across the view, all of it deep.
      g.wait = 4;
      const a = hash(++g.n, 1, 441) * TAU;
      const off = see * 0.8;
      const dx = -sin(a);
      const dz = cos(a);
      const X = n.x + cos(a) * off;
      const Z = n.z + sin(a) * off;
      const top = { y: 0 };
      for (let i = -2; i <= 2; i++) {
        if (depthAt(w, X + dx * i * 11, Z + dz * i * 11, top) < 9) return;
      }
      Object.assign(g, {
        x: X - dx * 34,
        y: max(top.y - 7, groundAt(w, X, Z) + 2.6),
        z: Z - dz * 34,
        dx,
        dz,
        left: 30,
        wait: 60 + 60 * hash(g.n, 2, 441),
      });
      this.s.tell(song, max(-1, min(1, sin(a))), 0.6);
      this.hush.song = 60;
    }
    if (this.s.now() > 0) {
      g.left -= n.dt;
      g.x += g.dx * 2.3 * n.dt;
      g.z += g.dz * 2.3 * n.dt;
    } else {
      g.left = 0;
    }
    // Go after it and it draws away.
    const x = g.x - n.x;
    const z = g.z - n.z;
    const d = hypot(x, z) || 1;
    if (d < see * 0.74) {
      const k = min(9 * n.dt, see * 0.74 - d);
      g.x += (x / d) * k;
      g.z += (z / d) * k;
    }
    if (depthAt(w, g.x, g.z) < 6) {
      g.left = 0;
      return;
    }
    this.lit4.set([0, 0, 0, 0.7]);
    this.solid.light = this.lit4;
    whale(
      this.solid.rig
        .reset()
        .move(g.x, g.y + 0.5 * sin(t * 0.3), g.z)
        .ry(Math.atan2(-g.dx, -g.dz))
        .scale(min(1, g.left / 3, (30 - g.left) / 3)),
      '#1d3a54',
      '#39607c',
      t,
    );
  }
  /**
   * Two or three dolphins come up beside anyone going fast over deep water, and leap for as long as they do. They keep
   * to `me`, not to where it is seen from, which may be from behind or from the side.
   */
  private dolphins(t: number, me: { x: number; y: number; z: number } | undefined) {
    const { n, pod: p, w, s } = this;
    const { x, y, z } = me ?? n;
    const dt = max(n.dt, 1e-3);
    const top = { y: 0 };
    const deep = depthAt(w, x, z, top);
    if (!Number.isNaN(p.lx)) {
      const vx = (x - p.lx) / dt;
      const vz = (z - p.lz) / dt;
      if (hypot(vx, vz) < 60) {
        p.vx += (vx - p.vx) * min(1, dt * 3);
        p.vz += (vz - p.vz) * min(1, dt * 3);
      }
    }
    p.lx = x;
    p.lz = z;
    const v = hypot(p.vx, p.vz);
    const fast = v > 8.5 && deep > 4 && y > top.y - 1 && y < top.y + 7 && s.now() > 0;
    p.fast = fast ? min(4, p.fast + dt) : max(0, p.fast - dt * 2);
    p.up += ((p.fast > 1.4 ? 1 : 0) - p.up) * min(1, dt * 0.9);
    if (p.up < 0.02) {
      if (!p.fast) p.t = 0;
      return;
    }
    p.t += dt;
    const ux = p.vx / (v || 1);
    const uz = p.vz / (v || 1);
    s.field.light(x, y, z, this.lit4);
    this.solid.light = this.lit4;
    for (let i = 0; i < 3; i++) {
      const side = i === 1 ? -1 : 1;
      const ahead = (1 - p.up) * -26 + 3 + 3.5 * i;
      const X = x + ux * ahead - uz * side * (5 + i * 1.1);
      const Z = z + uz * ahead + ux * side * (5 + i * 1.1);
      if (depthAt(w, X, Z) < 2.2) {
        p.was[i] = 0;
        continue;
      }
      const u = (p.t / 2.3 + i * 0.37) % 1;
      const air = u < 0.42;
      const a = air ? u / 0.42 : (u - 0.42) / 0.58;
      const h = air ? 1.7 * sin(a * Math.PI) : -1.3 * sin(a * Math.PI);
      const climb = ((air ? 1.7 / 0.42 : -1.3 / 0.58) * cos(a * Math.PI) * Math.PI) / 2.3;
      const Y = top.y + h - 0.2;
      if (p.was[i] && p.was[i] > 0 !== air) s.splash(X, top.y, Z, air ? 0.45 : 0.75);
      p.was[i] = air ? 1 : -1;
      if (h > -0.9 || this.under)
        dolphin(
          this.solid.rig
            .reset()
            .move(X, Y, Z)
            .ry(Math.atan2(-ux, -uz))
            .rx(Math.atan2(climb, max(5, v)) * 1.5)
            .scale(0.92 + 0.1 * i),
          t + i,
          -Math.sign(h) * sin(a * Math.PI) * 1.6,
        );
    }
  }
  dispose() {
    const { solid, soft, bubbles } = this;
    for (const m of [solid.mesh, soft.mesh, bubbles.mesh]) m.removeFromParent();
    solid.dispose();
    soft.dispose();
    bubbles.dispose();
    this.n.fish.dispose();
  }
  count() {
    return {
      fish: this.n.fish.drawn,
      solid: this.solid.count,
      soft: this.soft.count,
      dwellers: [...this.settled.values()].reduce((a, q) => a + q.all.length, 0),
      queue: this.queue.length,
    };
  }
}

export const showLife: Show = s => {
  let sea: Sea | null = null;
  let of: World | null = null;
  const shown = {
    frame(dt: number) {
      const w = s.world();
      if (w !== of) {
        of = w;
        sea?.dispose();
        sea = w?.water.some(q => q.deep) ? new Sea(w, s) : null;
      }
      sea?.frame(dt);
    },
    draw(_: number, __: unknown, at: (id: number) => { x: number; y: number; z: number } | undefined) {
      sea?.draw(s.now(), at);
    },
    /** For whoever measures it. */ count: () => sea?.count(),
  };
  return shown;
};
