// The finish of the field for Ultra (shading/surface.ts): the rounded lip of each block, the grain of what it is made
// of, and the sun, sky and lamps glinting on it.
import {
  attribute,
  cameraPosition,
  float,
  fwidth,
  If,
  int,
  mix,
  reflect,
  smoothstep,
  texture,
  varying,
  vec2,
  vec3,
  vec4,
} from 'three/tsl';
import type { Node, VarNode } from 'three/webgpu';
import { hashCell, lampsAt, type LampGrid } from './common.ts';
import type { Place } from './context.ts';
import { grainTexture, NOISE } from './grain.ts';

type F = Node<'float'>;
type V2 = Node<'vec2'>;
type V3 = Node<'vec3'>;
type Colour = VarNode<'vec3', V3>;

const grain = texture(grainTexture());
const grainAt = (p: V2) => grain.sample(p.add(0.5).mul(1 / NOISE)).r;

/** What a face is made of, as `Face.kind` has it (`finish` in ../finish.ts). */
const PAVING = 0;
const WOOD = 1;
const ENAMEL = 2;
const LEAF = 3;
const GLOWING = 4;
const METAL = 5;
const FROST = 6;

/** The finish of each face, read from the fourth byte of the normal (../finish.ts). Vertex stage. */
export function faceOf() {
  const surface = attribute('surface', 'vec4');
  const bits = int(surface.w.mul(127).round());
  return {
    face: varying(surface.xyz).setInterpolation('flat'),
    // Bare ground has kind 7 (../finish.ts). Here it is finished like the paving round it.
    kind: varying(float(bits.shiftRight(4)).mod(7)).setInterpolation('flat'),
    edge: varying(
      vec4(
        float(bits.bitAnd(1)),
        float(bits.bitAnd(2)).div(2),
        float(bits.bitAnd(4)).div(4),
        float(bits.bitAnd(8)).div(8),
      ),
    ),
  };
}
export type Face = ReturnType<typeof faceOf>;

/** A face at a pixel: the way it looks, what it is made of, the spot along it in metres, and its rounded lip. */
type Lay = { n: V3; kind: F; uv: V2; bevel: V3 };

/** Textured ground, which has no edges. */
const groundLay = (at: V3): Lay => ({ n: vec3(0, 1, 0), kind: float(PAVING), uv: at.xz, bevel: vec3(0) });

/** A block's face, which leans over at whichever of its edges are open. */
function blockLay({ face: n, kind, edge }: Face, at: V3): Lay {
  const uAxis = n.x
    .abs()
    .greaterThan(0.5)
    .select(vec3(0, 0, 1), vec3(1, 0, 0));
  const vAxis = n.y
    .abs()
    .greaterThan(0.5)
    .select(vec3(0, 0, 1), vec3(0, 1, 0));
  const uv = vec2(at.dot(uAxis), at.dot(vAxis));
  const footprint = fwidth(uv).max(vec2(0.0001));
  const rate = fwidth(edge);
  const radius = kind.equal(LEAF).select(0.075, kind.equal(METAL).select(0.028, 0.048));
  const width = rate
    .mul(
      vec4(
        radius.div(footprint.x).add(0.65),
        radius.div(footprint.x).add(0.65),
        radius.div(footprint.y).add(0.65),
        radius.div(footprint.y).add(0.65),
      ),
    )
    .clamp(0.0001, 0.48);
  const lip = smoothstep(vec4(0), width, edge.oneMinus())
    .oneMinus()
    .mul(smoothstep(0.32, 0.92, rate).oneMinus());
  const b = uAxis.mul(lip.y.sub(lip.x)).add(vAxis.mul(lip.w.sub(lip.z)));
  // Floor slabs meet flush. A high white rim here reads as a gap in the paving.
  const bevel = n.y.greaterThan(0.96).and(kind.equal(PAVING)).select(b.mul(0.28), b);
  return { n, kind, uv, bevel };
}

/** How a surface takes the light, as the steps of its finish need it. */
type Shine = Lay & {
  direct: V3;
  /** The sun or moon. */
  key: V3;
  /** To the eye. */
  eye: V3;
  /** 1 close by, 0 where the finish is too far off to see. */
  nearField: F;
  /** How much a pixel lies on the lip. */
  edge: F;
  /** 1 where the grain is bigger than pixels, 0 where it would only shimmer. */
  fine: F;
  gloss: F;
  /** Where the eye's ray goes from here, and how bright the surface was before its finish. */
  refl: V3;
  brightness: F;
  rim: F;
};

/** The grain of wood and metal, the sparkle of frost and the grit of paving. */
function addGrain(
  out: Colour,
  {
    kind,
    uv,
    fine,
    nearField,
    eye,
    direct,
    edge,
  }: Pick<Shine, keyof Lay | 'fine' | 'nearField' | 'eye' | 'direct' | 'edge'>,
) {
  If(kind.equal(WOOD), () => {
    const knot = grainAt(uv.mul(vec2(1, 3)));
    const rings = grainAt(vec2(uv.x.mul(1.8), uv.y.mul(32).add(knot.mul(2))));
    out.mulAssign(rings.sub(0.5).mul(0.12).mul(fine).add(knot.sub(0.5).mul(0.045).mul(nearField)).add(1));
  })
    .ElseIf(kind.equal(METAL), () => {
      const brushed = grainAt(uv.mul(vec2(3, 78)));
      out.mulAssign(brushed.sub(0.5).mul(fine).mul(0.05).add(1));
    })
    .ElseIf(kind.equal(FROST), () => {
      const sparkle = smoothstep(0.96, 1, hashCell(uv.mul(38).floor()));
      const flash = eye
        .dot(vec3(31, 48, 13))
        .add(grainAt(uv.mul(38)).mul(20))
        .sin()
        .mul(0.5)
        .add(0.5);
      out.addAssign(direct.mul(sparkle.mul(flash).mul(fine).mul(0.8)));
      out.mulAssign(mix(vec3(1), vec3(0.83, 0.94, 1.09), edge));
    })
    .ElseIf(kind.equal(PAVING), () => {
      const grit = grainAt(uv.mul(29)).sub(0.5).mul(0.06).mul(fine);
      const patches = grainAt(uv.mul(4)).sub(0.5).mul(0.036).mul(nearField);
      out.mulAssign(grit.add(patches).add(1));
    });
}

/** A broad reflection of the sky on upward edges, and a sharper glint in the sun. */
function addGlint(out: Colour, s: Shine, curved: V3, light: F, daytime: boolean) {
  const { key, refl, gloss, edge, brightness } = s;
  const facing = curved.dot(key).max(0);
  const spec = light.greaterThan(0.001).select(refl.dot(key).max(0).pow(gloss.mul(100).add(18)), 0);
  const tint = daytime ? vec3(1, 0.82, 0.55) : vec3(0.48, 0.66, 1);
  const sky = curved.y.max(0).mul(edge);
  out.mulAssign(edge.mul(s.bevel.dot(key).mul(0.5).add(0.06)).add(1));
  const glint = tint.mul(
    light
      .min(1)
      .mul(spec)
      .mul(gloss.add(edge.mul(0.36)))
      .mul(facing),
  );
  const sheen = vec3(0.73, 0.86, 1).mul(
    brightness.min(0.62).mul(gloss.mul(s.rim).add(edge.mul(0.18)).add(sky.mul(0.32))),
  );
  out.addAssign(s.nearField.mul(glint.add(sheen)));
}

/** The lamps near by, glinting on the surface. */
function addLamps(out: Colour, s: Shine, at: V3, lamps: LampGrid) {
  const { brightness, gloss, edge } = s;
  If(brightness.greaterThan(0.003), () => {
    const lamp = lampsAt(lamps, at.add(s.n.mul(0.45)));
    If(lamp.a.greaterThan(0.004), () => {
      const incoming = lamp.rgb.sub(128 / 255);
      const strength = incoming.length();
      const direction = incoming.div(strength.max(0.001));
      const shine = s.refl.dot(direction).max(0).pow(gloss.mul(58).add(12));
      // Suppress leakage where the baked surface itself is in deep shadow.
      const warm = smoothstep(0.003, 0.05, brightness)
        .mul(s.nearField)
        .mul(lamp.a.min(strength.mul(3)));
      out.addAssign(
        vec3(1, 0.52, 0.17).mul(
          warm.mul(gloss.add(edge.mul(0.26)).mul(shine).add(edge.mul(0.08)).add(s.rim.mul(0.035))),
        ),
      );
    });
  });
}

const glossOf = (kind: F) =>
  kind
    .equal(WOOD)
    .select(
      0.14,
      kind.equal(ENAMEL).select(0.42, kind.equal(METAL).select(0.76, kind.equal(FROST).select(0.2, 0.065))),
    );

/** A lit surface of the field, before its finish. */
type Bare = {
  col: V3;
  at: V3;
  /** The direct light in `col`. */
  direct: V3;
  /** The way to the sun or moon. */
  key: V3;
  daytime: boolean;
  /** Null for textured ground. */
  face: Face | null;
  place: Pick<Place, 'lamps' | 'rain'>;
};

/** The rounded lip and grain of a block, lit by `key`. Fragment stage. */
export function finishSurface({ col, at, direct, key, daytime, face, place }: Bare) {
  const { lamps } = place;
  const out = vec3(col).toVar();
  const eyeRay = cameraPosition.sub(at);
  const dist = eyeRay.length();
  const eye = eyeRay.div(dist.max(0.001));
  const nearField = smoothstep(16, 52, dist).oneMinus();
  const lay = face ? blockLay(face, at) : groundLay(at);
  const { n, kind, uv, bevel } = lay;
  const footprint = fwidth(uv).max(vec2(0.0001));
  const edge = bevel.length().min(1).mul(nearField);
  If(kind.equal(GLOWING), () => {
    // Luminous paper keeps its dark ribs, even in front of a bright sunset.
    out.assign(col.mul(daytime ? 0.96 : 1.85).mul(edge.mul(-0.16).add(1)));
  }).ElseIf(nearField.greaterThan(0), () => {
    const curved = n.add(bevel.mul(nearField)).normalize();
    const refl = reflect(eye.negate(), curved);
    const light = direct.r.max(direct.g).max(direct.b);
    const brightness = out.r.max(out.g).max(out.b).toVar();
    if (daytime)
      If(kind.equal(LEAF), () => {
        const back = eye.negate().dot(key).max(0);
        out.mulAssign(vec3(0.75, 0.51, 0.08).mul(nearField.mul(back).mul(back)).add(1));
      });
    If(kind.equal(METAL), () => {
      out.mulAssign(smoothstep(-0.18, 0.24, refl.y).sub(0.5).mul(nearField).mul(0.34).add(1));
    });
    const fine = smoothstep(0.009, 0.065, footprint.x.max(footprint.y)).oneMinus();
    const r1 = curved.dot(eye).clamp().oneMinus();
    const rim = r1.mul(r1).mul(r1).mul(r1);
    const s: Shine = { ...lay, direct, key, eye, nearField, edge, fine, gloss: glossOf(kind), refl, brightness, rim };
    addGrain(out, s);
    addGlint(out, s, curved, light, daytime);
    if (lamps) addLamps(out, s, at, lamps);
    if (place.rain) out.assign(place.rain({ col: out, at, uv, n, rim, nearField }));
  });
  return out;
}
