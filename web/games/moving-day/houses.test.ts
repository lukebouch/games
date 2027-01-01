import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clear, heightAt, housePanels, inside, route, truck, type Panel, type Point } from './house.ts';
import { HOUSES } from './houses/index.ts';
import { KINDS } from './items.ts';

function fits(panels: Panel[], x: number, y: number, a: number, l: number, d: number) {
  const c = Math.cos(a), s = Math.sin(a), u = Math.abs(c), v = Math.abs(s);
  for (const p of panels) {
    const w = p.x1-p.x0, h = p.y1-p.y0, dx = 2*x-p.x0-p.x1, dy = 2*y-p.y0-p.y1;
    if (Math.abs(dx) < w+l*u+d*v && Math.abs(dy) < h+l*v+d*u &&
        Math.abs(dx*c+dy*s) < l+w*u+h*v && Math.abs(dx*s-dy*c) < d+w*v+h*u) return false;
  }
  return true;
}

// Try both end-on and broadside along each leg. A change of grip must sweep a clear quarter circle.
function carry(path: Point[], panels: Panel[], l: number, d: number) {
  let angles = [0];
  for (let i = 1; i < path.length; i++) {
    const a = path[i-1], b = path[i], dx = b.x-a.x, dy = b.y-a.y;
    const n = Math.max(1, Math.ceil(Math.hypot(dx,dy)/.08));
    const near = panels.filter(p => p.x1 >= Math.min(a.x,b.x)-1.3 && p.x0 <= Math.max(a.x,b.x)+1.3 &&
      p.y1 >= Math.min(a.y,b.y)-1.3 && p.y0 <= Math.max(a.y,b.y)+1.3);
    const sweep = (sign: number) => {
      for (let j = 0; j <= 18; j++) if (!fits(near,a.x,a.y,sign*j*Math.PI/36,l,d)) return false;
      return true;
    };
    if (angles.length === 1 && (sweep(1) || sweep(-1))) angles = [0, Math.PI/2];
    angles = angles.filter(angle => {
      for (let j = 0; j <= n; j++) if (!fits(near,a.x+dx*j/n,a.y+dy*j/n,angle,l,d)) return false;
      return true;
    });
    if (!angles.length) return a;
  }
}

for (const h of HOUSES) {
  const panels = housePanels(h), { door } = truck(h), goal = { x: h.truck.x+3, y: h.truck.y };
  test(h.name + ' has room for every deal and a way out with every shape', () => {
    assert.ok(h.spots.length >= 34);
    const occupied = panels.slice();
    for (const s of h.spots) {
      const kinds = KINDS.filter(k => s.for.includes(k.name)), l = Math.max(...kinds.map(k => k.l)), d = Math.max(...kinds.map(k => k.d));
      assert.ok(kinds.length && fits(occupied,s.x,s.y,s.a,l,d), JSON.stringify(s));
      occupied.push({ x0:s.x-l/2, x1:s.x+l/2, y0:s.y-d/2, y1:s.y+d/2, kind:'brick', z0:0, z1:1 });
      const path = [s,...route(h,s,goal)];
      for (const k of kinds) {
        const stuck = carry(path,panels,k.l,k.d);
        assert.ok(!stuck, k.name+' from '+s.x+','+s.y+' stuck at '+JSON.stringify(stuck));
      }
    }
    for (const k of KINDS) assert.ok(h.spots.some(s => s.for.includes(k.name)), k.name);
  });
  test(h.name + ' has a connected, walkable graph', () => {
    const seen = new Set([0]);
    for (const i of seen) {
      const a = h.nav[i];
      for (const j of a.links) {
        seen.add(j);
        const b = h.nav[j];
        assert.ok(b.links.includes(i) && clear(h,a,b), JSON.stringify([a,b]));
        let z = heightAt(h,a.x,a.y);
        const n = Math.ceil(Math.hypot(a.x-b.x,a.y-b.y)*10);
        for (let k = 1; k <= n; k++) {
          const next = heightAt(h,a.x+(b.x-a.x)*k/n,a.y+(b.y-a.y)*k/n);
          assert.ok(Math.abs(next-z)<.3);
          z = next;
        }
      }
    }
    assert.equal(seen.size,h.nav.length);
    assert.equal(h.starts.length,h.second===undefined ? 8 : 16);
    for (const p of [...h.starts,...h.spots,goal,{ ...door,y:door.y+.6 }]) assert.ok(h.nav.some(n => clear(h,p,n)),JSON.stringify(p));
  });
  test(h.name + ' guards the whole upper edge', () => {
    for (const g of h.ground.filter(g => g.z && !g.along)) {
      for (const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]) {
        for (let t = .025; t < (dx ? g.y1-g.y0 : g.x1-g.x0); t += .05) {
          const x = dx ? dx>0 ? g.x1 : g.x0 : g.x0+t, y = dy ? dy>0 ? g.y1 : g.y0 : g.y0+t;
          if (heightAt(h,x+dx*.02,y+dy*.02) > 2.3) continue;
          for (const riser of [true,false]) assert.ok(h.panels.some(p => inside(p,x,y) && (riser ? p.kind==='riser' && p.z1===g.z : p.z1>g.z)));
        }
      }
    }
  });
}

test('either wing of the Orangery can get downstairs and outside without going through the other', () => {
  const h = HOUSES.find(h => h.name === 'The Orangery')!;
  assert.ok(h);
  const goal = { x: h.truck.x+3, y:h.truck.y };
  for (const side of [-1,1]) {
    const steps = h.ground.find(g => g.kind === 'stairs' && (g.x0-11)*side>0)!;
    assert.ok(steps);
    const start = { x:(steps.x0+steps.x1)/2, y:3.5 };
    const way = route(h,start,goal);
    assert.ok(way.some(p => inside(steps,p.x,p.y)));
    for (const p of way) if (p.y<13.5) assert.ok((p.x-11)*side>0,JSON.stringify(p));
  }
});
