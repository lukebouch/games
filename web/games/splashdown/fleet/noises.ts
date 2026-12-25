// What is heard of the fleet as it goes: motors, tyres, hulls on the ground, horns, landings and knocks.
import { clamp } from '../../../kit/math.ts';
import type { Sound } from '../../../engine/sounds.ts';
import type { Stage } from '../parts.ts';
import { SPEC, WHEELS, isBoat } from './craft.ts';
import { AGROUND, ALOFT, BOOST, HORN, SKID } from './drive.ts';
import type { Ship } from './ships.ts';
import { out } from './solid.ts';
import { PIECE, bump, horn, land, motor, scrape, skid, slap } from './sounds.ts';

/** How far off a motor is heard. */
const HEARD = 46;
/** Seconds between two toots of a horn that is held, and at the most until the first of one that is pressed again. */
const TOOTS = 0.85;
const AGAIN = 0.2;

/** Seconds until the next piece of each noise is due, how fast its motor turned in the last, and how fast it has fallen. */
export type Noise = { hum: number; rub: number; toot: number; knock: number; rev: number; fell: number };
export const newNoise = (): Noise => ({ hum: 0, rub: 0, toot: 0, knock: 0, rev: 0, fell: 0 });

/** `goes` is for what is heard for as long as it takes to go somewhere. */
type Play = (sound: Sound, loud: number, goes?: boolean) => void;

function motorRuns({ kind, manned, raw, gas, on, noise }: Ship, own: boolean, play: Play) {
  if (!manned || noise.hum > 0) return;
  const share = Math.abs(raw) / SPEC[kind].top;
  const races = on & ALOFT && !own ? 0.1 : 0;
  const rev = clamp(share + races + (on & BOOST ? 0.12 : 0) + Math.abs(gas) * 0.08, 0, 1.25);
  noise.hum = PIECE / 2;
  play(motor(kind, noise.rev, rev, Math.abs(gas)), 0.9, true);
  noise.rev = rev;
}
function rubs({ kind, raw, on, noise }: Ship, play: Play) {
  if (noise.rub > 0) return;
  if (on & SKID && kind in WHEELS) {
    noise.rub = PIECE / 2;
    play(skid(clamp(Math.abs(raw) / 10, 0.3, 1)), 0.7, true);
  } else if (on & AGROUND && isBoat(kind) && Math.abs(raw) > 0.4) {
    noise.rub = PIECE / 2;
    play(scrape, 0.6, true);
  }
}
function toots({ kind, on, noise }: Ship, play: Play) {
  if (!(on & HORN)) {
    noise.toot = Math.min(noise.toot, AGAIN);
  } else if (noise.toot <= 0) {
    noise.toot = TOOTS;
    play(horn(kind), 1, true);
  }
}
/** Coming down after a jump. */
function lands(stage: Stage, ship: Ship, play: Play) {
  const { kind, on, noise } = ship;
  if (on & ALOFT) {
    noise.fell = Math.min(noise.fell, ship.vy);
    return;
  }
  if (noise.fell >= -1.6) return;
  const hard = clamp(-noise.fell / 11, 0.15, 1);
  play(kind in WHEELS || on & AGROUND ? land(hard) : slap(hard), 0.9);
  if (!isBoat(kind) || on & AGROUND) return;
  for (const f of [-0.6, 0.6]) {
    const at = out(ship, 0, 0, f * SPEC[kind].long);
    stage.splash(at.x, at.y, at.z, clamp(hard * 0.9, 0.2, 0.8));
  }
}
/** Whatever takes a lot of its speed in one frame was something it ran into. */
function knocks({ speed, raw, noise }: Ship, dt: number, play: Play) {
  const lost = Math.abs(speed) - Math.abs(raw);
  if (lost <= 2.6 || dt >= 0.06 || noise.knock > 0 || Math.abs(speed) <= 3) return;
  noise.knock = 0.4;
  play(bump(clamp(lost / 11, 0.25, 1)), 0.9);
}

/** `own` is for the one you are in, which you hear in your own ears. `ship.speed` is still that of the last frame. */
export function noises(stage: Stage, ship: Ship, dt: number, own: boolean) {
  const { noise } = ship;
  const eye = stage.field.cam.position;
  noise.hum -= dt;
  noise.rub -= dt;
  noise.toot -= dt;
  noise.knock -= dt;
  if (Math.hypot(ship.x - eye.x, ship.y - eye.y, ship.z - eye.z) < HEARD) {
    const play: Play = (sound, loud, goes = false) => {
      if (own) stage.tell(sound, 0, loud * 0.55);
      else stage.sound(sound, ship.x, ship.y + 0.6, ship.z, loud, goes ? { follow: () => ship } : undefined);
    };
    motorRuns(ship, own, play);
    rubs(ship, play);
    toots(ship, play);
    lands(stage, ship, play);
    knocks(ship, dt, play);
  }
  if (!(ship.on & ALOFT)) noise.fell = 0;
}
