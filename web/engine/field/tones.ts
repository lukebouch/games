// The sun, the sky and the water of a world, as all the shaders read them.
import { type Sky, skyBy } from '../heavens.ts';
import { sea } from '../sea.ts';
import { seen } from '../shading/seen.ts';
import type { World } from '../world.ts';

/** `mist` is how misty it is, and `deep` whether it has a sea. */
export function tint(w: World, { night, mist, deep }: { night: boolean; mist: number; deep: boolean }) {
  const p = w.palette;
  seen.drift.value = seen.glow.value = seen.detail.value = 0;
  seen.breeze.value = seen.lamps.value = 1;
  seen.sunColour.value.set(p.sun);
  seen.sun.value.set(...w.sun);
  seen.deep.value.set(p.deep);
  seen.shallow.value.set(p.shallow);
  seen.sunk.value = w.heavens || deep ? 1 : 0;
  seen.shaft.value.setRGB(1, 0.76, 0.47);
  skyBy(w.sun[1], {
    warm: seen.warm.value,
    dusk: seen.dusk.value,
    ridge: seen.ridge.value,
    shade: seen.shade.value,
    cream: seen.cream.value,
    weather: seen.weather.value,
    bank: seen.bank.value,
  });
  sea.uniforms.seaHorizon.value.set(night ? '#192648' : p.fog);
  seen.mist.value = mist;
  seen.day.value = !night;
  seen.grainy.value = w.undergrowth ? 1 : 0;
  seen.moon.value = night || !!w.heavens?.moon;
}

/** Takes on a sky that changes. */
export function retint(s: Sky, moon: boolean) {
  for (const k of ['warm', 'dusk', 'weather', 'bank'] as const) seen[k].value.copy(s[k]);
  for (const k of ['ridge', 'shade', 'cream'] as const) seen[k].value.copy(s[k]);
  sea.uniforms.seaHorizon.value.copy(s.air);
  // Moonlight between the trees is faint, and there is none of either under thick cloud.
  const { x: cover, y: beam } = s.weather;
  seen.shaft.value
    .setRGB(1, 0.76, 0.47)
    .lerp(seen.sunColour.value, 0.5)
    .multiplyScalar((moon ? 0.1 : 1) * Math.min(1, beam) * Math.max(0, 1 - 4 * Math.max(0, cover)));
}
