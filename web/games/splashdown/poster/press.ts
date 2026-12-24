// The printing press: the inks of the day as textures and uniforms, and the shader code that turns a painted colour, the sun and the distance into
// one of a few flat inks. Everything drawn in the poster look goes through this, so it all changes together as the weather turns.
import { ClampToEdgeWrapping, Color, Data3DTexture, DataTexture, type DepthTexture, Matrix4, NearestFilter, RedFormat, Vector3, Vector4 } from 'three';
import { FAMILIES, OWN, familyNumber, familyOf, parsed, type Pair } from './families.ts';
import type { Sheet } from './sheets.ts';

/** Room for the families and for colours of their own. */
export const MOST = 64;
/** How many lamps under ground light things at once. */
export const LAMPS = 6;
const CELLS = 64;
const linear = (n: number) => (n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4);

/** Which family each colour belongs to, for shaders to look up. The same all the year round. */
function families() {
  const data = new Uint8Array(CELLS ** 3), at = (v: number) => v / (CELLS - 1);
  for (let b = 0, i = 0; b < CELLS; b++) for (let g = 0; g < CELLS; g++) for (let r = 0; r < CELLS; r++, i++) data[i] = FAMILIES.indexOf(familyOf(at(r), at(g), at(b)));
  for (const c of Object.keys(OWN)) { const [r, g, b] = parsed(c).map(v => Math.round(v * (CELLS - 1))); data[(b * CELLS + g) * CELLS + r] = familyNumber(c); }
  const t = new Data3DTexture(data, CELLS, CELLS, CELLS);
  t.format = RedFormat; t.magFilter = t.minFilter = NearestFilter; t.unpackAlignment = 1; t.needsUpdate = true;
  return t;
}
const inks = new Uint8Array(MOST * 2 * 4), sheet = new DataTexture(inks, MOST, 2);
sheet.magFilter = sheet.minFilter = NearestFilter; sheet.wrapS = sheet.wrapT = ClampToEdgeWrapping;

/** Shared by every material of the look. Colours are as seen on the screen, not linear, as inks are mixed by eye. */
export const press = {
  inkFamilies: { value: null as Data3DTexture | null }, inkSheet: { value: sheet },
  inkHaze: { value: new Color() }, inkHot: { value: new Color() }, inkFoam: { value: new Color() }, inkGlint: { value: new Color() }, inkSun: { value: new Color() },
  /** The palest ink, which goes round people, and its shade. */
  inkPaper: { value: new Color() }, inkPaperShade: { value: new Color() },
  /** How thin the air is (1, or less for clearer), how crisp shadows are, how much of what looks up is white, and whether it is night. */
  inkAir: { value: new Vector4(1, 1, 0, 0) },
  /** Mist: how high it lies over y 0, how thick, and the seconds it has drifted. */
  inkMist: { value: new Vector4() }, inkMistInk: { value: new Color() },
  /** Thick weather, as the days have always had it: from how far off things go into it, where they are gone, and how much of it there is. */
  inkVeil: { value: new Vector4(100, 1000, 0, 0) },
  inkEye: { value: new Vector3() },
  /** The sky's bands, the lit and the shaded side of clouds, and the sea's four sheets. */
  inkSky: { value: Array.from({ length: 7 }, () => new Color()) }, inkCloud: { value: [new Color(), new Color()] }, inkSea: { value: Array.from({ length: 4 }, () => new Color()) },
  /** How many clouds, how strong rays are, how big the sun is, and how much lightning lights everything, 0 to 1. */
  inkHeaven: { value: new Vector4() },
  /** Lamps under ground near the eye: each one's place and how far it reaches, what ink it lights things in, and how many of them there are (lamps.ts). */
  inkLamps: { value: Array.from({ length: LAMPS }, () => new Vector4()) }, inkLampInks: { value: Array.from({ length: LAMPS }, () => new Color()) }, inkLampsOn: { value: 0 },
  /** Shadows near the eye, of what stands still and of what moves, and where each lies (shade.ts); whether there are any of each, and one over how wide the field's own map is. */
  inkNear: { value: null as DepthTexture | null }, inkLive: { value: null as DepthTexture | null }, inkNearAt: { value: new Matrix4() }, inkLiveAt: { value: new Matrix4() }, inkCast: { value: new Vector4() },
};
export type Press = typeof press;

const own = Object.entries(OWN);
const p: number[] = [0, 0, 0], q: number[] = [0, 0, 0];
const mixed = (a: string, b: string, u: number) => { const x = parsed(a), y = parsed(b); for (let i = 0; i < 3; i++) p[i] = x[i] + (y[i] - x[i]) * u; return p; };
const tint = (c: Color, a: string, b: string, u: number) => { const [r, g, l] = mixed(a, b, u); c.r = r; c.g = g; c.b = l; };
let last = '';
/** Inks up for a day: `a`, or as far as `u` of the way to `b`. Cheap to call each frame, as it only does anything when it changes. `flash` is how much lightning lights everything. */
export function inkUp(a: Sheet, b: Sheet = a, u = 0, flash = 0, id = '') {
  press.inkFamilies.value ??= families();
  press.inkHeaven.value.w = flash;
  u = Math.round(u * 96) / 96;
  const key = `${id}/${u}`;
  if (id && key === last) return;
  last = key;
  const put = (n: number, x: Pair, y: Pair, dye?: number[]) => { for (const row of [0, 1]) { const c = mixed(x[row], y[row], u), o = (row * MOST + n) * 4; for (let i = 0; i < 3; i++) inks[o + i] = Math.min(255, c[i] * (dye ? dye[row * 3 + i] : 1) * 255); inks[o + 3] = 255; } };
  FAMILIES.forEach((f, n) => put(n, a[f], b[f]));
  // What keeps its own inks still takes on the light of the day, as far as pale sand and cream have.
  const day: number[] = []; for (const row of [0, 1]) { const c = [...mixed(a.cream[row], b.cream[row], u)], m = Math.max(...c); for (const v of c) day.push(row ? 0.35 + 0.65 * v / 0.8 : 0.3 + 0.7 * v / m); }
  own.forEach(([, pair], i) => put(FAMILIES.length + i, pair, pair, day.map(v => Math.min(1.08, v))));
  sheet.needsUpdate = true;
  const P = press, n = (k: 'thin' | 'cast' | 'snow' | 'clouds' | 'rays' | 'sunSize', rest: number) => { const x = a[k] ?? rest; return x + ((b[k] ?? rest) - x) * u; };
  tint(P.inkHaze.value, a.haze, b.haze, u); tint(P.inkHot.value, a.hot, b.hot, u); tint(P.inkFoam.value, a.foam, b.foam, u); tint(P.inkGlint.value, a.glint, b.glint, u); tint(P.inkSun.value, a.sun, b.sun, u);
  tint(P.inkPaper.value, a.cream[0], b.cream[0], u); tint(P.inkPaperShade.value, a.cream[1], b.cream[1], u); tint(P.inkMistInk.value, a.mistInk ?? a.haze, b.mistInk ?? b.haze, u);
  P.inkSky.value.forEach((c, i) => tint(c, a.sky[i], b.sky[i], u)); P.inkSea.value.forEach((c, i) => tint(c, a.sea[i], b.sea[i], u)); P.inkCloud.value.forEach((c, i) => tint(c, a.cloud[i], b.cloud[i], u));
  P.inkAir.value.set(n('thin', 1), n('cast', 1), n('snow', 0), a.night ? 1 : 0);
  const m = a.mist ?? [b.mist?.[0] ?? 0, 0], o = b.mist ?? [m[0], 0]; P.inkMist.value.x = m[0] + (o[0] - m[0]) * u; P.inkMist.value.y = m[1] + (o[1] - m[1]) * u;
  P.inkHeaven.value.set(n('clouds', 0), n('rays', 0), n('sunSize', 0.055), flash);
}
/** An ink as three's own materials want it. */
export const asLinear = (from: Color, to: Color) => { q[0] = linear(from.r); q[1] = linear(from.g); q[2] = linear(from.b); to.r = q[0]; to.g = q[1]; to.b = q[2]; return to; };

export const NOISE = `
float h1(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h1(i), h1(i + vec2(1., 0.)), f.x), mix(h1(i + vec2(0., 1.)), h1(i + 1.), f.x), f.y); }`;
/** For either shader: `family` of a linear colour, and `inkA` and `inkB`, its lit and shaded ink. */
export const INK = `
uniform highp sampler3D inkFamilies;
uniform sampler2D inkSheet;
vec3 seenAs(vec3 c) { return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.)), vec3(1. / 2.4)) - .055, step(.0031308, c)); }
vec3 asLight(vec3 c) { return mix(c / 12.92, pow((max(c, vec3(0.)) + .055) / 1.055, vec3(2.4)), step(.04045, c)); }
int family(vec3 colour) { return int(texelFetch(inkFamilies, ivec3(clamp(seenAs(colour), 0., 1.) * ${CELLS - 1}. + .5), 0).r * 255. + .5); }
vec3 inkA(int f) { return texelFetch(inkSheet, ivec2(f, 0), 0).rgb; }
vec3 inkB(int f) { return texelFetch(inkSheet, ivec2(f, 1), 0).rgb; }`;
/** Ends the vertex shader of what lies past everything else, given `p`, where it would be. */
export const PAST_ALL = `
#ifdef USE_REVERSED_DEPTH_BUFFER
gl_Position = vec4(p.xy, 0., p.w);
#else
gl_Position = p.xyww;
#endif
`;
/** For the fragment shader, after INK and NOISE. All in colours as seen; end with `asLight` where three's own steps follow. */
export const PRINT = `
uniform vec3 inkHaze, inkHot, inkPaper, inkPaperShade, inkMistInk, inkEye;
uniform vec4 inkAir, inkMist, inkHeaven, inkVeil;
/** How much of the sun gets past whatever stands in its way (shade.ts). */
float inkShade = 1.;
/** How much of the sun gets there, sharpened to a printed edge. \`lit\` is the cosine to the sun times the shadow, 0 to 1. Under cloud only what looks up is light. */
float inkOn(float lit, vec3 n) { lit /= max(inkShade, 1e-3); float soft = clamp(fwidth(lit), .012, .06); return max(mix(smoothstep(-.12, -.06, n.y) * .82, smoothstep(.112 - soft, .112 + soft, lit) * inkShade, inkAir.y), inkHeaven.w * smoothstep(-.3, -.2, n.y)); }
/** Two flat tones, a third where the sun is square on, and a darker one underneath. */
vec3 inkTone(vec3 A, vec3 B, float on, float lit, vec3 n) {
  vec3 c = mix(B, A, on);
  c = mix(c, mix(A, inkHot, .36), smoothstep(.93, .94, lit) * .9 * inkAir.y);
  return mix(c, c * .87, (1. - on) * smoothstep(-.2, -.25, n.y));
}
uniform vec4 inkLamps[${LAMPS}]; uniform vec3 inkLampInks[${LAMPS}]; uniform int inkLampsOn;
/** Lamps under ground, where there is no other light: a flat pool round each, brighter in its middle, on all that faces it. */
vec3 inkLamplight(vec3 c, vec3 A, float on, vec3 n, vec3 at) {
  float most = 0.; vec3 by = A;
  for (int i = 0; i < ${LAMPS}; i++) {
    if (i >= inkLampsOn) break;
    vec3 to = inkLamps[i].xyz - at; float d = length(to) / inkLamps[i].w;
    if (d > 1.1 || dot(to, n) < -.15 * length(to)) continue;
    d += (vn(at.xz * 1.1 + at.y * .9) - .5) * .12; float a = clamp(fwidth(d), .002, .03), k = .16 * (1. - smoothstep(1. - a, 1. + a, d)) + .28 * (1. - smoothstep(.64 - a, .64 + a, d)) + .3 * (1. - smoothstep(.34 - a, .34 + a, d));
    if (k > most) { most = k; by = mix(A, inkLampInks[i], .4); }
  }
  return mix(c, by, most * (1. - on));
}
/** How far a thing as a whole has gone into the haze, in sheets, and how far land has, which goes on for miles. */
float inkSheets(float d) { return d < 45. ? 0. : d < 90. ? .07 : d < 150. ? .17 : d < 230. ? .28 : d < 340. ? .4 : .52; }
float inkMiles(float d) { return d < 900. ? .5 * smoothstep(30., 420., d) + .2 * smoothstep(420., 900., d) : .72 + .14 * smoothstep(900., 3200., d); }
/** The air between, and mist lying low, for something \`d\` metres off at \`at\`. \`t\` is from one of the two above. */
vec3 inkFar(vec3 c, float t, float on, float d, vec3 at) {
  // Thick weather comes in sheets too, each a little further off than the haze it stands for, so that it never hides more.
  float thick = inkVeil.z * floor(clamp((d - inkVeil.x) / (inkVeil.y - inkVeil.x), 0., 1.) * 7.) / 7.;
  c = mix(c, inkHaze, clamp(max(t * mix(1.12, .82, on) * inkAir.x, thick), 0., .97));
  if (inkMist.y > 0.) { float up = inkMist.x * (.75 + .5 * vn(at.xz * .035 + inkMist.w * .03 + 4.)), far = smoothstep(9., 70., d); for (int i = 0; i < 3; i++) c = mix(c, inkMistInk, inkMist.y * .42 * far * smoothstep(.25, -.25, at.y - up * (1. - float(i) * .3))); }
  return c;
}`;
/** All the uniforms, for a material to share. */
export const uniforms = () => ({ ...press });
