// The browser's side of the day's surprise: says what it is, and draws what comes of it.
import { still } from '../../../kit/canvas/motion.ts';
import { clamp } from '../../../kit/math.ts';
import { TICK } from '../../../shared/protocol.ts';
import { GOLD } from '../screen/look.ts';
import { canopy, hung } from '../chute.ts';
import { crate } from '../drops/models.ts';
import type { Show } from '../parts.ts';
import type { View } from '../protocol.ts';
import { want } from '../sound/moments.ts';
import { GLOW, UNDER, balloon, crater, crown, glowing, star, warning } from './models.ts';
import { BALLOONS, COMING, TOUGH, balloonAt, prizeAt, routeOver, meets, starAt, type Route } from './sky.ts';
import { deflate, falling, landed, squeak } from './sounds.ts';

const EMBER = '#ff8a3c';
const FEST = ['#e8465a', '#ffcf3f', '#3aa7e0', '#4fbf4a', '#f4ecd6'];
/** Seconds a burst balloon takes to blow itself out, and how far off things are heard, in metres. */
const SPENT = 3;
const HEARD = 160;
/** How near one of the parade's balloons has music of its own, in metres. */
const MERRY = 70;

export const showTwist: Show = ({ field, myId, world, left, tell, say, news, name, sound, burst, view, now }) => {
  let v: View | null = null;
  let wanted = 0;
  let tick = 0;
  let route: Route | null = null;
  let hits: number[] = [];
  /** When each balloon was last hit, by the clock that everything moves by. */
  const hitAt = BALLOONS.map(() => -9);
  /** Stars heard coming and heard landing, and balloons seen to burst. */
  const heard = new Set<number>();
  const down = new Set<number>();
  const gone = new Set<number>();
  const from = (x: number, y: number, z: number) => {
    const c = field.cam.position;
    return Math.hypot(x - c.x, y - c.y, z - c.z);
  };
  return {
    view(next) {
      const first = !v;
      v = next;
      if (v.phase !== 'play') return;
      const who = v.wanted ?? 0;
      if (who !== wanted && who === myId) say('You are Most Wanted! Everyone can see where you are', true);
      wanted = who;
      const l = v.parade ?? [];
      l.forEach((n, i) => {
        const q = v!.prizes?.find(q => q.id === i + 1);
        // Not what had already been done to it before they came.
        if (first) {
          if (!n) gone.add(i);
          return;
        }
        if (n >= (hits[i] ?? TOUGH)) return;
        hitAt[i] = now();
        const b = route && balloonAt(route, i, v!.tick);
        if (b && n) sound(squeak, b.x, b.y, b.z);
        if (!n && q && !gone.has(i)) {
          gone.add(i);
          sound(deflate, ...q.from, 1);
          for (const c of FEST) burst([q.from[0], q.from[1] + 4, q.from[2]], [0, 1, 0], c, 16, 1);
        }
      });
      hits = l;
    },
    frame(_dt, at, part) {
      tick = at + part;
      const w = world();
      if (v?.parade && w) route ??= routeOver(w);
      for (const s of v?.stars ?? []) {
        const { x, y, z, far } = starAt(s, tick);
        if (!heard.has(s.id) && s.at - tick < 200) {
          heard.add(s.id);
          if (far) sound(falling, ...s.p, 1);
        }
        if (far || down.has(s.id)) continue;
        down.add(s.id);
        // Only if they were here to see it.
        if (tick - s.at > 40) continue;
        sound(landed, x, y, z, 1);
        for (const c of [EMBER, '#ffd75a', '#4b4052', '#fff7d0']) burst([x, y + 0.4, z], [0, 1, 0], c, 14, 1);
        const near = 1 - from(x, y, z) / HEARD;
        if (near > 0) tell(landed, 0, near * 0.4);
      }
    },
    wear(id, r) {
      if (v?.wanted === id) crown(r, now());
    },
    draw(t, light) {
      if (!v) return;
      const { things } = field;
      const r = things.rig;
      const c = field.cam.position;
      const clock = still() ? 0 : t;
      for (const s of v.stars ?? []) {
        const [x, y, z] = s.p;
        const a = starAt(s, tick);
        if (a.far) {
          things.light = GLOW;
          if (s.at - tick <= COMING && field.inView(a.x, a.y, a.z, 30))
            star(
              r
                .reset()
                .move(a.x, a.y, a.z)
                .ry(-a.a)
                .rz(-Math.asin(0.6))
                .scale(1 + a.far / 110),
              clock,
              s.id,
            );
          if (field.inView(x, y, z, 8))
            warning(r.reset().move(x, y, z), clamp(1 - (s.at - tick) / COMING, 0, 1), 7, clock);
        } else if (field.inView(x, y, z, 5) && from(x, y, z) < 140) {
          things.light = light;
          crater(r.reset().move(x, y, z), s.id);
          things.light = GLOW;
          glowing(r.reset().move(x, y, z), clock, s.id);
        }
        things.light = light;
      }
      if (route && v.parade) {
        for (let i = 0; i < BALLOONS.length; i++) {
          const q = v.prizes?.find(q => q.id === i + 1);
          if (v.parade[i]) {
            const b = balloonAt(route, i, tick);
            const d = now() - hitAt[i];
            const shake = d < 1 ? Math.sin(d * 26) * (1 - d) * 0.16 : 0;
            if (from(b.x, b.y, b.z) < MERRY) want('surprise');
            if (!field.inView(b.x, b.y - 2, b.z, 11)) continue;
            r.reset()
              .move(b.x, b.y, b.z)
              .ry(b.yaw)
              .rz(shake + Math.sin(clock * 0.6 + i) * 0.05)
              .rx(Math.sin(clock * 0.45 + i * 2) * 0.05);
            balloon(r, BALLOONS[i], clock + i, v.parade[i] / TOUGH);
            if (Math.hypot(b.x - c.x, b.z - c.z) < 200) crate(r.move(0, -UNDER, 0).scale(0.9), false);
          } else if (q) {
            // It blows itself about until there is nothing left of it.
            const u = ((tick - q.at) * TICK) / SPENT;
            const k = 1 - u;
            if (u >= 0 && u < 1 && !still())
              balloon(
                r
                  .reset()
                  .move(
                    q.from[0] + Math.sin(u * 17) * 9 * u,
                    q.from[1] + 4 + u * 16 + Math.sin(u * 23) * 4,
                    q.from[2] + Math.cos(u * 15) * 9 * u,
                  )
                  .ry(u * 19)
                  .rx(u * 26)
                  .scale(k),
                BALLOONS[i],
                0,
                k,
                false,
              );
          }
        }
      }
      for (const q of v.prizes ?? []) {
        const { x, y, z, left: u } = prizeAt(q, tick);
        if (!field.inView(x, y + 2, z, 6)) continue;
        if (u) {
          const a = {
            open: clamp((1 - u) * 6, 0.2, 1),
            head: q.id + clock * 0.3,
            nose: 0,
            bank: Math.sin(clock * 1.2 + q.id) * 0.15,
            left: 0,
            right: 0,
          };
          canopy(hung(r, x, y + 1.6, z, a), a, FEST[q.id % 4], clock);
          crate(
            hung(r, x, y + 1.6, z, a)
              .move(0, -1.6, 0)
              .scale(0.9),
            false,
          );
        } else {
          crate(r.reset().move(x, y, z).ry(q.id), true);
        }
      }
    },
    /** So that paint stops on a balloon as the server has it do. */
    blocks(...way) {
      const n = v?.parade;
      const at = view()?.tick;
      if (!n || !route || at === undefined) return null;
      let near: number | null = null;
      for (let i = 0; i < n.length; i++) {
        const t = n[i] ? meets(balloonAt(route, i, at), ...way) : null;
        if (t !== null && (near === null || t < near)) near = t;
      }
      return near;
    },
    pins() {
      if (!v) return [];
      const at = tick;
      const w = v.wanted && v.wanted !== myId ? v.players.find(p => p.id === v!.wanted)?.p : undefined;
      return [
        ...(v.stars ?? [])
          .filter(s => at < s.at + 1800)
          .map(s => ({
            x: s.p[0],
            z: s.p[2],
            c: EMBER,
            kind: 'spot' as const,
            ...(at < s.at ? { name: 'Star' } : {}),
          })),
        ...(v.parade ?? []).flatMap((n, i) => {
          const b = n && route ? balloonAt(route, i, at) : null;
          return b ? [{ x: b.x, z: b.z, c: FEST[i % 4], kind: 'spot' as const }] : [];
        }),
        ...(v.prizes ?? [])
          .filter(q => at < q.at + 2400)
          .map(q => ({ x: q.p[0], z: q.p[2], c: GOLD, kind: 'crate' as const })),
        ...(w ? [{ x: w[0], z: w[2], c: GOLD, kind: 'spot' as const, name: 'Wanted' }] : []),
      ];
    },
  };
};
