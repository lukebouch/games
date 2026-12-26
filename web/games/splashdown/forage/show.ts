// The browser's side of what grows wild: the plants, clouds of spores, and what eating something looks and sounds like,
// on others and through your own eyes.
import { still } from '../../../kit/canvas/motion.ts';
import { forDevice } from '../../../kit/input/device.ts';
import { TICK } from '../../../shared/protocol.ts';
import { Later } from '../later.ts';
import type { Show } from '../parts.ts';
import type { View } from '../protocol.ts';
import { DAYS } from '../skies/days.ts';
import { DOWNWIND, today } from '../skies/today.ts';
import { met } from './ball.ts';
import { Clouds } from './clouds.ts';
import { Crop } from './crop.ts';
import { Eaters, WARN } from './eaters.ts';
import { EFFECTS, NAMELESS, RAINBOW, SEASONS, plantOf } from './plants.ts';
import { Scene } from './scene.ts';
import { Sight } from './sight.ts';
import { Stirs } from './stirs.ts';
import { hue } from './worn.ts';
import './style.css';

export const showForage: Show = s => {
  const { field, myId } = s;
  const later = new Later();
  const scene = new Scene(s);
  const crop = new Crop(s);
  const clouds = new Clouds(s, crop);
  const eaters = new Eaters(scene, later);
  const stirs = new Stirs(scene);
  const sight = new Sight(scene);
  let v: View | null = null;
  let tick = 0;
  /** Seconds since things were last drawn. */
  let step = 0;
  /** The plant that a press would be for, or -1. */
  let eats = -1;

  return {
    is: 'plant',
    view(next, own) {
      const fresh = !v;
      v = next;
      eats = own.eats ?? -1;
      crop.view(v);
      eaters.view(v, fresh);
      clouds.view(v.puffs, fresh);
    },
    frame(dt, at) {
      step = dt;
      tick = at;
      later.frame(dt);
      if (!v) return;
      if (crop.look(dt)) {
        const k = 1.7 * today(v)!.wind;
        scene.wind[0] = DOWNWIND[0] * k;
        scene.wind[1] = DOWNWIND[1] * k;
      }
      const { cam } = field;
      const day = DAYS[v.sky[0]] ?? DAYS[0];
      const high = Math.tan((cam.fov * Math.PI) / 360) / 0.754;
      crop.bed.update(dt, cam.position, high, SEASONS.indexOf(day.season), !!day.white);
      clouds.frame(dt, tick);
      sight.frame(dt, v, eaters.find(myId));
    },
    draw(_now, light, at) {
      if (!v) return;
      const dt = step;
      step = 0;
      eaters.draw({ v, dt, tick, at, world: s.world() }, light);
      if (dt > 0) stirs.frame(crop.near, dt);
      scene.bits.draw(field, dt, light, scene.wind);
      clouds.draw(v, tick, light, at);
    },
    alter: (id, o) => eaters.alter(id, o),
    ask() {
      // Only the server says what is in reach, and that a press would be for it.
      const g = eats < 0 || !s.me() || crop.gone.has(eats) ? undefined : crop.food.find(g => g.n === eats);
      if (!g) return null;
      const press = forDevice({ keys: 'Press G', pad: 'Press Left', touch: 'Tap Take' });
      return `${press} to eat ${g.kind === NAMELESS ? 'the berry' : `the ${plantOf(g.kind).name}`}`;
    },
    meters() {
      const ate = s.me()?.ate;
      if (!ate) return [];
      const { label, c } = EFFECTS[ate.k];
      return [
        {
          label,
          n: Math.ceil((ate.t / ate.of) * 50) / 50,
          c: ate.k === RAINBOW && !still() ? hue(later.time * 2) : c,
          low: ate.t * TICK < WARN + 0.5,
        },
      ];
    },
    blocks: (...way) => met(crop.balls, crop.gone, ...way)?.f ?? null,
    soft: at =>
      crop.balls.some(
        g => Math.abs(g.x - at[0]) < 0.6 && Math.abs(g.y + 0.3 - at[1]) < 0.6 && Math.abs(g.z - at[2]) < 0.6,
      ),
    veils: (...way) => clouds.veils(tick, way),
  };
};
