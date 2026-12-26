// The browser's side of the legend: where it has got to and what it looks like doing it, what it leaves about before
// anybody finds it, and what comes of bothering it.
import type { Boxes } from '../../../kit/three/boxes.ts';
import { TICK } from '../../../shared/protocol.ts';
import type { Stage } from '../parts.ts';
import type { View } from '../protocol.ts';
import * as H from './howls.ts';
import type { Land } from './land.ts';
import { begins, calls, goesOn, music } from './legend-show/doings.ts';
import { Falls } from './legend-show/falls.ts';
import { Figure } from './legend-show/figure.ts';
import { Hut, Prize } from './legend-show/leavings.ts';
import { HARE, Scene } from './legend-show/scene.ts';
import { Tracks } from './legend-show/tracks.ts';
import { jet, ring } from './legend-show/water.ts';
import type { Told } from './legend.ts';
import { meetsAny } from './meets.ts';
import { HIDE, SPOUT, STAMP, YIELD, where } from './way.ts';

/** Seconds from one cry when it is hurt to the next. */
const SMARTS = 0.8;

export function legendShow(s: Stage, boxes: Boxes, shades: Boxes) {
  const c = new Scene(s, boxes, shades);
  const tracks = new Tracks(c);
  const falls = new Falls(c, tracks);
  const figure = new Figure(c);
  const prize = new Prize(c);
  const hut = new Hut(c);
  /** Which match this is, and seconds since the legend was last drawn. */
  let aloft = 0;
  let since = 0;
  /** Which of its calls the last was, whether it has its music, and when it was last heard to be hurt. */
  let called = -1;
  let dread = false;
  let sore = 0;

  /** Another match, and another legend. */
  function forget(tick: number) {
    c.known = false;
    c.land = null;
    c.act = [];
    c.tick = tick;
    for (const part of [tracks, falls, figure, prize, hut]) part.clear();
    called = -1;
    dread = false;
    sore = -9;
  }
  /** It has just begun on something else, unless `first`, when it is only now heard of. */
  function turn(first: boolean) {
    const had = c.act.length > 0;
    c.act = c.told.act;
    if (!c.act.length || !c.land) return;
    if (!first && had) begins(c);
    if (c.act[0] === YIELD) hut.leave(c.land);
  }
  function smart(hurt: number, was: number) {
    if (hurt > was && c.now - sore > SMARTS) {
      sore = c.now;
      if (hurt < 100) c.say(c.kind === HARE ? H.CALLS[HARE] : H.oof, 1.3);
    }
    if (hurt >= 100 && was < 100) c.say(H.sulk, 3);
  }

  return {
    view(next: View) {
      const told: Told | undefined = next.legend;
      if (!told) return;
      // The browser's own count of the ticks goes on between views, and drifts to whatever they say.
      const out = next.tick - c.tick;
      c.tick += Math.abs(out) > 30 ? out : out * 0.12;
      if (next.aloft < aloft) forget(next.tick);
      aloft = next.aloft;
      const first = !c.known;
      const was = c.told.hurt;
      c.known = true;
      c.told = told;
      if (told.act !== c.act) turn(first);
      if (first) prize.meet();
      else smart(told.hurt, was);
    },
    frame(dt: number, land: Land) {
      if (!c.known) return;
      if (c.land !== land) {
        c.land = land;
        tracks.lay(land);
      }
      c.dt = dt;
      c.now += dt;
      c.tick += dt / TICK;
      since += dt;
      if (c.act.length) {
        const { k } = c;
        where(land, k.needs, k.pace, c.act, 0, c.tick, c.at);
        goesOn(c);
        tracks.tread();
        called = calls(c, called);
        dread = music(c, dread);
      }
      falls.frame();
      prize.frame();
      tracks.topple();
    },
    draw(zoom: number) {
      if (!c.known || !c.land) return;
      tracks.draw(zoom);
      if (c.act.length) {
        figure.draw(since, zoom);
        boxes.light = c.light;
        if (c.act[0] === STAMP) ring(c);
        else if (c.act[0] === SPOUT) jet(c);
      }
      since = 0;
      falls.draw();
      prize.draw();
      hut.draw(c.land, zoom);
    },
    blocks(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number): number | null {
      if (!c.known || !c.act.length || c.act[0] === HIDE) return null;
      return meetsAny(c.at, c.k, ox, oy, oz, dx, dy, dz);
    },
    pins: () => (c.known ? prize.pins() : []),
  };
}
