// What the browser draws, plays and says of the animals people ride, and of whoever is on one, climbing up and sitting
// there. Where each is, how it goes, what is heard of it and the camera behind it have a file each.
import { MeshLambertMaterial } from 'three';
import { Boxes } from '../../../kit/three/boxes.ts';
import { forDevice } from '../../../kit/input/device.ts';
import { clamp } from '../../../kit/math.ts';
import { TICK } from '../../../shared/protocol.ts';
import { lit } from '../../../engine/shading.ts';
import type { World } from '../../../engine/world.ts';
import { under } from '../fleet/solid.ts';
import { nearby, type Mine, type Show } from '../parts.ts';
import { Beasts, type Beast } from './beasts.ts';
import { Chase } from './chase.ts';
import { PART, SEEN, farOf, move } from './gait.ts';
import { foam } from './hooves.ts';
import { KINDS, SPEC, type Name } from './kinds.ts';
import { Looks } from './looks.ts';
import { rail, steed } from './models.ts';
import { AFLOAT, ALOFT, BALKS, UNDER, WILD } from './move.ts';
import { seated } from './rider.ts';
import { VOICE } from './sounds.ts';
import { within } from './step.ts';
import { stopped } from './told.ts';

/** How far off the hitching rail is drawn, and those nobody is on show on the map. */
const RAIL_SEEN = 140;
const PINNED = 100;
/** Seconds that how to ride it stays up. */
const TAUGHT = 6;
/** Seconds after it has balked that it still won't have you. */
const SULKS = 2;
/** Colours for the map. */
const PIN: Record<Name, string> = {
  horse: '#a5612f',
  bison: '#7a4b2c',
  ostrich: '#f0a58c',
  tortoise: '#8c9c4e',
  moose: '#5d4133',
  dolphin: '#6f8ba6',
};
/** The light on the hitching rail. */
const POST = new Float32Array([0.5, 0.5, 0.5, 1]);

/** What there is to know about riding each. */
function tips(kind: Name): string[] {
  const jump = forDevice({ keys: 'Space', pad: 'A', touch: 'Jump' });
  switch (kind) {
    case 'horse':
      return ['It takes low fences by itself', forDevice({ keys: 'Space to jump', pad: 'A to jump', touch: '' })];
    case 'bison':
      return ['Give it room to stop'];
    case 'ostrich':
      return [`Hold ${jump} to come down slowly`];
    case 'tortoise':
      return ['Its shell stops water'];
    case 'moose':
      return ['It swims as fast as it runs'];
    case 'dolphin':
      return [`${jump} to leap`, `${forDevice({ keys: 'C', pad: 'B', touch: 'Crouch' })} to dive`];
  }
}

export const showSteeds: Show = stage => {
  const { field, me, myId, world } = stage;
  const beasts = new Beasts(stage);
  const { all, hitch } = beasts;
  const looks = new Looks(world);
  const chase = new Chase(stage, beasts, looks);
  const poses: [Pick<Beast, 'x' | 'y' | 'z' | 'yaw' | 'pitch' | 'on'>, number, boolean][] = [];
  const boxes = new Boxes(1500, lit(new MeshLambertMaterial()));
  boxes.mesh.receiveShadow = true;
  field.adopt(boxes);
  const lookOf = (b: Beast) => looks.of(b, beasts.time, stage.now());
  let step = 0;
  let frames = 0;
  /** Seconds until one of those near by next has something to say for itself. */
  let chat = 3;
  /** Which one G would get you on, or -1, by the server's word, as it knows of everything else that G could be for. */
  let given = -1;

  /** Which one is yours now, `m` being you. */
  function changeTo(ride: number, had: number, m: Mine | null, part: number) {
    const is = all[ride];
    const was = all[had];
    if (is) {
      beasts.mount(is, part);
      chase.start(is);
    } else if (was) {
      beasts.dismount(was);
      if (m) chase.stop(m);
    }
  }
  /** Puts whoever is on one in its saddle, or on their way up there. */
  function seat(b: Beast) {
    const look =
      b.rider === myId ? field.cam.rotation.y : (stage.view()?.players.find(q => q.id === b.rider)?.p?.[3] ?? b.yaw);
    b.hang = seated(b.kind, b, lookOf(b), look, b.at);
    beasts.swings.bring(b.rider, beasts.time, b.at, b);
  }
  function chatter(dt: number) {
    chat -= dt;
    if (chat >= 0 || !all.length) return;
    chat = 3 + Math.random() * 5;
    const b = all[Math.floor(Math.random() * all.length)];
    const { idle } = VOICE[b.kind];
    if (b.on & (WILD | UNDER)) return;
    beasts.speak(b, idle[Math.floor(Math.random() * idle.length)], b.id === beasts.ride ? 0.4 : 0.6);
  }

  /** How far off something looks to be, through whatever they look through. */
  function distance({ x, y, z }: { x: number; y: number; z: number }): number {
    const eye = field.cam.position;
    const zoom = Math.tan((field.cam.fov * Math.PI) / 360) / 0.754;
    return Math.hypot(x - eye.x, y - eye.y, z - eye.z) * zoom;
  }
  function draw(w: World, b: Beast) {
    const d = distance(b);
    const { wide, long, high } = SPEC[b.kind];
    if (d > SEEN || !field.inView(b.x, b.y + high / 2, b.z, long * 1.5 + 0.6)) return;
    boxes.light = b.light;
    b.far = farOf(d);
    steed(boxes.rig.reset().move(b.x, b.y, b.z).ry(b.yaw), b.kind, lookOf(b));
    if (d <= PART * 1.5) foam(boxes, b, b.far ? 4 : 8, beasts.time);
    if (d > PART || b.kind === 'dolphin' || b.on & AFLOAT) return;
    const aloft = b.on & ALOFT;
    const y = aloft ? under(w, b.x, b.z, b.y, 0) : b.y;
    const small = 1 - clamp((b.y - y) / 5, 0, 0.7);
    field.shades.rig
      .reset()
      .move(b.x, y + 0.02, b.z)
      .ry(b.yaw)
      .rx(aloft ? 0 : b.pitch)
      .box(wide * 2.2 * small, 0.004, long * 1.75 * small, '#000');
  }
  function drawRail() {
    const { x, y, z, yaw } = hitch;
    const d = distance(hitch);
    if (d >= RAIL_SEEN || !field.inView(x, y + 0.6, z, 2.6)) return;
    field.light(x, y + 1.2, z, POST);
    boxes.light = POST;
    rail(boxes.rig.reset().move(x, y, z).ry(yaw), farOf(d));
  }

  return {
    is: 'steed',
    view(next, own) {
      given = own.steed ?? -1;
      beasts.told(next);
    },
    frame(dt, tick, part) {
      const m = me();
      const view = stage.view();
      beasts.time += dt;
      step = dt;
      frames++;
      if (!view || !beasts.history.last) return;
      const had = beasts.ride;
      beasts.ride = m?.mount && view.phase !== 'over' ? m.mount.id : -1;
      beasts.follow(tick);
      if (beasts.ride !== had) changeTo(beasts.ride, had, m, part);
      const { mine } = beasts;
      if (mine) beasts.lead(mine, dt, part);
      if (m && !m.mount) {
        const late = (1 - part) * TICK;
        beasts.foot.x = m.x - m.vx * late;
        beasts.foot.y = m.y - m.vy * late;
        beasts.foot.z = m.z - m.vz * late;
      }
      for (const b of all) {
        const aimsOver = b === mine && !chase.outside();
        move(stage, beasts, looks, b, dt, aimsOver, (b.id + frames) % 3 === 0);
        if (b.rider) seat(b);
      }
      if (mine) chase.follow(mine, dt);
      chatter(dt);
    },
    seat(id) {
      if (id !== myId) return beasts.under(id)?.at ?? null;
      const { mine } = beasts;
      return mine ? chase.saddle(mine) : chase.down();
    },
    hang: id => (id === myId ? beasts.mine : beasts.under(id))?.hang ?? null,
    air() {
      const w = world();
      const { mine } = beasts;
      return mine && w ? chase.place(w, mine, step) : null;
    },
    draw() {
      boxes.begin();
      const w = world();
      if (stage.view() && w) for (const b of all) draw(w, b);
      if (hitch.has) drawRail();
      boxes.end();
    },
    ask() {
      const m = me();
      if (!m || stage.view()?.phase !== 'play') return null;
      const b = m.mount && all[m.mount.id];
      if (b) {
        if (chase.ridden > TAUGHT) return null;
        const off = `${forDevice({ keys: 'G', pad: 'Left', touch: 'Take' })} to get off`;
        return [...tips(b.kind), off].filter(Boolean).join(' · ');
      }
      const offered = !m.mount && within(m, m.herd) >= 0 ? all[given] : undefined;
      if (!offered) return null;
      const { name } = SPEC[offered.kind];
      if (offered.on & (BALKS | WILD) || beasts.time - offered.since < SULKS)
        return `The ${name} won’t have you just now`;
      return `${forDevice({ keys: 'Press G', pad: 'Press Left', touch: 'Tap Take' })} to ride the ${name}`;
    },
    /** Only those nobody is on. */
    pins() {
      const m = me();
      if (!m || m.aboard) return [];
      return nearby(
        all.filter(b => !b.rider && b.id !== beasts.ride),
        m,
        PINNED,
        b => SPEC[b.kind].name,
        b => PIN[b.kind],
      );
    },
    blocks(...ball) {
      poses.length = 0;
      for (const b of all) poses.push([b, KINDS.indexOf(b.kind), b.rider > 0]);
      if (hitch.has) poses.push([hitch, KINDS.length, false]);
      return stopped(poses, ...ball);
    },
  };
};
