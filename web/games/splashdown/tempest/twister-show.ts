// What the browser draws, plays and says of the twister.
import { Color } from 'three';
import { saving } from '../../../kit/canvas/battery.ts';
import { still } from '../../../kit/canvas/motion.ts';
import { TICK } from '../../../shared/protocol.ts';
import { groundColour } from '../../../engine/land.ts';
import { cast, type World } from '../../../engine/world.ts';
import { KINDS } from '../gear.ts';
import { find } from '../models.ts';
import type { Show } from '../parts.ts';
import { nearest } from '../finale/trip.ts';
import { ridesOf } from '../rides/lines.ts';
import { DAYS } from '../skies/days.ts';
import { want } from '../sound/moments.ts';
import { moo } from '../wildlife/sounds.ts';
import { Funnel, grown } from './funnel.ts';
import { seaOf } from '../wave/bed.ts';
import { gloom } from './gloom.ts';
import { halt } from './halts.ts';
import { Litter } from './litter.ts';
import { Puffs } from './puffs.ts';
import * as S from './sounds.ts';
import { stuff } from './stuff.ts';
import { Track, grows } from './track.ts';
import { whirling } from './whirled.ts';
import {
  CORE,
  FAILS,
  LASTS,
  REACHES,
  TOUCHES,
  WIDENS,
  bends,
  ease,
  leanAt,
  newFoot,
  numbers,
  twisterOf,
} from './wind.ts';

/** What it throws up over water, and over whatever grows. */
const SPRAY = new Color('#cfdde4');
const EARTH = new Color('#7a6248');
/** Seconds in that the radio speaks of it. Anyone who gets here later than so many isn't told. */
const TOLD = 2.5;
const NEWS = 30;
/** Seconds after it touches that it finds a cow. */
const COW = 7;
/** Seconds in that the whole sky has gathered over it, which is before the funnel is more than a point. */
const GATHERED = 13;
/**
 * How far from its middle its cloud darkens the day as much as it does, and how much further that takes to wear off, in
 * metres.
 */
const SHADES = 80;
const FADES = 240;
/** How far off it is heard as well as can be, and how far off it is felt, by the music, in metres. */
const HEARD = 42;
const FEARED = 135;

export const showTwister: Show = stage => {
  const { field, tell, news, sound } = stage;
  let funnel: Funnel | null = null;
  let litter: Litter | null = null;
  let puffs: Puffs | null = null;
  let track: Track | null = null;
  let on: World | null = null;
  let id = 0;
  let time = 0;
  let spin = 0;
  let next = 0;
  let s = -1;
  let told = 0;
  let stops = '';
  let fear = 0;
  const foot = newFoot();
  const ahead = newFoot();
  const skirt = new Color();
  const under = new Color();
  const flash = { x: 0, y: 0, z: 0, w: 0 };
  const cow = { x: 0, y: 0, z: 0, a: 0 };
  /** Whether there can be one today at all, for whatever is worth getting ready. */
  const may = (day: number) => {
    const d = DAYS[day] ?? DAYS[0];
    return !d.white && !!(d.look.bolts || d.turns?.look.bolts || (d.look.wind ?? 1) >= 1.3);
  };
  function begin(w: World, n: number, late: number) {
    end(w);
    id = n;
    told = late * TICK > NEWS ? 2 : 0;
    litter = new Litter();
    track = new Track();
    field.stage.add(litter.mesh, track.mesh);
    w.gale = b => bends(foot, b);
  }
  /** It has blown over. What it did to the grass stays until the match is done with. */
  function end(w: World | null, all = true) {
    if (funnel) funnel.on = false;
    gloom.value = gloom.gathers = 0;
    litter?.dispose();
    litter = null;
    puffs?.dispose();
    puffs = null;
    s = -1;
    fear = 0;
    if (w) w.gale = undefined;
    if (all) {
      track?.dispose();
      track = null;
      id = 0;
    }
  }
  /** What is under it now. */
  function dust(w: World, dt: number) {
    const { terrain } = w;
    const i = Math.floor(foot.x + w.w / 2);
    const k = Math.floor(foot.z + w.d / 2);
    if (foot.wet || i < 0 || k < 0 || i >= w.w || k >= w.d || terrain.h[k * w.w + i] < seaOf(w)) {
      under.copy(SPRAY);
    } else {
      const cap = terrain.cap[k * w.w + i];
      if (grows(cap)) {
        under.copy(EARTH);
      } else {
        const [r, g, b] = groundColour(cap, w.backdrop.ground);
        under.setRGB(r, g, b).lerp(EARTH, 0.25);
      }
    }
    skirt.lerp(under, 1 - Math.exp(-dt * 1.6));
  }
  /** It flickers inside now and then, by numbers of its own. */
  function flicker() {
    const beat = Math.floor(s / 1.7);
    const rnd = numbers(id + beat * 7919);
    const hit = rnd() < 0.42;
    const after = s - beat * 1.7 - rnd() * 0.8;
    flash.w =
      !hit || after < 0
        ? 0
        : still()
          ? 0.25 * Math.max(0, 1 - Math.abs(after - 0.5) * 2)
          : Math.exp(-after * 7) * (after > 0.13 && after < 0.2 ? 0.3 : 1) * 1.5;
    flash.x = foot.x + foot.lx + (rnd() - 0.5) * 90;
    flash.z = foot.z + foot.lz + (rnd() - 0.5) * 90;
    flash.y = 140 + rnd() * 25;
  }
  const side = (x: number, z: number) => {
    const {
      matrixWorld: { elements: m },
    } = field.cam;
    return (x * m[0] + z * m[2]) / (Math.hypot(x, z) || 1);
  };
  /** What it is heard as from here, once a piece. */
  function noises() {
    const e = field.cam.position;
    const up = Math.max(0, Math.min(90, e.y - foot.y));
    const k = leanAt(up);
    const x = foot.x + foot.lx * k - e.x;
    const z = foot.z + foot.lz * k - e.z;
    const d = Math.max(0, Math.hypot(x, z) - (CORE + WIDENS * up) * foot.wide);
    const pan = side(x, z) * Math.min(1, d / 14) * 0.8;
    const there = Math.max(foot.force, 0.35 * grown(s));
    const near = 1 / (1 + (d / HEARD) ** 2);
    const low = there * Math.max(0, 1 - d / 700) ** 1.6;
    if (field.under) return;
    if (low > 0.03) tell(S.far, pan * 0.6, 0.2 + 0.65 * low);
    if (near * foot.force > 0.05) tell(S.roars(near), pan, 1.05 * Math.sqrt(near) * foot.force);
    const me = stage.me();
    if (me && whirling(me)) {
      tell(S.inside, 0, 0.9);
      if (Math.random() < 0.6) tell(S.whoosh, Math.random() * 1.6 - 0.8, 0.8);
    }
    if (s > TOUCHES + COW && Math.random() < 0.3 && litter?.cow(foot, s - TOUCHES - COW, cow))
      sound(moo, cow.x, cow.y, cow.z, 1.7);
  }
  /**
   * How much of a threat it is to whoever is at the camera, 0 to 1: more the nearer it is, and the more it is coming
   * this way.
   */
  function threat(w: World, t: number) {
    const e = field.cam.position;
    const d = Math.hypot(foot.x - e.x, foot.z - e.z);
    twisterOf(w, id).at(t + 6 / TICK, ahead);
    const soon = Math.min(d, Math.hypot(ahead.x - e.x, ahead.z - e.z) + 10);
    return (
      Math.max(foot.force, s > REACHES - 4 && s < TOUCHES ? 0.4 : 0) *
      Math.min(1, Math.max(0, (FEARED - soon) / (FEARED - 22)))
    );
  }
  const taken = () => {
    const m = stage.me();
    return m && whirling(m) ? m : null;
  };
  const hidden = () => {
    const m = stage.me();
    const w = stage.world();
    return !!m && !!w && !!cast(w, m.x, m.y + 1, m.z, 0, 1, 0, 7);
  };
  return {
    frame(dt, tick, part) {
      const v = stage.view();
      const w = stage.world();
      time += dt;
      spin += dt;
      if (!v || !w) return;
      if (w !== on) {
        end(null);
        on = w;
        if (funnel) {
          funnel = null;
          field.veiled(null);
        }
        stops = '';
      }
      if (!v.twister.length && !may(v.sky[0])) return;
      if (!funnel) {
        const of = stuff();
        if (!of) return;
        funnel = new Funnel(of);
        skirt.copy(EARTH);
        field.veiled(funnel);
      }
      // The cable cars hang still by the clock, here as there.
      const key = v.halts.join();
      if (key !== stops) {
        stops = key;
        ridesOf(w).cables.forEach((c, i) =>
          halt(
            c,
            v.halts.flatMap((n, k) => (k % 3 === 0 && n === i ? [v.halts[k + 1], v.halts[k + 2]] : [])),
          ),
        );
      }
      if (!v.twister.length) {
        if (litter) {
          told = 2;
          end(w, false);
        }
        return;
      }
      const [n, start] = v.twister;
      const me = stage.me();
      const t = Math.max(0, me?.gale ? me.gale.t - 1 + part : tick + part - start);
      if (n !== id) begin(w, n, t);
      s = t * TICK;
      if (s > LASTS) {
        funnel.on = false;
        gloom.value = gloom.gathers = 0;
        if (puffs) puffs.mesh.visible = false;
        return;
      }
      const tw = twisterOf(w, id);
      tw.at(t, foot);
      dust(w, dt);
      flicker();
      const eye = field.cam.position;
      gloom.gathers = ease(s, 0, GATHERED) * (1 - ease(s, FAILS + 2, LASTS));
      gloom.value =
        grown(s) *
        Math.min(1, Math.max(0, 1 - (Math.hypot(foot.x + foot.lx - eye.x, foot.z + foot.lz - eye.z) - SHADES) / FADES));
      const fog = field.stage.fog as unknown as { near: number; far: number };
      const calm = still() ? 0.3 : saving() ? 0.5 : 1;
      funnel.show(s, foot, skirt, foot.force * Math.min(1, foot.wide), flash, fog.near, fog.far);
      if (field.veils) {
        if (puffs) puffs.mesh.visible = false;
      } else {
        if (!puffs) field.stage.add((puffs = new Puffs()).mesh);
        puffs.mesh.visible = true;
        puffs.funnel(s, foot, grown(s), skirt, (x, y, z, r) => field.inView(x, y, z, r));
      }
      litter?.draw(Math.min(dt, 0.1), s, foot, eye, w, s - TOUCHES - COW, calm, (x, y, z, r) =>
        field.inView(x, y, z, r),
      );
      track?.go(w, tw, t);
      if (v.phase !== 'play') return;
      if (told === 0 && s > TOLD) {
        told = 1;
        tell(S.gathers, side(foot.x - field.cam.position.x, foot.z - field.cam.position.z) * 0.6, 0.85);
        news(
          `The cloud over ${nearest(foot.x + foot.lx, foot.z + foot.lz)} has started to turn. If a twister comes your way, get indoors or get off to one side.`,
          true,
        );
      }
      if (time > next) {
        next = time + S.PIECE / 2;
        noises();
        fear = Math.max(threat(w, t), fear - S.PIECE / 2 / 8);
      }
      if (fear > 0.06) want('twister', fear);
    },
    air() {
      const m = taken();
      if (!m) return null;
      return { yaw: 0, roll: still() ? 0 : Math.sin(spin * 2.1) * 0.2, up: 1.4, back: 6.5 };
    },
    hang(who) {
      const v = stage.view();
      if (who === stage.myId ? !taken() : !v?.whirled.includes(who)) return null;
      if (still()) return { yaw: who, pitch: -1.2, roll: 0 };
      const a = spin * 3 + who * 1.7;
      return {
        yaw: a,
        pitch: -1.35 + Math.sin(spin * 2.7 + who) * 0.6,
        roll: Math.sin(spin * 1.9 + who * 2) * 0.9,
        hands: [
          [-0.6, 1 + 0.25 * Math.sin(spin * 11 + who), -0.15],
          [0.6, 1 + 0.25 * Math.cos(spin * 10 + who), -0.15],
        ],
      };
    },
    draw(now) {
      const v = stage.view();
      const r = field.things.rig;
      const l = v?.windblown;
      if (!l?.length || s < 0) return;
      // What it has picked up: round in it and up, and at the end down in an arc to where it will lie.
      const tick = v!.twister[1] + s / TICK;
      const end_ = field.cam.position;
      for (let i = 0; i < l.length; i += 10) {
        const from = l[i + 2];
        const to = l[i + 6];
        const a = tick - from;
        const b = to - tick;
        const whole = to - from;
        if (a < 0 || b < 0) continue;
        const u = Math.min(1, a / 80);
        const out = Math.max(0, 1 - b / Math.min(150, whole * 0.4));
        const e = u * u * (3 - 2 * u);
        const g = out * out * (3 - 2 * out);
        const n = l[i];
        const h = 1 + Math.min(1, a / 260) * (9 + ((n * 7) % 17));
        const k = leanAt(h);
        const q = (CORE + WIDENS * h) * foot.wide + 0.5 + (n % 4);
        const at = n * 2.4 + a * TICK * (15 / q);
        const cx = foot.x + foot.lx * k + Math.cos(at) * q;
        const cy = foot.y + h;
        const cz = foot.z + foot.lz * k + Math.sin(at) * q;
        const x0 = (l[i + 3] / 10) * (1 - e) + cx * e;
        const y0 = (l[i + 4] / 10) * (1 - e) + cy * e;
        const z0 = (l[i + 5] / 10) * (1 - e) + cz * e;
        const x = x0 * (1 - g) + (l[i + 7] / 10) * g;
        const y = y0 * (1 - g) + (l[i + 8] / 10) * g + Math.sin(g * Math.PI) * 5 + 0.1;
        const z = z0 * (1 - g) + (l[i + 9] / 10) * g;
        if (Math.hypot(x - end_.x, z - end_.z) < 130 && field.inView(x, y, z, 1.2))
          find(
            r
              .reset()
              .move(x, y, z)
              .ry(at * 1.3)
              .rx(b > 20 ? now * 3 + n : 0),
            KINDS[l[i + 1]],
            now,
          );
      }
    },
    pins: () =>
      s > REACHES && foot.force > 0.05
        ? [{ x: foot.x, z: foot.z, c: '#d9d2e6', kind: 'spot' as const, name: 'Twister' }]
        : [],
    warn() {
      const m = stage.me();
      if (!m || s < 0 || m.aboard) return null;
      if (whirling(m)) return 'Look the way you want to be thrown';
      if (m.air || m.drive || s < TOUCHES - 5 || s > FAILS + 4) return null;
      const d = Math.hypot(foot.x - m.x, foot.z - m.z);
      const close = Math.min(d, Math.hypot(ahead.x - m.x, ahead.z - m.z));
      if (close > 52) return null;
      return hidden()
        ? d < 30
          ? 'You are safe under this roof'
          : null
        : 'The twister is coming: get under a roof, or off to one side';
    },
  };
};
