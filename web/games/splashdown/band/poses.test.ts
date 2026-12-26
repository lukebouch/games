import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Rig } from '../../../kit/three/rig.ts';
import { POSES } from './company.ts';
import { KINDS } from './kinds.ts';
import { left, rocker, seesaw, stands, throne, type Drawn } from './models.ts';
import { held, newPosed, planted, playing, rest, sitting, type Posed } from './poses.ts';

type Three = readonly [number, number, number];
/** Every box something draws, as how far off it a point is. */
function boxes(draw: (r: Rig) => void) {
  const all: ((at: Three) => number)[] = [];
  draw(
    new Rig((m, w, h, d) => {
      const size = [w, h, d];
      assert.ok([...m, ...size].every(Number.isFinite), 'a box is nowhere');
      const q = [...m];
      all.push(at => {
        const d = at.map((v, i) => v - q[9 + i]);
        return Math.hypot(
          ...[0, 1, 2].map(k => {
            const long = Math.hypot(q[k * 3], q[k * 3 + 1], q[k * 3 + 2]);
            const along = Math.abs(d[0] * q[k * 3] + d[1] * q[k * 3 + 1] + d[2] * q[k * 3 + 2]) / long;
            return Math.max(0, along - (Math.abs(size[k]) * long) / 2);
          }),
        );
      });
    }),
  );
  return all;
}
const ways: Drawn[] = [0, 1, 2].flatMap(busy =>
  Array.from({ length: 24 }, (_, i) => ({
    look: i & 3,
    beat: i * 0.37 + busy,
    busy,
    flash: i % 5 ? 0 : 0.8,
    far: false,
  })),
);
/** How far a hand is from its shoulder, on a body whose arms are about 0.67 long. */
const arm = (p: Posed, s: 0 | 1) => {
  const [x, y, z] = p.hands[s];
  return Math.hypot(x - (s ? 0.4 : -0.4), y - 0.58, z);
};
/** Somebody as the arena stands them (screen/arena.ts), at the size they are drawn, for whoever is at the rig. */
function stand(r: Rig, p: Posed) {
  const at = { x: 0, y: 0, z: 0 };
  rest(p, at, 0, 0, 0, 0);
  return r
    .reset()
    .move(at.x, at.y + p.up, at.z)
    .ry(p.yaw)
    .rx(p.pitch)
    .rz(-p.roll)
    .move(0, -1.25, 0);
}
const spot = (r: Rig): Three => [r.m[9], r.m[10], r.m[11]];
const still = new Rig(() => {});
const palm = (p: Posed, s: 0 | 1) =>
  spot(stand(still, p).scale(0.94).move(0, 0.67, 0).move(p.hands[s][0], p.hands[s][1], p.hands[s][2]));
/** The front of their face where their lips are (screen/models.ts OUTFITS). */
const lips = (p: Posed) => spot(stand(still, p).scale(0.94).move(0, 1.34, 0).ry(p.turn).rx(-p.nod).move(0, 0.1, -0.27));
const whole = (p: Posed) =>
  assert.ok(
    [p.yaw, p.pitch, p.roll, p.up, p.nod, p.turn, p.ahead, p.rise, ...p.hands.flat(), ...p.legs.flat()].every(
      Number.isFinite,
    ),
  );

test('both hands of whoever plays are on what they play, and no further than arms go', () => {
  const p = newPosed();
  for (const kind of KINDS) {
    for (const o of ways) {
      playing(p, kind, o, 1);
      whole(p);
      const there = [
        ...boxes(r => held(stand(r, p), kind, o, p)),
        ...boxes(r => stands(r, kind, o)),
        ...boxes(r => planted(r, kind, o)),
      ];
      for (const s of [0, 1] as const) {
        assert.ok(arm(p, s) < 0.74, `${kind}: a hand ${arm(p, s).toFixed(2)} m from its shoulder`);
        const off = Math.min(...there.map(b => b(palm(p, s))));
        assert.ok(off < 0.2, `${kind}: a hand ${off.toFixed(2)} m off it, on beat ${o.beat}`);
      }
    }
  }
});
test('whoever blows a horn or a shell has their mouth to it', () => {
  const p = newPosed();
  for (const kind of ['alphorn', 'conch'] as const) {
    for (const o of ways) {
      playing(p, kind, o, 1);
      const off = Math.min(
        ...[...boxes(r => held(stand(r, p), kind, o, p)), ...boxes(r => planted(r, kind, o))].map(b => b(lips(p))),
      );
      assert.ok(off < 0.05, `${kind}: ${off.toFixed(2)} m off, on beat ${o.beat}`);
    }
  }
});
test('those who asked for less motion are still while they play, but for their hands', () => {
  const a = newPosed();
  const b = newPosed();
  for (const kind of KINDS) {
    playing(a, kind, ways[1], 0);
    playing(b, kind, { ...ways[1], beat: 3.3 }, 0);
    const [one, two] = [a, b].map(p => [p.pitch, p.roll, p.nod, ...p.legs.flat()]);
    assert.ok(
      one.every((v, i) => Math.abs(v - two[i]) < 1e-9),
      kind,
    );
  }
});
test('everybody who sits has their hands somewhere they can be, and is drawn where they sit', () => {
  const p = newPosed();
  const out = { x: 0, y: 0, z: 0 };
  for (const pose of POSES) {
    for (let n = 0; n < 40; n++) {
      sitting(p, pose, n * 0.7, n % 5, (n % 7) / 2 - 1.5, ((n % 5) - 2) / 10, (n % 3) - 1);
      whole(p);
      for (const s of [0, 1] as const) assert.ok(arm(p, s) < 0.74, `${pose}: ${arm(p, s).toFixed(2)}`);
      rest(p, out, 4, 2, -3, n);
      assert.ok(Math.hypot(out.x - 4, out.z + 3) < 0.6 && out.y === 2 && p.yaw === n, pose);
    }
  }
});
test('whatever lies about waiting to be played, or sat on, is plainer from far off', () => {
  const o = ways[0];
  for (const kind of KINDS) {
    const near = boxes(r => {
      stands(r, kind, o);
      left(r, kind, o);
    }).length;
    const far = boxes(r => {
      const q = { ...o, far: true };
      stands(r, kind, q);
      left(r, kind, q);
    }).length;
    assert.ok(near && far && far <= near && near < 200, `${kind}: ${near} and ${far}`);
  }
  for (const [what, make] of Object.entries({
    throne: (r: Rig, far: boolean) => throne(r, far),
    seesaw: (r: Rig, far: boolean) => seesaw(r, 0.1, 1, far),
    rocker: (r: Rig, far: boolean) => rocker(r, 0.1, 1, far),
  }))
    assert.ok(boxes(r => make(r, true)).length <= boxes(r => make(r, false)).length, what);
});
