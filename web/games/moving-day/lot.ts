import { Group, Mesh, MeshLambertMaterial, type BufferGeometry } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Build } from '../../kit/three/build.ts';
import type { Rig } from '../../kit/three/rig.ts';
import { seeded } from '../../kit/math.ts';
import { groundAt, type House } from './house.ts';
import { grain, stock, type Stock } from './paper.ts';
import { drawPanel } from './models.ts';

function loop(r: Rig, radius: number, width: number, h: number, c: string) {
  for (let i = 0; i < 24; i++) r.push().ry(i * Math.PI / 12).box(radius * .285, h, width, c, 0, 0, radius).pop();
}

// Paper tiles laid flat so a mover or a sofa can slide right over the orange slice.
function court(r: Rig, w: number, d: number) {
  const green = '#268273', pale = '#87c79b', orange = '#f78328';
  for (const side of [-1,1]) {
    r.box(w, .012, .09, green, 0, .006, side * (d / 2 - .1));
    r.box(.09, .012, d - .29, green, side * (w / 2 - .1), .006);
    for (let i = -2; i <= 2; i++) for (let j = 0; j < 2; j++) {
      r.push().move((1.72 + j * .75) * side, .006, i * .55).ry(Math.PI / 4);
      r.box(.34, .012, .34, (j + i) % 2 ? pale : green).pop();
    }
  }
  loop(r, 1.17, .17, .025, orange);
  for (let i = 0; i < 8; i++) {
    r.push().ry(i * Math.PI / 4);
    const color = i % 2 ? '#ff962d' : '#ffb73d';
    for (let j = 0; j < 4; j++) r.box(.13 + j * .18, .016, .22, color, 0, .008, .27 + .22 * j);
    r.pop();
  }
}

function desk(r: Rig, w: number, h: number) {
  const cream = '#fff3c7', dark = '#243547';
  for (let i = 0; i <= 4 * w; i++)
    r.box(.025, .012, i % 4 ? .15 : .35, '#b0debf', i / 4, -.31, h + .42);
  for (let i = 0; i <= 4 * h; i++)
    r.box(i % 4 ? .15 : .35, .012, .025, '#b0debf', -.41, -.31, i / 4);
  r.push().move(5, -.11, h + 1.32).ry(.12);
  r.box(8, .36, .36, '#ffba25').box(8, .04, .11, '#ffdf62', 0, .18);
  r.box(.38, .39, .39, '#c7d8db', -4).box(.52, .34, .34, '#ff8394', -4.44);
  for (let i = 0; i < 7; i++) r.box(.13, .36 - .045 * i, .36 - .045 * i, i > 4 ? dark : cream, 4.06 + i * .13);
  r.pop();
  r.push().move(w + 1.52, .025, 3);
  loop(r, 1.04, .55, .68, '#ffd489'); loop(r, .75, .68 / 10, .69, cream);
  r.box(.6, .025, 1.89, '#ffd489', -.99, -.31, 1.66).pop();
  r.push().move(-1.48, -.18, 7).ry(-.13);
  r.box(1.14, .25, 12, '#fcd68a');
  for (let i = 0; i < 60; i++) r.box(i % 5 ? .17 : .42, .025, .036, dark, .32, .13, i * .2 - 6);
  r.pop();
  r.push().move(w + 1.39, -.16, 9).ry(.24);
  for (const s of [-1, 1]) {
    r.push().ry(.26 * s).box(.25, .08, 4.6, '#cddbe3', 0, s * .045, .64).pop();
    r.push().move(-.61 * s, 0, -2.08); loop(r, .53, .24, .23, '#ef5048'); r.pop();
  }
  r.box(.3, .25, .3, dark).pop();
}

export class Lot extends Group {
  private parts: BufferGeometry[] = [];
  private states: number[] = [];
  private walls?: Mesh;
  private panes = new Map<number, Mesh>();
  private glass = new MeshLambertMaterial({ color: '#6cddf3', transparent: true, opacity: .56, depthWrite: false });
  private materials = new Map<Stock, MeshLambertMaterial>();
  private material(k: Stock) {
    if (!this.materials.has(k)) this.materials.set(k, stock(k));
    return this.materials.get(k)!;
  }
  constructor(h: House) {
    super();
    const sheets = new Map<Stock, Build>();
    function sheet(k: Stock) {
      if (!sheets.has(k)) sheets.set(k, new Build());
      return sheets.get(k)!.rig;
    }
    const r = sheet('paper'), random = seeded(28);
    sheet('mat').box(220, .1, 220, '#ffffff', h.w / 2, -.38, h.h / 2);
    r.box(h.w, .27, h.h, '#c78f57', h.w / 2, -.185, h.h / 2);
    desk(r, h.w, h.h);
    h.ground.forEach((g, i) => {
      const w = g.x1 - g.x0, d = g.y1 - g.y0, x = g.x0 + w / 2, y = g.y0 + d / 2;
      const color = '#' + g.paint.toString(16).padStart(6, '0'), z = g.z - .029 + i * .003;
      if (g.kind === 'stairs') {
        const along = g.along === 'x', n = 12;
        for (let j = 0; j < n; j++) {
          const f = (j + .5) / n, height = g.z + ((g.z2 ?? 0) - g.z) * f;
          const a = along ? g.x0 + w * f : x, b = along ? y : g.y0 + d * f;
          r.up(along ? w / n : w, height, along ? d : d / n, color, a, 0, b);
          r.box(along ? .05 : w, .03, along ? d : .05, '#fff2d4', a, height, b);
        }
        return;
      }
      const k = g.kind === 'grass' || g.kind === 'road' || g.kind === 'water' ? g.kind : 'paper';
      if (g.z > 0) {
        r.up(w, g.z - .1, d, '#88a5b7', x, 0, y);
        for (let j = .2; j < g.z - .1; j += .26) r.box(w + .014, .045, d + .014, '#718a9e', x, j, y);
      }
      sheet(k).box(w, .11, d, k === 'road' ? '#495564' : color, x, z - .055, y);
      if (g.kind === 'road') for (let a = 1; a < w; a += 2.5) {
        const strip = sheet('tape').push().move(g.x0 + a, z + .015, y).ry(random() * .058 - .029);
        strip.box(1.23, .022, .205, '#ffedbe');
        for (const side of [-1, 1]) for (let j = -2; j <= 2; j++) {
          const torn = .025 + random() * .089;
          strip.box(torn, .021, .041, '#ffedbe', side * (.615 + torn / 2), 0, .041 * j);
        }
        strip.pop();
      }
      if (g.kind === 'court') {
        court(r.push().move(x, z, y), w, d);
        r.pop();
      }
      if (g.kind === 'deck') for (let j = .42; j < d; j += .42)
        r.box(w, .01, .023, '#e8ebca', x, z + .005, g.y0 + j);
      // The thin torn fringe follows the outside of the lawn only.
      if (g.kind === 'grass') for (const side of [-1, 1]) {
        for (let j = .09; j < d; j += .18) {
          const a = x + side * w / 2, b = g.y0 + j;
          if (groundAt(h, a, b) === g) sheet(k).push().move(a, z - .04, b).ry(random() - .5).box(.09 + random() * .19, .07, .22, color).pop();
        }
        for (let j = .09; j < w; j += .18) {
          const a = g.x0 + j, b = y + side * d / 2;
          if (groundAt(h, a, b) === g) sheet(k).push().move(a, z - .04, b).ry(random() - .5).box(.22, .07, .09 + random() * .19, color).pop();
        }
      }
      if (g.kind === 'grass') for (let j = 0; j < 450 * w / 28; j++) {
        const a = random() * w + g.x0, b = random() * d + g.y0;
        if (groundAt(h, a, b) !== g) continue;
        r.push().move(a, z, b).ry(j);
        for (const s of [-1, 1]) r.push().rz(s * .54).up(.052, .12, .09, j % 5 ? '#56a853' : '#dbef75').pop();
        if (j % 11 === 0) r.box(.14, .07, .14, '#fffce8', 0, .14);
        r.pop();
      }
    });
    for (const p of h.panels) if (p.kind === 'brick') {
      const w = p.x1 - p.x0, d = p.y1 - p.y0;
      sheet('edge').box(Math.max(.17, w), .013, Math.max(.17, d), '#daa668', p.x0 + w / 2, p.z0 + 1.008, p.y0 + d / 2);
    }
    for (const [k, b] of sheets) {
      const mesh = new Mesh(grain(b.geometry(), k), this.material(k));
      mesh.receiveShadow = true; mesh.castShadow = k === 'paper';
      this.add(mesh);
    }
  }
  panels(h: House, hits: number[]) {
    let changed = false;
    h.panels.forEach((p, i) => {
      if (this.states[i] === hits[i]) return;
      this.states[i] = hits[i]; changed = true;
      const b = new Build();
      if (p.kind === 'window') {
        const old = this.panes.get(i);
        if (old) { old.geometry.dispose(); old.removeFromParent(); this.panes.delete(i); }
        // Keep the clear pane out of the opaque batch. The flat painter uses its blue paper face.
        const put = b.rig.put;
        b.rig.put = (m, w, height, d, c) => {
          if (hits[i] >= 0 && c === '#63dce3') {
            const pane = new Build();
            pane.rig.put(m, w, height, d, c);
            const mesh = new Mesh(pane.geometry(), this.glass);
            this.add(mesh); this.panes.set(i, mesh);
          } else put(m, w, height, d, c);
        };
      }
      drawPanel(b.rig, p, hits[i], 0);
      this.parts[i]?.dispose();
      this.parts[i] = grain(b.geometry(), 'paper');
    });
    if (!changed) return;
    this.walls?.geometry.dispose(); this.walls?.removeFromParent();
    this.walls = new Mesh(mergeGeometries(this.parts), this.material('paper'));
    this.walls.receiveShadow = this.walls.castShadow = true;
    this.add(this.walls);
  }
  dispose() {
    for (const child of this.children) if (child instanceof Mesh) child.geometry.dispose();
    for (const g of this.parts) g.dispose();
    for (const m of this.materials.values()) { m.map?.dispose(); m.dispose(); }
    this.glass.dispose(); this.removeFromParent();
  }
}
