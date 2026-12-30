// The landmarks you can still pick out on the horizon. A few strokes at the scale of far/ stand in for the rides,
// towers and lava. Their positions, tracks and flows come from the same pieces as on the playable level.
import { landmark } from './landmarks.mjs';

const { abs, cos, floor, hypot, max, min, round, sin, PI } = Math;

function bigWheel({ x, y, z, yaw }, sea, blocks) {
  const at = (u, v, w, h, d, c) => {
    const along = abs(cos(yaw)) > 0.5;
    blocks.push([
      round(x + u * cos(yaw)),
      round(y - sea + v - h / 2),
      round(z - u * sin(yaw)),
      along ? w : d,
      h,
      along ? d : w,
      c,
    ]);
  };
  for (let i = 0; i < 40; i++) {
    const a = (i * PI) / 20;
    at(25 * cos(a), 25 * sin(a), 4, 4, 6, i % 5 ? '#cf4138' : '#ffbf3d');
    if (i % 5 === 0) {
      for (const r of [6, 11, 16, 21]) at(r * cos(a), r * sin(a), 4, 4, 3, '#f9df9f');
    }
  }
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) at(s * (i * 2 + 1), -3 - i * 5.5, 3, 6, 9, '#284c73');
  at(0, 0, 10, 10, 13, '#ffba31');
}

function coaster({ x, y, z, yaw, track }, sea, floorAt, blocks) {
  for (let i = 0; i < track.points.length; i += 3) {
    const [u, v, t] = track.points[i];
    const X = round(x + u * cos(yaw) + t * sin(yaw));
    const Z = round(z - u * sin(yaw) + t * cos(yaw));
    const Y = round(y + v - sea);
    const foot = floorAt(X, Z);
    if (Y <= foot) continue;
    const next = round(y + track.points[(i + 3) % track.points.length][1] - sea);
    blocks.push([X, min(Y, next), Z, 5, 2 + abs(next - Y), 5, '#c23f2d']);
    if (!(i % 12)) blocks.push([X, foot, Z, 2, Y - foot, 2, '#ece2c9']);
  }
}

function derrick(x, z, blocks) {
  const steel = '#49556c';
  for (const i of [-1, 1]) for (const j of [-1, 1]) blocks.push([x + 11 * i, 0, z + 8 * j, 3, 9, 3, steel]);
  blocks.push(
    [x, 9, z, 30, 3, 22, '#eab04c'],
    [x - 7, 12, z, 10, 6, 14, '#f3ede0'],
    [x + 4, 12, z + 4, 7, 9, 7, '#c45133'],
    [x + 4, 21, z + 4, 4, 9, 4, steel],
    [x + 4, 30, z + 4, 2, 3, 2, '#ff5135', true],
    [x + 9, 18, z - 7, 21, 2, 2, '#e69527'],
    [x + 3, 12, z - 7, 4, 6, 4, steel],
  );
}

function lava(keys, floorAt, blocks) {
  let last;
  for (const [x, z, width] of keys) {
    if (last && hypot(x - last.x, z - last.z) < 3) continue;
    const y = floorAt(x, z);
    const low = min(y, last?.y ?? y);
    const w = max(4, round(width));
    blocks.push([
      round(x),
      low,
      round(z),
      w,
      max(y, last?.y ?? y) - low + 2,
      w,
      floor(x) % 3 ? '#ff5a12' : '#ffad32',
      true,
    ]);
    last = { x, z, y };
  }
}

export function skyline(w, level, floorAt) {
  const sea = w.backdrop.land.water;
  const blocks = [];
  const areas = [];
  const skip = (x, z) => areas.some(([u, v, a, b]) => abs(x - u) < a && abs(z - v) < b);
  const wheel = w.boxes.find(b => b.axle?.kind === 'ferris')?.axle;
  if (wheel) {
    bigWheel(wheel, sea, blocks);
    areas.push([wheel.x, wheel.z, 10, 29]);
  }
  const train = w.coaster?.[0];
  if (train) {
    coaster(train, sea, floorAt, blocks);
    areas.push([train.x + 20, train.z - 25, 65, 33]);
  }
  for (const p of level.pieces) {
    const { piece, x, z, set } = p;
    if (piece === 'sea-rig') {
      derrick(x, z, blocks);
      areas.push([x, z, 26, 26]);
    } else if (piece === 'lighthouse') {
      const y = floorAt(x, z);
      const h = (set?.storeys ?? 3) * 3;
      blocks.push(
        [x, y, z, 7, h, 7, '#fff4d6'],
        [x, y + h - 5, z, 7.5, 3, 7.5, '#db3835'],
        [x, y + h, z, 6, 3, 6, '#ffdc6a', true],
        [x, y + h + 3, z, 7, 2, 7, '#b63739'],
      );
      areas.push([x, z, 6, 6]);
    } else if (piece === 'lava-flow') lava(set.keys, floorAt, blocks);
    else landmark(p, floorAt, blocks, areas);
  }
  return { blocks, skip };
}
