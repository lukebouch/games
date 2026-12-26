// How laundry is drawn. Each piece is the same square of cloth, bent, cut out and dyed on the graphics card.
import { CanvasTexture, DoubleSide, type Material } from 'three';
import { painted, weather } from '../scene/paint.ts';
import { WIDEST, LAUNDRY, TALL } from './cloth.ts';

/** Pixels to a unit in the picture of seams and trim, and how much of it each kind has. */
const FINE = 196;
const CELL = [WIDEST * 2, TALL + 0.1] as const;
/** The kinds are laid out so many to a row. */
const WIDE = 5;
const HIGH = Math.ceil(LAUNDRY.length / WIDE);
/** Red is shade, green is trim, and there is cloth where it is blue, or none left where it has been cut out. */
const INKS = {
  trim: { color: '#0f0', over: 'lighter' },
  seam: { color: '#b00', over: 'lighter' },
  hole: { color: '#ff0', over: 'multiply' },
} as const;

/** What is sewn on, of every kind. */
function sewn() {
  const canvas = document.createElement('canvas');
  const g = canvas.getContext('2d')!;
  canvas.width = Math.round(CELL[0] * FINE) * WIDE;
  canvas.height = Math.round(CELL[1] * FINE) * HIGH;
  g.fillStyle = '#000';
  g.fillRect(0, 0, canvas.width, canvas.height);
  g.lineJoin = g.lineCap = 'round';
  LAUNDRY.forEach((garment, kind) => {
    g.setTransform(
      canvas.width / WIDE / CELL[0],
      0,
      0,
      canvas.height / HIGH / CELL[1],
      (canvas.width / WIDE) * ((kind % WIDE) + 0.5),
      (canvas.height / HIGH) * (Math.floor(kind / WIDE) + 0.05 / CELL[1]),
    );
    sew(g, garment);
  });
  const picture = new CanvasTexture(canvas);
  picture.anisotropy = 8;
  return picture;
}
function sew(g: CanvasRenderingContext2D, { sheets, marks }: (typeof LAUNDRY)[number]) {
  const trace = (points: readonly (readonly number[])[]) => {
    g.beginPath();
    points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  };
  g.globalCompositeOperation = 'lighter';
  for (const { left, right } of sheets) {
    trace([...left, ...[...right].reverse()]);
    g.closePath();
    g.fillStyle = g.strokeStyle = '#00f';
    g.lineWidth = 0.02;
    g.fill();
    g.stroke();
  }
  for (const how of ['trim', 'seam', 'hole'] as const) {
    const { color, over } = INKS[how];
    for (const mark of marks.filter(m => m.how === how)) {
      trace(mark.pts);
      g.globalCompositeOperation = over;
      g.fillStyle = g.strokeStyle = color;
      if (mark.wide) {
        g.lineWidth = mark.wide;
        g.stroke();
      } else {
        g.closePath();
        g.fill();
      }
    }
  }
}
const HEAD = `attribute vec4 wave, dye, way; attribute vec2 cut; attribute float peg; uniform vec3 toSun;
varying vec4 vDye; varying vec3 vPiece; varying float vPeg, vSunny, vFold;`;
/**
 * `wave` is how far into a flap, how hard, and which way it swings. `way` is its kind, whether it is loose, a number of
 * its own, and how far down its middle is. `cut` is how wide it is to a side, and where its pins are.
 */
const BEND = `
float s = -position.y * way.w * 2., x = position.x * cut.x, free = way.y, swing = length(wave.zw);
vec2 to = swing > 1e-4 ? wave.zw / swing : vec2(0., 1.);
float a = swing * (.62 + .38 * min(s, 1.3)), ph = s * 3.4 - wave.x + way.z, r1 = ph + x * 1.6, \
r2 = ph * 1.9 - x * 3.4 + 1.7, r3 = x * 8.5 + way.z * 3.;
vec3 down = vec3(to.x * sin(a), -cos(a), to.y * sin(a)), out3 = normalize(vec3(0., to.y * sin(a), cos(a)));
// Held at the top, it only flaps further down. Loose, all of it does, and it cups the air.
float much = wave.y * mix(smoothstep(-.15, 1.35, s), .7, free), pleat = .018 * (1. - .4 * s) * (1. - free), \
cup = free * .34 * sin(wave.x * .31 + way.z), mid = s - way.w;
float lift = (sin(r1) * .15 + sin(r2) * .055) * much + cos(r3) * pleat + cup * (x * x * 1.3 + mid * mid);
float dDown = (cos(r1) * .51 + cos(r2) * .355) * much + cup * 2. * mid, \
dAcross = (cos(r1) * .24 - cos(r2) * .187) * much - sin(r3) * 8.5 * pleat + cup * 2.6 * x;
// Lit as if its folds were deeper than they are, or a painting would lose them.
if (peg == 0.) objectNormal = normalize(out3 - 1.6 * (down * dDown + vec3(dAcross, 0., 0.)));
vSunny = dot(normalize(mat3(instanceMatrix) * objectNormal), toSun); vFold = clamp(dDown * .55 + dAcross * .9, -1., 1.);`;
const PLACE = `
vDye = dye; vPiece = vec3(x, s, way.x); vPeg = abs(peg);
if (peg != 0.) transformed = (transformed + vec3(peg * cut.y, 0., 0.)) * (1. - free);
else { transformed = vec3(x, 0., 0.) + down * s + out3 * lift + vec3(sin(r1 * .9 + x) * .045, \
cos(r1 + x * 2.2) * .05, 0.) * much * min(s, 1.4); transformed.y += free * way.w - (1. - free) * .018 * max(0., \
1. - x * x * 6.) * max(0., 1. - s * 2.); }`;
/** The patterns. They fade to their own average where they would be finer than a pixel. */
const PRINTS = `varying vec4 vDye; varying vec3 vPiece; varying float vPeg, vSunny, vFold; uniform sampler2D sewn;
float edge(float d, float f) { return 1. - smoothstep(-f, f, d); }
float stripe(float x, float w) { float f = fwidth(x) * .7; return mix(edge(abs(fract(x) - .5) - w * .5, f), w, smoothstep(.25, .7, f)); }
/** Rows of something, each half a step along from the last. */
vec3 rows(vec2 p) { float f = max(fwidth(p.x), fwidth(p.y)) * .7; \
return vec3(fract(p.x + .5 * mod(floor(p.y), 2.)) - .5, fract(p.y) - .5, f); }
float printed(int n, vec2 p) {
  if (n == 1) return stripe(p.y * 5.2, .5);
  if (n == 2) return stripe(p.x * 6.5 + .5, .42);
  if (n == 4) return .5 * (stripe(p.x * 4.6 + .25, .5) + stripe(p.y * 4.6, .5));
  if (n == 9) return stripe(p.y * 2.1 + .1, .5);
  if (n == 6) {
    float x = abs(fract(p.x * 4.4) - .5) * 2., f = max(fwidth(p.y), .002), y = p.y, \
d = min(min(abs(y - .24 - x * .07) - .017, abs(y - .62 + x * .07) - .017), min(x * .1 + abs(y - .43) - .075, \
(1. - x) * .1 + abs(y - .43) - .028));
    vec3 q = rows(p * vec2(6.6, 9.)); float dots = y > .72 ? edge(max(abs(q.x) - .13, abs(q.y) - .2), \
q.z) * (1. - smoothstep(.2, .6, q.z)) : 0.;
    return max(edge(d, f), dots);
  }
  if (n == 0) return 0.;
  if (n == 10) { vec2 q = vec2(abs(p.x), p.y); float d = min(length((q - vec2(.2, .46)) * vec2(1.35, 1.)) - .13, \
length((q - vec2(0., .82)) * vec2(1.25, 1.)) - .1); return edge(d, max(fwidth(p.y), .002) * .7); }
  float big = n == 5 ? 3.3 : n == 3 ? 4.4 : 3.2; vec3 q = rows(p * big); float d, mean = .2;
  if (n == 3) d = length(q.xy) - .23;
  else if (n == 5) { vec2 h = vec2(abs(q.x), q.y - .03); d = min((h.x + abs(h.y) - .25) * .707, length(h - vec2(.125, \
-.125)) - .177); mean = .22; }
  else { float r = length(q.xy), t = atan(q.x, -q.y) * 5.; d = n == 7 ? r - .19 - .09 * cos(t) : max(r - .21 - .1 * cos(t), .075 - r); }
  return mix(edge(d, q.z), mean, smoothstep(.2, .6, q.z));
}`;
const DYE = `
if (vPeg > .5) diffuseColor.rgb = vec3(.66, .37, .13);
else {
  vec4 m = texture2D(sewn, \
vec2((mod(vPiece.z + .5, ${WIDE}.) - .5 + vPiece.x / ${CELL[0].toFixed(2)} + .5) / ${WIDE}., \
1. - (floor((vPiece.z + .5) / ${WIDE}.) + (vPiece.y + .05) / ${CELL[1].toFixed(2)}) / ${HIGH}.));
  if (m.b < .5) discard;
  diffuseColor.rgb = mix(diffuseColor.rgb, vDye.rgb, max(m.g, printed(int(vDye.w + .5), \
vPiece.xy) * (1. - m.g))) * (1. - .62 * m.r) * (1. + .48 * vFold);
  // The low sun comes through thin cloth.
  totalEmissiveRadiance += diffuseColor.rgb * vec3(1.15, .7, .36) * max(0., gl_FrontFacing ? -vSunny : vSunny);
}`;

/** The paint, and what it needs that has to be let go of along with it. */
export function clothPaint(): { paint: Material; picture: CanvasTexture } {
  const picture = sewn();
  const paint = painted({
    craft: true,
    side: DoubleSide,
    uniforms: { sewn: { value: picture }, toSun: weather.toSun },
    head: HEAD,
    normal: BEND,
    vertex: PLACE,
    pixel: PRINTS,
    tint: DYE,
  });
  return { paint, picture };
}
