// What the twister has picked up, as the browser draws it: round in it and up, and at the end down in an arc to where
// it will lie.
import { TICK } from '../../../shared/protocol.ts';
import type { Given } from '../screen/given.ts';
import { KINDS } from '../gear.ts';
import { find } from '../models.ts';
import { ALOFT } from './windblown.ts';
import { CORE, WIDENS, leanAt, type Foot } from './wind.ts';

/** How far off any of it is drawn, in metres. */
const SEEN = 130;
/** Ticks it takes to get into the wind, to get as high as it goes, and at the most to come down again. */
const INTO = 80;
const UP = 260;
const DOWN = 150;

/** All that is `told` (twister.ts Told), at a tick, which may be a fraction, with the foot as given. */
export function drawWindblown(field: Given['field'], told: readonly number[], tick: number, foot: Foot, now: number) {
  const { rig } = field.things;
  const eye = field.cam.position;
  for (let i = 0; i < told.length; i += ALOFT) {
    const n = told[i];
    const from = told[i + 2];
    const to = told[i + 6];
    const been = tick - from;
    const left = to - tick;
    if (been < 0 || left < 0) continue;
    const u = Math.min(1, been / INTO);
    const v = Math.max(0, 1 - left / Math.min(DOWN, (to - from) * 0.4));
    // How far it has gone from the ground into the wind, and from there back to the ground.
    const into = u * u * (3 - 2 * u);
    const out = v * v * (3 - 2 * v);
    // Where it is in the wind.
    const h = 1 + Math.min(1, been / UP) * (9 + ((n * 7) % 17));
    const lean = leanAt(h);
    const r = (CORE + WIDENS * h) * foot.wide + 0.5 + (n % 4);
    const a = n * 2.4 + been * TICK * (15 / r);
    const windX = foot.x + foot.lx * lean + Math.cos(a) * r;
    const windY = foot.y + h;
    const windZ = foot.z + foot.lz * lean + Math.sin(a) * r;
    const upX = (told[i + 3] / 10) * (1 - into) + windX * into;
    const upY = (told[i + 4] / 10) * (1 - into) + windY * into;
    const upZ = (told[i + 5] / 10) * (1 - into) + windZ * into;
    const x = upX * (1 - out) + (told[i + 7] / 10) * out;
    const y = upY * (1 - out) + (told[i + 8] / 10) * out + Math.sin(out * Math.PI) * 5 + 0.1;
    const z = upZ * (1 - out) + (told[i + 9] / 10) * out;
    if (Math.hypot(x - eye.x, z - eye.z) >= SEEN || !field.inView(x, y, z, 1.2)) continue;
    rig
      .reset()
      .move(x, y, z)
      .ry(a * 1.3)
      .rx(left > 20 ? now * 3 + n : 0);
    find(rig, KINDS[told[i + 1]], now);
  }
}
