import { CanvasTexture, DirectionalLight, HemisphereLight, MeshBasicMaterial, PCFShadowMap, PerspectiveCamera, Scene as Stage, Vector3 } from 'three';
import { Boxes } from '../../kit/three/boxes.ts';
import { Display } from '../../kit/three/display.ts';
import { Quality, type Lighting } from '../../kit/three/quality.ts';
import type { Rig } from '../../kit/three/rig.ts';
import { saving } from '../../kit/canvas/battery.ts';
import { Camera, FOV } from './camera.ts';
import { GRAVITY, GRIP, RADIUS, WIND, neighbour, target, type Mover, type Item, type World } from './physics.ts';
import type { View } from './rules.ts';
import { heightAt, LENGTH, truck, type House, type Point } from './house.ts';
import { HOUSES } from './houses/index.ts';
import { dims, need } from './items.ts';
import { stock } from './paper.ts';
import { Lot } from './lot.ts';
import { drawItem, drawMover, drawPet, drawTruck } from './models.ts';
import { print } from './lettering.ts';
import { clamp, turn } from '../../kit/math.ts';
import { Effects } from './effects.ts';

export type Project = (x: number, y: number, z: number) => Point;

function contact() {
  const c = document.createElement('canvas'); c.width = c.height = 32;
  const g = c.getContext('2d')!, wash = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  wash.addColorStop(0, '#27203b88'); wash.addColorStop(.58, '#27203b55'); wash.addColorStop(1, '#27203b00');
  g.fillStyle = wash; g.fillRect(0, 0, 32, 32);
  return new MeshBasicMaterial({ map: new CanvasTexture(c), transparent: true, depthWrite: false });
}

function ring(r: Rig, radius: number, c: string) {
  for (let i = 0; i < 20; i++) r.push().ry(i * Math.PI / 10).box(radius * .34, .034, .085, c, 0, 0, radius).pop();
}

function grip(m: Mover, i: Item) {
  const c = Math.cos(i.a), s = Math.sin(i.a), a = Math.cos(m.face), b = Math.sin(m.face);
  const x = i.x + m.hx * c - m.hy * s - m.x, y = i.y + m.hy * c + m.hx * s - m.y;
  if (Math.hypot(x, y) > RADIUS + GRIP + .1 || Math.abs(i.z - m.z) > 1.7) return;
  return { x: a * x + b * y, z: a * y - b * x, y: i.z - m.z + Math.min(.64, dims(i).h * .6) };
}

function arc(r: Rig, m: Mover, i: Item, h: House, tail: number) {
  const v = 3 + 4 * m.wind / WIND;
  for (let j = 1; j < 25; j++) {
    const t = j * .07, x = i.x + v * t * Math.cos(m.face), y = i.y + v * t * Math.sin(m.face);
    const z = i.z + 4.15 * t - GRAVITY * t * t / 2;
    if (z < heightAt(h, x, y, tail)) break;
    r.box(.12, .12, .12, '#fffbd6', x, z, y);
  }
}

function paw(r: Rig, color: string) {
  r.box(.28, .2, .04, color, 0, -.08);
  for (const s of [-1, 1]) {
    r.box(.095, .13, .04, color, s * .18, .055);
    r.box(.09, .13, .04, color, s * .063, .15);
  }
}

function poster(r: Rig, h: House) {
  const kerb = h.ground.find(g => g.kind === 'road')?.y0 ?? h.truck.y - 1.5;
  r.reset().move(1.1, 0, kerb).up(.11, 1.7, .11, '#ad6f3a');
  r.move(0, 1.32, .08).rx(-.58).rz(-.08).box(1.32, 1.36, .065, '#fff4d0');
  r.box(1.26, .47, .03, '#d83236', 0, .39, .05);
  print(r.push().move(.035, .39, .08), 'LOST', .069, '#ffffff'); r.pop();
  paw(r.push().move(0, -.24, .066).scale(1.48), '#322139'); r.pop();
  r.box(.42, .14, .04, '#dba865', 0, .68, .06);
}

function cabArrow(r: Rig, p: Point, t: number) {
  r.reset().move(p.x, 1.49 + .11 * Math.sin(t * 5), p.y + .32).rx(-.78);
  for (const edge of [true, false]) {
    const c = edge ? '#193c41' : '#fff42a', w = edge ? .28 : .17;
    r.box(w, .97, .04, c, 0, .53);
    for (const s of [-1, 1]) r.push().move(s * .205, .24, 0).rz(s * .79).box(.65, w, .04, c).pop();
    r.move(0, 0, .05);
  }
}

export class Scene {
  graphics: Lighting = 'Auto';
  private glances = new Map<number, number>();
  private jolts = new Map<number, number>();
  private display: Display;
  private stage = new Stage();
  private sun = new DirectionalLight('#fff1cf', 2.32);
  private quality = new Quality();
  private cam = new PerspectiveCamera(FOV, 1, .5, 600);
  private camera: Camera;
  private v = new Vector3();
  private paper = stock('paper', true);
  private shade = contact();
  private boxes = new Boxes(4000, this.paper);
  private shadows = new Boxes(128, this.shade);
  private effects = new Effects();
  private reduced = matchMedia('(prefers-reduced-motion: reduce)');
  private lot?: Lot;
  private house?: House;
  private t = 0;
  constructor(canvas: HTMLCanvasElement, clipboard = true) {
    this.camera = new Camera(clipboard);
    this.display = new Display({ canvas, antialias: true });
    const gl = this.display.gl, s = this.sun;
    gl.setClearColor('#18675d'); gl.shadowMap.type = PCFShadowMap;
    s.castShadow = true; s.shadow.mapSize.set(1536, 1536); s.shadow.radius = 3;
    s.shadow.bias = -.00032; s.shadow.normalBias = .024;
    Object.assign(s.shadow.camera, { left: -19, right: 19, top: 19, bottom: -19, near: 1, far: 85 });
    this.boxes.mesh.castShadow = this.boxes.mesh.receiveShadow = true;
    this.stage.add(s, s.target, new HemisphereLight('#e1efff', '#b5a2ae', 1.89), this.boxes.mesh, this.shadows.mesh);
  }
  get lost() { return this.display.lost; }
  events(view: View) {
    if (this.reduced.matches || this.lost) return;
    this.effects.add(view, HOUSES[view.house]);
    for (const e of view.events) {
      if (e.e === 'thud' || e.e === 'fall' || e.e === 'throw') this.jolts.set(e.item, this.t);
    }
  }
  private glance(i: Item, w: World, dt: number) {
    // The local nose points along +z. Turn towards the nearest turned back.
    let yaw = this.glances.get(i.id) ?? -i.a, nearest = Infinity;
    for (const m of w.movers) {
      if (m.wet || m.cab) continue;
      const dx = m.x - i.x, dy = m.y - i.y, d = dx * dx + dy * dy;
      if (d >= nearest || dx * Math.cos(m.face) + dy * Math.sin(m.face) <= 0) continue;
      nearest = d;
      yaw = Math.atan2(dx, dy);
    }
    const was = this.glances.get(i.id) ?? -i.a;
    const next = was + clamp(turn(yaw - was), -dt * 1.8, dt * 1.8);
    this.glances.set(i.id, next);
    return next;
  }
  frame(w: World, view: View, dt: number, me: number, bar = 0) {
    const d = this.display, width = d.canvas.clientWidth, height = d.canvas.clientHeight, q = this.quality;
    if (!width || !height || d.lost) return;
    const limit = q.level === 'High' ? 1.75 : 1.25;
    q.frame(dt, this.graphics, saving(), devicePixelRatio || 1, limit);
    d.fit(width, height, Math.min(q.ratio, limit), this.cam);
    const low = q.level === 'Low', quiet = this.reduced.matches;
    d.gl.shadowMap.enabled = !low;
    const h = HOUSES[view.house], mine = w.movers.find(m => m.id === me);
    if (h !== this.house || !this.lot) {
      this.lot?.dispose(); this.house = h; this.lot = new Lot(h); this.stage.add(this.lot);
      this.sun.position.set(h.w / 2 - 14, 25, h.h / 2 - 10);
      this.sun.target.position.set(h.w / 2, 0, h.h / 2);
      const reach = Math.max(19, Math.hypot(h.w, h.h) / 2 + 2.5), { shadow } = this.sun;
      Object.assign(shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach });
      shadow.camera.updateProjectionMatrix();
    }
    this.lot.panels(h, view.world.panels);
    const tail = w.truck.x, ty = h.truck.y;
    const pullback = view.phase === 'over' ? 1 : view.phase === 'away' && !quiet ? Math.max(0, 1 - view.left / 2.4) : 0;
    const eye = this.camera.place(h, width, height, dt, mine, quiet ? 0 : tail - h.truck.x, pullback, bar);
    this.cam.position.set(eye.x, eye.z, eye.y); this.cam.rotation.x = eye.pitch;
    if (!quiet) this.t += dt;
    const t = quiet ? 0 : this.t;
    const r = this.boxes.rig, shadow = this.shadows.rig;
    this.boxes.begin(); this.shadows.begin();
    drawTruck(r.reset().move(tail, 0, ty), t, 1 - Math.min(1, w.truck.go * 2), h.bed);
    const extra = (h.bed ?? LENGTH) - LENGTH;
    shadow.reset().box(9.6 + extra, .005, 3.9, '#ffffff', tail + 3.6 + extra / 2, .018, ty);
    if (view.keys && view.phase === 'play') cabArrow(r, truck(h, tail).door, t);
    if (view.pet === 'lost') poster(r, h);
    if (mine?.hold && !(w.truck.go && mine.aboard)) {
      for (const s of [-1, 1]) r.reset().move(tail - 1, .48, ty + 1.22 * s).rz(.423).box(2.22, .06, .11, '#ffff78');
    }
    const near = mine && !mine.hold && !mine.flat && !mine.cab ? target(w, mine, h) : undefined;
    for (const i of w.items) {
      if (i.wet) continue;
      const k = dims(i);
      const speed = quiet ? 0 : Math.min(1, Math.hypot(i.vx, i.vy) / 4);
      const floor = heightAt(h, i.x, i.y, tail);
      shadow.reset().move(i.x, floor + .025, i.y).ry(-i.a).box(k.l * 1.45 + .3, .005, k.d * 1.45 + .3, '#ffffff');
      r.reset().move(i.x, i.z + .03 * speed * Math.abs(Math.sin(14 * t)), i.y).ry(-i.a);
      if (i === near) {
        const pad = .5 + .05 * Math.sin(t * 6), a = k.l + pad, b = k.d + pad;
        // A dark backing keeps the yellow tape legible on butter and sky paper.
        for (const s of [-1, 1]) for (const backing of [true, false]) {
          const thick = backing ? .26 : .16, y = backing ? .125 : .17, c = backing ? '#163c42' : '#ffff35';
          r.box(a + thick, .045, thick, c, 0, y, s * b / 2).box(thick, .045, b, c, s * a / 2, y);
        }
      }
      if (i.stuck) for (const s of [-1, 1]) for (const a of [-1, 1])
        r.push().move(s * (k.l / 2 + .44), .17, a * .13).ry(s * a * .72).box(.39, .05, .09, '#ff4032').pop();
      r.rz(speed * .045 * Math.sin(13 * t) + (i.stuck && !quiet ? .05 * Math.sin(42 * t) : 0));
      if (k.name === 'gnome' && !quiet) r.ry(i.a + this.glance(i, w, dt));
      if (speed) for (let j = 3; j < 6; j++) r.m[j] *= 1 + .03 * speed * Math.sin(t * 18);
      const hp = view.world.items.find(a => a.id === i.id)?.hp ?? i.hp;
      if (k.name === 'fishbowl') {
        const carrier = w.movers.find(m => m.hold === i.id);
        const angle = Math.hypot(i.vx, i.vy) > .3 ? Math.atan2(i.vy, i.vx) : carrier?.face ?? 0;
        const dart = quiet ? 0 : Math.max(0, 1 - (t - (this.jolts.get(i.id) ?? -1)) * 2);
        drawItem(r.ry(i.a), { ...i, hp, fish: { angle, dart } }, t);
      } else drawItem(r, hp === i.hp ? i : { ...i, hp }, t);
      if (mine?.hold === i.id && mine.wind) arc(r.reset(), mine, i, h, tail);
    }
    for (const m of w.movers) {
      if (m.wet || m.cab) continue;
      const i = m.hold && !(w.truck.go && m.aboard) ? w.items.find(i => i.id === m.hold) : undefined;
      const hands = i && grip(m, i);
      const strain = i && w.movers.filter(p => p.hold === i.id).length < need(i, w.movers.length);
      shadow.reset().box(1.17, .005, 1.02, '#ffffff', m.x, heightAt(h, m.x, m.y, tail) + .028, m.y);
      r.reset().move(m.x, m.z, m.y);
      if (m === mine) { ring(r.push().move(0, .087, 0), .53, '#ffffff'); r.pop(); }
      if (m.flat) for (let j = 0; j < 3; j++) {
        r.push().ry(2.094 * j + 6 * t).move(.43, .55, 0);
        for (let k = 0; k < 3; k++) r.box(.29, .065, .07, '#ffcf15').ry(Math.PI / 3);
        r.pop();
      }
      drawMover(r.ry(-m.face), { ...m, hands, hold: hands ? m.hold : 0, strain: !!hands && strain, cheer: view.phase === 'over' }, t);
    }
    if (w.pet) {
      const p = w.pet;
      r.reset().move(p.x, p.z, p.y);
      if (!p.by) {
        if (p.mood === 'sleep') {
          for (let j = 0; j < 2; j++) {
            print(r.push().move(.33 + j * .32, .82 + j * .39, 0).rx(-.8), 'Z', .078 + .015 * j, '#35245a');
            r.pop();
          }
        } else {
          ring(r.push().move(0, .08, 0), .73, '#ff2889'); r.pop();
          r.push().move(.56, .15, .55).rx(-.9);
          r.box(.57, .54, .05, '#ff2889'); paw(r.move(0, 0, .06), '#ffffff'); r.pop();
        }
      }
      drawPet(r.ry(-p.face).scale(1.25), p, t);
    }
    if (w.mods.neighbour > 0) {
      const p = neighbour(h);
      r.reset().move(p.x, heightAt(h, p.x, p.y, tail), p.y);
      r.up(.71, 1.11, .54, '#a05eba').box(.76, .13, .57, '#efacda', 0, .58).box(.53, .49, .49, '#ecaa71', 0, 1.32);
      r.box(.64, .23, .53, '#eee4f3', 0, 1.57).box(.22, .22, .22, '#eee4f3', 0, 1.79);
      for (const s of [-1, 1]) r.limb(s * .32, 1, 0, s * .53, 1.36, .19, .21, '#b071db').box(.09, .06, .05, '#271e39', s * .12, 1.31, .25);
    }
    if (!quiet) this.effects.draw(r, h, dt, t, w.mods.note === 'rain', w.truck.go || view.driver ? tail : 0, low);
    this.boxes.end(); this.shadows.end();
    d.gl.render(this.stage, this.cam);
  }
  toScreen(x: number, y: number, z: number): Point {
    const p = this.v.set(x, z, y).project(this.cam);
    return { x: (1 + p.x) * this.display.w / 2, y: (1 - p.y) * this.display.h / 2 };
  }
  dispose() {
    this.lot?.dispose(); this.sun.dispose();
    this.paper.map?.dispose(); this.shade.map?.dispose();
    this.shadows.dispose(); this.boxes.dispose(); this.display.dispose();
  }
}
