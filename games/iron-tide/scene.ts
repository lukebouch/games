import * as T from 'three';
import { cruiser, island } from './models.ts';
import { ocean } from './ocean.ts';
import { arc, islands, wrap } from './physics.ts';
import { clamp } from '../../kit/math.ts';
import type { Event, Ship, View } from './rules.ts';

export function world(stage: HTMLElement, signal: AbortSignal, coast: boolean) {
  // Software rasterizers have to transform every triangle on the CPU.
  const probe = document.createElement('canvas').getContext('webgl2');
  const debug = probe?.getExtension('WEBGL_debug_renderer_info');
  const software = !!debug && /swiftshader|llvmpipe|software/i.test(probe!.getParameter(debug.UNMASKED_RENDERER_WEBGL));
  probe?.getExtension('WEBGL_lose_context')?.loseContext();
  const renderer = new T.WebGLRenderer({ antialias: !software, powerPreference: 'high-performance' });
  const canvas = renderer.domElement;
  canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%';
  canvas.setAttribute('aria-label', 'Iron Tide — third-person view over the stern');
  stage.append(canvas);
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(54, 1, 0.3, 1800);
  scene.fog = new T.FogExp2(0xcadbe1, 0.0031);
  const sun = new T.DirectionalLight(0xffedcd, 2.6);
  sun.position.set(-43, 32, -86);
  scene.add(sun, new T.HemisphereLight(0xe0f1ff, 0x7d98b0, 1.65));
  const land = coast ? islands : [];
  const sea = ocean(scene, land, software);
  for (const [x, z, r] of land) scene.add(island(x, z, r, software));
  const model = cruiser();
  const ships = Array.from({ length: 8 }, () => model.clone());
  scene.add(...ships);
  const rounds = new T.InstancedMesh(new T.SphereGeometry(0.38, 8, 6), new T.MeshBasicMaterial({ color: 0xffdf75 }), 32);
  rounds.frustumCulled = false;
  scene.add(rounds);
  const smoke = document.createElement('canvas');
  smoke.width = smoke.height = 64;
  const brush = smoke.getContext('2d')!,
    fade = brush.createRadialGradient(32, 32, 1, 32, 32, 32);
  fade.addColorStop(0, '#fff');
  fade.addColorStop(0.55, '#ffffff99');
  fade.addColorStop(1, '#ffffff00');
  brush.fillStyle = fade;
  brush.fillRect(0, 0, 64, 64);
  const map = new T.CanvasTexture(smoke);
  const particles = Array.from({ length: 180 }, () => {
    const sprite = new T.Sprite(new T.SpriteMaterial({ map, depthWrite: false }));
    sprite.visible = false;
    scene.add(sprite);
    return { sprite, v: new T.Vector3(), life: 0, duration: 1, size: 1 };
  });
  let index = 0,
    shake = 0,
    lastSmoke = 0;
  function puff(x: number, y: number, z: number, color: number, size: number, life: number, spread: number) {
    const p = particles[index++ % particles.length];
    p.sprite.position.set(x, y, z);
    p.sprite.material.color.setHex(color);
    p.v.set((Math.random() - 0.5) * spread + 1, Math.random() * spread + 0.8, (Math.random() - 0.5) * spread);
    p.life = p.duration = life;
    p.size = size;
  }
  function event(e: Event, s: Ship, focusId: number) {
    const blast = e.e === 'sink',
      fire = e.e === 'fire',
      splash = e.e === 'splash';
    if (e.id === focusId && !splash) shake = fire ? 0.17 : 0.5;
    const way = s.angle + s.turret,
      x = e.x + (fire ? Math.sin(s.angle) * -4 + Math.sin(way) * 5 : 0),
      z = e.y - (fire ? Math.cos(s.angle) * -4 + Math.cos(way) * 5 : 0);
    for (let i = 0; i < (blast ? 36 : 10); i++) {
      const flame = i % 2 === 0;
      puff(
        x,
        fire ? 3 : 1,
        z,
        splash ? 0xffffff : flame ? 0xff9c25 : 0x39393b,
        blast ? 17 : 6,
        splash ? 0.8 : (flame ? 0.37 : 1.6) * (blast ? 2 : 1),
        blast ? 14 : 8,
      );
    }
  }
  const focus = { x: 0, y: 0, angle: 0 };
  let following = -1;
  /** `look` turns the camera that far round the ship, clockwise from over the stern. */
  function draw(v: View, me: Ship, look: number, t: number, dt: number) {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h) return;
    const scale = Math.min(devicePixelRatio, 1.6, Math.sqrt((software ? 112000 : 1800000) / (w * h)));
    if (canvas.width !== Math.round(w * scale) || canvas.height !== Math.round(h * scale)) {
      renderer.setSize(Math.round(w * scale), Math.round(h * scale), false);
      camera.aspect = w / h;
      camera.fov = w < h ? 68 : 54;
      camera.updateProjectionMatrix();
    }
    const smooth = 1 - Math.exp(-dt * 17);
    const snap = me.slot !== following || Math.hypot(me.x - focus.x, me.y - focus.y) > 35;
    following = me.slot;
    focus.x += (me.x - focus.x) * (snap ? 1 : smooth);
    focus.y += (me.y - focus.y) * (snap ? 1 : smooth);
    focus.angle += wrap(me.angle - focus.angle) * (snap ? 1 : smooth);
    const a = focus.angle + look,
      back = w < h ? 39 : 34;
    const x = focus.x - Math.sin(a) * back,
      z = focus.y + Math.cos(a) * back;
    let lift = 0;
    for (const [u, b, r] of land) lift = Math.max(lift, (r + 10 - Math.hypot(x - u, z - b)) * 0.87);
    camera.position.set(x, 16 + lift + Math.sin(t * 1.5) * 0.21 + shake * (Math.random() - 0.5), z);
    camera.lookAt(focus.x + Math.sin(a) * 15, 0, focus.y - Math.cos(a) * 15);
    shake *= Math.exp(-dt * 8);
    for (const m of ships) m.visible = false;
    for (const s of v.players) {
      const m = ships[s.slot],
        down = s.sunk ? 4 - s.sunk : 0;
      m.visible = true;
      m.position.set(s.x, 0.21 * Math.sin(t * 1.7 + s.slot) - down * 2.5, s.y);
      m.rotation.set(0.023 * Math.sin(t * 1.47), -s.angle, 0.044 * Math.sin(t * 1.15 + s.slot) + down * 0.42, 'YXZ');
      // The aft guns can't turn as far forward as the forward guns can.
      for (const gun of m.children)
        gun.rotation.y = -(gun.userData.aft ? Math.PI + clamp(wrap(s.turret - Math.PI), -arc, arc) : s.turret);
      if (!down && t - lastSmoke > 0.13) puff(s.x, 5.9, s.y, 0x36393a, 2.8, 1.85, 1.4);
    }
    if (t - lastSmoke > 0.13) lastSmoke = t;
    rounds.count = v.shots.length;
    v.shots.forEach((b, i) => rounds.setMatrixAt(i, new T.Matrix4().makeTranslation(b.x, 3 + Math.sin(b.age * 0.74) * 2, b.y)));
    rounds.instanceMatrix.needsUpdate = true;
    for (const p of particles) {
      p.life -= dt;
      p.sprite.visible = p.life > 0;
      if (!p.sprite.visible) continue;
      p.sprite.position.addScaledVector(p.v, dt);
      p.sprite.material.opacity = p.life / p.duration;
      p.sprite.scale.setScalar(p.size * (1.4 - p.sprite.material.opacity));
    }
    sea.update(t, v.players, me);
    renderer.render(scene, camera);
  }
  signal.addEventListener('abort', () => {
    scene.traverse(o => {
      if (o instanceof T.Mesh || o instanceof T.Sprite) {
        o.geometry.dispose();
        o.material.dispose();
        if (o instanceof T.InstancedMesh) o.dispose();
      }
    });
    map.dispose();
    sea.tile.dispose();
    renderer.dispose();
    canvas.remove();
  });
  const ray = new T.Raycaster(),
    water = new T.Plane(new T.Vector3(0, 1, 0), 0),
    hit = new T.Vector3();
  /** The spot on the sea under a point on the canvas, given from -1 to 1 each way. Above the horizon, far off that way. */
  function pick(x: number, y: number) {
    ray.setFromCamera(new T.Vector2(x, y), camera);
    if (!ray.ray.intersectPlane(water, hit)) hit.copy(ray.ray.direction).multiplyScalar(1000).add(camera.position);
    return { x: hit.x, y: hit.z };
  }
  return { draw, event, pick, camera, canvas };
}
