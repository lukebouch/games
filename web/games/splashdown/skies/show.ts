// The browser's side of the days: the sky as it is now, all that falls out of it, lightning, rainbows, and what the
// weather sounds like.
import { Color } from 'three';
import { still } from '../../../kit/canvas/motion.ts';
import { saving } from '../../../kit/canvas/battery.ts';
import { clamp, lerp } from '../../../kit/math.ts';
import { TICK } from '../../../shared/protocol.ts';
import { HOLD_H, HOLD_L, HOLD_W, planeAt } from '../flight.ts';
import type { Show } from '../parts.ts';
import type { View } from '../protocol.ts';
import { PIECE } from '../sounds.ts';
import type { World } from '../../../engine/world.ts';
import { gloom } from '../tempest/gloom.ts';
import { DAYS } from './days.ts';
import { Falling, Shelter, type Kind } from './falling.ts';
import { Bow } from './bow.ts';
import { Deck } from './deck.ts';
import { boltAt, flash, type Bolt } from './bolt.ts';
import { Rod } from './lightning.ts';
import { Skyline } from './sky.ts';
import { blowing, raining, thunder } from './sounds.ts';
import { turned } from './today.ts';

/** Metres a second that thunder goes, and the longest it is waited for. */
const SOUND = 340;
const LATEST = 3;
/**
 * From how high up the air is clearer, as they look down through less of it, and how high it is as clear as it gets.
 */
const LOW = 25;
const HIGH = 180;
/** How much more cloud than on a fine day it takes for it to close over, and to cover the sky (days.ts Look). */
const THIN = 0.1;
const THICK = 0.24;
/**
 * The sky that gathers for a twister (tempest/) on a day with no storm of its own, how far it goes toward that, and how
 * far at the horizon, which stays lighter.
 */
const SQUALL = DAYS.find(d => d.turns?.look.bolts)!;
const GATHERS = 0.88;
const EDGE = 0.62;
/** Wind like this on a day without snow may bring one. */
const BLOWY = 1.3;
/** Seconds of the hardest rain that it takes to wash the paint pale. */
const WASH = 12;
const LIT = new Color('#dfe3ff');
const WHITE = new Color('#ffffff');

export const showSkies: Show = ({ field, world, view, left, tell, news, me }) => {
  let on: World | null = null;
  let day = -1;
  let line: Skyline | null = null;
  let roof: Shelter | null = null;
  const falls = new Map<Kind, Falling>();
  const c = new Color();
  const squall = new Skyline(SQUALL).at(1);
  let rod: Rod | null = null;
  let bow: Bow | null = null;
  let deck: Deck | null = null;
  let last: Bolt | null = null;
  let heard: Bolt | null = null;
  let due: { at: number; near: number; side: number }[] = [];
  /** Seconds until the next piece of the rain's and the wind's sound. */
  let patter = 0;
  let gale = 0;
  let time = 0;
  /** How far the rain has washed the paint out by now. It takes it a while, and what is gone is gone. */
  let soaked = 0;
  function begin(v: View, w: World) {
    on = w;
    day = v.sky[0];
    line = new Skyline(DAYS[day]);
    roof = new Shelter(w);
    last = heard = null;
    due = [];
    soaked = 0;
    for (const f of falls.values()) f.dispose();
    falls.clear();
    const { look, turns, season } = DAYS[day];
    const any = (k: 'rain' | 'snow' | 'drift' | 'bolts' | 'bow') => Math.max(look[k] ?? 0, turns?.look[k] ?? 0) > 0;
    if (any('rain')) falls.set('rain', new Falling('rain', field.stage));
    if (any('snow')) falls.set('snow', new Falling('snow', field.stage));
    if (any('drift')) {
      const kind = season === 'spring' ? 'petals' : 'leaves';
      falls.set(kind, new Falling(kind, field.stage));
    }
    if (any('bolts')) rod ??= new Rod(field.stage);
    if (any('bow')) bow ??= new Bow(field.stage);
    if (Math.max(look.cover ?? 0, turns?.look.cover ?? 0) > THIN || ((look.wind ?? 1) >= BLOWY && !DAYS[day].white))
      deck ??= new Deck(field.stage);
  }
  /** How hard something blows about now, as it goes from one weather to the next. */
  const much = (k: 'rain' | 'snow' | 'drift' | 'bolts' | 'bow' | 'wind', u: number) => {
    const { look, turns } = DAYS[day];
    const from = look[k] ?? (k === 'wind' ? 1 : 0);
    return lerp(from, turns?.look[k] ?? from, u);
  };
  /** The plane's hold, while they are in it, and whether a place is too. */
  const hold = { x: 0, y: 0, z: 0, s: 0, c: 1 };
  const within = (x: number, y: number, z: number) => {
    const dx = x - hold.x;
    const dz = z - hold.z;
    return (
      Math.abs(dx * hold.c - dz * hold.s) < HOLD_W / 2 + 0.3 &&
      Math.abs(dx * hold.s + dz * hold.c) < HOLD_L / 2 + 0.3 &&
      y > hold.y - 1 &&
      y < hold.y + HOLD_H + 0.3
    );
  };
  function aboard(v: View) {
    const a = me()?.aboard;
    if (v.phase !== 'ready' && !a) return false;
    const p = planeAt(v.flight, a && v.phase !== 'ready' ? a.t * TICK : -v.left);
    hold.x = p.x;
    hold.y = p.y;
    hold.z = p.z;
    hold.s = Math.sin(p.yaw);
    hold.c = Math.cos(p.yaw);
    return true;
  }
  function lightning(v: View, tick: number, storm: number) {
    const eye = field.cam.position;
    const w = on!;
    const b = storm > 0 ? boltAt(tick, storm, w.w, w.d, last) : null;
    const since = b ? (tick - b.at) * TICK : Infinity;
    last = b ?? last;
    if (b && b !== heard && since < 1.2) {
      heard = b;
      const dx = b.x - eye.x;
      const dz = b.z - eye.z;
      const far = Math.hypot(dx, dz);
      const yaw = field.cam.rotation.y;
      due.push({
        at: time + Math.min(LATEST, far / SOUND),
        near: clamp(1 - far / 420, 0.12, 1),
        side: clamp((dx * Math.cos(yaw) - dz * Math.sin(yaw)) / Math.max(1, far), -0.8, 0.8),
      });
    }
    if (due.length && due[0].at <= time) {
      const { near, side } = due.shift()!;
      tell(thunder(near), side, 0.45 + 0.55 * near);
    }
    const f = v.phase === 'over' ? 0 : flash(since, still());
    rod!.show(b, still() ? 0.8 * Number(f > 0.05) : f, roof!);
    return f;
  }
  return {
    frame(dt, tick, part) {
      const v = view();
      const w = world();
      if (!v || !w?.heavens) return;
      time += dt;
      if (w !== on || v.sky[0] !== day) begin(v, w);
      const sec = v.phase === 'ready' ? Infinity : v.phase === 'play' ? left() : 0;
      const u = turned(DAYS[day], v.sky[1], sec);
      const eye = field.cam.position;
      const rain = much('rain', u);
      const snow = much('snow', u);
      const wind = much('wind', u);
      const s = line!.at(u);
      const f = rod ? lightning(v, tick + part, much('bolts', u)) : 0;
      // Down through the air there is less haze than along it, and whoever is in the plane must see where to jump.
      const up = clamp((eye.y - LOW) / (HIGH - LOW), 0, 1);
      const clear = up * up * (3 - 2 * up);
      s.far = lerp(s.far, Math.max(s.far, 900), clear);
      s.near = lerp(s.near, Math.max(s.near, s.far * 0.42), clear);
      if (f) {
        // It lights the island from where the sun is, so everything throws a shadow for a moment.
        s.weather.y = Math.max(s.weather.y, lerp(s.weather.y, 1.5, f));
        s.weather.z += 0.8 * f;
        for (const k of ['high', 'air', 'cream', 'shade'] as const) s[k].lerp(LIT, 0.42 * f);
      }
      // A day that has its storm by now needs no other.
      const more = gloom.gathers * (1 - Math.min(1, much('bolts', u) * 3));
      if (more > 0) {
        const g = more * GATHERS;
        const e = more * EDGE;
        for (const k of ['high', 'ridge', 'shade', 'cream'] as const) s[k].lerp(squall[k], g);
        s.air.lerp(squall.air, e);
        s.warm.lerp(squall.warm, e);
        s.dusk.lerp(squall.dusk, g);
        s.weather.lerp(squall.weather, g);
        s.near = lerp(s.near, squall.near, e);
        s.far = lerp(s.far, squall.far, e);
      }
      if (gloom.value > 0) {
        const g = gloom.value;
        s.weather.y *= 1 - 0.55 * g;
        s.weather.z *= 1 - 0.28 * g;
        for (const k of ['high', 'air'] as const) s[k].lerp(s.shade, 0.36 * g);
      }
      if (v.phase === 'play') soaked = Math.min(1, soaked + (rain * dt) / WASH);
      field.skies(s, soaked);
      deck?.show(eye, clamp((s.weather.x - THIN) / (THICK - THIN), 0, 1), s.shade, s.cream, field.clock);
      bow?.show(eye, w.sun, much('bow', u));
      const few = (saving() ? 0.5 : 1) * (still() ? 0.45 : 1);
      const inside = aboard(v);
      c.copy(s.air).lerp(WHITE, 0.35);
      for (const [kind, it] of falls) {
        const n = kind === 'rain' ? rain : kind === 'snow' ? snow : still() ? 0 : much('drift', u);
        if (kind === 'rain' || kind === 'snow') it.tint(c);
        it.step(Math.min(dt, 0.05), n * few, eye, wind, roof!, inside ? within : null);
      }
      patter -= dt;
      gale -= dt;
      if (v.phase === 'over') return;
      if (rain > 0.04 && patter <= 0) {
        patter = PIECE / 2;
        tell(raining(rain, inside || roof!.at(eye.x, eye.z) > eye.y + 0.3), 0, 0.7);
      }
      if (wind > 1.25 && gale <= 0) {
        gale = PIECE / 2;
        tell(blowing(wind), 0, 0.7);
      }
    },
  };
};
