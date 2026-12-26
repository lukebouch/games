// How the twister looks: the cloud it hangs from, which turns with it, the funnel itself, and the skirt of whatever it
// tears up round its foot. A veil (../engine/veil.ts), so it has a body: light comes through where it is thin, and what
// is behind shows there too.
import { type Color, type Data3DTexture, Vector4 } from 'three';
import { seen } from '../../../engine/shading.ts';
import type { Veil } from '../../../engine/veil.ts';
import { CLOUD, REACHES, TOUCHES, ease, type Foot } from './wind.ts';

/**
 * How far out the cloud goes, in metres, and radians a second that the funnel and the cloud turn as drawn. The wind in
 * it is faster than that, but nobody could make out what turns so fast.
 */
export const SPREADS = 215;
const SPINS = 2.3;
const TURNS = 0.085;
/** Metres a second that what is in the funnel seems to go up it. */
const CLIMBS = 13;

const CODE = `
const float TOP = ${CLOUD.toFixed(1)};
const float WIDE = ${SPREADS.toFixed(1)};
vec2 turned(vec2 p, float a) {
  float c = cos(a);
  float s = sin(a);
  return vec2(p.x * c - p.y * s, p.x * s + p.y * c);
}
// Where the middle of it is, so high over its foot, and how thick it is there.
vec2 middle(float h) {
  float u = clamp(h / 122., 0., 1.);
  float free = u * (1. - u) * 4.;
  return foot.xz + lean.xy * (u * (.35 + .65 * u)) + vec2(sin(h * .05 - clock.w), cos(h * .041 - clock.w * .83)) * (free * 3.4);
}
float girth(float h) {
  float u = clamp(h / (TOP - foot.y), 0., 1.15);
  float v = u * u * u;
  return lean.z * (3.2 + 1.8 * exp(-h * .22) + h * .055 + 30. * v * v);
}
// How low the cloud hangs, so far from its middle.
float hangs(float r) {
  return TOP + 16. - cloud.x * 30. * exp(-r * r / 3000.);
}
// How far it is, at the least, to where there may be any of it.
float gap(vec3 p) {
  float h = p.y - foot.y;
  float r = length(p.xz - middle(h));
  float tip = (1. - foot.w) * (TOP - foot.y);
  float funnel = max(r - girth(h) * 1.3 - 1., tip - 6. - h);
  float skirt = max(r - 21. * lean.z - h * .95, h - 31.);
  if (dust.w < .01) {
    skirt = 999.;
  }
  float above = length(p.xz - foot.xz - lean.xy);
  float over = max(max(hangs(above) - 12. - p.y, p.y - TOP - 62.), above - WIDE);
  if (cloud.x < .01) {
    over = 999.;
  }
  return min(min(funnel, skirt), over);
}
// How thick each of the three is there: the funnel, the skirt and the cloud, and how light it is for its folds.
vec4 stuff(vec3 p) {
  float h = p.y - foot.y;
  vec2 off = p.xz - middle(h);
  float r = length(off);
  float fold = .5;
  float funnel = 0.;
  float skirt = 0.;
  float over = 0.;
  float wide = girth(h);
  if (r < wide * 1.5 + 2. && h > -3.) {
    // Bands go up round it, drawn out long, and finer stuff tears at its edge.
    vec2 q = turned(off, -clock.x - h * .035);
    vec2 dir = q / max(r, .01);
    float band = textureLod(noise, vec3(dir.x * .19, h * .0045 - clock.z * .0036, dir.y * .19), 0.).x;
    float fine = textureLod(noise, vec3(q.x, (h - clock.z) * .5, q.y) / (13. + wide), 0.).y;
    float tip = (1. - foot.w) * (TOP - foot.y);
    float end = smoothstep(0., 34. * (1. - foot.w) + .5, h - tip);
    float edge = wide * end * (.62 + .36 * band + .34 * fine);
    funnel = clamp((edge - r) / (.6 + wide * .16), 0., 1.) * smoothstep(-2., .5, h) * (.35 + .65 * end);
    fold = .22 * band + .55 * fine + .3 * band * band;
  }
  if (dust.w > .01 && h < 31. && h > -4.) {
    vec2 q = turned(off, -clock.x * .42);
    float n = textureLod(noise, vec3(q.x, h * .8 - clock.z * .55, q.y) / 27., 0.).y;
    float m = textureLod(noise, vec3(q.x, h - clock.z * .3, q.y) / 61., 0.).x;
    float reach = (8. + h * .8 + 9. * m) * lean.z;
    float top = 11. + 20. * m;
    skirt = dust.w * clamp((reach * (.55 + .75 * n) - r) / (3.5 + h * .2), 0., 1.) * (1. - smoothstep(top * .35, top, h)) * smoothstep(-4., -1., h);
    fold = mix(fold, n, clamp(skirt * 2., 0., 1.));
  }
  if (cloud.x > .01 && p.y > TOP - 34.) {
    vec2 out_ = p.xz - foot.xz - lean.xy;
    float a = length(out_);
    // It turns as one, wound up toward the middle.
    vec2 q = turned(out_, -clock.y - 2.6 * exp(-a / 70.) - cloud.y);
    float big = textureLod(noise, vec3(q.x, p.y * 1.3, q.y) / 236., 0.).x;
    float lump = textureLod(noise, vec3(q.x, p.y * 1.4 - clock.z * .1, q.y) / 97., 0.).y;
    float low = hangs(a) + (big - .5) * 34. - (lump - .4) * 13.;
    float edge = 1. - smoothstep(.45, 1., a / WIDE + (big - .5) * .7);
    float high = low + 14. + 40. * edge * (.55 + .9 * big);
    over = cloud.x * edge * smoothstep(low, low + 7., p.y) * (1. - smoothstep(high - 12., high, p.y));
    if (over > funnel) {
      fold = .45 * lump + .55 * big;
    }
  }
  return vec4(funnel, skirt, over, fold);
}
vec4 veil(vec3 eye, vec3 way, float far, float dither) {
  vec3 sum = vec3(0.);
  float left = 1.;
  float t = 0.;
  // Nothing of it is above or below these.
  float low = foot.y - 4.;
  float high = TOP + 62.;
  float end = min(far, 1100.);
  if (eye.y > high) {
    t = (high - eye.y) / min(way.y, -.0001);
  }
  if (eye.y < low) {
    t = (low - eye.y) / max(way.y, .0001);
  }
  if (way.y > .0001) {
    end = min(end, (high - eye.y) / way.y);
  }
  if (way.y < -.0001) {
    end = min(end, (low - eye.y) / way.y);
  }
  float first = 1.;
  for (int i = 0; i < STEPS; i++) {
    if (t > end || left < .015) {
      break;
    }
    vec3 p = eye + way * t;
    float free = gap(p);
    if (free > .4) {
      t += max(free * .92, .6);
      first = 1.;
    } else {
      float h = p.y - foot.y;
      // As fine as it is there, and coarser the further off it is.
      float pace = clamp(girth(h) * .2, .9, 7.) + t * .004;
      if (h > TOP - foot.y - 34.) {
        pace = 5.5 + t * .006;
      }
      if (first > .5) {
        // Each line of sight starts in its own place, so that the steps don't show as rings.
        t += pace * dither;
        p = eye + way * t;
        first = 0.;
      }
      if (t > end) {
        break;
      }
      vec4 s = stuff(p);
      float thick = s.x * .55 + s.y * .26 + s.z * .13;
      if (thick > .002) {
        float u = clamp(h / (TOP - foot.y), 0., 1.3);
        vec2 off = (p.xz - middle(h)) / max(girth(h), 1.);
        // Lit from the side the sun is on, even through all that cloud, and from all round by the sky near the ground.
        float side = clamp(.5 + .5 * dot(off, sun.xz), 0., 1.);
        float folds = .28 + 1.15 * s.w;
        vec3 pale = mix(shade.xyz, cream.xyz, clamp(.12 + .78 * side * side, 0., 1.));
        vec3 funnel = pale * folds * mix(1.02, .62, smoothstep(.45, 1.05, u));
        // What it throws up is of its own colour, but in the same light as the rest, and there is air between.
        vec3 falls = mix(shade.xyz * 1.2, cream.xyz * 1.15, clamp(.16 + .78 * side, 0., 1.));
        // Grey light leaves earth its colour: only light with a colour of its own, as at dusk, changes that.
        float grey = dot(falls, vec3(.3, .55, .15));
        falls = mix(vec3(grey * 1.05, grey, grey * .94), falls, .3 + .7 * smoothstep(0., .2, cream.x - cream.z));
        vec3 skirt = mix(dust.xyz * falls * 1.5, pale, .1) * (.32 + 1.1 * s.w) * mix(.75, 1.15, clamp(h / 20., 0., 1.));
        // The cloud is dark underneath and light on top.
        float up = clamp((p.y - hangs(length(p.xz - foot.xz - lean.xy))) / 48., 0., 1.);
        vec3 over = mix(shade.xyz * .56, cream.xyz, up * up * .85 + .12) * (.55 + .8 * s.w);
        vec3 col = (funnel * s.x * .55 + skirt * s.y * .26 + over * s.z * .13) / thick;
        // Lightning inside it.
        vec3 bolt = p - flash.xyz;
        col += vec3(.75, .8, 1.) * (flash.w * exp(-dot(bolt, bolt) / 1500.));
        col = mix(col, air.xyz, clamp((t - haze.x) / haze.y, 0., 1.) * haze.z);
        float hides = 1. - exp(-thick * pace);
        sum += col * (hides * left);
        left *= 1. - hides;
      }
      t += pace;
    }
  }
  return vec4(sum, 1. - left);
}`;

/** Three numbers of a colour, and one more. */
const put = (v: Vector4, c: Color, w: number) => v.set(c.r, c.g, c.b, w);

export class Funnel implements Veil {
  readonly code = CODE;
  on = false;
  readonly numbers = Object.fromEntries(
    ['foot', 'lean', 'clock', 'cloud', 'shade', 'cream', 'air', 'dust', 'sun', 'flash', 'haze'].map(k => [
      k,
      { value: new Vector4() },
    ]),
  ) as Record<
    'foot' | 'lean' | 'clock' | 'cloud' | 'shade' | 'cream' | 'air' | 'dust' | 'sun' | 'flash' | 'haze',
    { value: Vector4 }
  >;
  readonly pictures: { noise: { value: Data3DTexture } };
  constructor(noise: Data3DTexture) {
    this.pictures = { noise: { value: noise } };
  }
  /**
   * As it is `s` seconds in. `skirt` is the colour of what it throws up and how much of that there is, `far` how far
   * one can see.
   */
  show(
    s: number,
    foot: Foot,
    skirt: Color,
    much: number,
    flash: { x: number; y: number; z: number; w: number },
    near: number,
    far: number,
  ) {
    const n = this.numbers;
    this.on = true;
    n.foot.value.set(foot.x, foot.y, foot.z, foot.down);
    n.lean.value.set(foot.lx, foot.lz, foot.wide, foot.force);
    n.clock.value.set(
      (s * SPINS) % (2 * Math.PI),
      (s * TURNS) % (2 * Math.PI),
      (s * CLIMBS) % 4096,
      (s * 0.55) % (200 * Math.PI),
    );
    n.cloud.value.set(grown(s), foot.wide, 0, 0);
    put(n.shade.value, seen.shade.value, 1);
    put(n.cream.value, seen.cream.value, 1);
    put(n.air.value, seen.air.value, 1);
    put(n.dust.value, skirt, much);
    const [x, y, z] = seen.sun.value.toArray();
    const l = Math.hypot(x, z) || 1;
    n.sun.value.set(x / l, y, z / l, 0);
    n.flash.value.set(flash.x, flash.y, flash.z, flash.w);
    // It is made out from further off than anything else, though never quite as if it were close.
    n.haze.value.set(near, Math.max(60, far - near) * 1.5, 0.72, 0);
  }
}
/** How far the cloud has gathered by then, 0 to 1: it is there well before the funnel, and goes after it. */
export const grown = (s: number) => ease(s, 0, REACHES + 1) * (1 - ease(s, TOUCHES + 96, TOUCHES + 107));
