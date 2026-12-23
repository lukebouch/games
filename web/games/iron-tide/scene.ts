import * as T from 'three';
import { cruiser, island } from './models.ts';
import { oneOf, preference } from '../../kit/input/store.ts';
import { surface } from './surfaces.ts';
import { ocean, seaLevel } from './ocean.ts';
import { post } from './post.ts';
import { hdr } from './hdr.ts';
import { arc, islands, wrap } from './physics.ts';
import { clamp, lerp } from '../../kit/math.ts';
import { RESPAWN, type Event, type Ship, type View } from './rules.ts';
import { seabed, DEPTH } from './seabed.ts';
import { Display } from '../../kit/three/display.ts';
import { LIGHTING, Quality } from '../../kit/three/quality.ts';
import type { Option } from '../../kit/game.ts';
import { saving } from '../../kit/canvas/battery.ts';

const { smoothstep } = T.MathUtils;
// The wreck comes to rest just before the countdown expires.
const descent = (s: Ship) => s.sunk ? Math.min(1, (RESPAWN - s.sunk) / (RESPAWN - 0.5)) : 0;

const drop = (down: number) => (DEPTH - 1.8) * smoothstep(down, 0, 1);

export function world(stage: HTMLElement, signal: AbortSignal, coast: boolean) {
  // Software rasterizers have to transform every triangle on the CPU.
  const probe = document.createElement('canvas').getContext('webgl2');
  const debug = probe?.getExtension('WEBGL_debug_renderer_info');
  const software = !!debug && /swiftshader|llvmpipe|software/i.test(probe!.getParameter(debug.UNMASKED_RENDERER_WEBGL));
  probe?.getExtension('WEBGL_lose_context')?.loseContext();
  const display = new Display({ antialias: !software, powerPreference: 'high-performance' }),
    renderer = display.gl;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.89;
  renderer.shadowMap.type = T.PCFShadowMap;
  const canvas = renderer.domElement;
  canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%';
  canvas.setAttribute('aria-label', 'Iron Tide — third-person view over the stern');
  stage.append(canvas);
  const levels = LIGHTING;
  // Auto starts where this device is likely to keep up, then follows how fast frames come.
  const tiers = new Quality({ start: software ? 'Low' : 'High', most: 2 });
  const coarse = matchMedia('(pointer: coarse)');
  const settings = preference('iron-tide.graphics', 'Auto', oneOf(...levels));
  let chosen = settings.get();
  /** For the settings dialog, under Iron Tide. Battery saver holds it at Low. */
  const graphics: Option = {
    kind: 'choice', label: 'Graphics', choices: levels, title: 'Auto adjusts graphics to keep play smooth', locked: () => saving() && 'Battery saver uses low graphics',
    get: () => (saving() ? 'Low' : chosen), set: v => { const level = oneOf(...levels)(v); if (level) settings.set(chosen = level); },
  };
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(54, 1, 0.3, 1800);
  const sun = new T.DirectionalLight(0xffe0ab, 3.5);
  sun.position.set(-43, 32, -86);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, { left: -48, right: 48, top: 48, bottom: -48, near: 0.5, far: 190 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.normalBias = 0.045;
  sun.shadow.bias = -0.00016;
  scene.add(sun, sun.target, new T.HemisphereLight(0xd6eaff, 0x64809a, 1.58));
  // The light's own axes, to move the shadow in whole texels so its edges don't crawl as the ship moves.
  const toSun = new T.Vector3(-43, 32, -86),
    across = new T.Vector3().crossVectors(toSun, new T.Vector3(0, 1, 0)).normalize(),
    upward = new T.Vector3().crossVectors(across, toSun).normalize(),
    centre = new T.Vector3();
  const effects = post(renderer),
    screen = hdr(canvas, renderer.getContext() as WebGL2RenderingContext);
  const land = coast ? islands : [];
  const sea = ocean(scene, land, software, renderer);
  const paint = surface('paint'),
    timber = surface('timber'),
    rock = surface('rock');
  const hills = land.map(([x, z, r]) => island(x, z, r, software, rock));
  if (hills.length) scene.add(...hills);
  const bottom = seabed(scene, rock);
  const model = cruiser(paint, timber);
  const ships = Array.from({ length: 8 }, () => model.clone());
  scene.add(...ships);
  const shellRadius = 0.24;
  const rounds = new T.InstancedMesh(
    new T.SphereGeometry(shellRadius, 8, 6).scale(1, 2, 1),
    new T.MeshBasicMaterial({ color: new T.Color(0xffdf75).multiplyScalar(5) }), 64,
  );
  const trails = new T.InstancedMesh(
    new T.ConeGeometry(0.19, 4, 6).rotateX(Math.PI).translate(0, -2, 0),
    new T.MeshBasicMaterial({ color: 0xff832f, transparent: true, opacity: 0.8, depthWrite: false }), 64,
  );
  rounds.frustumCulled = trails.frustumCulled = false;
  const pose = new T.Object3D(), up = new T.Vector3(0, 1, 0), direction = new T.Vector3();
  scene.add(rounds, trails);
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
    glow = 1,
  ) {
    const p = particles[index++ % particles.length];
    p.sprite.position.set(x, y, z);
    p.sprite.material.color.setHex(color).multiplyScalar(glow);
    p.spray = spray;
    p.opacity = opacity;
    p.sprite.material.rotation = spray ? Math.random() - 0.5 : Math.random() * 6.28;
    p.v.set((Math.random() - 0.5) * spread + 1, Math.random() * spread + 0.8, (Math.random() - 0.5) * spread);
    if (spray) p.v.y = 8 * life + Math.random() * spread;
    p.life = p.duration = life;
    p.size = size;
  }
  function event(e: Event, focusId: number) {
    const blast = e.e === 'sink',
      fire = e.e === 'fire',
      splash = e.e === 'splash';
    if (e.id === focusId && !splash) shake = Math.max(shake, fire ? 0.17 : 0.5);
    if (!splash) {
      flash.position.set(e.x, e.h + 1, e.y);
      flash.intensity = blast ? 850 : 260;
    }
    for (let i = 0; i < (blast ? 36 : splash ? 9 : 6); i++) {
      const flame = i % 2 === 0;
      puff(
        e.x,
        e.h,
        e.y,
        splash ? 0xffffff : flame ? 0xff9c25 : 0x39393b,
        splash ? 1 + Math.random() * 2 : blast ? 17 : fire ? 3 : 5,
        splash ? 0.8 : (flame ? 0.28 : 1.2) * (blast ? 2 : 1),
        blast ? 14 : 7,
        splash,
        1,
        flame && !splash ? 3.5 : 1,
      );
    }
  }
  /** `look` turns the camera that far round the ship, clockwise from over the stern. */
  function draw(v: View, me: Ship, look: number, t: number, dt: number) {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h || display.lost) return;
    const saver = saving();
    if (!software) tiers.start = coarse.matches ? 'Medium' : 'High';
    const limit = () => {
      const pixels = tiers.level === 'High' ? 3000000 : tiers.level === 'Medium' ? 1400000 : software ? 172000 : 650000;
      return Math.min(tiers.level === 'High' ? 2 : 1.5, Math.sqrt(pixels / (w * h)));
    };
    tiers.frame(dt, chosen, saver, devicePixelRatio || 1, limit());
    const level = tiers.level;
    const high = level === 'High';
    renderer.shadowMap.enabled = level !== 'Low';
    const texels = high ? 2048 : 1024;
    if (sun.shadow.mapSize.x !== texels) {
      sun.shadow.mapSize.set(texels, texels);
      sun.shadow.map?.dispose();
      sun.shadow.map = null;
    }
    if (display.fit(w, h, Math.min(tiers.ratio, limit()))) {
      camera.fov = w < h ? 68 : 54;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    }
    // Dive alongside the hull, then rise a little above it to show the landing.
    const down = descent(me),
      dive = smoothstep(down, 0, 0.32),
      settle = smoothstep(down, 0.58, 1);
    const a = me.angle + look + 1.25 * smoothstep(down, 0, 0.84);
    const back = lerp(w < h ? 39 : 34, Math.max(28, (w < h ? 26 : 35) / camera.aspect), dive);
    const x = me.x - Math.sin(a) * back,
      z = me.y + Math.cos(a) * back;
    const bob = Math.sin(t * 1.5) * 0.21 + shake * (Math.random() - 0.5);
    const depth = -drop(down) * dive;
    camera.position.set(x, depth + lerp(14 + bob, 0.8 + settle * 8, dive), z);
    camera.lookAt(me.x + Math.sin(a) * 15 * (1 - dive), depth + (2.3 - settle) * dive, me.y - Math.cos(a) * 15 * (1 - dive));
    shake *= Math.exp(-dt * 8);
    const submerged = camera.position.y < 0;
    const texel = 96 / texels;
    centre.set(me.x, depth, me.y);
    const along = centre.dot(across),
      rise = centre.dot(upward);
    centre.addScaledVector(across, Math.round(along / texel) * texel - along).addScaledVector(upward, Math.round(rise / texel) * texel - rise);
    sun.target.position.copy(centre);
    sun.position.copy(centre).add(toSun);
    sun.color.setHex(submerged ? 0x69dbff : 0xffe0ab);
    flash.intensity *= Math.exp(-dt * 12);
    // Keep the camera at its height and see through any island it passes over, so land never moves the view.
    hills.forEach((hill, i) => {
      hill.visible = !submerged;
      if (submerged) return;
      const [u, b, r] = land[i];
      const opacity = clamp((Math.hypot(x - u, z - b) - r * 0.85) / (r * 0.3), 0.18, 1);
      const material = hill.material as T.MeshStandardMaterial;
      material.transparent = opacity < 1;
      material.opacity = opacity;
      material.depthWrite = opacity === 1;
    });
    for (const m of ships) m.visible = false;
    for (const s of v.players) {
      const m = ships[s.slot],
        down = descent(s);
      m.visible = true;
      const dx = Math.sin(s.angle),
        dz = -Math.cos(s.angle);
      const sample = (forward: number, right: number) => seaLevel(s.x + dx * forward - dz * right, s.y + dz * forward + dx * right, t);
      const bow = sample(10, 0),
        stern = sample(-10, 0),
        port = sample(0, -2),
        starboard = sample(0, 2);
      const afloat = 1 - smoothstep(down, 0, 0.3);
      const y = afloat * (bow + stern + port + starboard) / 4;
      // The bow goes down first. Level out as the keel reaches the sand, still listing to port.
      const pitch = -0.45 * Math.sin(Math.PI * down) ** 2;
      m.position.set(s.x, y - drop(down), s.y);
      const roll = 0.94 * smoothstep(down, 0, 0.95);
      m.rotation.set(afloat * (bow - stern) / 20 + pitch, -s.angle, afloat * (starboard - port) / 8 + roll, 'YXZ');
      // The aft guns can't turn as far forward as the forward guns can.
      for (const gun of m.children)
        if (gun.userData.aft !== undefined) {
          gun.rotation.y = -(gun.userData.aft ? Math.PI + clamp(wrap(s.turret - Math.PI), -arc, arc) : s.turret);
          gun.children[0].rotation.x = Math.max(0.04, s.elevation);
        }
      if (s === me && down > 0.94 && down < 1 && t - lastSmoke > 0.13) {
        // Kick up silt along the low side of the hull on contact.
        for (let i = 0; i < 10; i++) {
          const z = Math.random() * 22 - 11;
          puff(s.x + dx * z + dz * 2, -DEPTH, s.y + dz * z - dx * 2, 0x89aaa7, 5, 1.1, 2, false, 0.4);
        }
      }
      if (!s.sunk && t - lastSmoke > 0.13) {
        if (s.hp <= 60) {
          const x = s.x - dx * 6, z = s.y - dz * 6;
          puff(x, y + 3, z, 0x242326, s.hp <= 30 ? 5 : 3, 1.9, 4, false, 0.75);
          if (s.hp <= 30) puff(x, y + 2.8, z, 0xff6414, 3, 0.42, 5);
        }
        for (const z of [0.65, 2.87]) puff(s.x - dx * z, y + 5.8, s.y - dz * z, 0x495057, 2.3, 1.65, 1.4, false, 0.43);
        if (s.speed > 7 && (high || s === me)) {
          for (const side of [-1, 1]) {
            puff(s.x + dx * 11 - dz * side * 1.65, bow, s.y + dz * 11 + dx * side * 1.65, 0xe1f7ff, 1.5, 0.43, 2.5, true);
          }
        }
      }
    }
    if (t - lastSmoke > 0.13) lastSmoke = t;
    rounds.count = trails.count = v.shots.length;
    // Keep a distant shell at least two pixels across, even on the low-resolution canvas.
    const focal = Math.min(h, canvas.height) * camera.projectionMatrix.elements[5] / 2;
    v.shots.forEach((b, i) => {
      pose.position.set(b.x, b.z, b.y);
      pose.scale.setScalar(Math.max(1, pose.position.distanceTo(camera.position) / (focal * shellRadius)));
      pose.quaternion.setFromUnitVectors(up, direction.set(b.dx, b.dz, b.dy).normalize());
      pose.updateMatrix();
      rounds.setMatrixAt(i, pose.matrix);
      trails.setMatrixAt(i, pose.matrix);
    });
    rounds.instanceMatrix.needsUpdate = trails.instanceMatrix.needsUpdate = true;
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
    bottom.update(me, depth, t, submerged);
    sea.update(t, v.players, me, high, submerged);
    if (level === 'Low') {
      screen.output(false);
      renderer.setRenderTarget(null);
      renderer.render(scene, camera);
    } else {
      effects.render(scene, camera, high ? 6 : 4, screen.output(true));
      screen.present();
    }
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
    rock.dispose();
    sun.shadow.dispose();
    sea.dispose();
    effects.dispose();
    screen.dispose();
    display.dispose();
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
  return { draw, event, pick, camera, canvas, graphics };
}
