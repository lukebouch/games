// Dev only: draws a paintball map with the game's own Field, for comparing renderers.
import { bake } from '../../engine/bake.ts';
import { byDay } from '../../engine/lamps.ts';
import { HAND_BOXES } from '../../games/paintball/guns.ts';
import { daylightUrl } from '../../games/paintball/maps/daylight.ts';
import { TEAM_COLORS } from '../../games/paintball/rules.ts';
import { worldOf } from '../../games/paintball/maps/index.ts';
import { Field } from '../../engine/scene.ts';

const canvas = document.body.appendChild(document.createElement('canvas'));
canvas.style.cssText = 'display:block;width:100vw;height:100vh';
const field = new Field(canvas, { name: 'paintball', hands: HAND_BOXES, sides: TEAM_COLORS, daylight: daylightUrl });
let loaded = '';

async function look(
  id: number,
  night: boolean,
  lighting: string,
  eye: { x: number; y: number; z: number; yaw: number; pitch: number },
  frames = 40,
) {
  const key = `${id}:${night}`;
  if (loaded !== key) {
    const w0 = worldOf(id);
    const w = night ? w0 : byDay(w0);
    const it = bake(w, true);
    let r = it.next();
    while (!r.done) r = it.next();
    await field.loadWorld(w, r.value, night, false);
    loaded = key;
  }
  field.lighting = lighting as never;
  field.cam.position.set(eye.x, eye.y, eye.z);
  field.cam.rotation.set(eye.pitch, eye.yaw, 0);
  for (let i = 0; i < frames; i++) {
    field.updateFrustum(innerWidth, innerHeight);
    field.render(1 / 60, false, innerWidth, innerHeight);
    await new Promise(requestAnimationFrame);
    if (i === 2 && lighting !== 'Low') await field.prepareDaylight();
  }
  await new Promise(r => setTimeout(r, 200));
  return field.stats();
}
function spots(id: number) {
  const w = worldOf(id);
  const out = w.bases.map(b => {
    const x = (b.x0 + b.x1) / 2;
    const z = (b.z0 + b.z1) / 2;
    return { x, y: b.y0 + 1.7, z, yaw: Math.atan2(x, z), pitch: -0.08 };
  });
  out.push({ x: w.w * 0.3, y: 30, z: w.d * 0.3, yaw: Math.atan2(w.w * 0.3, w.d * 0.3), pitch: -0.55 });
  return out;
}
Object.assign(globalThis, { look, spots, ready: true });
