// What people have put on the island: houses, the bridge, poles for the washing, and boats.
import { CylinderGeometry, Mesh, type DataTexture, type Material, type Scene, type Vector3 } from 'three';
import * as C from './look.ts';
import * as L from './land.ts';
import { painted } from './paint.ts';
import { Parts, V } from './craft.ts';

function village() {
  const p = new Parts(), f = p.frame;
  for (const h of L.houses()) {
    f.makeRotationY(h.yaw).setPosition(h.x, h.y, h.z);
    p.box(6, 6, 8, C.HOUSES[h.kind % 4], { y: 3 });
    p.add(new CylinderGeometry(4.8, 4.8, 8.6, 3), C.ROOF, { y: 6.6, rx: Math.PI / 2, ry: Math.PI, sz: 0.55 });
    for (const q of [-1.6, 1.6]) p.box(0.9, 1.3, 0.2, '#34404a', { x: q, y: 3.4, z: 4.02 });
  }
  f.identity();
  const B = L.BRIDGE, red = C.BRIDGE, at = (t: number) => t * t / (B.tower * B.tower) * 28 + 43;
  for (const b of L.beams) p.box(b.w, b.h, b.d, red, { x: b.x, y: b.y, z: b.z });
  for (const q of [-2.6, 2.6]) {
    const A: Vector3[] = [];
    for (let t = -B.tower; t <= B.tower; t += 8) A.push(V(B.x + t, at(t), B.z + q));
    p.tube(A, 0.35, red, 26, 5);
    for (const d of [-1, 1]) p.pole(V(B.x + d * B.tower, B.top, B.z + q), V(B.x + d * 112, B.deck + 1, B.z + q), 0.3, red);
  }
  for (let t = -48; t <= 48; t += 6) p.box(0.25, at(t) - 40, 0.25, red, { x: B.x + t, y: (at(t) + 40) / 2, z: B.z + 2.6 });
  // Poles for the washing. One hung between the bridge's towers has none of its own.
  for (const s of L.strung()) {
    const a = V(...s.a), b = V(...s.b), pts: Vector3[] = [];
    if (s.a[1] - s.foot[0] > 14.5 || s.foot[0] < s.a[1] - 20) for (const [e, y] of [[a, s.foot[0]], [b, s.foot[1]]] as const) {
      p.pole(V(e.x, y - 1, e.z), V(e.x, e.y + 1.2, e.z), 0.42, '#8a5a3c', 6); p.ball(0.6, '#e2533f', { x: e.x, y: e.y + 1.4, z: e.z }, 2);
      if (y <= 0) { p.ball(1, C.HOUSES[1], { x: e.x, y: 0.4, z: e.z, sx: 2.4, sy: 1, sz: 6 }, 2); p.box(2.4, 1.6, 2.6, C.HOUSES[0], { x: e.x, y: 1.7, z: e.z + 2 }); }
    }
    for (let k = -1; k <= 1.01; k += 0.2) pts.push(V((a.x + b.x) / 2 + (b.x - a.x) / 2 * k, a.y - 1.4 * (1 - k * k), (a.z + b.z) / 2 + (b.z - a.z) / 2 * k));
    p.tube(pts, 0.12, C.ROPE, 12, 4);
  }
  return p.build();
}
function boats() {
  const p = new Parts(), r = L.rng(5);
  for (let i = 0; i < 12; i++) {
    const z = 460 - i * 52, x = L.fjord(z) + (i % 3 - 1) * 24 + 5;
    p.frame.makeRotationY(r() * 1.5).setPosition(x, 0, z);
    p.ball(1, C.HOUSES[i % 4], { y: 0.6, sx: 1.5, sz: 5 }); p.box(1.6, 1.8, 2.2, '#eee8dc', { y: 2, z: 1 }); p.cyl(0.12, 0.12, 6, '#4a3a30', { y: 4, z: -1 }, 5);
  }
  return p.build();
}

export class Village {
  private trash: { dispose(): void }[] = [];
  /** `shade` is where the land keeps the sun off, from island.ts. */
  constructor(scene: Scene, shade: DataTexture) {
    for (const g of [village(), boats()]) { const m = new Mesh(g, painted({ vertexColors: true, shade: { value: shade } })); m.castShadow = m.receiveShadow = true; scene.add(m); this.trash.push(g, m.material as Material); }
  }
  /** Every frame. `time` stops for nobody, and goes slower for whoever has asked for less motion. */
  update(_time: number, _dt: number, _cam: Vector3) {}
  dispose() { for (const t of this.trash) t.dispose(); }
}
