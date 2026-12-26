// Sounds on the field, which walls dull and leaves don't: see kit/three/sound.ts.
import type { Spot } from '../kit/proximity.ts';
import { acoustics as heard, nearPass, spatialAudio, type Clear, type Motion } from '../kit/three/sound.ts';
import { throughLeaves } from './lamps.ts';
import { sunk, type World } from './world.ts';

export { nearPass, type Motion };
const clearIn =
  (w: World): Clear =>
  (ear, at) =>
    throughLeaves(w, ear.x, ear.y, ear.z, at.x, at.y, at.z);
export const acoustics = (w: World, ear: Spot, at: Spot, loud: number) => heard(clearIn(w), ear, at, loud);
/** The highest that is heard, in Hz, under water and out of it. */
const MUFFLED = 620;
const CLEAR = 20000;
export function arenaAudio(cam: Parameters<typeof spatialAudio>[0]) {
  const audio = spatialAudio(cam);
  // On a field with deep water, all of it goes through this, which shuts out what is high once the camera is under.
  let sea: World | null = null;
  let bus: { ctx: AudioContext; fx: GainNode; input: GainNode; murk: BiquadFilterNode } | null = null;
  let under = false;
  function through(ctx: AudioContext, fx: GainNode): GainNode {
    if (!sea) return fx;
    if (bus?.fx !== fx) {
      const input = ctx.createGain();
      const murk = ctx.createBiquadFilter();
      murk.type = 'lowpass';
      murk.Q.value = 0.4;
      murk.frequency.value = under ? MUFFLED : CLEAR;
      input.connect(murk).connect(fx);
      bus = { ctx, fx, input, murk };
    }
    return bus.input;
  }
  return {
    ...audio,
    follow() {
      audio.follow();
      const now = !!sea && sunk(sea, cam.x, cam.y, cam.z) > 0;
      if (now === under) return;
      under = now;
      if (bus) {
        bus.murk.frequency.setTargetAtTime(under ? MUFFLED : CLEAR, bus.ctx.currentTime, 0.05);
        bus.input.gain.setTargetAtTime(under ? 1.25 : 1, bus.ctx.currentTime, 0.05);
      }
    },
    local(side: number, loud = 1) {
      const route = audio.local(side, loud);
      return (ctx: AudioContext, fx: GainNode) => route(ctx, through(ctx, fx));
    },
    source(w: World, at: Spot, loud: number, motion?: Motion) {
      sea = w.deeps ? w : null;
      const route = audio.source(clearIn(w), at, loud, motion);
      return route && ((ctx: AudioContext, fx: GainNode) => route(ctx, through(ctx, fx)));
    },
  };
}
