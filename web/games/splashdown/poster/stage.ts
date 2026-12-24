// The world in the poster look, layer by layer.
import { DirectionalLight, type Object3D } from 'three';
import type { Drawn, Set } from '../../paintball/style.ts';
import { built } from './built.ts';
import { far } from './far.ts';
import { finish } from './finish.ts';
import { growth } from './growth.ts';
import { lamps } from './lamps.ts';
import { land } from './land.ts';
import type { Ctx, Make } from './layer.ts';
import { asLinear, inkUp, press } from './press.ts';
import { shade } from './shade.ts';
import { gathered } from './sheets.ts';
import { sky } from './sky.ts';
import { gloom } from '../tempest/gloom.ts';
import { dayOf, now, sheetsOf } from './today.ts';
import { water } from './water.ts';

/** In the order they are built, each with its share of the time that takes. */
const LAYERS: readonly (readonly [Make, number])[] = [[sky, 0.02], [land, 0.3], [built, 0.38], [far, 0.02], [growth, 0.2], [water, 0.06], [lamps, 0.02]];

export function stage(set: Set): Drawn {
  const sun = set.scene.children.find((o: Object3D): o is DirectionalLight => o instanceof DirectionalLight)!;
  const c: Ctx = { ...set, sun, reshade() { sun.shadow.needsUpdate = true; set.gl.shadowMap.needsUpdate = true; } }, shadows = shade(c);
  const day = dayOf(set.w), { from, to } = sheetsOf(day), last = finish(c);
  const ink = () => {
    // Twisters bring a storm's inks with them, in steps too small to see.
    const g = Math.round(Math.min(1, now.gloom * 0.78 + gloom.value * 0.22) * 40) / 40;
    inkUp(gathered(from, `${day}a`, g), to && now.turned > 0 ? g > 0 ? gathered(to, `${day}b`, g) : to : undefined, now.turned, now.flash, `${day}/${g}`);
  };
  ink();
  const layers = LAYERS.map(([make]) => make(c));
  return {
    *build() {
      let done = 0;
      for (const [i, l] of layers.entries()) { const share = LAYERS[i][1]; if (l.build) for (const u of l.build()) yield done + u * share; done += share; yield done; }
    },
    skies(s, wash, fog) { ink(); asLinear(press.inkHaze.value, fog.color); press.inkVeil.value.set(s.near, s.far, Math.min(1, Math.max(0, (560 - s.far) / 260)), 0); for (const l of layers) l.skies?.(s, wash, fog); },
    guests(w, shots) { for (const l of layers) l.guests?.(w, shots); },
    moveWater(y, flow) { for (const l of layers) l.moveWater?.(y, flow); },
    frame(f) { press.inkEye.value.copy(set.cam.position); press.inkMist.value.w = set.drift.value; for (const l of layers) l.frame?.(f); shadows.frame(f); },
    show: last.show,
    dispose() { for (const l of layers) l.dispose(); shadows.dispose(); last.dispose(); },
  };
}
