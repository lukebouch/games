import { TICK } from '../../shared/protocol.ts';
import type { Body } from './physics.ts';
import type { Car, World } from './world.ts';

/** The renderer and the match sample the same train, including the spacing through bends. */
export function carAt(m: Car, t: number) {
  const { times, points, step } = m.track, n = points.length, time = t % times[n];
  let i = 0, hi = n;
  while (hi - i > 1) {
    const mid = (hi + i) >> 1;
    if (times[mid] > time) hi = mid; else i = mid;
  }
  const u = i + (time - times[i]) / (times[i + 1] - times[i]) - m.offset / step + n;
  const j = Math.floor(u), f = u - j;
  const prev = points[(j - 1) % n], a = points[j % n], b = points[(j + 1) % n], next = points[(j + 2) % n];
  const tangent = (axis: number) => (b[axis] - prev[axis]) * (1 - f) + (next[axis] - a[axis]) * f;
  const dx = tangent(0), dy = tangent(1), dz = tangent(2);
  const along = a[0] + (b[0] - a[0]) * f - points[0][0] + m.offset;
  const across = a[2] + (b[2] - a[2]) * f - points[0][2];
  const c = Math.cos(m.yaw), s = Math.sin(m.yaw);
  return {
    x: m.x + along * c + across * s, z: m.z - along * s + across * c,
    y: m.y + a[1] + (b[1] - a[1]) * f - points[0][1],
    turn: Math.atan2(-dz, dx), pitch: Math.atan2(dy, Math.hypot(dx, dz)),
  };
}

/** The CANYON arch is just south of the first straight. */
export function atGate(w: World, b: Body) {
  const lead = w.coaster?.[0];
  return !!lead && Math.abs(b.x - lead.x - 1) < 4 && Math.abs(b.z - lead.z - 4) < 4 && Math.abs(b.y - (lead.y - 10)) < 0.6;
}

export function seat(car: Car, time: number) {
  const p = carAt(car, time), yaw = car.yaw + p.turn - Math.PI / 2;
  // The top of the car is 1.4 m above the rails along the car's own up axis.
  const lean = 1.4 * Math.sin(p.pitch);
  return { x: p.x + lean * Math.sin(yaw), y: p.y + 1.4 * Math.cos(p.pitch), z: p.z + lean * Math.cos(yaw), yaw, pitch: p.pitch };
}

export function carry(w: World, b: Body, car: number, tick: number) {
  const p = seat(w.coaster![car], tick * TICK);
  b.ride = { car, tick };
  b.x = p.x; b.y = p.y; b.z = p.z;
  b.vx = b.vy = b.vz = 0;
  b.ground = b.crouch = true; b.climb = b.wade = false;
  return p;
}
