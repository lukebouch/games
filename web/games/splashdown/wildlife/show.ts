// The browser's side of the animals: where each has got to, worked out from what it is doing (way.ts), what it looks
// like from here, and what is heard of it.
import { TICK } from '../../../shared/protocol.ts';
import type { Show } from '../parts.ts';
import type { View } from '../protocol.ts';
import { today } from '../skies/today.ts';
import { dress } from './dressed.ts';
import { landOf, type Land } from './land.ts';
import { legendShow } from './legend-show.ts';
import { Beasts } from './shown/beasts.ts';
import { stir, strike } from './shown/doings.ts';
import { Figures } from './shown/figures.ts';
import { Voices } from './shown/voices.ts';

/**
 * Ticks ahead of the last word from the server that they are drawn at. What it decides starts later than that (herds.ts
 * REACT), so nothing is ever seen to change its mind.
 */
const AHEAD = 3;

export const showWildlife: Show = s => {
  const { field } = s;
  const figures = new Figures(field);
  const voices = new Voices(s);
  const beasts = new Beasts(voices);
  const legend = legendShow(s, figures.boxes, figures.shades);
  let v: View | null = null;
  let land: Land | null = null;
  let tick = 0;
  /** Seconds since they were last drawn. */
  let since = 0;
  return {
    view(next) {
      const { wild } = next;
      legend.view(next);
      if (!wild) return;
      if (beasts.meet(wild)) {
        tick = next.tick;
        const { season, hour } = today(next)!;
        dress(wild.kinds, next.flight.x0 + next.flight.z0 * 1.7, season, hour);
      }
      v = next;
      // The browser's own count of the ticks goes on between views, and drifts to whatever they say.
      const out = next.tick - tick;
      tick += Math.abs(out) > 30 ? out : out * 0.12;
      beasts.hear(wild);
    },
    frame(dt) {
      const w = s.world();
      if (!v || !w) return;
      const ground = landOf(w);
      if (ground !== land) {
        land = ground;
        figures.forget();
      }
      legend.frame(dt, land);
      const now = voices.now + dt;
      tick += dt / TICK;
      figures.turn++;
      since += dt;
      for (let i = 0; i < beasts.all.length; i++) {
        beasts.place(i, land, w, tick + AHEAD);
        stir(s, beasts.all[i], land, now, dt);
        beasts.rise(i, v.grazed, tick + AHEAD);
      }
      voices.frame(dt, beasts.all, v.grazed);
    },
    draw(_, __, at) {
      figures.begin();
      if (v && land) {
        const zoom = Math.tan((field.cam.fov * Math.PI) / 360) / 0.754;
        const look = { tick, t: s.now(), dt: since, zoom };
        beasts.all.forEach((b, i) => {
          strike(s, b, voices.now, v!.players, at);
          figures.beast(b, i, land!, look);
        });
        since = 0;
        figures.dens(v.wild.dens, land, zoom);
        legend.draw(zoom);
      }
      figures.end();
    },
    blocks: (...way) => beasts.blocks(legend.blocks(...way), ...way),
    pins: () => legend.pins(),
  };
};
