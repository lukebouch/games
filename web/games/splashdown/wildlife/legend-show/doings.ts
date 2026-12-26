// What is heard of a legend and thrown up by it as it goes about whatever it is at, and the music it has.
import { TICK } from '../../../../shared/protocol.ts';
import { want } from '../../sound/moments.ts';
import { clamp01 } from '../bones.ts';
import * as H from '../howls.ts';
import { BLOWS, JET, WIND } from '../legends.ts';
import { BOLT, CALM, CHARGE, GO, HIDE, HURL, LOOK, SPOUT, STAMP, WARN } from '../way.ts';
import { BIGFOOT, BIRD, HARE, HERMIT, MOSSY, SPRAY, type Scene } from './scene.ts';

/**
 * Seconds between its calls while nobody bothers it, and how loud they are: they are heard from most of the way across
 * the island.
 */
const EVERY = 27;
const LOUD = 4.5;
/**
 * How near one that nobody has upset has music of its own, in metres, and how much further off it has to be before that
 * stops. One that is cross has it as far as it can get at anybody.
 */
const CLOSE = 26;
const BEYOND = 10;
type Doing = Readonly<Record<number, (c: Scene) => void>>;

/** As it begins on something else. */
const BEGINS: Doing = {
  [WARN]: c => c.say(H.CALLS[c.kind], 3.2),
  [SPOUT]: c => c.say(H.gulp, 2),
  [HURL]: c => c.say(H.heave, 1.6),
  [CHARGE]: c => c.say(H.tread, 2),
  [HIDE]: c => c.say(H.oof, 1.4),
  [BOLT](c) {
    if (c.kind !== HARE) return;
    c.say(H.CALLS[HARE], 1);
    c.burst(c.at.x, c.at.y + 0.2, c.at.z, SPRAY[HARE][1], 6, 0.8);
  },
};
export const begins = (c: Scene) => BEGINS[c.act[0]]?.(c);

/** For as long as it is at each thing. */
const GOES_ON: Doing = {
  [STAMP](c) {
    if (!c.passes(WIND.stamp)) return;
    const { x, z } = c.at;
    c.say(H.slam, 2.8);
    for (const q of SPRAY[c.kind]) c.burst(x, c.top(x, z) + 0.3, z, q, 26, 3.4);
    if (c.kind === MOSSY) c.s.splash(x, c.top(x, z), z, 1);
  },
  [SPOUT](c) {
    const w = c.into;
    if (c.passes(WIND.spout)) c.say(H.jet, 2.4);
    if (w <= WIND.spout + 0.2 || w >= WIND.spout + BLOWS || !c.every(0.07)) return;
    // Where the front of it has got to.
    const l = Math.min(c.act[5] / 10, (w - WIND.spout) * JET);
    const x = c.at.x + c.at.dx * l;
    const z = c.at.z + c.at.dz * l;
    const y = c.top(x, z);
    c.burst(x, y + 0.6, z, '#dff3fb', 7, 1.8);
    if (c.depth(x, z) > 0.2) c.s.splash(x, y, z, 0.8);
  },
  [CHARGE](c) {
    if (!c.every(0.05)) return;
    c.burst(c.at.x, c.at.y + 0.2, c.at.z, SPRAY[c.kind][0], 8, 2);
    if (c.every(0.2)) c.say(H.tread, 1.6);
  },
  [WARN](c) {
    if (c.kind === HERMIT && c.every(0.3)) c.burst(c.at.x, c.at.y + 0.2, c.at.z, SPRAY[HERMIT][0], 6, 2.4);
  },
};
/** Into the ground. */
function digs(c: Scene) {
  if (c.act[0] === HIDE && c.every(0.1) && c.into < 2.6)
    c.burst(c.at.x, c.at.y + 0.2, c.at.z, SPRAY[c.kind][1], 8, c.kind === HARE ? 0.8 : 2.8);
}
/** Whatever only one of them does, whatever it is at. */
const ALWAYS: Doing = {
  [HARE](c) {
    const { d } = c;
    if (c.every(0.13)) c.burst(d.x, d.y + 0.5, d.z, '#ffe388', c.at.v > 3 ? 3 : 1, 0.7);
    digs(c);
  },
  [HERMIT]: digs,
  /** It loses feathers as it goes. */
  [BIRD](c) {
    const { d } = c;
    if (c.told.hurt < 100 || !c.every(0.09) || c.into >= 9) return;
    c.burst(d.x, d.y, d.z, '#454fa6', 5, 2.6);
    c.burst(d.x, d.y, d.z, '#ffd23f', 2, 2);
  },
  /** Leaves come down off whatever tree it brushes by, and can be seen doing it over the tops of the rest. */
  [BIGFOOT](c) {
    const { at, now } = c;
    if (at.v <= 0.5 || !c.every(1.1)) return;
    const a = now * 2.4;
    const green = now % 3 < 1 ? '#7d9a4a' : '#5f8f46';
    c.burst(at.x + Math.sin(a) * 2.6, at.y + 8 + ((now * 3) % 4), at.z + Math.cos(a) * 2.6, green, 16, 2.4);
  },
  [MOSSY](c) {
    const { at, now, s } = c;
    if (c.act[0] === HIDE && c.every(0.12)) {
      const y = c.top(at.x, at.z) + 0.1;
      c.burst(at.x + Math.sin(now * 9) * 1.4, y, at.z + Math.cos(now * 7) * 1.4, '#e8f7ff', 4, 0.7);
    }
    if (at.v > 2.5 && c.every(0.4)) s.splash(at.x + at.dx * 2, c.top(at.x, at.z), at.z + at.dz * 2, 0.5);
  },
};
export function goesOn(c: Scene) {
  GOES_ON[c.act[0]]?.(c);
  ALWAYS[c.kind]?.(c);
}

/** Whether nobody has upset it, so that it calls. */
function calm({ told, act, kind }: Scene): boolean {
  if (told.cross || told.hurt >= 100) return false;
  return kind === BIRD || act[0] === CALM || act[0] === LOOK || act[0] === GO;
}
/**
 * It calls, now and then, and whoever hears it knows which way it is. `called` is which of those times the last was, or
 * -1, and it gives which this is.
 */
export function calls(c: Scene, called: number): number {
  const turn = Math.floor((c.tick * TICK) / EVERY);
  if (turn !== called && called >= 0 && calm(c)) c.say(H.CALLS[c.kind], c.kind === HARE ? 1.5 : LOUD);
  return turn;
}
/**
 * Its music, for whoever is near it, by the camera as all the music goes. None for the one that only ever runs away,
 * nor once it has had enough. `already` says whether it had it at the last frame, and it gives whether it has now.
 */
export function music({ k, told, at, field, s }: Scene, already: boolean): boolean {
  const eye = field.cam.position;
  const d = Math.hypot(at.x - eye.x, at.y - eye.y, at.z - eye.z);
  const far = told.cross ? k.reach : CLOSE;
  if (k.shy || told.hurt >= 100 || s.view()?.phase !== 'play' || d >= far + (already ? BEYOND : 0)) return false;
  const near = clamp01(1 - d / far);
  want('beast', told.cross ? 0.55 + 0.45 * near : 0.4 * near);
  return true;
}
