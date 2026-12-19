// What a car is, for the physics, the match and the drawing alike: its shape, its parts and how bent they are.
// Nothing here moves anything. Physics is in physics.ts, how a hit bends a car in damage.ts, and how it looks in models.ts.
//
// The world: metres and seconds, x east, y north, z up. A car's heading `h` is radians from +x toward +y, so it points
// (cos h, sin h). In a car's own frame +x is toward the nose and +y toward the driver's left.

/** Half the length and half the width of every car's body, which is what collides. Cars only look different. */
export const HALF_L = 2.45, HALF_W = 1.0;
/** How round the body's corners are, seen from above. */
export const CORNER = 0.45;
/** Where the wheels are, in the car's frame, and how big. */
export const AXLE = 1.45, TRACK = 0.82, WHEEL_R = 0.36;
/** How heavy a whole car is, in kg. Parts that come off make it lighter. */
export const MASS = 1800;

/** How many places round the body its crush is kept for. Bin i faces i * 360 / BINS degrees from the nose, toward the left. */
export const BINS = 24;
export const binAngle = (i: number) => (i * 2 * Math.PI) / BINS;
/** Furthest each bin may be pushed in, in metres: the nose and tail crumple a long way, the doors much less. */
export const MOST_CRUSH = (i: number) => { const a = Math.abs(Math.cos(binAngle(i))); return 0.35 + 0.75 * a * a; };

/** The parts a car is made of. Each has a condition from 1 (as new) to 0, when it has come off, burst or shattered. */
export const PARTS = [
  'bumperF', 'bumperR', 'hood', 'trunk',
  'doorFL', 'doorFR', 'doorRL', 'doorRR',
  'wheelFL', 'wheelFR', 'wheelRL', 'wheelRR',
  'glassF', 'glassR', 'glassL', 'glassRt',
  'lightFL', 'lightFR', 'lightRL', 'lightRR',
] as const;
export type PartName = typeof PARTS[number];
export const PART: Record<PartName, number> = Object.fromEntries(PARTS.map((p, i) => [p, i])) as Record<PartName, number>;
/** Parts that leave the car, as a piece of debris, when their condition reaches 0. Glass shatters and lights break instead. */
export const DETACH: readonly number[] = [PART.bumperF, PART.bumperR, PART.hood, PART.trunk, PART.doorFL, PART.doorFR, PART.doorRL, PART.doorRR, PART.wheelFL, PART.wheelFR, PART.wheelRL, PART.wheelRR];
/** Below this a bumper, door, hood or trunk lid hangs loose, and a wheel is bent. */
export const LOOSE = 0.35;
/** The wheels, front left first, and where each is in the car's frame. */
export const WHEELS = [PART.wheelFL, PART.wheelFR, PART.wheelRL, PART.wheelRR] as const;
export const WHEEL_AT: readonly (readonly [x: number, y: number])[] = [[AXLE, TRACK], [AXLE, -TRACK], [-AXLE, TRACK], [-AXLE, -TRACK]];
/** Roughly where each part sits on the body, in the car's frame, so a hit there hurts it most. */
export const PART_AT: Record<PartName, readonly [x: number, y: number, z: number]> = {
  bumperF: [HALF_L, 0, 0.45], bumperR: [-HALF_L, 0, 0.45], hood: [1.7, 0, 0.95], trunk: [-1.95, 0, 0.95],
  doorFL: [0.35, HALF_W, 0.8], doorFR: [0.35, -HALF_W, 0.8], doorRL: [-0.75, HALF_W, 0.8], doorRR: [-0.75, -HALF_W, 0.8],
  wheelFL: [AXLE, TRACK + 0.1, WHEEL_R], wheelFR: [AXLE, -TRACK - 0.1, WHEEL_R], wheelRL: [-AXLE, TRACK + 0.1, WHEEL_R], wheelRR: [-AXLE, -TRACK - 0.1, WHEEL_R],
  glassF: [0.85, 0, 1.25], glassR: [-1.25, 0, 1.25], glassL: [-0.2, HALF_W - 0.1, 1.25], glassRt: [-0.2, -HALF_W + 0.1, 1.25],
  lightFL: [HALF_L, 0.7, 0.7], lightFR: [HALF_L, -0.7, 0.7], lightRL: [-HALF_L, 0.7, 0.75], lightRR: [-HALF_L, -0.7, 0.75],
};

/** Where a hit lands on a car, which decides how much it hurts. */
export type Zone = 'front' | 'frontCorner' | 'side' | 'rearCorner' | 'rear';
/** The zone at an angle round the body from the nose (radians, either way). */
export function zoneAt(a: number): Zone {
  const d = Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) * 180 / Math.PI;
  return d < 22 ? 'front' : d < 50 ? 'frontCorner' : d < 130 ? 'side' : d < 158 ? 'rearCorner' : 'rear';
}

/** The body's outline at an angle from the nose: the point on it, uncrushed, and which way out it faces there. */
export function outline(a: number): { x: number; y: number; nx: number; ny: number } {
  // A rounded rectangle, found by walking out along the ray until we leave it.
  const c = Math.cos(a), s = Math.sin(a), ix = HALF_L - CORNER, iy = HALF_W - CORNER;
  // Distance to the inner rectangle's edge, then out by the corner radius.
  let lo = 0, hi = HALF_L + 1;
  for (let k = 0; k < 30; k++) { const m = (lo + hi) / 2; if (inside(c * m, s * m)) lo = m; else hi = m; }
  const x = c * lo, y = s * lo, cx = Math.max(-ix, Math.min(ix, x)), cy = Math.max(-iy, Math.min(iy, y)), d = Math.hypot(x - cx, y - cy) || 1;
  return { x, y, nx: (x - cx) / d, ny: (y - cy) / d };
  function inside(px: number, py: number) { const dx = Math.max(Math.abs(px) - ix, 0), dy = Math.max(Math.abs(py) - iy, 0); return dx * dx + dy * dy <= CORNER * CORNER; }
}
/** The outline at each bin, worked out once. */
export const OUTLINE = Array.from({ length: BINS }, (_, i) => outline(binAngle(i)));
/** Crush at any angle round the body, between the two nearest bins. */
export function crushAt(crush: readonly number[], a: number): number {
  const f = ((a / (2 * Math.PI)) * BINS % BINS + BINS) % BINS, i = Math.floor(f), u = f - i;
  return crush[i] * (1 - u) + crush[(i + 1) % BINS] * u;
}

/** Looks, chosen for each seat: which body, and the number painted on its doors. Nothing about how it drives. */
export const STYLES = ['sedan', 'wagon', 'pickup', 'coupe'] as const;
export type Style = typeof STYLES[number];

/** Everything about one car that the physics needs. Browsers run it ahead, so this goes to everybody. */
export type Car = {
  id: number;
  /** Whether it is in the arena at all. Cars waiting to come back, or that fell in the pit, are not. */
  on: boolean;
  x: number; y: number; z: number; vx: number; vy: number; vz: number;
  /** Heading, how fast it is turning, and its lean (roll, right side down) and pitch (nose down), for drawing and landing. */
  h: number; w: number; roll: number; pitch: number;
  /** Off the ground, after a ramp or the pit's edge. */
  air: boolean;
  /** The engine: 1 runs as new, 0 is wrecked. The radiator: below about a third it boils and slowly cooks the engine. */
  engine: number; radiator: number;
  /** How far the roof has been pushed down, 0 to 1, from landing badly. */
  roof: number;
  /** Metres each place round the body has been pushed in. BINS long. */
  crush: number[];
  /** Condition of each of PARTS, 1 to 0. */
  parts: number[];
  /** Seconds since the engine died; 0 while it runs. */
  wrecked: number;
  /** Seconds into falling off the edge into the pit; 0 while on firm ground. */
  fall: number;
  /** Whoever hit it last, and how many seconds ago. 0 for nobody. Who wrecked a car is whoever hit it last, within a few seconds. */
  last: number; since: number;
  /** Counts up as the engine turns over, so that a dying engine misfires the same way on every screen. */
  turn: number;
};
