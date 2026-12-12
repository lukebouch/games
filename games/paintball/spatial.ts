type Camera = { x: number; y: number; z: number; yaw: number; pitch: number };

/** The same yaw and pitch as the view, without its brief recoil shake. */
export function orient(listener: AudioListener, cam: Camera) {
  const sy = Math.sin(cam.yaw), cy = Math.cos(cam.yaw), sp = Math.sin(cam.pitch), cp = Math.cos(cam.pitch);
  if (!listener.positionX) {
    listener.setPosition(cam.x, cam.y, cam.z);
    listener.setOrientation(-sy * cp, sp, -cy * cp, sy * sp, cp, cy * sp);
    return;
  }
  listener.positionX.value = cam.x; listener.positionY.value = cam.y; listener.positionZ.value = cam.z;
  listener.forwardX.value = -sy * cp; listener.forwardY.value = sp; listener.forwardZ.value = -cy * cp;
  listener.upX.value = sy * sp; listener.upY.value = cp; listener.upZ.value = cy * sp;
}

// Two quiet, differently timed returns widen the tail while the first arrival locates the source.
const reflections = new WeakMap<GainNode, BiquadFilterNode>();
function fieldReturn(ctx: AudioContext, fx: GainNode) {
  let input = reflections.get(fx);
  if (input) return input;
  input = ctx.createBiquadFilter();
  input.channelCount = 1; input.channelCountMode = 'explicit';
  input.frequency.value = 1800; input.Q.value = 0.7;
  for (const [seconds, level, pan] of [[0.034, 0.15, -0.8], [0.061, 0.10, 0.8]]) {
    const delay = ctx.createDelay(0.1), gain = ctx.createGain(), side = ctx.createStereoPanner();
    delay.delayTime.value = seconds; gain.gain.value = level; side.pan.value = pan;
    input.connect(delay).connect(gain).connect(side).connect(fx);
  }
  reflections.set(fx, input);
  return input;
}

export function arenaAudio(cam: Camera) {
  let listener: AudioListener | undefined;
  return {
    follow() { if (listener) orient(listener, cam); },
    source(x: number, y: number, z: number, distance: number) {
      return (ctx: AudioContext, fx: GainNode) => {
        if (listener !== ctx.listener) { listener = ctx.listener; orient(listener, cam); }
        const air = ctx.createBiquadFilter(), pan = ctx.createPanner();
        air.frequency.value = 15000 / (1 + distance * 0.12); air.Q.value = 0.7;
        pan.panningModel = 'HRTF';
        pan.rolloffFactor = 0; // The arena applies its hearing radius before scheduling voices.
        pan.setPosition(x, y, z);
        air.connect(pan).connect(fx);
        pan.connect(fieldReturn(ctx, fx));
        return { input: air, release() { air.disconnect(); pan.disconnect(); } };
      };
    },
  };
}
