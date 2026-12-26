// The browser's side of the band and of sitting about: the instruments where they were left, whoever plays them and
// what that brings, everyone who has sat down, and who has made friends.
import { MeshLambertMaterial } from 'three';
import { still } from '../../../kit/canvas/motion.ts';
import { Boxes } from '../../../kit/three/boxes.ts';
import { TICK } from '../../../shared/protocol.ts';
import { BALL_R } from '../../../engine/numbers.ts';
import { lit } from '../../../engine/shading.ts';
import { strikes } from '../folk/lumps.ts';
import type { Show } from '../parts.ts';
import type { View } from '../protocol.ts';
import { today } from '../skies/today.ts';
import { beatNow } from '../sound/player.ts';
import { dark } from '../sound/wilds.ts';
import { creak } from '../toys/sounds.ts';
import { strew, strewn } from '../toys/toy.ts';
import { PLAYS, SITS } from './company.ts';
import { Furniture } from './furniture.ts';
import { Heard, READY } from './heard.ts';
import { Here, type Player } from './here.ts';
import { highOf, type Kind } from './kinds.ts';
import { NOTED, notes } from './notes.ts';
import { Occasions, PAPER } from './occasions.ts';
import { Pals } from './pals.ts';
import { held } from './poses.ts';
import { settled } from './settled.ts';
import { Yours } from './yours.ts';

/** The most boxes there are for all of it. */
const MOST = 2600;

export const showBand: Show = s => {
  const { field, myId } = s;
  const boxes = new Boxes(MOST, lit(new MeshLambertMaterial()));
  const heard = new Heard(s);
  const here = new Here(s);
  const { people } = here;
  const furniture = new Furniture(here, boxes);
  const { things } = furniture;
  const occasions = new Occasions(here, boxes);
  const pals = new Pals(here);
  const yours = new Yours(here, furniture);
  /** The kinds of instrument close to you. */
  const near: Kind[] = [];
  let v: View | null = null;
  let first = true;
  boxes.mesh.receiveShadow = true;
  field.adopt(boxes);

  /** They have shown off `more` times, which is news unless it is the first that is told of them. */
  function flourish(p: Player, more: number, fresh: boolean) {
    if (more !== p.more && !fresh) {
      p.flash = 1;
      if (!still() && here.far(p.x, p.y, p.z) < NOTED)
        s.burst([p.x, p.y + 1.7, p.z], [0, 1, 0], PAPER[2], 7, 0.8, false);
    }
    p.more = more;
  }
  function plays([id, i, high, busy, more, since]: readonly number[]) {
    const t = things[i];
    if (!t) return;
    const p = here.settle(id, i, since);
    const fresh = p.told === here.time;
    p.x = t.x;
    p.y = t.y;
    p.z = t.z;
    p.yaw = t.yaw;
    if (id !== myId || !here.mine()) {
      p.high = high;
      p.busy = busy;
      flourish(p, more, fresh);
    }
    if (fresh && id === myId) yours.tookUp(t);
  }
  function sits([id, pose, x, y, z, yaw, since, of]: readonly number[]) {
    const p = here.settle(id, -1, since);
    const fresh = p.told === here.time;
    p.pose = pose;
    p.x = x / 100;
    p.y = y / 100;
    p.z = z / 100;
    p.yaw = yaw / 100;
    p.of = of;
    if (fresh && !first && here.far(p.x, p.y, p.z) < 20) s.sound(creak, p.x, p.y, p.z, 0.35);
    if (fresh && id === myId) yours.sat();
  }
  function told(b: View['band']) {
    const seen = new Set<number>();
    for (let k = 0; k < b.plays.length; k += PLAYS) {
      if (things[b.plays[k + 1]]) seen.add(b.plays[k]);
      plays(b.plays.slice(k, k + PLAYS));
    }
    for (let k = 0; k < b.sits.length; k += SITS) {
      seen.add(b.sits[k]);
      sits(b.sits.slice(k, k + SITS));
    }
    for (const id of people.keys()) {
      if (!seen.has(id)) people.delete(id);
    }
    for (const t of things) t.by = null;
    for (const p of people.values()) {
      if (p.i >= 0) things[p.i].by = p;
    }
    pals.view(b.pals, first);
  }
  /** What you play is as you play it now, without waiting for word of it. */
  function mine(dt: number) {
    const me = here.mine();
    const p = me && people.get(myId);
    if (!p || p.i < 0) return;
    p.high = highOf(field.cam.rotation.x, p.high);
    p.busy = me.busy;
    flourish(p, me.more, p.more === 0 && me.t < 5);
    yours.frame(dt);
  }
  const looks = (p: Player) => (p.id === myId ? s.yaw() : (v?.players.find(q => q.id === p.id)?.p?.[3] ?? p.yaw));

  return {
    is: 'band',
    view(next, own) {
      v = next;
      const b = next.band;
      if (!b) return;
      furniture.view(b.set, b.made);
      yours.offer = own.perch ?? 0;
      const day = today(next);
      here.hour = day ? dark(day) : 0;
      told(b);
      first = false;
    },
    frame(dt, tick, part) {
      const w = s.world();
      if (!v || !w) return;
      here.time += dt;
      here.clock = tick + part;
      if (strewn(w, 'band') !== furniture.posts) strew(w, furniture.posts, 'band');
      // By the music, or while there is none by the clock.
      here.beat = still() ? 0 : (beatNow() ?? here.clock * TICK * 1.6);
      mine(dt);
      furniture.rock(dt);
      for (const p of people.values()) settled(here, furniture, p, looks(p), dt);
      occasions.frame(things);
      near.length = 0;
      for (const t of things) {
        if (here.far(t.x, t.y, t.z) < READY && !near.includes(t.kind)) near.push(t.kind);
      }
      heard.frame(dt, occasions.musicians, near);
      occasions.clear();
    },
    seat: id => here.about(id)?.at ?? null,
    hang: id => here.about(id)?.p ?? null,
    air: () => yours.air(),
    idle: () => !!here.mine(),
    wear(id, rig) {
      const p = here.about(id);
      const t = p && p.i >= 0 ? things[p.i] : null;
      pals.wear(id, rig);
      if (t && p) held(rig, t.kind, t.drawn, p.p);
    },
    draw(_, light, at) {
      here.where = at;
      boxes.begin();
      if (v) {
        furniture.draw();
        for (const p of people.values()) {
          if (p.i >= 0 && here.about(p.id) && field.inView(p.x, p.y + 2, p.z, 2))
            notes(here, boxes, p, here.far(p.x, p.y, p.z));
        }
        occasions.flies();
        field.things.light = light;
        occasions.rising();
      }
      boxes.end();
    },
    ask: () => yours.ask(),
    finds: (x, z) => pals.at(x, z),
    blocks: (...way) => strikes(furniture.posts, BALL_R, ...way),
  };
};
