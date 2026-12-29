// The first menu looks out over a landmark of the map, while you wait at your spawn.
import { EYES } from '../../../engine/shading.ts';
import { baseAt } from '../../../engine/world.ts';
import { saving } from '../../../kit/canvas/battery.ts';
import { still } from '../../../kit/canvas/motion.ts';
import * as probe from '../../../shared/client/probe.ts';
import { type CaptureScene, landmarkOf } from '../capture-scene.ts';
import { drawDragons, KEEP } from '../dragon.ts';
import { arrival, safeToVisit, visitFor } from '../arrival.ts';
import { ROUND_BREAK } from '../rules.ts';
import type { Play } from './play.ts';

/** The most that the shot moves on in a frame, in seconds. */
const STEP = 0.1;
const OPACITY = '--pb-shot-opacity';

export class Visit {
  /**
   * They have yet to play. Only the first menu has an establishing shot: once control has passed to the player, pausing
   * or losing pointer lock never moves their camera.
   */
  due: boolean;
  /** What is being looked at. */
  shot: ReturnType<typeof visitFor> | null = null;
  private readonly play: Play;
  private seconds = 0;
  constructor(play: Play) {
    this.play = play;
    this.due = !play.match.spectating;
  }
  /** Whether there is one now is settled each time the menu is, which is up if `on`. */
  update(on: boolean) {
    const { match, input, exploring, night } = this.play;
    if (input.active || input.picking) this.due = false;
    if (this.due && match.on) {
      const { me } = match.own;
      const sheltered = exploring || (!!me && !!baseAt(match.world, me.x, me.y, me.z));
      if (!safeToVisit(match.view.phase, match.own, sheltered)) this.due = false;
    }
    const shot = on && this.due && match.land ? visitFor(match.land.name, night) : null;
    if (!shot !== !this.shot) this.turn(!!shot);
    this.shot = shot;
  }
  private turn(on: boolean) {
    const { cover, hud, spray, field, night, canvas, ears, bodies } = this.play;
    cover.arriving(on);
    hud.root.hidden = on;
    spray.visible = !on;
    ears.away = bodies.unseen = on;
    if (on) {
      spray.clear();
      field.ripples.clear();
      if (night) field.shine([]);
    } else {
      field.cam.clearViewOffset();
      canvas.style.removeProperty(OPACITY);
    }
  }
  /**
   * The match and what they hear stay at the spawn. Only scenery is drawn: no live players, shot traces, paint,
   * flashlights or name tags.
   */
  draw(shot: NonNullable<Visit['shot']> | CaptureScene, dt: number, w: number, h: number) {
    const { field, canvas, night, settling, rails, match, air } = this.play;
    const calm = still() || saving();
    if (!calm) this.seconds += Math.min(STEP, dt);
    const capture = 'camera' in shot;
    // Keep the camera and the action together between snapshots, even when joining mid-scene.
    const view = capture ? { ...match.view, left: Math.max(0, match.ringLeft()) } : match.view;
    const { focus, dip } = capture
      ? { focus: shot.camera(field.cam, match.world.zone, view, calm, w, h), dip: 0 }
      : arrival(field.cam, shot, this.seconds, w, h, calm);
    if (capture && night) field.shine([]);
    canvas.style.setProperty(OPACITY, dip ? String(1 - dip) : null);
    if (night) field.look(EYES, true);
    field.updateFrustum(w, h);
    field.things.begin();
    field.things.light = air;
    if (capture) shot.draw(field, match.world.zone, ROUND_BREAK - view.left, view, calm);
    else if (match.world.name === KEEP) drawDragons(field, match.world.zone, this.seconds, match.view, calm);
    else landmarkOf(match.world.name)?.(field.things.rig, calm ? 0 : this.seconds, field);
    field.streaks.begin();
    field.shades.begin();
    field.ghosts.begin();
    field.ring(null);
    probe.beginRender();
    field.render(settling.on ? 0 : dt, false, w, h, rails.time, false, focus);
    probe.endRender();
    if (capture) field.cam.clearViewOffset();
  }
}
