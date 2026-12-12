import * as T from 'three';
import { cruiser, island } from './models.ts';
import { oneOf, preference } from '../../kit/input/store.ts';
import { surface } from './surfaces.ts';
import { ocean, seaLevel } from './ocean.ts';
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
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.89;
  renderer.shadowMap.type = T.PCFShadowMap;
  const canvas = renderer.domElement;
  canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%';
  canvas.setAttribute('aria-label', 'Iron Tide — third-person view over the stern');
  stage.append(canvas);
  const levels = ['Auto', 'Low', 'Medium', 'High'] as const;
  const coarse = matchMedia('(pointer: coarse)');
  const settings = preference('iron-tide.graphics', 'Auto', oneOf(...levels));
  const quality = document.createElement('select');
  quality.className = 'it-quality';
  quality.setAttribute('aria-label', 'Graphics quality');
  for (const level of levels) quality.add(new Option('Graphics · ' + level, level));
  quality.value = settings.get();
  quality.onchange = () => {
    const level = oneOf(...levels)(quality.value);
    if (level) settings.set(level);
    quality.blur();
  };
  stage.append(quality);
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(54, 1, 0.3, 1800);
  scene.fog = new T.FogExp2(0xcbdce7, 0.00245);
  const sun = new T.DirectionalLight(0xffe0ab, 3.5);
  sun.position.set(-43, 32, -86);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, { left: -48, right: 48, top: 48, bottom: -48, near: 0.5, far: 190 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.normalBias = 0.045;
  sun.shadow.bias = -0.00016;
  scene.add(sun, sun.target, new T.HemisphereLight(0xd6eaff, 0x64809a, 1.58));
  const land = coast ? islands : [];
  const sea = ocean(scene, land, software, renderer);
  const paint = surface('paint'),
    timber = surface('timber'),
    rock = coast ? surface('rock') : null;
  if (rock) for (const [x, z, r] of land) scene.add(island(x, z, r, software, rock));
  const model = cruiser(paint, timber);
  const ships = Array.from({ length: 8 }, () => model.clone());
  scene.add(...ships);
  const rounds = new T.InstancedMesh(new T.SphereGeometry(0.38, 8, 6), new T.MeshBasicMaterial({ color: 0xffdf75 }), 32);
  rounds.frustumCulled = false;
  scene.add(rounds);
  const smoke = document.createElement('canvas');
  smoke.width = smoke.height = 128;
  const brush = smoke.getContext('2d')!;
  for (let i = 0; i < 180; i++) {
    const angle = Math.random() * 2 * Math.PI,
      d = Math.random() * 45;
    const x = 64 + Math.cos(angle) * d,
      y = 64 + Math.sin(angle) * d;
    const radius = 5 + Math.random() * 14;
    const fade = brush.createRadialGradient(x, y, 0, x, y, radius);
    fade.addColorStop(0, '#ffffff88');
    fade.addColorStop(1, '#ffffff00');
    brush.fillStyle = fade;
    brush.fillRect(x - radius, y - radius, 2 * radius, 2 * radius);
  }
  const flash = new T.PointLight(0xff912e, 0, 24);
  scene.add(flash);
  const map = new T.CanvasTexture(smoke);
  const particles = Array.from({ length: 180 }, () => {
    const sprite = new T.Sprite(new T.SpriteMaterial({ map, depthWrite: false }));
    sprite.visible = false;
    scene.add(sprite);
    return { sprite, v: new T.Vector3(), life: 0, duration: 1, size: 1, spray: false, opacity: 1 };
  });
  let index = 0,
    shake = 0,
    lastSmoke = 0;
  function puff(
    x: number,
    y: number,
    z: number,
    color: number,
    size: number,
    life: number,
    spread: number,
    spray = false,
    opacity = 1,
  ) {
    const p = particles[index++ % particles.length];
    p.sprite.position.set(x, y, z);
    p.sprite.material.color.setHex(color);
    p.spray = spray;
    p.opacity = opacity;
    p.sprite.material.rotation = spray ? Math.random() - 0.5 : Math.random() * 6.28;
    p.v.set((Math.random() - 0.5) * spread + 1, Math.random() * spread + 0.8, (Math.random() - 0.5) * spread);
    if (spray) p.v.y = 8 * life + Math.random() * spread;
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
    if (!splash) {
      flash.position.set(x, 4, z);
      flash.intensity = blast ? 850 : 260;
    }
    for (let i = 0; i < (blast ? 36 : splash ? 18 : 10); i++) {
      const flame = i % 2 === 0;
      puff(
        x,
        fire ? 3 : 1,
        z,
        splash ? 0xffffff : flame ? 0xff9c25 : 0x39393b,
        splash ? 1 + Math.random() * 2 : blast ? 17 : 6,
        splash ? 0.8 : (flame ? 0.37 : 1.6) * (blast ? 2 : 1),
        blast ? 14 : 8,
        splash,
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
    const auto = software ? 'Low' : coarse.matches ? 'Medium' : 'High';
    const level = quality.value === 'Auto' ? auto : quality.value;
    const high = level === 'High';
    renderer.shadowMap.enabled = high;
    const pixels = high ? 3000000 : level === 'Medium' ? 1400000 : software ? 172000 : 650000;
    const scale = Math.min(devicePixelRatio, high ? 2 : 1.5, Math.sqrt(pixels / (w * h)));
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
    sun.target.position.set(focus.x, 0, focus.y);
    sun.position.set(focus.x - 43, 32, focus.y - 86);
    flash.intensity *= Math.exp(-dt * 12);
    const a = focus.angle + look,
      back = w < h ? 39 : 34;
    const x = focus.x - Math.sin(a) * back,
      z = focus.y + Math.cos(a) * back;
    let lift = 0;
    for (const [u, b, r] of land) lift = Math.max(lift, (r + 10 - Math.hypot(x - u, z - b)) * 0.87);
    camera.position.set(x, 14 + lift + Math.sin(t * 1.5) * 0.21 + shake * (Math.random() - 0.5), z);
    camera.lookAt(focus.x + Math.sin(a) * 15, 0, focus.y - Math.cos(a) * 15);
    shake *= Math.exp(-dt * 8);
    for (const m of ships) m.visible = false;
    for (const s of v.players) {
      const m = ships[s.slot],
        down = s.sunk ? 4 - s.sunk : 0;
      m.visible = true;
      const dx = Math.sin(s.angle),
        dz = -Math.cos(s.angle);
      const sample = (forward: number, right: number) => seaLevel(s.x + dx * forward - dz * right, s.y + dz * forward + dx * right, t);
      const bow = sample(10, 0),
        stern = sample(-10, 0),
        port = sample(0, -2),
        starboard = sample(0, 2);
      const y = (bow + stern + port + starboard) / 4;
      m.position.set(s.x, y - down * 2.5, s.y);
      m.rotation.set((bow - stern) / 20, -s.angle, (starboard - port) / 8 + down * 0.42, 'YXZ');
      // The aft guns can't turn as far forward as the forward guns can.
      for (const gun of m.children)
        if (gun.userData.aft !== undefined)
          gun.rotation.y = -(gun.userData.aft ? Math.PI + clamp(wrap(s.turret - Math.PI), -arc, arc) : s.turret);
      if (!down && t - lastSmoke > 0.13) {
        for (const z of [0.65, 2.87]) puff(s.x - dx * z, y + 5.8, s.y - dz * z, 0x495057, 2.3, 1.65, 1.4, false, 0.43);
        if (s.speed > 7 && (high || s === me)) {
          for (const side of [-1, 1]) {
            puff(s.x + dx * 11 - dz * side * 1.65, bow, s.y + dz * 11 + dx * side * 1.65, 0xe1f7ff, 1.5, 0.43, 2.5, true);
          }
        }
      }
    }
    if (t - lastSmoke > 0.13) lastSmoke = t;
    rounds.count = v.shots.length;
    v.shots.forEach((b, i) => rounds.setMatrixAt(i, new T.Matrix4().makeTranslation(b.x, 3 + Math.sin(b.age * 0.74) * 2, b.y)));
    rounds.instanceMatrix.needsUpdate = true;
    for (const p of particles) {
      p.life -= dt;
      p.sprite.visible = p.life > 0;
      if (!p.sprite.visible) continue;
      if (p.spray) p.v.y -= 19 * dt;
      p.sprite.position.addScaledVector(p.v, dt);
      p.sprite.material.opacity = (p.life / p.duration) * p.opacity;
      const size = p.size * (1.4 - p.life / p.duration);
      p.sprite.scale.set(size, p.spray ? size * 2 : size, 1);
      if (!p.spray) p.sprite.material.rotation += dt * 0.38;
    }
    sea.update(t, v.players, me, high);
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
    paint.dispose();
    timber.dispose();
    rock?.dispose();
    sun.shadow.dispose();
    sea.dispose();
    quality.remove();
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
