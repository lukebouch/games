// What is written over the field for a frame, and what the buttons on a touch screen are for now.
import { aimedAt } from '../../../engine/behind.ts';
import { coasterWords } from '../../../engine/screen/rails.ts';
import { relabel } from '../../../engine/screen/stage.ts';
import { baseAt, liftAt } from '../../../engine/world.ts';
import { forDevice } from '../../../kit/input/device.ts';
import { clamp } from '../../../kit/math.ts';
import { colorOf } from '../look.ts';
import { isGun, reaches, spreadOf, type Body, type Weapon } from '../physics.ts';
import { isLosing } from '../hud-rounds.ts';
import { AWAY, type FlagView, type Vec } from '../protocol.ts';
import { FREEZE_TAG, GRENADE, GUNS, RIFLE, SENTRY, SNIPER, TEAM_COLORS, type Item } from '../rules.ts';
import type { Play } from './play.ts';

// A level shot drops g*t²/2. Divide by distance for the slope to project onto the scope.
const sniper = GUNS[SNIPER];
const DROP_PER_100_YARDS = (sniper.gravity * 91.44) / (2 * sniper.speed ** 2);

const COASTER = 'Canyon Coaster';
/** What the button that zooms does with something else in hand. */
const ZOOMS: Partial<Record<Item, string>> = { [GRENADE]: 'Throw', [SENTRY]: 'Place' };
/** How far inside the screen's edges a marker is kept, in pixels: at the sides, and at the top at most. */
const PAD = 46;
const TOP = 120;

type Size = { w: number; h: number };

export class Overlay {
  private readonly play: Play;
  private readonly at = { x: 0, y: 0, z: 0 };
  constructor(play: Play) {
    this.play = play;
  }
  draw(now: number, w: number, h: number) {
    const { play } = this;
    const aim = this.aim({ w, h });
    play.names.draw(now, w, h, aim);
    play.map.draw(now, w, h);
    this.markPlaces({ w, h });
    this.write(now, h, aim);
    if (play.match.spectating) play.spectator.hint();
    this.labelZones();
  }
  /** Where a ball would go, from the middle of the screen. Facing yourself there is nothing to aim at. */
  private aim({ w, h }: Size) {
    const { ahead, eyes, match, shots } = this.play;
    if (!ahead.me || eyes.back <= 0) return { x: 0, y: 0 };
    if (eyes.cam.yaw !== eyes.eye.yaw) return null;
    const hit = aimedAt(match.world, eyes.eye, shots.targets());
    const { at } = this;
    return eyes.project(hit.x, hit.y, hit.z, w, h, at) ? { x: at.x - w / 2, y: at.y - h / 2 } : null;
  }

  // ---- markers over places ----

  /** The hill, or else each flag. */
  private markPlaces(size: Size) {
    const { match, spectator, flags, hud } = this.play;
    const { hill, phase, round, flags: carried } = match.view;
    const seen = phase !== 'over' && (!round || phase === 'play') && !(match.spectating && !spectator.watching);
    if (match.view.mode === FREEZE_TAG) {
      if (seen && this.play.ahead.me && !this.play.map.up) return this.markIce(size);
      hud.mark(0, null);
      return;
    }
    if (hill && seen) {
      const { x, y, z } = match.world.zone;
      const alarm = isLosing(match.view, match.mine);
      this.mark(0, [x, y + 2.2, z], flags.hillColour(hill), alarm ? 'Defend! ' : '', size, alarm);
      return;
    }
    for (const i of [0, 1]) {
      const f = carried?.[i];
      if (!f || !seen || this.isUnderEye(f)) hud.mark(i, null);
      else this.markFlag(i, f, size);
    }
  }
  /** Just the closest teammate in the field of play. The map has all of them. */
  private markIce(size: Size) {
    const { match, mate, hud, ahead } = this.play;
    const me = ahead.me!;
    let near = Infinity;
    let spot: Vec | undefined;
    for (const p of match.view.players) {
      if (!p.ice || !mate(p) || p.f & AWAY) continue;
      if (p.ice.by === match.myId) return hud.mark(0, null);
      if (p.ice.by) continue;
      const [x, y, z] = p.ice.p;
      const d = Math.hypot(x - me.x, y - me.y, z - me.z);
      if (d < near) {
        near = d;
        spot = [x, y + 2.5, z];
      }
    }
    if (!spot) return hud.mark(0, null);
    this.mark(0, spot, '#77e0fe', 'Thaw ', size);
  }
  /** You know where the one on your own back is, or on theirs whom you watch. */
  private isUnderEye(f: FlagView) {
    const { match, spectator } = this.play;
    return f.by === match.myId || (match.spectating && !!f.by && f.by === spectator.watching);
  }
  private markFlag(i: number, f: FlagView, size: Size) {
    const d = this.play.flags.carrier(f);
    const [x, y, z] = d ? [d.x, d.y, d.z] : f.p;
    this.mark(i, [x, y + (f.by ? 3.2 : 2.9), z], TEAM_COLORS[i], flagWords(f), size);
  }
  /** Puts marker `i` over a place, kept on the screen. */
  private mark(i: number, [px, py, pz]: Vec, c: string, label: string, { w, h }: Size, alarm = false) {
    const { eyes, hud } = this.play;
    const { cam } = eyes;
    const { at } = this;
    const dx = px - cam.x;
    const dz = pz - cam.z;
    if (!eyes.project(px, py, pz, w, h, at)) {
      at.x = dx * Math.cos(cam.yaw) - dz * Math.sin(cam.yaw) >= 0 ? w : 0;
      at.y = h * 0.55;
    }
    const x = clamp(at.x, PAD, w - PAD);
    const y = clamp(at.y, Math.min(TOP, h * 0.25), h - PAD * 2.4);
    const away = Math.round(Math.hypot(dx, py - 1.2 - cam.y, dz));
    hud.mark(i, { x, y, edge: x !== at.x || y !== at.y, c, label: `${label}${away} m`, alarm });
  }

  // ---- words ----

  write(now: number, h: number, aim: { x: number; y: number } | null) {
    const { match, ahead, eyes, input, spectator, onlooker, board, cards, camera, dark, hud, night } = this.play;
    const m = ahead.me;
    const { view, world } = match;
    const coaster = m && coasterWords(COASTER, world, m, view.players, view.tick);
    const bare = m?.down ? bareWords(m) : null;
    const lift = !!m && !!liftAt(world, m.x, m.y, m.z);
    const change = m && cards.pickable && !input.menu && !cards.up ? forDevice(CHANGE) : null;
    hud.update({
      bare,
      lesson: this.play.teacher.words(now, !!coaster || !!bare || lift, !!change),
      coaster,
      v: view,
      gap: m && isGun(input.item) ? eyes.across(spreadOf(m), h) : 0,
      aim,
      own: match.own,
      now,
      myId: match.myId,
      spectating: match.spectating,
      gun: m?.gun ?? RIFLE,
      item: input.selected,
      scoped: camera.throughScope,
      wide: camera.rifling,
      yardStep: camera.sniping ? eyes.across(DROP_PER_100_YARDS, h) : 0,
      thermal: camera.peering,
      heat: dark.heat(),
      light: night ? !!dark.mine : null,
      bucket: !m?.slosh && !m?.swing,
      ammo: m?.ammo ?? 0,
      reload: m?.reload ?? 0,
      hopper: m?.hopper ?? GUNS[RIFLE].hopper,
      refill: m?.refill ?? 1,
      alive: !!m,
      watching: spectator.watching,
      auto: spectator.auto,
      scores: input.scores || board.up,
      cam: !!onlooker.chased,
      watch: onlooker.choice,
      change,
      safe: !!m && !!baseAt(world, m.x, m.y, m.z),
      lift,
      pick: cards.up ? { on: input.gun, keys: input.picking, c: colorOf(match.mine) } : null,
      settings: this.play.settings,
    });
  }
  private labelZones() {
    const { zones, input, ahead } = this.play;
    zones.duck.classList.toggle('on', input.ducking);
    zones.zoom.classList.toggle('on', input.zoom);
    zones.melee.classList.toggle('spent', !!ahead.me?.slosh || !!ahead.me?.swing);
    if (zones.drop) {
      const down = !!ahead.me?.down;
      relabel(zones.drop, down ? 'Pick up' : 'Drop', down ? 'Pick up your gun' : 'Drop your gun');
    }
    relabel(zones.zoom, ZOOMS[input.item] ?? 'Zoom');
  }
}
const CHANGE = {
  keys: 'Press E to change your gun',
  pad: 'Press LB to change your gun',
  touch: 'Tap your gun to change it',
};
/** How to get back a gun they put down. */
function bareWords(m: Body & Weapon) {
  if (reaches(m, m))
    return `${forDevice({ keys: 'Press G', pad: 'Press Left', touch: 'Tap Pick up' })} to pick up your gun`;
  return m.laden
    ? 'No gun: you run at normal speed with the flag'
    : 'No gun: you run twice as fast. Go back to it or to your base for one';
}
function flagWords(f: FlagView) {
  if (f.state === 'carried') return 'Taken ';
  return f.state === 'dropped' ? `${Math.ceil(f.left ?? 0)}s ` : '';
}
