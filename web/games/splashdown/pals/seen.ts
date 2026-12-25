// One small animal as a browser keeps it: what the server last said of it, where that has got to here, and what it is
// saying and looking at just now.
import { newLook, type Look } from './body.ts';
import { newDrawn, type Drawn } from './drawn.ts';
import { KINDS } from './kinds.ts';
import type { About } from './moves.ts';
import { GOING, newLead, newPal, put, type Lead, type Pal, type Spot } from './pal.ts';
import { seatIn } from './scenes.ts';
import { EACH, type Act, type Told } from './told.ts';

export type Pals = NonNullable<Told['pals']>;
export type One = {
  n: number;
  look: number;
  kind: number;
  pal: Pal;
  /** How it holds itself, and what there is to know besides as it is drawn. */
  drawn: Drawn;
  style: Look;
  lead: Lead;
  /** As the server has it (told.ts): whom it is with, what it is about, what it shows and since when, and soaked when. */
  by: number;
  act: Act;
  sign: number;
  signed: number;
  wet: number;
  about: About;
  /** What it looks at, for `about` to say or not, so that nothing is made anew each frame. */
  spot: Spot;
  /** The light on it, and whether that has ever been worked out. */
  light: Float32Array;
  isLit: boolean;
  /** Where its scene stands, how that is lit, and whether somebody has been: at once, and eased. */
  x: number;
  y: number;
  z: number;
  yaw: number;
  shine: Float32Array;
  met: number;
  done: number;
  /** Where it waits in that. */
  home: Spot & { yaw: number };
  /** Seconds until it next has something to say, and for which it goes on saying it. */
  chat: number;
  talks: number;
  /** What it was doing when last seen, and seconds that drops still fly off it. */
  was: number;
  drops: number;
  /** Its person is playing something. */
  sings: boolean;
};
/** Light that nobody has looked up yet: a dull day. */
export const UNLIT = 0.6;
const dull = () => new Float32Array([UNLIT, UNLIT, UNLIT, 1]);

/** Number `n` of those the server tells of. `floor` is how high that is anywhere (moves.ts About). */
export function newOne(told: Pals, n: number, floor: About['floor']): One {
  const [look, tenthX, tenthY, tenthZ, turned] = told.who.slice(n * EACH, (n + 1) * EACH);
  const kind = look & 7;
  const x = tenthX / 10;
  const y = tenthY / 10;
  const z = tenthZ / 10;
  const yaw = turned / 100;
  const home = seatIn(kind, x, y, z, yaw);
  const pal = newPal(KINDS[kind], n);
  const spot = { x: 0, y: 0, z: 0 };
  put(pal, home.x, home.y, home.z, home.yaw);
  return {
    n,
    look,
    kind,
    pal,
    drawn: newDrawn(),
    lead: newLead(),
    by: told.with[n],
    act: told.acts[n],
    sign: told.signs[n * 2],
    signed: told.signs[n * 2 + 1],
    wet: told.wets[n],
    about: { t: 0, look: spot, joy: 0, far: false, floor },
    spot,
    light: dull(),
    isLit: false,
    x,
    y,
    z,
    yaw,
    shine: dull(),
    met: told.met[n],
    done: told.met[n],
    home,
    chat: 2 + n * 1.3,
    talks: 0,
    style: newLook(),
    was: GOING,
    drops: 0,
    sings: false,
  };
}
