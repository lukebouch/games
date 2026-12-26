// A railway to run a real train on (games/splashdown/railway): its bed, its rails, what carries it over water and what
// lets it through a hill, and the stations beside it.
// It is all one piece, because a line that bends as it pleases has to be fitted column by column to ground that is
// square. A script lays it out: scripts/splashdown-island/railway.mjs.
import { type Kit, hash } from '../../../engine/kit.ts';
import { BRASS, IRON, WHITE, both, word } from '../../../engine/pieces/parts.ts';
import { choice, colour, data } from '../../../engine/pieces/piece.ts';
import { piece } from './piece.ts';

const RAIL = '#8d95a3';
const TIE = ['#5f4733', '#6d523b', '#664c37'];
const BALLAST = '#a39d92';
const GRIT = '#b3ac9f';
const P = ['#8a5b36', '#7d5130', '#946540'];
const IRONWORK = '#9c3b2e';
const IRONDARK = '#7d2e24';
const STONE = ['#b9b4a8', '#a9a498', '#c6c1b4', '#9f9a8f'];
const LINING = ['#8b7f74', '#7d7268', '#978a7e', '#72685f'];
const LANTERN = '#ffe28a';
/**
 * Half how wide a deck is, how far out a refuge reaches, half how wide a tunnel is and how high, all in metres from the
 * middle of the line and its bed.
 */
const DECK = 1.95;
const BAY = 3.7;
const BORE = 3.1;
const TALL = 5;
const WAY = 5.6;
type Flags = Parameters<Kit['deco']>[7];
type At = { x: number; y: number; z: number; dx: number; dz: number };
type Cell = { x: number; z: number; s: number; off: number; y: number };
/** What carries it: a stone viaduct, a timber trestle, piles in shallow water, an iron arch. */
const LOOKS = ['stone', 'timber', 'pile', 'iron'] as const;

/** A beam from one point to another, `w` across and `h` thick. */
function beam(k: Kit, a: readonly number[], b: readonly number[], w: number, h: number, c: string, f?: Flags) {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const dz = b[2] - a[2];
  const flat = Math.hypot(dx, dz);
  const l = Math.hypot(flat, dy);
  if (flat < 0.02) k.deco(w, l, h, c, a[0], Math.min(a[1], b[1]), a[2], f);
  else
    k.deco(l, h, w, c, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - h / 2, (a[2] + b[2]) / 2, {
      ry: Math.atan2(-dz, dx),
      rz: Math.atan2(dy, flat),
      ...f,
    });
}

/**
 * `keys` are points two metres apart all the way round, each an x, how high the bed is and a z, the last one two metres
 * from the first. The rest are places along it in metres from the first of them:
 * bridges as where each begins, how long it is and which of LOOKS it is, and `legs` where one stands on something;
 * tunnels as where each begins and its length; refuges to stand in while a train goes by, and which side they are on;
 * `ways` where a cave dug after it opens into a tunnel, on which side and how wide; crossings with how wide the road is
 * and whether it has gates.
 */
piece(
  'Underground',
  'both',
  'Railway',
  { keys: data(), bridges: data(), legs: data(), tunnels: data(), refuges: data(), crossings: data(), ways: data() },
  (k, v) => {
    const keys = v.keys as [number, number, number][];
    const n = keys.length;
    const all = n * 2;
    const list = (q: unknown) => q as number[][];
    if (n < 3) return;
    const wrap = (s: number) => ((s % all) + all) % all;
    const within = (s: number, [a, l]: readonly number[], by = 0) => wrap(s - a + by) <= l + 2 * by;
    const bridges = list(v.bridges);
    const tunnels = list(v.tunnels);
    const refuges = list(v.refuges);
    const crossings = list(v.crossings);
    const ways = list(v.ways);
    const legs = (v.legs as unknown as number[][]).flat();
    /** Where the line is `s` metres along it, and which way it goes there. */
    const on = (s: number): At => {
      const u = wrap(s) / 2;
      const i = Math.floor(u) % n;
      const t = u - Math.floor(u);
      const a = keys[i];
      const b = keys[(i + 1) % n];
      const o = keys[(i + n - 1) % n];
      const q = keys[(i + 2) % n];
      const l0 = [b[0] - o[0], b[2] - o[2]];
      const l1 = [q[0] - a[0], q[2] - a[2]];
      const dx = l0[0] + (l1[0] - l0[0]) * t;
      const dz = l0[1] + (l1[1] - l0[1]) * t;
      const l = Math.hypot(dx, dz);
      return {
        x: a[0] + (b[0] - a[0]) * t,
        y: a[1] + (b[1] - a[1]) * t,
        z: a[2] + (b[2] - a[2]) * t,
        dx: dx / l,
        dz: dz / l,
      };
    };
    /** A point beside it: how far to the right, and how high over the bed. */
    const by = (s: number, off: number, up = 0): [number, number, number] => {
      const p = on(s);
      return [p.x - p.dz * off, p.y + up, p.z + p.dx * off];
    };
    const turned = (s: number): number => {
      const p = on(s);
      return Math.atan2(-p.dz, p.dx);
    };
    /**
     * A box that goes along with the line: how long, high and wide, how far to the right and how high its foot is over
     * the bed.
     */
    const put = (l: number, h: number, w: number, c: string, s: number, off: number, up: number, f?: Flags) => {
      const [x, y, z] = by(s, off, up);
      k.deco(l, h, w, c, x, y, z, { ry: turned(s), ...f });
    };
    const bridge = (s: number) => bridges.find(q => within(s, q));
    const tunnel = (s: number) => tunnels.find(q => within(s, q));
    const bay = (s: number, off: number) =>
      refuges.some(([a, side]) => Math.min(wrap(s - a), wrap(a - s)) < 1.4 && off * side > 0);

    // Every column near it, how far along it is and how far to the right.
    const cells = new Map<string, Cell>();
    const cell = (x: number, z: number) => cells.get(`${x},${z}`);
    const R = 6.6;
    for (let i = 0; i < n; i++) {
      const a = keys[i];
      const b = keys[(i + 1) % n];
      const dx = b[0] - a[0];
      const dz = b[2] - a[2];
      const l = Math.hypot(dx, dz);
      for (let z = Math.floor(Math.min(a[2], b[2]) - R); z < Math.max(a[2], b[2]) + R; z++) {
        for (let x = Math.floor(Math.min(a[0], b[0]) - R); x < Math.max(a[0], b[0]) + R; x++) {
          const X = x + 0.5 - a[0];
          const Z = z + 0.5 - a[2];
          const t = Math.min(1, Math.max(0, (X * dx + Z * dz) / (l * l)));
          const side = (dx * Z - dz * X) / l;
          const far = Math.hypot(X - dx * t, Z - dz * t);
          if (far > R) continue;
          const was = cell(x, z);
          if (!was || Math.abs(was.off) > far)
            cells.set(`${x},${z}`, { x, z, s: (i + t) * 2, off: side < 0 ? -far : far, y: a[1] + (b[1] - a[1]) * t });
        }
      }
    }
    /** How far under the bed what carries it reaches down: an arch of stone, or only as thick as a deck. */
    const arch = (s: number) => {
      const at = [...legs].sort((a, b) => wrap(s - a) - wrap(s - b))[0];
      const next = [...legs].sort((a, b) => wrap(a - s) - wrap(b - s))[0];
      const span = wrap(next - at);
      if (span > 14 || !span) return 0.7;
      const u = Math.min(1, (Math.abs((wrap(s - at) / span) * 2 - 1) * span) / (span - 1.7));
      return 0.75 + (1 - Math.sqrt(Math.max(0, 1 - u * u))) * Math.min(3.1, span / 2 - 0.6);
    };

    // ---- The ground: a bed of ballast, or what is dug out for a tunnel
    const way = (c: Cell) =>
      ways.some(([a, side, w]) => Math.min(wrap(c.s - a), wrap(a - c.s)) < w / 2 && c.off * side > 0);
    const dug = (c: Cell) => {
      const off = Math.abs(c.off);
      return !!tunnel(c.s) && (off <= BORE || (off < 4.9 && bay(c.s, c.off)) || (off < WAY && way(c)));
    };
    for (const c of cells.values()) {
      const off = Math.abs(c.off);
      if (tunnel(c.s)) {
        if (!dug(c)) continue;
        k.sink(c.x, c.z, c.x + 1, c.z + 1, c.y, off < 1.9 ? BALLAST : GRIT);
        k.roof(
          c.x,
          c.z,
          c.x + 1,
          c.z + 1,
          undefined,
          LINING[3],
          Math.min(
            c.y + (off > BORE ? (way(c) ? 3.2 : 2.6) : off > 2.3 ? 4 : off > 1.4 ? 4.6 : TALL),
            k.surface(c.x, c.z) - 0.6,
          ),
        );
      } else if (!bridge(c.s) && off <= 2.6) {
        const road = crossings.some(q => Math.min(wrap(c.s - q[0]), wrap(q[0] - c.s)) < q[1] / 2 + 0.2);
        k.dig(c.x, c.z, c.x + 1, c.z + 1, c.y, road ? undefined : off < 1.9 ? BALLAST : GRIT);
      }
    }

    // ---- Rails and ties
    for (let i = 0; i < n; i++) {
      for (const s of both) {
        const a = by(i * 2, s * 0.75, 0.16);
        const b = by(i * 2 + 2, s * 0.75, 0.16);
        beam(k, a, b, 0.12, 0.15, RAIL);
      }
    }
    for (let i = 0, m = Math.round(all / 0.68); i < m; i++) {
      const s = (i * all) / m;
      const q = bridge(s);
      const wide = q && LOOKS[q[2]] !== 'stone' ? 3.8 : 2.4;
      put(0.27, 0.13, wide, TIE[i % 3], s, 0, 0);
    }

    // ---- What carries it over water, sand and roads
    for (const [a, l, is] of bridges) {
      const look = LOOKS[is];
      const here = legs.filter(s => within(s, [a, l], 0.5)).sort((p, q) => wrap(p - a) - wrap(q - a));
      const wood = look === 'timber' || look === 'pile';
      const low = (s: number) => (look === 'stone' ? arch(s) : wood ? 0.55 : 0.8);
      // What is stood on, unseen, in as few boxes as it takes. What is drawn over it goes along with the line.
      const deck = [...cells.values()].filter(
        c => within(c.s, [a, l]) && (Math.abs(c.off) <= DECK || (Math.abs(c.off) < BAY - 0.2 && bay(c.s, c.off))),
      );
      const done = new Set<Cell>();
      const at = (x: number, z: number) => {
        const c = cell(x, z);
        return c && !done.has(c) && deck.includes(c) ? c : undefined;
      };
      const same = (p: Cell, q?: Cell) => !!q && Math.abs(p.y - q.y) < 0.035 && Math.abs(low(p.s) - low(q.s)) < 0.3;
      for (const c of deck) {
        if (done.has(c)) continue;
        let w = 1;
        let d = 1;
        while (same(c, at(c.x + w, c.z))) w++;
        const row = (z: number) => Array.from({ length: w }, (_, i) => at(c.x + i, z));
        while (row(c.z + d).every(q => same(c, q))) d++;
        for (let z = 0; z < d; z++) {
          for (const q of row(c.z + z)) done.add(q!);
        }
        const h = low(c.s);
        k.box(w, h, d, BALLAST, c.x + w / 2, c.y - h, c.z + d / 2, { hide: true });
      }
      // Round the bays, so that nobody steps back out of one.
      for (const c of deck) {
        if (Math.abs(c.off) > DECK + 0.4) {
          for (const [i, j] of [
            [1, 0],
            [-1, 0],
            [0, 1],
            [0, -1],
          ]) {
            const q = cell(c.x + i, c.z + j);
            if (!q || !deck.includes(q))
              k.barrier(i ? 0.1 : 1, 1, j ? 0.1 : 1, c.x + 0.5 + i * 0.45, c.y, c.z + 0.5 + j * 0.45);
          }
        }
      }
      /** How low the ground is under a leg, over the bed there. */
      const foot = (s: number, off: number) => {
        const [x, y, z] = by(s, off);
        return k.surface(Math.floor(x), Math.floor(z)) - y;
      };
      if (wood) {
        for (let s = 0; s < l; s += 2) {
          for (const e of both) {
            const t = Math.min(s + 2, l);
            beam(k, by(a + s, e * 0.75, -0.25), by(a + t, e * 0.75, -0.25), 0.34, 0.5, P[1]);
            beam(k, by(a + s, e * 1.75, 0.24), by(a + t, e * 1.75, 0.24), 0.2, 0.22, P[0]);
          }
        }
        here.forEach((s, i) => {
          const to = here[i + 1];
          const gap = to === undefined ? 99 : wrap(to - s);
          const most = Math.min(foot(s, -1.6), foot(s, 1.6), foot(s, 0));
          const down = -most - 0.5;
          const lean = 0.15;
          put(0.42, 0.42, 4.1, P[2], s, 0, -0.95);
          for (const e of both) {
            const own = foot(s, e * (1.45 + lean * down)) - 0.4;
            beam(k, by(s, e * 0.7, -0.9), by(s, e * 0.7, foot(s, e * 0.7) - 0.4), 0.36, 0.36, P[0]);
            beam(k, by(s, e * 1.55, -0.9), by(s, e * (1.55 + lean * Math.max(0, -own - 0.9)), own), 0.36, 0.36, P[1]);
            const [x, y, z] = by(s, e * 1.05);
            const g = foot(s, e * 1.05);
            if (g < -1.4) k.off(0.9, -0.9 - g, 0.9, P[0], x, y + g, z, { hide: true });
          }
          // Girts across, crosses between them, and the same along to the next pair of legs.
          const steps = Math.max(1, Math.round((down - 0.4) / 3.4));
          const h = (down - 0.7) / steps;
          const out = (j: number) => 1.55 + lean * j * h;
          for (let j = 0; j <= steps; j++) {
            const up = -0.95 - j * h;
            if (j) put(0.22, 0.3, 2 * out(j) + 0.5, P[2], s, 0, up);
            if (j < steps && h > 1.2) {
              for (const e of both)
                beam(k, by(s + 0.24 * e, -e * out(j), up), by(s + 0.24 * e, e * out(j + 1), up - h), 0.14, 0.26, P[1]);
            }
            if (gap < 7 && j && j < steps + (look === 'pile' ? 1 : 0)) {
              for (const e of both) beam(k, by(s, e * out(j), up), by(to, e * out(j), up), 0.18, 0.24, P[0]);
            }
            if (gap < 7 && i % 2 === 0 && j < steps && h > 1.6) {
              for (const e of both) beam(k, by(s, e * out(j), up), by(to, e * out(j + 1), up - h), 0.14, 0.22, P[1]);
            }
          }
          // Where there is more to cross than timber does, plate girders on stiffeners.
          if (gap >= 7 && gap < 30) {
            for (const e of both) {
              for (let u = 0; u < gap; u += 2) {
                const t = Math.min(gap, u + 2);
                beam(k, by(s + u, e * 1.45, -0.5), by(s + t, e * 1.45, -0.5), 0.12, 1, '#4d6a5f');
                for (const top of [-0.02, -0.98])
                  beam(k, by(s + u, e * 1.45, top), by(s + t, e * 1.45, top), 0.36, 0.09, '#5b7a6d');
              }
              for (let u = 0.6; u < gap; u += 1.2) put(0.1, 0.9, 0.3, '#5b7a6d', s + u, e * 1.45, -0.95);
            }
          }
        });
      } else if (look === 'stone') {
        put(0.1, 0.1, 0.1, STONE[0], a, 0, -0.3);
        for (let s = 0; s < l; s += 0.8) {
          const u = a + Math.min(l, s + 0.4);
          const h = arch(u);
          let i = Math.round(s / 0.8);
          put(0.84, 0.12, 3.5, BALLAST, u, 0, -0.12);
          put(0.86, 0.3, 4.3, STONE[2], u, 0, -0.42);
          for (const e of both) put(0.8, 0.42, 0.34, STONE[i % 2 ? 0 : 1], u, e * 1.86, -0.12);
          for (let y = -0.42; y > -h + 0.05; y -= 0.62, i++) {
            const t = Math.min(0.62, y + h);
            put(0.82, t, 3.86, STONE[(i + (hash(i, Math.round(s), 5) > 0.6 ? 2 : 0)) & 3], u, 0, y - t);
          }
          // The ring of the arch stands out a little from the wall over it.
          if (h < 3.7) put(0.8, 0.44, 4.06, STONE[i % 2 ? 3 : 1], u, 0, -h);
        }
        for (const s of here) {
          const g = Math.min(foot(s, -1.9), foot(s, 1.9), foot(s, 0)) - 0.6;
          const top = -arch(s) + 0.4;
          let i = Math.round(s);
          for (let y = g; y < top; y += 0.62, i++) {
            const t = Math.min(0.62, top - y);
            const more = Math.max(0, (top - 1 - y) * 0.05);
            put(1.7 + more, t, 3.9 + more, STONE[(i + (i & 2 ? 1 : 0)) & 3], s, 0, y);
          }
          put(2.1, 0.7, 4.5, STONE[1], s, 0, g);
          const [x, y, z] = by(s, 0);
          const p = on(s);
          const ax = Math.abs(p.dx) > Math.abs(p.dz);
          k.off(ax ? 1.7 : 3.6, top - g, ax ? 3.6 : 1.7, STONE[0], x, y + g, z, { hide: true });
        }
      } else {
        // An iron arch under the deck, from rock to rock.
        const rise = (u: number) => {
          const t = (u / l) * 2 - 1;
          return -1 - 5 * t * t;
        };
        const N = 10;
        for (const e of both) {
          for (let s = 0; s < l; s += 2)
            beam(k, by(a + s, e * 1.5, -0.3), by(a + Math.min(l, s + 2), e * 1.5, -0.3), 0.26, 0.6, IRONWORK);
          for (let i = 0; i < N; i++) {
            const u = (i * l) / N;
            const w = ((i + 1) * l) / N;
            beam(k, by(a + u, e * 1.5, rise(u)), by(a + w, e * 1.5, rise(w)), 0.34, 0.42, IRONWORK);
            if (i) beam(k, by(a + u, e * 1.5, rise(u)), by(a + u, e * 1.5, -0.4), 0.2, 0.2, IRONDARK);
            if (i < N / 2) beam(k, by(a + u, e * 1.5, -0.5), by(a + w, e * 1.5, rise(w)), 0.12, 0.16, IRONDARK);
            else beam(k, by(a + u, e * 1.5, rise(u)), by(a + w, e * 1.5, -0.5), 0.12, 0.16, IRONDARK);
          }
          for (let s = 0; s < l; s += 2)
            beam(k, by(a + s, e * 1.8, 0.24), by(a + Math.min(l, s + 2), e * 1.8, 0.24), 0.16, 0.24, IRONDARK);
          const q = a + (e < 0 ? 0 : l);
          for (let i = 0; i < 9; i++)
            put(1.6 + i * 0.16, 0.8, 4.4 + i * 0.12, STONE[(i * 3) & 3], q - e * -0.7, 0, -0.8 - i * 0.78);
        }
        for (let i = 1; i < N; i++) {
          const u = (i * l) / N;
          put(0.2, 0.2, 3, IRONDARK, a + u, 0, rise(u) - 0.1);
        }
      }
      // A bay to stand in while a train goes by, with the barrel of water every trestle keeps in case of sparks.
      for (const [s, e] of refuges) {
        if (within(s, [a, l])) {
          const mid = (DECK + BAY) / 2;
          for (let i = 0; i < 5; i++) put(0.38, 0.12, BAY - DECK + 0.2, P[i % 3], s - 0.88 + i * 0.44, e * mid, -0.12);
          for (const o of both) {
            beam(k, by(s + o * 0.8, e * 1.6, -1.1), by(s + o * 0.8, e * (BAY - 0.2), -0.2), 0.18, 0.18, P[1]);
            for (const w of [DECK + 0.2, BAY - 0.1]) put(0.14, 1.05, 0.14, P[0], s + o * 1.02, e * w, -0.05);
            for (const h of [0.5, 0.92]) put(0.08, 0.12, BAY - DECK, P[2], s + o * 1.05, e * mid, h);
          }
          for (const h of [0.5, 0.92]) put(2.2, 0.12, 0.08, P[2], s, e * (BAY - 0.06), h);
          put(0.62, 0.78, 0.62, '#b5402f', s + 0.55, e * (BAY - 0.55), 0);
          for (const h of [0.12, 0.58]) put(0.66, 0.08, 0.66, IRON, s + 0.55, e * (BAY - 0.55), h);
          put(0.5, 0.03, 0.5, '#5fb7d6', s + 0.55, e * (BAY - 0.55), 0.77);
        }
      }
    }

    // ---- Through the hills
    for (const [a, l] of tunnels) {
      // Its walls in courses of stone, but for where something else opens into it.
      for (const [i, j] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        for (const c of cells.values()) {
          if (!within(c.s, [a, l]) || !dug(c)) continue;
          const q = cell(c.x + i, c.z + j);
          if (
            (q && (dug(q) || !tunnel(q.s))) ||
            k.height(c.x + i, c.z + j) < c.y + 2 ||
            (way(c) && (!q || (Math.abs(q.off) >= WAY && Math.abs(q.off) - Math.abs(c.off) > 0.7)))
          )
            continue;
          const top = Math.min(c.y + (Math.abs(c.off) > BORE ? (way(c) ? 3.2 : 2.6) : TALL), k.surface(c.x, c.z) - 0.6);
          let m = 0;
          for (let y = c.y - 0.1; y < top; y += 0.85, m++)
            k.deco(
              i ? 0.08 : 1,
              Math.min(0.85, top - y),
              i ? 1 : 0.08,
              LINING[(m + (hash(c.x + c.z, m, 7) > 0.6 ? 1 : 0)) & 3],
              c.x + 0.5 + i * 0.46,
              y,
              c.z + 0.5 + j * 0.46,
            );
        }
      }
      // Timber sets, a lantern on every third, and a board over each hole in the wall to stand in.
      for (let s = 2.5, m = 0; s < l - 1; s += 4, m++) {
        for (const e of both) {
          if (refuges.some(q => Math.min(wrap(q[0] - a - s), wrap(a + s - q[0])) < 1.8 && q[1] === e)) continue;
          put(0.3, 3.9, 0.3, P[0], a + s, e * 2.62, 0);
          beam(k, by(a + s, e * 2.6, 3.2), by(a + s, e * 1.5, 4.6), 0.22, 0.22, P[1]);
        }
        put(0.32, 0.32, 5.3, P[2], a + s, 0, 4.7);
        if (m % 3 === 1) {
          const e = m % 2 ? 1 : -1;
          const [x, y, z] = by(a + s, e * 2.3, 3);
          put(0.24, 0.3, 0.24, LANTERN, a + s, e * 2.3, 2.9, { glow: true });
          put(0.3, 0.08, 0.3, IRON, a + s, e * 2.3, 3.2);
          k.lamps.push({ x, y, z, i: 7 });
        }
      }
      for (const [s, e] of refuges) {
        if (within(s, [a, l])) {
          put(2.5, 0.3, 0.2, P[2], s, e * 3, 2.45);
          for (const o of both) put(0.22, 2.5, 0.22, P[0], s + o * 1.15, e * 3, 0);
          put(0.18, 0.22, 0.18, '#e2483d', s, e * 2.86, 2.5, { glow: true });
        }
      }
      // Older timber, and a board to say so, where another way comes in.
      for (const [s, e, w] of ways) {
        if (within(s, [a, l])) {
          for (const d of [3.05, 4.7]) {
            for (const o of both) put(0.34, 3, 0.34, P[1], s + o * (w / 2 - 0.1), e * d, 0);
            put(w + 0.7, 0.34, 0.36, P[2], s, e * d, 2.86);
          }
          put(1.9, 0.5, 0.1, '#8a6a45', s, e * 2.84, 3.3);
          put(0.24, 0.3, 0.24, LANTERN, s, e * 2.8, 2.5, { glow: true });
          const [x, y, z] = by(s, e * 2.6, 2.4);
          k.lamps.push({ x, y, z, i: 6 });
        }
      }
      // A portal of cut stone at either end, with the year it was finished over it.
      for (const e of both) {
        const s = e < 0 ? a - 0.1 : a + l + 0.1;
        for (const o of both) {
          for (let i = 0; i < 7; i++)
            put(
              1.3,
              0.82,
              i % 2 ? 1.5 : 1.2,
              STONE[(i + (o > 0 ? 1 : 0)) & 3],
              s,
              o * (3.75 + (i % 2 ? 0 : 0.12)),
              i * 0.82 - 0.1,
            );
        }
        for (let i = 0; i < 9; i++) {
          const t = (i - 4) / 4;
          const h = 5.05 - 1.15 * t * t;
          put(1.36, 5.9 - h, 0.78, STONE[(i * 3) & 3], s, t * 2.8, h);
        }
        put(1.5, 0.45, 9.2, STONE[2], s, 0, 5.85);
        put(1.5, 1.2, 0.8, STONE[2], s + e * 0.06, 0, 4.95);
        put(1.2, 0.5, 8.2, STONE[1], s, 0, 6.3);
      }
    }

    // ---- Where a road goes over it, boards to roll across on and a cross either side to say so
    for (const [s, w, gates] of crossings) {
      const m = Math.max(3, Math.round(w / 1.1));
      for (let i = 0; i < m; i++) {
        const u = s - w / 2 + ((i + 0.5) * w) / m;
        const c = i % 2 ? '#8d6b4a' : '#7c5c3e';
        put(w / m - 0.05, 0.2, 1.28, c, u, 0, 0.02);
        for (const e of both) put(w / m - 0.05, 0.2, 0.8, c, u, e * 1.28, 0.02);
      }
      if (w > 7.5) continue; // Nobody drives along the beach.
      // Gates come with crosses of their own, and move, so the game draws those. Only what is solid of them stands
      // here.
      if (gates) {
        for (const e of both) {
          for (const o of both) {
            const [x, y, z] = by(s + e * (w / 2 + 0.3), o * 3.1);
            k.off(0.16, 3, 0.16, WHITE, x, y - 0.5, z);
          }
        }
        continue;
      }
      for (const e of both) {
        const u = s + e * (w / 2 + 0.9);
        const o = e * 2.9;
        const [x, y, z] = by(u, o);
        k.off(0.2, 2.9, 0.2, WHITE, x, y - 0.3, z);
        for (const r of both) {
          const q = on(u);
          const h = 0.62;
          const px = q.dx * h;
          const pz = q.dz * h;
          beam(k, [x - px, y + 2.3 - r * h, z - pz], [x + px, y + 2.3 + r * h, z + pz], 0.08, 0.24, WHITE);
          beam(
            k,
            [x - px * 0.2, y + 2.3 - r * h * 0.2, z - pz * 0.2],
            [x + px * 0.2, y + 2.3 + r * h * 0.2, z + pz * 0.2],
            0.1,
            0.2,
            '#e2483d',
          );
        }
      }
    }
    // Boards that tell the driver to whistle, and how far round it is.
    for (const [s] of crossings) {
      for (const e of both) {
        const u = s - e * 58;
        if (tunnel(u) || bridge(u) || crossings.some(q => within(u, [q[0] - 6, 12]))) continue;
        put(0.12, 1.7, 0.12, WHITE, u, e * 2.45, -0.2);
        put(0.08, 0.6, 0.6, WHITE, u, e * 2.45, 1.4);
        for (const o of [-0.17, 0, 0.17]) put(0.1, o ? 0.4 : 0.26, 0.07, '#2c2f36', u, e * 2.45 + o, 1.5);
        put(0.1, 0.07, 0.4, '#2c2f36', u, e * 2.45, 1.5);
      }
    }
    k.mark('railway', keys[0][0], keys[0][1], keys[0][2], { n });
  },
);

/** What each of a line's stations is built of and painted. */
const HOUSES = {
  lodge: { wall: '#8c5f3c', trim: '#6b452b', roof: '#5a7a4f', post: '#7a5232', deck: '#a87b4f' },
  adobe: { wall: '#d99a63', trim: '#b86f43', roof: '#c97a4b', post: '#7a5232', deck: '#c69a68' },
  seaside: { wall: '#f7f1e3', trim: '#1f9e9a', roof: '#e2483d', post: '#f7f1e3', deck: '#cfae7c' },
  mill: { wall: '#b5402f', trim: '#f7f1e3', roof: '#6d7280', post: '#8a5f3f', deck: '#a97c4e' },
  fort: { wall: '#a8a39a', trim: '#8a8579', roof: '#4f6a8a', post: '#6d7280', deck: '#b9b0a0' },
} as const;
/**
 * How high a platform is, as high as the floors of the coaches, how far its edge is from the middle of the line, and
 * how deep and long it is.
 */
const HIGH = 1;
const EDGE = 1.65;
const DEEP = 4;
const LONG = 18;
/**
 * A platform with the line along its south side, its middle over the middle of the line and its foot on the bed:
 * somewhere out of the rain, a clock, lamps, a name board to read from a passing train, and steps and a ramp at its
 * ends and behind.
 */
piece(
  'Buildings',
  'ground',
  'Railway station',
  {
    name: choice('MIRROR LAKE', 'MIRROR LAKE', 'RED CANYON', 'BOARDWALK PARK', 'MAPLE MILL', 'SEA FORT'),
    look: choice('lodge', 'lodge', 'adobe', 'seaside', 'mill', 'fort'),
    c: colour('#2f5d50'),
  },
  (k, { name, look, c }) => {
    const H = HOUSES[look];
    const z0 = -EDGE - DEEP;
    const z1 = -EDGE;
    const mid = (z0 + z1) / 2;
    const x1 = LONG / 2;
    // Boards on a frame, with a white edge to mind.
    k.box(LONG, HIGH, DEEP, H.trim, 0, 0, mid);
    for (let i = 0; i < LONG / 0.6; i++)
      k.deco(0.56, 0.03, DEEP, i % 2 ? H.deck : '#8d6b4a', -x1 + 0.3 + i * 0.6, HIGH, mid);
    k.deco(LONG, 0.05, 0.3, WHITE, 0, HIGH, z1 - 0.15);
    for (let x = -x1 + 0.5; x <= x1; x += 2.1) k.deco(0.3, HIGH - 0.05, 0.1, H.post, x, 0, z1 + 0.02);
    // A slope at one end, for whatever has wheels, and steps at the other and behind.
    for (let i = 0; i < 6; i++)
      k.box(
        0.7,
        HIGH - ((i + 1) * HIGH) / 7,
        DEEP - 0.8,
        i % 2 ? H.deck : '#8d6b4a',
        x1 + 0.35 + i * 0.7,
        0,
        mid - 0.4,
      );
    k.stairs(-x1 - 0.9, 0, mid - 0.2, 2.6, 2, 'e', H.deck, HIGH / 2, 0.6);
    // The house stands at the back, open to the line, with a bench in it and what there is to read.
    const hw = 3.1;
    const back = z0 + 0.2;
    const front = z0 + 2.1;
    const top = HIGH + 2.7;
    k.wall('x', 0, back, hw * 2, 2.7, [[0, 1.6, 1.1, 2]], H.wall, HIGH, 0.3, H.trim);
    for (const s of both) {
      k.wall('z', s * (hw - 0.15), (back + front) / 2 + 0.1, front - back + 0.1, 2.7, [], H.wall, HIGH, 0.3, H.trim);
      k.off(0.24, 2.7, 0.24, H.post, s * (hw - 0.12), HIGH, front + 0.9);
      k.deco(0.14, 0.14, 1, H.post, s * (hw - 0.12), top - 0.5, front + 0.45, { rx: -0.6 });
    }
    if (look === 'adobe' || look === 'fort') {
      k.off(hw * 2 + 0.6, 0.35, 3.7, H.roof, 0, top, mid + 0.12);
      for (let i = -3; i <= 3; i++) {
        if (look === 'fort') {
          k.off(0.6, 0.45, 0.4, H.wall, i * 0.98, top + 0.35, back);
          k.off(0.6, 0.45, 0.4, H.wall, i * 0.98, top + 0.35, back + 3.4);
        } else {
          k.deco(0.2, 0.2, 3.9, H.post, i * 0.9, top - 0.12, mid + 0.08);
        }
      }
    } else {
      for (let i = 0; i < 4; i++) {
        k.off(hw * 2 + 1.2, 0.3, 3.9 - i * 0.95, i % 2 ? H.trim : H.roof, 0, top + i * 0.3, mid + 0.05);
      }
    }
    if (look !== 'adobe' && look !== 'fort') {
      for (let i = 0; i < 13; i++)
        k.deco(0.34, 0.24, 0.06, i % 2 ? H.roof : WHITE, -hw - 0.35 + i * 0.57, top - 0.2, mid + 1.98);
    }
    k.off(3.6, 0.12, 0.55, H.post, 0, HIGH + 0.42, back + 0.5);
    for (const s of both) k.off(0.14, 0.42, 0.5, H.post, s * 1.5, HIGH, back + 0.5);
    k.deco(3.6, 0.4, 0.08, H.post, 0, HIGH + 0.7, back + 0.24);
    k.deco(0.9, 1.1, 0.06, WHITE, 2.2, HIGH + 1, back + 0.19);
    for (let i = 0; i < 6; i++)
      k.deco(0.7, 0.06, 0.03, i ? '#6d7280' : '#e2483d', 2.2, HIGH + 1.9 - i * 0.15, back + 0.23);
    k.deco(0.9, 1.1, 0.06, c, -2.2, HIGH + 1, back + 0.19);
    k.deco(0.6, 0.5, 0.03, '#8fcb57', -2.2, HIGH + 1.15, back + 0.23);
    k.deco(0.6, 0.28, 0.03, '#8fd0f0', -2.2, HIGH + 1.65, back + 0.23);
    k.deco(0.3, 0.3, 0.3, LANTERN, 0, top - 0.45, mid, { glow: true });
    k.lamps.push({ x: 0, y: top - 0.6, z: mid, i: 7 });
    // A clock on a post, five to the hour as always, and a lamp at each end.
    k.off(0.2, 2.7, 0.2, H.post, 5.2, HIGH, z1 - 0.9);
    for (const s of both) {
      k.deco(0.8, 0.8, 0.12, WHITE, 5.2, HIGH + 2.5, z1 - 0.9 + s * 0.14);
      k.deco(0.06, 0.32, 0.03, '#2c2f36', 5.2 - s * 0.08, HIGH + 2.92, z1 - 0.9 + s * 0.22, { rz: s * 0.5 });
      k.deco(0.05, 0.22, 0.03, '#2c2f36', 5.2 - s * 0.03, HIGH + 2.9, z1 - 0.9 + s * 0.22, { rz: s * 0.2 });
    }
    k.deco(1, 1, 0.16, BRASS, 5.2, HIGH + 2.4, z1 - 0.9);
    for (const s of both) {
      k.off(0.18, 2.6, 0.18, H.post, s * (x1 - 0.5), HIGH, z0 + 0.4);
      k.deco(0.18, 0.1, 0.8, H.post, s * (x1 - 0.5), HIGH + 2.5, z0 + 0.7);
      k.deco(0.34, 0.36, 0.34, LANTERN, s * (x1 - 0.5), HIGH + 2.05, z0 + 1, { glow: true });
      k.deco(0.5, 0.1, 0.5, H.roof, s * (x1 - 0.5), HIGH + 2.4, z0 + 1);
      k.lamps.push({ x: s * (x1 - 0.5), y: HIGH + 1.9, z: z0 + 1, i: 6 });
    }
    // Its name, to be read from the line and from the way in.
    const long = name.length * 0.44 + 0.5;
    for (const s of both) k.off(0.18, 2.1, 0.18, H.post, -6 + s * (long / 2 - 0.2), HIGH, z0 + 0.35);
    k.off(long, 0.86, 0.14, c, -6, HIGH + 1.2, z0 + 0.35);
    k.deco(long + 0.14, 1, 0.1, WHITE, -6, HIGH + 1.13, z0 + 0.35);
    for (const s of both) word(k, name, -6, HIGH + 1.58, z0 + 0.35 + s * 0.08, 0.11, WHITE, s);
    // Bags that somebody has left, and what is waiting to be loaded.
    k.off(0.9, 0.55, 0.5, '#8c5a3a', 3.9, HIGH, z0 + 0.8);
    k.off(0.6, 0.4, 0.42, '#3f6f86', 3.95, HIGH + 0.55, z0 + 0.8);
    k.deco(0.06, 0.57, 0.52, BRASS, 3.7, HIGH, z0 + 0.8);
    k.off(0.7, 1, 0.7, H.deck, 7.2, HIGH, z0 + 0.9);
    k.deco(0.74, 0.1, 0.74, H.post, 7.2, HIGH + 0.45, z0 + 0.9);
    if (look === 'mill') {
      for (let i = 0; i < 3; i++)
        k.off(3.2, 0.5, 0.5, '#a97048', 6.2, i > 1 ? HIGH + 0.5 : HIGH, z0 + 1.9 + (i > 1 ? 0.3 : i * 0.55));
    }
  },
);
