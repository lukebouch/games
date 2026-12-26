// How the moving parts of a map turn, rock and travel.
import { Quaternion, Vector3, type Mesh } from 'three';
import type { Motion } from './bake/model.ts';
import { carAt } from './coaster.ts';
import { freight } from './land/freight.ts';

/** How far a carousel's animals go up and down, of what they are given, and a boat on the swell. */
const CAROUSEL_BOB = 0.46;
const BOAT_BOB = 0.17;

/** The view test is centred on the pivot. A waterfall hangs far below its lip, and a bird circles far from its axis. */
export function sweepRadius(mesh: Mesh, m: Motion) {
  const g = mesh.geometry;
  if (!g.boundingSphere) g.computeBoundingSphere();
  const sphere = g.boundingSphere!;
  let travel = 0;
  if (m.kind === 'train') {
    // carAt measures displacement from the first point, with the carriage set back by its offset.
    const [x0, y0, z0] = m.track.points[0];
    for (const [x, y, z] of m.track.points) travel = Math.max(travel, Math.hypot(x - x0 + m.offset, y - y0, z - z0));
  }
  return sphere.center.length() + sphere.radius + liftOf(m) + travel;
}

/** How far up and down it goes as it moves. */
function liftOf(m: Motion) {
  if (m.kind === 'rock' && m.axis === 'lift') return Math.abs(m.swing);
  if (m.kind === 'carousel') return Math.abs(m.bob) * CAROUSEL_BOB;
  return m.kind === 'boat' ? BOAT_BOB : 0;
}

/** Geometry is baked in world coordinates. Centre it once so the whole model turns about its hub. */
export function animate(mesh: Mesh, m: Motion) {
  const { x, y, z, yaw } = m;
  const phase = x * 0.13 + z * 0.21;
  const along = new Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
  const across = new Vector3(Math.sin(yaw), 0, Math.cos(yaw));
  const up = new Vector3(0, 1, 0);
  const tilt = new Quaternion();
  const axes = { up, along, across };
  // The baked positions are shared across loads. Only centre this mesh’s copy.
  mesh.geometry.setAttribute('position', mesh.geometry.getAttribute('position').clone());
  mesh.geometry.translate(-x, -y, -z);
  return (t: number) => {
    mesh.position.set(x, y, z);
    switch (m.kind) {
      case 'ferris':
        mesh.quaternion.setFromAxisAngle(across, 0.115 * t);
        break;
      case 'gondola': {
        const a = m.angle + 0.115 * t;
        mesh.position.addScaledVector(along, m.r * (Math.cos(a) - Math.cos(m.angle)));
        mesh.position.y += m.r * (Math.sin(a) - Math.sin(m.angle));
        break;
      }
      case 'carousel':
        mesh.quaternion.setFromAxisAngle(up, t * 0.4);
        mesh.position.y += m.bob * CAROUSEL_BOB * Math.sin(2.4 * t);
        break;
      case 'train': {
        const p = carAt(m, t);
        mesh.position.set(p.x, p.y, p.z);
        mesh.quaternion.setFromAxisAngle(up, p.turn);
        if (!m.upright) mesh.quaternion.multiply(tilt.setFromAxisAngle(across, p.pitch));
        break;
      }
      case 'wheel':
        mesh.quaternion.setFromAxisAngle(along, -0.48 * t);
        break;
      case 'clock':
        mesh.quaternion.setFromAxisAngle(across, (-Math.PI * 2 * (t % m.period)) / m.period);
        break;
      case 'rock': {
        const a = m.swing * Math.sin(m.rate * t + (m.phase ?? 0));
        if (m.axis === 'lift') mesh.position.y += Math.max(0, a);
        else mesh.quaternion.setFromAxisAngle(axes[m.axis], a);
        break;
      }
      case 'freight': {
        const f = freight(t, m.l);
        mesh.position.addScaledVector(along, f.at);
        if (f.hid) mesh.position.y -= 1e3;
        mesh.quaternion.setFromAxisAngle(up, f.dir < 0 ? Math.PI : 0);
        break;
      }
      case 'sails':
        mesh.quaternion.setFromAxisAngle(across, -0.26 * t);
        break;
      case 'boat':
        mesh.position.y += BOAT_BOB * Math.sin(t * 1.4 + phase);
        mesh.quaternion.setFromAxisAngle(across, 0.045 * Math.sin(t * 1.15 + phase));
        break;
      case 'balloon':
        mesh.position.y += 3 * Math.sin(t * 0.23 + phase);
        mesh.position.x += 6 * Math.sin(t * 0.12 + phase);
        break;
      case 'car':
        // Opposite cables shuttle in opposite directions, slowing at each end.
        mesh.position.addScaledVector(along, m.lane * (12.5 + 55 * Math.sin(t * 0.09 - Math.asin(12.5 / 55))));
        break;
    }
    mesh.updateMatrix();
  };
}
