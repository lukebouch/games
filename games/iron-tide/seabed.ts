import * as T from 'three';
import type { Ship } from './rules.ts';

export const DEPTH = 34;

/** A patch of rippled sand under the wreck, with air escaping from the deck. */
export function seabed(scene: T.Scene, rock: T.Texture) {
  const group = new T.Group();
  scene.add(group);
  const floor = new T.PlaneGeometry(200, 200, 128, 128).rotateX(-Math.PI / 2);
  const p = floor.attributes.position;
  const colors = new Float32Array(p.count * 3);
  function height(x: number, z: number) {
    const edge = T.MathUtils.smoothstep(Math.hypot(x, z * 0.3), 5, 22);
    return edge * (1.3 * Math.sin(x * 0.18 + Math.cos(z * 0.23)) + Math.cos(z * 0.34));
  }
  const sandColor = new T.Color(0xb8ac99);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i);
    p.setY(i, height(x, z));
    floor.attributes.uv.setXY(i, x / 14, (z + Math.sin(x * 0.7 + Math.sin(z))) / 12);
    const shade = T.MathUtils.smoothstep(Math.hypot(x + 1, z * 0.28), 2, 5);
    sandColor.clone().multiplyScalar((0.2 + shade * 0.8) * (0.75 + Math.random() * 0.25)).toArray(colors, i * 3);
  }
  floor.setAttribute('color', new T.BufferAttribute(colors, 3));
  floor.computeVertexNormals();
  const sand = new T.Mesh(floor, new T.MeshStandardMaterial({ vertexColors: true, roughness: 1, map: rock }));
  sand.receiveShadow = true;
  group.add(sand);

  const rocks = new T.InstancedMesh(new T.DodecahedronGeometry(1), new T.MeshStandardMaterial({ color: 0x677574, map: rock }), 160);
  const spot = new T.Object3D();
  for (let i = 0; i < rocks.count; i++) {
    const angle = Math.random() * Math.PI * 2, radius = 6 + Math.random() * 30;
    const x = Math.sin(angle) * radius, z = Math.cos(angle) * radius * 2.6;
    const size = 0.25 + Math.random() ** 4 * 2;
    spot.position.set(x, height(x, z), z);
    spot.scale.set(size * 1.5, size, size);
    spot.rotation.set(Math.random(), angle, Math.random());
    spot.updateMatrix();
    rocks.setMatrixAt(i, spot.matrix);
  }
  group.add(rocks);

  const bubbles = new T.InstancedMesh(new T.SphereGeometry(1, 8, 6), new T.MeshPhongMaterial({
    color: 0x86ecff, emissive: 0x246478, specular: 0xffffff, shininess: 12,
    transparent: true, opacity: 0.55, depthWrite: false, blending: T.AdditiveBlending,
  }), 180);
  bubbles.frustumCulled = false;
  group.add(bubbles);
  const air = Array.from({ length: bubbles.count }, () => ({
    x: Math.random() * 5 - 3.5, z: Math.random() * 20 - 10,
    size: 0.035 + Math.random() ** 3 * 0.19, speed: 0.65 + Math.random() * 0.35, phase: Math.random(),
  }));
  return {
    update(me: Ship, y: number, t: number, submerged: boolean) {
      group.visible = submerged;
      if (!submerged) return;
      group.position.set(me.x, -DEPTH, me.y);
      group.rotation.y = -me.angle;
      air.forEach(({ x, z, size, speed, phase }, i) => {
        const age = (t * speed + phase) % 1;
        spot.position.set(x + Math.sin(t * 3 + z) * age, DEPTH + y + 1 + age * 19, z + age * Math.sin(x + t));
        spot.scale.setScalar(size * Math.sin(Math.PI * age));
        spot.updateMatrix();
        bubbles.setMatrixAt(i, spot.matrix);
      });
      bubbles.instanceMatrix.needsUpdate = true;
    },
  };
}
