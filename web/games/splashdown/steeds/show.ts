// What the browser draws, plays and says of the animals people ride, and of whoever is on one, climbing up and sitting
// there. Where each is, how it goes, what is heard of it and the camera behind it have a file each.
import { TICK } from '../../../shared/protocol.ts';
import { nearby, type Mine, type Show } from '../parts.ts';
import { Beasts, type Beast } from './beasts.ts';
import { Chase } from './chase.ts';
import { Figures } from './figures.ts';
import { move } from './gait.ts';
import { KINDS, SPEC, type Name } from './kinds.ts';
import { Looks } from './looks.ts';
import { UNDER, WILD } from './move.ts';
import { prompt } from './prompts.ts';
import { seated } from './rider.ts';
import { VOICE } from './sounds.ts';
import { stopped } from './told.ts';

/** How far off those nobody is on show on the map, and in what colours. */
const PINNED = 100;
const PIN: Record<Name, string> = {
  horse: '#a5612f',
  bison: '#7a4b2c',
  ostrich: '#f0a58c',
  tortoise: '#8c9c4e',
  moose: '#5d4133',
  dolphin: '#6f8ba6',
};
export const showSteeds: Show = stage => {
  const { field, me, myId, world } = stage;
  const beasts = new Beasts(stage);
  const { all, hitch } = beasts;
  const looks = new Looks(world);
  const chase = new Chase(stage, beasts, looks);
  const poses: [Pick<Beast, 'x' | 'y' | 'z' | 'yaw' | 'pitch' | 'on'>, number, boolean][] = [];
  const figures = new Figures(stage, beasts, looks);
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
      figures.drawAll();
    },
    ask() {
      const m = me();
      return m && stage.view()?.phase === 'play' ? prompt(m, beasts, given, chase.ridden) : null;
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
