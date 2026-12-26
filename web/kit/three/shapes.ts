// Smooth shapes for Boxes, for a game whose look asks for them: boxes with rounded corners, balls and cans, all from
// one small mesh that the
// vertex shader pulls into shape. So a crowd of them is still one draw call. With `shapes.on` false, everything is the
// plain box it always was.
import { BufferAttribute, BufferGeometry } from 'three';

/** What an instance is: a box, a ball that fills it, or a can that stands in it along y. */
export const BOX = 0;
export const BALL = 1;
export const CAN = 2;
/**
 * And for figures: a limb along y with round ends, whose top is `taper` as thick as its bottom, a ring lying flat, a
 * bottle along z that is filled only as high as `taper` says, from -1 to 1 of its half height, and the top half of a
 * ball on a flat bottom.
 */
export const BONE = 3;
export const RING = 4;
export const FILL = 5;
export const DOME = 6;
/** How far corners are rounded, 0 to 1 of the shortest half side, where nobody says. */
export const SOFT = 0.42;

/**
 * A ball cut in eight along the axes, whose pieces the shader moves apart. `n` is how many steps each quarter turn is
 * drawn in.
 * `position` is a plain softened box, for a shader that knows nothing of this.
 */
export function shapeGeometry(n: number) {
  const pos: number[] = [];
  const way: number[] = [];
  const octant: number[] = [];
  const idx: number[] = [];
  const ring = 4 * (n + 1);
  const rows = 2 * (n + 1);
  for (let j = 0; j < rows; j++) {
    const top = j > n;
    const lat = (((top ? j - 1 : j) / n - 1) * Math.PI) / 2;
    const y = Math.sin(lat);
    // Not quite nothing at the ends, so that each corner there still knows which way round it is.
    const k = Math.max(1e-4, Math.cos(lat));
    for (let i = 0; i < ring; i++) {
      const q = Math.floor(i / (n + 1));
      const a = ((q + (i % (n + 1)) / n) * Math.PI) / 2;
      const x = Math.cos(a) * k;
      const z = Math.sin(a) * k;
      const ox = q === 0 || q === 3 ? 1 : -1;
      const oy = top ? 1 : -1;
      const oz = q < 2 ? 1 : -1;
      way.push(x, y, z);
      octant.push(ox, oy, oz);
      pos.push(ox * 0.42 + x * 0.08, oy * 0.42 + y * 0.08, oz * 0.42 + z * 0.08);
    }
  }
  for (let j = 0; j < rows - 1; j++) {
    for (let i = 0; i < ring; i++) {
      const a = j * ring + i;
      const b = j * ring + ((i + 1) % ring);
      idx.push(a, a + ring, b, b, a + ring, b + ring);
    }
  }
  // The flat of either end has corners of its own, twice as far up or down, as a ring has none.
  for (const from of [0, (rows - 1) * ring]) {
    for (let i = from * 3, n = i + ring * 3; i < n; i += 3) {
      pos.push(pos[i], pos[i + 1], pos[i + 2]);
      way.push(way[i], way[i + 1], way[i + 2]);
      octant.push(octant[i], octant[i + 1] * 2, octant[i + 2]);
    }
  }
  const low = rows * ring;
  const high = low + ring;
  for (let i = 1; i < ring - 1; i++) idx.push(low, low + i, low + i + 1, high, high + i + 1, high + i);
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('normal', new BufferAttribute(new Float32Array(way), 3));
  g.setAttribute('octant', new BufferAttribute(new Int8Array(octant), 3));
  g.setIndex(idx);
  return g;
}

/**
 * How many of a model's shapes, in the order they are added, are told apart where two lie level with each other, and
 * would flicker through each other.
 */
export const LAYERS = 32;
/**
 * For the end of a vertex shader that has SHAPED: later ones lie over earlier ones, each drawn nearer the eye by a
 * share of how far off it is that moves nothing in the picture.
 */
export const LAYERED = `
gl_Position.z += projectionMatrix[3][2] * fract(form.x) * .001;`;
/**
 * Vertex shader for them. `shaped` gives the place and the normal within the instance's own unit box, for three's usual
 * steps to go on from.
 * `form` is the kind, with which of LAYERS it is as a fraction under a half, how round, how wide the top is next to the
 * bottom, and how thick a line goes round it.
 */
export const SHAPED = `
attribute vec3 octant;
attribute vec4 form;
void shaped(mat4 at, vec3 way, out vec3 place, out vec3 face) {
  vec3 oct = sign(octant), size = max(vec3(length(at[0].xyz), length(at[1].xyz), length(at[2].xyz)), vec3(1e-5)), half_ = size * .5;
  if (form.x > 5.5) {
    place = vec3(way.x * half_.x, max(way.y, 0.) * size.y - half_.y, way.z * half_.z); face = oct.y > 0. ? normalize(way / vec3(half_.x, size.y, half_.z)) : vec3(0., -1., 0.);
  } else if (form.x > 4.5) {
    float r = min(half_.x, min(half_.y, half_.z)), top = form.z * half_.y;
    place = vec3(way.xy * half_.xy, oct.z * (half_.z - r) + way.z * r); face = normalize(way / vec3(half_.xy, r));
    if (place.y > top) { place.y = top; face = vec3(0., 1., 0.); }
  } else if (form.x > 3.5) {
    float r = half_.y, a = 2. * atan(way.y, length(way.xz)); vec2 out_ = normalize(way.xz);
    place = abs(octant.y) > 1.5 ? vec3(0.) : vec3(out_ * (half_.xz - r + r * cos(a)), r * sin(a)).xzy; face = vec3(out_ * cos(a), sin(a)).xzy;
  } else if (form.x > 2.5) {
    float top = half_.x * form.z, r = oct.y > 0. ? top : half_.x, flat_ = half_.z / half_.x;
    place = vec3(way.x * r, oct.y * (half_.y - r) + way.y * r, way.z * r * flat_);
    face = normalize(vec3(way.x, way.y + (half_.x - top) / max(size.y - half_.x - top, half_.x), way.z / flat_));
  } else if (form.x > 1.5) {
    float r = form.y * min(half_.y, min(half_.x, half_.z)); vec2 flat_ = normalize(way.xz);
    place = vec3(flat_ * (half_.xz - r) + way.xz * r, oct.y * (half_.y - r) + way.y * r).xzy;
    face = r > 1e-4 ? way : abs(way.y) > .7 ? vec3(0., sign(way.y), 0.) : vec3(flat_.x, 0., flat_.y);
  } else if (form.x > .5) {
    place = way * half_; face = normalize(way / half_);
  } else {
    float r = form.y * min(half_.y, min(half_.x, half_.z));
    place = oct * (half_ - r) + way * r; face = way;
  }
  if (form.x < 2.5 && form.z != 1.) {
    float up = place.y / size.y + .5; place.xz *= mix(1., form.z, up);
    face = normalize(vec3(face.x, face.y + (1. - form.z) * dot(abs(face.xz), half_.xz) / size.y, face.z));
  }
  // Three turns the normal by the matrix over the square of its scale.
  place /= size; face *= size;
}`;
