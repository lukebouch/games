// The browser's side of the animals: where each has got to, worked out from what it is doing (way.ts), what it looks
// like from here, and what is heard of it.
import { MeshLambertMaterial } from 'three';
import { Boxes } from '../../../kit/three/boxes.ts';
import { TICK } from '../../../shared/protocol.ts';
import { SOAKED } from '../screen/streams.ts';
import { contact, lit } from '../../../engine/shading.ts';
import { BALL_R } from '../../../engine/numbers.ts';
import type { Sound } from '../../../engine/sounds.ts';
import { KINDS as FINDS } from '../gear.ts';
import type { Show } from '../parts.ts';
import type { View } from '../protocol.ts';
import { today } from '../skies/today.ts';
import { honks, lifted } from '../forage/beasts.ts';
import { newDrawn, pose, settle, type Drawn } from './drawn.ts';
import { legendShow } from './legend-show.ts';
import { KINDS, LEADER, YOUNG, kindOf, type Kind, type Name } from './kinds.ts';
import { onto } from '../tempest/slide.ts';
import { cellAt, floorAt, landOf, type Land } from './land.ts';
import { meets } from './meets.ts';
import { den } from './models.ts';
import { dress, dressed } from './dressed.ts';
import * as S from './sounds.ts';
import { BOLT, CHARGE, FLY, GO, HIDE, LEAP, LOOK, SOAR, SWARM, WARN, newAt, where, type Act, type At } from './way.ts';

/** The most boxes there are for them all, and shadows under them. */
const MOST = 6400;
const SHADES = 92;
/**
 * Ticks ahead of the last word from the server that they are drawn at. What it decides starts later than that (herds.ts
 * REACT), so nothing is ever seen to change its mind.
 */
const AHEAD = 3;
/**
 * How far off flying birds are still drawn, in metres, and from how far they are drawn larger so as to be seen, up to
 * how much.
 */
const FLOCK = 420;
const SMALL_FROM = 55;
const LARGER = 2.3;
/** No animal is met by a ball further from it than this, so most need no closer look. */
const REACH = Math.max(...KINDS.map(k => (k.size[0] + k.size[1]) / 2)) + BALL_R;
/** What each says to itself, says when it looks up, and says when it is off. */
const VOICE: Partial<Record<Name, readonly [idle: Sound | null, wary: Sound | null, off: Sound | null]>> = {
  bison: [S.snort, S.snort, S.snort],
  moose: [S.moo, S.snort, S.snort],
  bear: [null, S.snort, S.roar],
  elk: [S.bugle, S.blow, S.blow],
  deer: [null, S.blow, S.blow],
  cow: [S.moo, S.moo, S.moo],
  fox: [S.yelp, null, S.yelp],
  marmot: [null, S.whistle, S.whistle],
  raccoon: [S.chitter, null, S.chitter],
  beaver: [null, S.slap, S.slap],
  roadrunner: [S.beep, S.beep, S.beep],
  hen: [S.cluck, S.cluck, S.cluck],
  crab: [null, S.click, S.click],
  seal: [S.bark, S.bark, S.bark],
  duck: [S.quack, S.quack, S.quack],
  goose: [S.honk, S.honk, S.honk],
  crow: [S.caw, S.caw, S.caw],
  pelican: [S.croak, null, S.croak],
  macaw: [S.squawk, S.squawk, S.squawk],
  eagle: [S.scream, null, null],
  bat: [null, null, S.squeal],
  rabbit: [null, null, S.squeal],
  armadillo: [null, null, S.squeal],
};
type Beast = {
  k: Kind;
  look: number;
  act: Act;
  at: At;
  d: Drawn;
  light: Float32Array;
  lit: number;
  size: number;
  coat: readonly number[];
  load: number;
  /** When it was last heard, and whom it last sent flying. */ said: number;
  struck: number;
  wet: boolean;
  /** How far off the ground something it ate has it (forage/). */ up: number;
};

export const showWildlife: Show = s => {
  const { field } = s;
  const boxes = new Boxes(MOST, lit(new MeshLambertMaterial()));
  const shades = new Boxes(SHADES, contact());
  const r = boxes.rig;
  const legend = legendShow(s, boxes, shades);
  boxes.mesh.receiveShadow = true;
  field.adopt(boxes);
  field.adopt(shades);
  let v: View | null = null;
  let all: Beast[] = [];
  let kinds: readonly number[] | null = null;
  let land: Land | null = null;
  let now = 0;
  let tick = 0;
  let chat = 2;
  let turn = 0;
  let since = 0;
  /** When each herd was last heard going, by the first of them, so that a flock makes one noise. */
  const gone = new Map<string, number>();
  /** The light at each den, which stays as it is for as long as the ground does. */
  const homes: Float32Array[] = [];
  const paint = () => SOAKED;

  function meet(next: View) {
    kinds = next.wild.kinds;
    tick = next.tick;
    const day = today(next)!;
    dress(kinds, next.flight.x0 + next.flight.z0 * 1.7, day.season, day.hour);
    all = kinds.map((n, i) => ({
      k: kindOf(n >> 2),
      look: n & 3,
      act: next.wild.acts[i],
      at: newAt(),
      d: newDrawn(),
      light: new Float32Array([0.5, 0.5, 0.5, 1]),
      lit: -1,
      size: (n & 3) === YOUNG ? 0.6 : 1,
      coat: [],
      load: 0,
      said: 0,
      struck: 0,
      wet: false,
      up: 0,
    }));
  }
  const speak = (b: Beast, sound: Sound | null | undefined, loud: number) => {
    if (sound && now - b.said > 0.7) {
      b.said = now;
      s.sound(sound, b.at.x, b.at.y + b.k.size[2] * 0.7, b.at.z, loud);
    }
  };
  /** It has just made up its mind to do something else. */
  function changed(b: Beast, act: Act) {
    const was = b.act[0];
    const what = act[0];
    const { k } = b;
    const voice = VOICE[k.name as Name];
    const big = k.temper ? 1.3 : 0.8;
    b.act = act;
    const herd = k.name + what;
    const fresh = now - (gone.get(herd) ?? -9) > 1.2;
    if (what === FLY || what === SWARM) {
      if (!fresh) return;
      gone.set(herd, now);
      s.sound(what === SWARM ? S.pour : S.burst, b.at.x, b.at.y + 1, b.at.z, 1.7);
      speak(b, voice?.[2], 1.4);
    } else if (what === WARN) speak(b, k.name === 'bear' ? S.roar : S.snort, 1.5);
    else if ((what === BOLT || what === HIDE || what === LEAP) && was !== what) {
      if (fresh) {
        gone.set(herd, now);
        speak(b, voice?.[2], big);
      }
    } else if (what === LOOK && was !== LOOK && fresh) {
      gone.set(herd, now);
      speak(b, voice?.[1], big * 0.8);
    }
  }
  const dust = (b: Beast, n: number, wide: number, c = '#b99a6a') =>
    s.burst([b.d.x, b.d.y + 0.1, b.d.z], [0, 1, 0], c, n, wide, false);
  /** What is heard and thrown up as they go. */
  function stir(b: Beast, dt: number) {
    const what = b.act[0];
    const { k, at } = b;
    const on = (each: number) => Math.floor(now / each) !== Math.floor((now - dt) / each);
    if (at.v > 4 && !at.off && k.temper && on(0.34)) {
      s.sound(S.hooves, at.x, at.y, at.z, what === CHARGE ? 1.5 : 0.8);
      if (at.v > 6) dust(b, 5, 1.1);
    }
    if (what === WARN && at.rest > 0.2 && on(0.6)) {
      dust(b, 7, 0.9);
      if (k.name !== 'goat')
        s.burst(
          [b.d.x + at.dx * k.size[0] * 0.55, b.d.y + k.size[2] * 0.4, b.d.z + at.dz * k.size[0] * 0.55],
          [at.dx, 0.2, at.dz],
          '#ffffff',
          4,
          0.5,
          false,
        );
    }
    if (k.name === 'roadrunner' && at.v > 9 && on(0.12)) dust(b, 2, 0.8, '#e2c08a');
    const wet = !at.off && !!land && land.water[Math.max(0, cellAt(land, at.x, at.z))] > at.y + 0.08;
    if (wet !== b.wet) {
      b.wet = wet;
      if (b.d.seen && (at.v > 2.5 || at.off)) s.splash(at.x, at.y + 0.2, at.z, Math.min(1, 0.25 + k.size[0] * 0.25));
    }
  }
  /** Somebody it runs into is heard to be. */
  function strike(b: Beast, at: (id: number) => { x: number; y: number; z: number } | undefined) {
    if (!b.k.temper || b.at.v < 5 || now - b.struck < 1.5) return;
    for (const p of v!.players) {
      const q = at(p.id);
      if (
        q &&
        Math.abs(q.y - b.at.y) < 2 &&
        Math.hypot(q.x - b.at.x - (b.at.dx * b.k.size[0]) / 2, q.z - b.at.z - (b.at.dz * b.k.size[0]) / 2) < 1.5
      ) {
        b.struck = now;
        s.sound(S.thump, q.x, q.y + 1, q.z, 1.4);
        s.burst([q.x, q.y + 0.6, q.z], [b.at.dx, 0.6, b.at.dz], '#fff1c9', 14, 1.6, false);
        return;
      }
    }
  }
  function draw(b: Beast, i: number, eye: { x: number; y: number; z: number }, zoom: number) {
    const { k, d, at } = b;
    const long = Math.max(k.size[0], k.size[1]);
    const dx = d.x - eye.x;
    const dy = d.y - eye.y;
    const dz = d.z - eye.z;
    const off = Math.sqrt(dx * dx + dy * dy + dz * dz);
    const seen = off * zoom;
    const air = d.spread > 0.5;
    if (seen > (air ? FLOCK : 90 + 95 * k.size[2]) || !field.inView(d.x, d.y + k.size[2] / 2, d.z, long * 1.2 + 0.5))
      return;
    // Each is told what light it stands in now and then, a few of them a frame.
    if (b.lit < 0 || (i + turn) % 12 === 0) {
      b.lit = now;
      field.light(d.x, d.y + Math.max(0.3, k.size[2] * 0.6), d.z, b.light);
    }
    boxes.light = b.light;
    pose.far = seen < 22 + 9 * long ? 0 : seen < 62 + 16 * long ? 1 : 2;
    pose.coat = b.coat;
    pose.load = b.load ? FINDS[b.load - 1] : null;
    pose.paint = paint;
    r.reset().move(d.x, d.y, d.z).ry(d.yaw);
    if (air && seen > SMALL_FROM) r.scale(Math.min(LARGER, 1 + (seen - SMALL_FROM) / 130));
    dressed(boxes, k.name as Name, pose, tick);
    if (seen < 60 && !at.off && !pose.wet && at.rest < 1e6 && b.act[0] !== HIDE && k.life !== 'cave') {
      const w = k.size[1] * b.size * 1.5;
      const l = k.size[0] * b.size * 1.25;
      shades.rig
        .reset()
        .move(d.x, floorAt(land!, d.x, d.z) + 0.02, d.z)
        .ry(d.yaw)
        .box(w, 0.004, l, '#000');
    }
  }
  return {
    view(next) {
      const { wild } = next;
      legend.view(next);
      if (!wild) return;
      if (
        kinds !== wild.kinds &&
        (!kinds || kinds.length !== wild.kinds.length || kinds.some((n, i) => n !== wild.kinds[i]))
      )
        meet(next);
      kinds = wild.kinds;
      v = next;
      // The browser's own count of the ticks goes on between views, and drifts to whatever they say.
      const out = next.tick - tick;
      tick += Math.abs(out) > 30 ? out : out * 0.12;
      for (let i = 0; i < all.length; i++) {
        const b = all[i];
        if (b.act !== wild.acts[i]) {
          if (b.d.seen) changed(b, wild.acts[i]);
          else b.act = wild.acts[i];
        }
        if (b.coat !== wild.coats[i]) {
          if (b.d.seen && wild.coats[i].length) speak(b, VOICE[b.k.name as Name]?.[2] ?? S.yelp, 1);
          b.coat = wild.coats[i];
        }
        b.load = 0;
      }
      for (let i = 0; i < wild.loads.length; i += 2) {
        if (all[wild.loads[i]]) all[wild.loads[i]].load = wild.loads[i + 1];
      }
    },
    frame(dt) {
      const w = s.world();
      if (!v || !w) return;
      const ground = landOf(w);
      if (ground !== land) {
        land = ground;
        homes.length = 0;
      }
      legend.frame(dt, land);
      now += dt;
      tick += dt / TICK;
      turn++;
      since += dt;
      for (let i = 0; i < all.length; i++) {
        const b = all[i];
        where(land, b.k.needs, b.k.pace, b.act, i, tick + AHEAD, b.at);
        onto(w, b.at);
        stir(b, dt);
        b.at.y += b.up = v.grazed.length ? lifted(v.grazed, i, tick + AHEAD) : 0;
      }
      // One of those near by has something to say for itself.
      if ((chat -= dt) < 0 && all.length) {
        chat = 1.6 + Math.random() * 3.4;
        const c = field.cam.position;
        const near = all.filter(
          b => Math.hypot(b.at.x - c.x, b.at.z - c.z) < 55 && (b.act[0] < BOLT || b.act[0] === SOAR || b.act[0] === GO),
        );
        const b = near[Math.floor(Math.random() * near.length)];
        if (b)
          speak(
            b,
            honks(v.grazed, all.indexOf(b))
              ? S.honk
              : b.k.name === 'hen' && b.look === LEADER
                ? S.crow
                : b.look === YOUNG
                  ? null
                  : VOICE[b.k.name as Name]?.[0],
            b.k.life === 'soar' ? 1 : 0.55,
          );
      }
    },
    draw(_, __, at) {
      boxes.begin();
      shades.begin();
      if (v && land) {
        const c = field.cam.position;
        const zoom = Math.tan((field.cam.fov * Math.PI) / 360) / 0.754;
        const { dens } = v.wild;
        const t = s.now();
        const most = (FLOCK / zoom) ** 2;
        for (let i = 0; i < all.length; i++) {
          const b = all[i];
          strike(b, at);
          const dx = b.at.x - c.x;
          const dz = b.at.z - c.z;
          if (dx * dx + dz * dz > most) continue;
          settle(b.d, b.up ? null : land, b.k, b.at, b.act, i, b.look, t, since);
          // Nothing under it, it goes on walking.
          if (b.up > 0.3) {
            pose.go = 0.55;
            pose.gait = 0;
            pose.s = t * 0.8 + i;
          }
          draw(b, i, c, zoom);
        }
        since = 0;
        for (let i = 0; i < dens.length; i += 3) {
          const x = dens[i + 1] / 10;
          const z = dens[i + 2] / 10;
          const y = floorAt(land, x, z);
          const d = Math.hypot(x - c.x, y - c.y, z - c.z) * zoom;
          if (d > 140 || !field.inView(x, y + 0.6, z, 2.5)) continue;
          let home = homes[i / 3];
          if (!home) field.light(x, y + 1.5, z, (home = homes[i / 3] = new Float32Array([0.5, 0.5, 0.5, 1])));
          boxes.light = home;
          den(
            r
              .reset()
              .move(x, y, z)
              .ry(dens[i + 1] % 7),
            dens[i],
            d < 30 ? 0 : d < 70 ? 1 : 2,
          );
        }
        legend.draw(zoom);
      }
      boxes.end();
      shades.end();
    },
    blocks(ox, oy, oz, dx, dy, dz) {
      let near = legend.blocks(ox, oy, oz, dx, dy, dz);
      const x0 = Math.min(ox, ox + dx) - REACH;
      const x1 = Math.max(ox, ox + dx) + REACH;
      const z0 = Math.min(oz, oz + dz) - REACH;
      const z1 = Math.max(oz, oz + dz) + REACH;
      for (let i = 0; i < all.length; i++) {
        const b = all[i];
        const { x, z } = b.at;
        if (x < x0 || x > x1 || z < z0 || z > z1) continue;
        if (b.act[0] === HIDE && b.at.rest > 0) continue;
        const f = meets(b.at, b.k, b.size, ox, oy, oz, dx, dy, dz);
        if (f !== null && (near === null || f < near)) near = f;
      }
      return near;
    },
    pins: () => legend.pins(),
  };
};
