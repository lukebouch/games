// The sun and sky of a constant day, worked out for every vertex beforehand, so that the vertex shader need not.
import type { Baked } from './bake/model.ts';

type Rgb = readonly [number, number, number];
/** Colours are linear, and already multiplied by how strong the light is. */
export type DayBake = {
  /** The way to the sun. */
  sun: Rgb;
  sunCol: Rgb;
  /** The light from the sky, and up from the ground. */
  hemiSky: Rgb;
  hemiGround: Rgb;
  bounce: boolean;
  /** When false, indirect + direct are folded into a single attribute and normals are omitted. */
  shadows: boolean;
};

/** The brightest light that fits, as it is packed into normalized Uint16 attributes. */
export const DAY_HDR = 4;
const FULL = 65535;
const packed = (v: number) => {
  if (v <= 0) return 0;
  return v >= DAY_HDR ? FULL : (v * (FULL / DAY_HDR) + 0.5) | 0;
};

/** The way up as the sky's light has it, which comes a little from the north. */
const SKY_Y = 0.87621591;
const SKY_Z = -0.48191875;
const BOUNCE = 0.85;
/** From a byte to light. Lamps and bounced light are kept halved. */
const BYTE = 1 / 255;
const HALVED = 2 * BYTE;
const BOUNCED = (2 * BOUNCE) / 255;

/** How much of the sky's light gets to where `day` of the daylight does, on a map with light bounced off what is near. */
function skylight(day: number) {
  let t = (day - 0.15) * (1 / 0.6);
  if (day <= 0.15) t = 0;
  else if (day >= 0.75) t = 1;
  return Math.min(1, day * 1.3) * (0.75 + 0.25 * t * t * (3 - 2 * t));
}

export type Numbers = Float32Array | Int8Array | Uint16Array | Uint8Array;
/** The same bytes, four at a time: the quickest way to copy or compare all of a vertex's. */
export function wordsOf(a: Numbers) {
  const whole = a.byteOffset % 4 ? a.slice() : a;
  return new Uint32Array(whole.buffer, whole.byteOffset, whole.byteLength / 4);
}

/** Some of a mesh's vertices: so many `run`s of them one after another, by the first of each. */
export type Chosen = { firsts: Int32Array; run: number };

/**
 * The light on the chosen vertices of a mesh, or on all of them: `ind` from the sky, lamps and what is near, and `dir`
 * straight from the sun if there are shadows to take that away. Without shadows they come in one.
 *
 * It runs over every vertex of a map while that loads, so red, green and blue are written out rather than looped over.
 */
export function dayLight(b: Baked, chosen: Chosen | null, day: DayBake) {
  const run = chosen ? chosen.run : b.pos.length / 3;
  const n = chosen ? chosen.firsts.length * run : run;
  const ind = new Uint16Array(n * 4);
  const dir = day.shadows ? new Uint16Array(n * 4) : null;
  const bounce = day.bounce ? b.bounce : undefined;
  const { nor, col, light } = b;
  const same = new Same(b, bounce);
  const [sunX, sunY, sunZ] = day.sun;
  const [sunR, sunG, sunB] = day.sunCol;
  const [groundR, groundG, groundB] = day.hemiGround;
  const skyR = day.hemiSky[0] - groundR;
  const skyG = day.hemiSky[1] - groundG;
  const skyB = day.hemiSky[2] - groundB;
  let sunny = false;
  let indR = 0;
  let indG = 0;
  let indB = 0;
  let dirR = 0;
  let dirG = 0;
  let dirB = 0;
  for (let i = 0, v = -1; i < n; i++) {
    v = chosen && i % run === 0 ? chosen.firsts[i / run] : v + 1;
    const s = v * 4;
    const d = i * 4;
    // Mostly a quad's corners are all lit the same, so only work it out again where something differs.
    if (!same.asLast(v)) {
      const y = nor[s + 1] * (1 / 127);
      const z = nor[s + 2] * (1 / 127);
      const facing = nor[s] * (1 / 127) * sunX + y * sunY + z * sunZ;
      const up = 0.5 * (y * SKY_Y + z * SKY_Z) + 0.5;
      const lit = light[s + 3] * BYTE;
      const sky = day.bounce ? skylight(lit) : lit;
      sunny = facing > 0;
      const sun = sunny ? facing * (1 / Math.PI) * (0.8 + 0.2 * Math.min(1, lit * 1.15)) : 0;
      const red = col[s] * (1 / FULL);
      const green = col[s + 1] * (1 / FULL);
      const blue = col[s + 2] * (1 / FULL);
      const nearR = bounce ? bounce[s] * BOUNCED : 0;
      const nearG = bounce ? bounce[s + 1] * BOUNCED : 0;
      const nearB = bounce ? bounce[s + 2] * BOUNCED : 0;
      const softR = red * ((groundR + skyR * up) * (1 / Math.PI) * sky + light[s] * HALVED + nearR);
      const softG = green * ((groundG + skyG * up) * (1 / Math.PI) * sky + light[s + 1] * HALVED + nearG);
      const softB = blue * ((groundB + skyB * up) * (1 / Math.PI) * sky + light[s + 2] * HALVED + nearB);
      const hardR = red * sunR * sun;
      const hardG = green * sunG * sun;
      const hardB = blue * sunB * sun;
      indR = packed(dir ? softR : softR + hardR);
      indG = packed(dir ? softG : softG + hardG);
      indB = packed(dir ? softB : softB + hardB);
      if (dir) {
        dirR = packed(hardR);
        dirG = packed(hardG);
        dirB = packed(hardB);
      }
    }
    ind[d] = indR;
    ind[d + 1] = indG;
    ind[d + 2] = indB;
    ind[d + 3] = col[s + 3];
    if (!dir) continue;
    dir[d] = dirR;
    dir[d + 1] = dirG;
    dir[d + 2] = dirB;
    dir[d + 3] = sunny ? FULL : 0;
  }
  return { ind, dir };
}
/** Tells whether each vertex is lit just as the one asked about before it. */
class Same {
  private light: Uint32Array;
  private nor: Uint32Array;
  private col: Uint32Array;
  private bounce: Uint32Array | null;
  private last = -1;

  constructor(b: Baked, bounce: Uint8Array | undefined) {
    this.light = wordsOf(b.light);
    this.nor = wordsOf(b.nor);
    this.col = wordsOf(b.col);
    this.bounce = bounce ? wordsOf(bounce) : null;
  }
  asLast(v: number) {
    const { last, light, nor, col, bounce } = this;
    this.last = v;
    return (
      last >= 0 &&
      light[v] === light[last] &&
      nor[v] === nor[last] &&
      col[v * 2] === col[last * 2] &&
      col[v * 2 + 1] === col[last * 2 + 1] &&
      (!bounce || bounce[v] === bounce[last])
    );
  }
}
