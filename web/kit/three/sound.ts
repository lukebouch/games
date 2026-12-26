// Sound placed in a 3D scene: heard from where the camera is and the way it faces, dulled by distance and by whatever a
// game says is in the way.
import type { Spot } from '../proximity.ts';

/** Whether sound gets from the ear to a point in a straight line. */
export type Clear = (ear: Spot, at: Spot) => boolean;
type Camera = { x: number; y: number; z: number; yaw: number; pitch: number };

/** The same yaw and pitch as the view, without its brief recoil shake. */
export function orient(listener: AudioListener, cam: Camera) {
  const sy = Math.sin(cam.yaw);
  const cy = Math.cos(cam.yaw);
  const sp = Math.sin(cam.pitch);
  const cp = Math.cos(cam.pitch);
  if (!listener.positionX) {
    listener.setPosition(cam.x, cam.y, cam.z);
    listener.setOrientation(-sy * cp, sp, -cy * cp, sy * sp, cp, cy * sp);
    return;
  }
  listener.positionX.value = cam.x;
  listener.positionY.value = cam.y;
  listener.positionZ.value = cam.z;
  listener.forwardX.value = -sy * cp;
  listener.forwardY.value = sp;
  listener.forwardZ.value = -cy * cp;
  listener.upX.value = sy * sp;
  listener.upY.value = cp;
  listener.upZ.value = cy * sp;
}

// One short stereo impulse for the whole scene. Leave the first arrival alone,
// then scatter softer, darker copies differently in each ear.
const reflections = new WeakMap<GainNode, BiquadFilterNode>();
function fieldReturn(ctx: AudioContext, fx: GainNode) {
  const cached = reflections.get(fx);
  if (cached) return cached;
  const input = ctx.createBiquadFilter();
  const reverb = ctx.createConvolver();
  const rate = ctx.sampleRate;
  input.frequency.value = 2600;
  input.Q.value = 0;
  const impulse = ctx.createBuffer(2, Math.ceil(0.32 * rate), rate);
  for (const side of [0, 1]) {
    const data = impulse.getChannelData(side);
    data[Math.round((side ? 0.026 : 0.018) * rate)] = 0.14;
    data[Math.round((side ? 0.041 : 0.054) * rate)] = 0.09;
    for (let i = Math.ceil(0.035 * rate); i < data.length; i++) {
      data[i] += ((Math.random() * 2 - 1) * Math.exp(-(i / rate - 0.035) * 17) * 1.6) / Math.sqrt(rate);
    }
  }
  reverb.normalize = false;
  reverb.buffer = impulse;
  input.connect(reverb).connect(fx);
  reflections.set(fx, input);
  return input;
}

const FAR = 46;
const levelAt = (d: number, loud: number) => loud * Math.max(0, 1 - d / FAR) ** 1.6;

/** Stop just short of the source so a sound on the near face of a wall is clear. */
export function acoustics(clear: Clear, ear: Spot, at: Spot, loud: number) {
  const x = at.x - ear.x;
  const y = at.y - ear.y;
  const z = at.z - ear.z;
  const d = Math.hypot(x, y, z);
  const blocked =
    d > 0.1 && !clear(ear, { x: at.x - (x * 0.06) / d, y: at.y - (y * 0.06) / d, z: at.z - (z * 0.06) / d });
  return { level: levelAt(d, loud) * (blocked ? 0.55 : 1), cutoff: 16000 / (1 + d * 0.105 + (blocked ? 10 : 0)) };
}

/** Only the segment that passes closest to the camera makes a sound. */
export function nearPass(ear: Spot, fromX: number, fromY: number, fromZ: number, to: Spot) {
  const x = to.x - fromX;
  const y = to.y - fromY;
  const z = to.z - fromZ;
  const dot = (ear.x - fromX) * x + (ear.y - fromY) * y + (ear.z - fromZ) * z;
  const length2 = x * x + y * y + z * z;
  if (dot <= 0 || dot > length2) return;
  const u = dot / length2;
  const at = { x: fromX + u * x, y: fromY + u * y, z: fromZ + u * z };
  const distance = Math.hypot(at.x - ear.x, at.y - ear.y, at.z - ear.z);
  if (distance < 0.3 || distance > 2.5) return;
  return { at, loud: 1 - distance / 2.5 };
}

export type Motion = { follow: () => Spot } | { velocity: Spot };

/** Sounds for a scene seen from `cam`. Call `follow` every frame. */
export function spatialAudio(cam: Camera) {
  let listener: AudioListener | undefined;
  const moving = new Set<() => void>();
  return {
    follow() {
      if (listener) orient(listener, cam);
      for (const update of moving) update();
    },
    /** Sounds in hand stay with the player, even when running or turning. */
    local(side: number, loud = 1) {
      return (ctx: AudioContext, fx: GainNode) => {
        const input = ctx.createGain();
        const pan = ctx.createStereoPanner();
        input.gain.value = loud;
        pan.pan.value = side;
        input.connect(pan).connect(fx);
        pan.connect(fieldReturn(ctx, fx));
        return {
          input,
          release() {
            input.disconnect();
            pan.disconnect();
          },
        };
      };
    },
    source(clear: Clear, at: Spot, loud: number, motion?: Motion) {
      // Put this way round, nothing is heard from something that is nowhere either, which the browser would throw at.
      if (!(levelAt(Math.hypot(at.x - cam.x, at.y - cam.y, at.z - cam.z), loud) >= 0.03)) return;
      return (ctx: AudioContext, fx: GainNode) => {
        if (listener !== ctx.listener) {
          listener = ctx.listener;
          orient(listener, cam);
        }
        const input = ctx.createGain();
        const air = ctx.createBiquadFilter();
        const pan = ctx.createPanner();
        const { level, cutoff } = acoustics(clear, cam, at, loud);
        input.gain.value = level;
        air.frequency.value = cutoff;
        air.Q.value = 0;
        // HRTF crossfades can outlast a flyby and leave it stuck in the first ear.
        pan.panningModel = motion && 'velocity' in motion ? 'equalpower' : 'HRTF';
        pan.rolloffFactor = 0;
        pan.setPosition(at.x, at.y, at.z);
        input.connect(air).connect(pan).connect(fx);
        pan.connect(fieldReturn(ctx, fx));

        let update: (() => void) | undefined;
        if (motion && 'follow' in motion) {
          let next = ctx.currentTime + 0.08;
          update = () => {
            const pos = motion.follow();
            pan.setPosition(pos.x, pos.y, pos.z);
            if (ctx.currentTime < next) return;
            const mix = acoustics(clear, cam, pos, loud);
            input.gain.setTargetAtTime(mix.level, ctx.currentTime, 0.025);
            air.frequency.setTargetAtTime(mix.cutoff, ctx.currentTime, 0.025);
            next = ctx.currentTime + 0.08;
          };
          moving.add(update);
        } else if (motion && pan.positionX) {
          // Cross the closest point at the peak of the whistle.
          const sweep = (p: AudioParam, start: number, speed: number) => {
            p.setValueAtTime(start - speed * 0.021, ctx.currentTime);
            p.linearRampToValueAtTime(start + speed * 0.039, ctx.currentTime + 0.06);
          };
          sweep(pan.positionX, at.x, motion.velocity.x);
          sweep(pan.positionY, at.y, motion.velocity.y);
          sweep(pan.positionZ, at.z, motion.velocity.z);
        }
        return {
          input,
          release() {
            if (update) moving.delete(update);
            input.disconnect();
            air.disconnect();
            pan.disconnect();
          },
        };
      };
    },
  };
}
