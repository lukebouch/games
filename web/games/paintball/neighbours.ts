// The little world beyond the edge of play. Routes sit on level stretches of
// the actual roads, fields, terraces and water in the distance mesh.
import { CatmullRomCurve3, MeshLambertMaterial, Sphere, Vector3, type Frustum } from 'three';
import type { Rig } from '../../kit/three/rig.ts';
import { Boxes } from '../../kit/three/boxes.ts';
import { countryOf, type Country } from './land.ts';
import { lit } from './shading.ts';
import { boat, cart, porter, tractor, van } from './townsfolk.ts';
import type { World } from './world.ts';

type Job = 'van' | 'camper' | 'tractor' | 'cart' | 'boat' | 'porter';
type Point = [x: number, z: number];
const TAU = 2 * Math.PI;

/** Follow one side, round the headland and come back on the other.
 * The midpoint of each U-turn is at a half lap, where speed is lowest. */
class Round {
  readonly job: Job;
  readonly paint: string;
  readonly length: number;
  readonly reach: number;
  private readonly curve: CatmullRomCurve3;
  private readonly speed: number;
  constructor(job: Job, paint: string, height: number, path: readonly Point[], radius: number, speed: number) {
    this.job = job; this.paint = paint; this.speed = speed;
    // Measured from the waterline or the road. Include curved wakes, the
    // fishing line, articulated trailers, roof bags and ground shadows.
    this.reach = job === 'boat' ? 17 : job === 'cart' || job === 'tractor' ? 8 : 6;
    const points: Vector3[] = [];
    for (const run of [path, [...path].reverse()]) {
      for (let i = 0; i < run.length; i++) {
        const [x, z] = run[i], [a, b] = run[Math.max(0, i - 1)], [c, d] = run[Math.min(run.length - 1, i + 1)];
        const scale = radius / Math.hypot(c - a, d - b), u = (c - a) * scale, v = (d - b) * scale;
        const arc = (angle: number) => points.push(new Vector3(x + u * Math.sin(angle) + v * Math.cos(angle), height, z + v * Math.sin(angle) - u * Math.cos(angle)));
        if (i === 0) for (let j = -4; j < 0; j++) arc(j * Math.PI / 8);
        arc(0);
        if (i === run.length - 1) for (let j = 1; j < 4; j++) arc(j * Math.PI / 8);
        else {
          const n = Math.ceil(Math.hypot(c - x, d - z) / 4);
          for (let j = 1; j < n; j++) points.push(new Vector3(x + v + (c - x) * j / n, height, z - u + (d - z) * j / n));
        }
      }
    }
    this.curve = new CatmullRomCurve3(points, true);
    this.length = this.curve.getLength();
  }
  distance(t: number) {
    const angle = 2 * TAU * t * this.speed / this.length;
    const slow = this.job === 'camper' || this.job === 'van' ? .65 : .46;
    return t * this.speed - slow * this.length * Math.sin(angle) / (2 * TAU);
  }
  at(distance: number, out: Vector3) {
    const lap = distance / this.length;
    return this.curve.getPointAt(lap - Math.floor(lap), out);
  }
}

/** Clip the map's own road centreline to a driveable stretch, keeping
 * intermediate bends. The road can be authored from either end. */
function road(c: Country, start: number, end: number): Point[] {
  for (const f of c.features) {
    if (f.kind !== 'road') continue;
    const knots = [...f.course];
    if (knots[0][0] > knots[knots.length - 1][0]) knots.reverse();
    if (knots[0][0] > start || knots[knots.length - 1][0] < end) continue;
    const at = (x: number): Point => {
      const i = knots.findIndex(p => x <= p[0]);
      if (!i) return [x, knots[0][1]];
      const [a, b] = knots[i - 1], [p, q] = knots[i];
      return [x, b + (q - b) * (x - a) / (p - a)];
    };
    return [at(start), ...knots.filter(([x]) => x > start && x < end), at(end)];
  }
  return [];
}

function rounds(w: World) {
  const c = countryOf(w), trips: Round[] = [];
  if (!c) return trips;
  const drive = (job: 'van' | 'camper' | 'cart', start: number, end: number, y: number, colour: string) => {
    const path = road(c, start, end);
    const lane = job === 'cart' ? 2 : job === 'camper' ? .8 : 1.11;
    const speed = job === 'cart' ? 2.6 : Math.min(4.5, 1.85 + .085 * (end - start));
    if (path.length) trips.push(new Round(job, colour, y, path, lane, speed));
  };
  const sail = (start: number, end: number, z: number, colour: string) => trips.push(new Round('boat', colour, c.ground.water, [[start, z], [end, z]], 5.4, 3.65));
  const walk = (a: Point, b: Point, y: number, colour: string) => trips.push(new Round('porter', colour, y, [a, b], .64, 1.15));
  switch (w.name) {
    case 'Old Town':
      drive('van', -28, 3, 0, '#17b6ad');
      break;
    case 'Fort Paintball':
      drive('camper', -72, -59, 1, '#e65938');
      break;
    case 'Mill Creek':
      drive('van', -3, 34, 1, '#2aacbc');
      trips.push(new Round('tractor', '#ef4932', 0, [[-71.5, -107], [-71.5, -85]], 2.9, 2.2));
      walk([-37, 108], [-26, 108], 2, '#167d92');
      break;
    case 'Castle Creek':
      trips.push(new Round('cart', '#b7382f', 0, [[178, 6], [178, 55]], 2.9, 2.6));
      walk([-178, -50], [-178, -24], 0, '#087874');
      break;
    case 'Lakeside Camp':
      drive('camper', 48, 69, 0, '#ffb523');
      sail(30, 82, 198, '#dc4a37');
      break;
    case 'Alpine Pass':
      drive('camper', 170, 179.75, 0, '#fb4631');
      break;
    case 'Harbour Town':
      drive('van', -166, -119, 0, '#fc682e');
      sail(71, 86, 171, '#177e98');
      break;
    case 'Pirate Cove':
      sail(-50, 52, -80, '#e2532e');
      sail(-32, 64, 82, '#219b92');
      break;
    case 'Adventure Island':
      sail(-65, 62, 124, '#ed4874');
      break;
    case 'Lantern Express':
      walk([-25, -135.25], [-16, -135.25], 1, '#c0482e');
      walk([19, -135.25], [25, -135.25], 9, '#317885');
      break;
    case 'Gold Rush Gulch':
      drive('cart', 165, 182, 2, '#e19332');
      walk([-178, 74], [-153, 74], 2, '#4063a1');
      break;
  }
  return trips;
}

// Broad sky reflection on painted wood, and a soft glint when it turns
// through sunlight. Use the same fog, shadows and moving clouds as the field.
function varnish() {
  const m = lit(new MeshLambertMaterial()), before = m.onBeforeCompile;
  m.userData.ultra = { kind: 'varnish' };
  m.onBeforeCompile = (s, gl) => {
    before.call(m, s, gl);
    s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `
vec3 eye = normalize(vViewPosition);
vec3 ray = reflect(-eye, normal);
float edge = 1. - max(0., dot(normal, eye));
float gleam = pow(max(0., dot(ray, directionalLights[0].direction)), 26.);
outgoingLight += getHemisphereLightIrradiance(hemisphereLights[0], ray) * (.012 + .053 * edge * edge);
outgoingLight += .18 * gleam * reflectedLight.directDiffuse;
#include <opaque_fragment>`);
  };
  return m;
}

export class Neighbours {
  readonly trips: Round[];
  private boxes = new Boxes(196, varnish());
  readonly mesh = this.boxes.mesh;
  private here = new Vector3();
  private front = new Vector3();
  private back = new Vector3();
  private readonly bounds = new Sphere(this.here);
  private readonly frustum?: Frustum;
  constructor(w: World, frustum?: Frustum) {
    this.frustum = frustum;
    this.trips = rounds(w);
    this.mesh.visible = false;
    this.mesh.receiveShadow = true;
  }
  draw(eye: Vector3, t: number, enabled: boolean, shade?: Rig) {
    const { boxes, here, front, back } = this, r = boxes.rig;
    boxes.begin();
    if (enabled) for (let i = 0; i < this.trips.length; i++) {
      const trip = this.trips[i];
      const s = trip.distance(t + i * 7.9);
      trip.at(s, here);
      this.bounds.radius = trip.reach;
      if (here.distanceToSquared(eye) > (185 + trip.reach) ** 2 || this.frustum && !this.frustum.intersectsSphere(this.bounds)) continue;
      trip.at(s + .9, front); trip.at(s - .9, back);
      const yaw = Math.atan2(back.z - front.z, front.x - back.x);
      const turn = Math.sin(Math.atan2(here.z - front.z, front.x - here.x) - yaw);
      r.reset().move(here.x, here.y, here.z).ry(yaw);
      switch (trip.job) {
        case 'van': case 'camper': van(r, trip.paint, s, turn, trip.job === 'camper', shade); break;
        case 'tractor': tractor(r, trip.paint, t, s, turn, trip.at(s - 4.6, back), shade); break;
        case 'cart': cart(r, trip.paint, t, s, trip.at(s - 4, back), shade); break;
        case 'boat': boat(r, trip.paint, t, turn, trip, s, back); break;
        case 'porter': porter(r, trip.paint, t, s, shade); break;
      }
    }
    boxes.end();
    this.mesh.visible = boxes.count > 0;
  }
  dispose() { this.mesh.removeFromParent(); this.boxes.dispose(); }
}
