// The moving pictures of the tutorial. Most play the real rules on a small map.
import {
  KRAFT,
  paintBlast,
  paintBomb,
  paintCrate,
  paintGhost,
  paintGhostBomb,
  paintSteel,
  paintTank,
} from './board.ts';
import { Grid } from './grid.ts';
import { BOX, FIXED, FLOOR, ROBOTS, SHOT_BOUNCES, SHOT_RELOAD, robotsFor, type Settings, type Vec } from './rules.ts';
import { along, film, ramp, type Kit, type Picture } from '../../shared/client/tutorial.ts';

const W = 12;
const H = 7;
const grid = new Grid(W, H);
const VIEW: Picture['view'] = [-0.2, -0.1, 12.4];
const BIGGER = 1.15; // tanks and bombs are drawn a little larger than in a match

/** A map as it looks: . is floor, + a brick and # steel. */
const plan = (rows: string) => [...rows.replace(/\s/g, '')].map(c => '.+#'.indexOf(c));
const cell = (x: number, y: number) => y * W + x;
const broken = (map: number[], boxes: number[]) => map.map((v, c) => (boxes.includes(c) ? FLOOR : v));

// ---- what is on the board ----
function board(k: Kit, map: number[]) {
  k.box(-1, -1, W + 2, H + 2, '#0e0d0c');
  for (let x = 0; x <= W; x++) {
    for (let y = 0; y <= H; y++) {
      k.box(x - 0.07, y - 0.01, 0.14, 0.02, '#f0d3a33d');
      k.box(x - 0.01, y - 0.07, 0.02, 0.14, '#f0d3a33d');
    }
  }
  map.forEach((v, c) => {
    const x = c % W;
    const y = Math.floor(c / W);
    if (v === BOX) paintCrate(k.g, x, y);
    else if (v === FIXED) paintSteel(k.g, x, y);
  });
}

type Looks = { aim?: number; ghost?: boolean; name?: string; shield?: boolean; reload?: number };
/** A tank, or a ghost. Color 0 is you. */
function tank(k: Kit, s: Settings, p: Vec & { angle: number }, color: number, t: number, o: Looks = {}) {
  const { g } = k;
  const player = { id: color, color, reload: o.reload ?? 0 };
  g.save();
  g.translate(p.x, p.y + (o.ghost ? Math.sin(t * 3) * 0.08 : 0));
  g.scale(BIGGER, BIGGER);
  if (o.ghost) paintGhost(g, player, p.angle, t);
  else paintTank(g, player, p.angle, s.turrets ? (o.aim ?? p.angle) : null, color === 0);
  g.restore();
  if (o.shield) {
    k.disc(p.x, p.y, 0.62, '#8fe3ff33');
    k.ring(p.x, p.y, 0.62, '#8fe3ff', 0.06);
  }
  if (o.name) k.say(o.name, p.x, p.y - 0.82, { size: 3.6 });
}

/** The squares a bomb will burn. `u` goes from 0 to 1 as its fuse runs down. */
function stripes(k: Kit, map: number[], at: number, range: number, u: number) {
  const { g } = k;
  for (const c of grid.blast(map, at, range).cells) {
    const x = c % W;
    const y = Math.floor(c / W);
    g.save();
    g.beginPath();
    g.rect(x, y, 1, 1);
    g.clip();
    g.globalAlpha = 0.35 + u * 0.6;
    for (let i = -5; i < 5; i++) k.line(x + i * 0.25, y, x + i * 0.25 + 1, y + 1, '#e2402b', 0.09);
    g.restore();
  }
}

/** A blast fading out as `u` goes from 0 to 1. */
function flames(k: Kit, cells: number[], u: number) {
  if (u <= 0 || u >= 1) return;
  for (const c of cells) paintBlast(k, grid.center(c), 0.5 - u * 0.25, 1 - u);
}

// ---- pictures ----
const digMap = plan('############ #++++++++++# #+...+++...# #++#.+++.++# #++..+++..+# #++++++++++# ############');

export const dig = (s: Settings): Picture => ({
  view: VIEW,
  loop: 6,
  still: 2.4,
  draw(k, t) {
    const at = cell(4, 2);
    const hit = grid.blast(digMap, at, s.blast);
    const map = t > 4 ? broken(digMap, hit.boxes) : digMap;
    board(k, map);
    const p = along(
      t,
      [0, 2.5, 2.5],
      [0.9, 4.5, 2.5],
      [1.3, 4.5, 2.5],
      [2.6, 4.5, 4.5],
      [3, 3.5, 4.5],
      [4.7, 3.5, 4.5],
      [5, 4.5, 4.5],
      [5.5, 4.5, 2.8],
    );
    if (t > 1.3 && t < 4) {
      stripes(k, digMap, at, s.blast, (t - 1.3) / 2.7);
      paintBomb(k.g, { x: 4.5, y: 2.5 }, 4 - t, 2.7, 0, BIGGER);
    }
    flames(k, hit.cells, (t - 4) / 0.5);
    tank(k, s, p, 0, t, { name: 'You' });
    tank(k, s, { x: 8.5, y: 2.5, angle: 2.6 }, 1, t);
    if (t < 1.8) k.key('Space', 4.5, 6.1, t > 1.2);
    else if (t < 4) k.tag('Run!', 4.5, 6.1);
  },
});

const pourMap = plan('............ .####.####.. .#...#...#.. .#.#...#.#.. .#.#.#.#.#.. .....#...... ....########');

export const pour = (s: Settings): Picture => ({
  view: VIEW,
  loop: 4,
  still: 1.7,
  draw(k, t) {
    board(k, pourMap);
    const at = cell(4, 3);
    const u = ramp(t, 0.6, 2.4);
    const hit = grid.blast(pourMap, at, s.blast);
    if (t < 2.6) {
      stripes(k, pourMap, at, s.blast, u);
      paintBomb(k.g, { x: 4.5, y: 3.5 }, 2.6 - t, 2.6, 0, BIGGER);
    }
    flames(k, hit.cells, (t - 2.6) / 0.6);
    tank(k, s, { x: 8.5, y: 3.5, angle: Math.PI }, 1, t);
    k.tag('Red stripes: about to blow', 6, 6.2);
  },
});

const open = plan('............'.repeat(H));

export const chain = (s: Settings): Picture => ({
  view: VIEW,
  loop: 4,
  still: 1.5,
  draw(k, t) {
    const spots = [2, 2 + Math.min(3, s.blast), 2 + Math.min(3, s.blast) * 2].map(x => cell(x, 3));
    const map = open.map((v, c) => (Math.floor(c / W) === 1 || Math.floor(c / W) === 5 ? FIXED : v));
    board(k, map);
    spots.forEach((c, i) => {
      if (t < 2.5) {
        stripes(k, map, c, s.blast, t / 2.5);
        paintBomb(k.g, grid.center(c), (i ? 3.8 : 2.5) - t, 3.8, i % 2, BIGGER);
      } else {
        flames(k, grid.blast(map, c, s.blast).cells, (t - 2.5) / 0.6);
      }
    });
    tank(k, s, { x: 10.6, y: 3.5, angle: 0 }, 2, t);
    if (t < 2.4) k.tag('Only this fuse runs out…', 3.4, 6.2);
    else k.tag('…and they all go', 6, 6.2);
  },
});

export const trap = (s: Settings): Picture => ({
  view: VIEW,
  loop: 4.6,
  still: 2.2,
  draw(k, t) {
    const map = plan('############ #....+....+# #.##.+.##.+# ####...##### ######.##### ######.##### ############');
    const at = cell(6, 3);
    board(k, map);
    const hit = grid.blast(map, at, Math.max(2, s.blast));
    if (t > 1 && t < 3.4) {
      stripes(k, map, at, Math.max(2, s.blast), (t - 1) / 2.4);
      paintBomb(k.g, { x: 6.5, y: 3.5 }, 3.4 - t, 2.4, 0, BIGGER);
    }
    flames(k, hit.cells, (t - 3.4) / 0.5);
    tank(
      k,
      s,
      along(t, [0, 5.5, 3.5], [0.6, 6.5, 3.5], [1.1, 6.5, 3.5], [1.6, 4.5, 3.5], [2, 4.5, 1.5], [2.4, 2.5, 1.5]),
      0,
      t,
      { name: 'You' },
    );
    if (t < 3.6) tank(k, s, { x: 6.5, y: 5.5, angle: -Math.PI / 2 }, 1, t);
    k.tag('A bomb is a wall until it blows', 6, 6.2);
  },
});

const shotMap = plan('############ #..........# #..##......# #..##...#..# #.......#..# #..........# ############');
const bullets = film(4, () => {
  const b = grid.fire({ x: 2, y: 4.5 }, -0.62, shotMap);
  const trail: { x: number; y: number }[] = [];
  b.vx *= 0.37;
  b.vy *= 0.37; // slowed down to follow by eye
  return t => {
    if (t > 0.9 && b.bounces >= 0) {
      grid.moveShot(b, 1 / 60, shotMap);
      trail.push({ x: b.x, y: b.y });
    }
    return { x: b.x, y: b.y, bounces: b.bounces, trail: [...trail] };
  };
});

export const shoot = (s: Settings): Picture => ({
  view: VIEW,
  loop: 4,
  still: 2.5,
  draw(k, t) {
    const b = bullets(t);
    const hits = SHOT_BOUNCES - Math.max(0, b.bounces);
    board(k, shotMap);
    b.trail.forEach((p, i) => {
      if (i % 4 === 0) k.disc(p.x, p.y, 0.05, '#f7d9d588');
    });
    tank(k, s, { x: 2, y: 4.5, angle: 0 }, 0, t, {
      aim: -0.62,
      reload: t > 0.9 ? Math.max(0, SHOT_RELOAD - t + 0.9) : 0,
      name: 'You',
    });
    if (t > 0.9 && b.bounces >= 0) {
      k.disc(b.x, b.y, 0.2, '#1d1712');
      k.disc(b.x, b.y, 0.15, '#f7a59a');
    }
    if (t < 1.3) k.mouse(4.6, 2.7, t > 0.8);
    k.tag(t < 0.9 ? 'Aim and click' : `Bounces: ${hits} of ${SHOT_BOUNCES}`, 6, 6.2);
  },
});

export const ghost = (s: Settings): Picture => ({
  view: [-1.8, -1.5, 15.6],
  loop: 5,
  still: 2.9,
  draw(k, t) {
    k.box(-3, -2, 20, 12, '#000');
    k.g.setLineDash([0.3, 0.3]);
    k.g.strokeStyle = '#f0d3a377';
    k.g.lineWidth = 0.06;
    k.g.strokeRect(-1, -1, W + 2, H + 2);
    k.g.setLineDash([]);
    k.g.save();
    k.g.beginPath();
    k.g.rect(0, 0, W, H);
    k.g.clip();
    board(k, plan('............ ..#......#.. .....+...... ..+.....#... ....#....... .........+.. ............'));
    k.g.restore();
    const p = along(t, [0, 3.5, -1], [1.2, 6.5, -1]);
    const hold = ramp(t, 1.4, 2.4);
    const fly = ramp(t, 2.5, 3.4);
    tank(k, s, { ...p, angle: Math.PI / 2 }, 0, t, { ghost: true, name: 'You' });
    tank(k, s, { x: 7.5, y: 4.5, angle: 0 }, 1, t);
    if (hold && fly < 1) {
      k.g.setLineDash([0.12, 0.09]);
      k.ring(6.5, 0.5 + hold * 4, 0.4, fly ? '#ff4d3d' : '#fff', 0.08);
      k.g.setLineDash([]);
    }
    if (fly > 0 && fly < 1)
      paintGhostBomb(
        k.g,
        { x: 6.5, y: -1 + fly * 5.5 - Math.sin(fly * Math.PI) * 1.4 },
        1,
        0,
        1 + Math.sin(fly * Math.PI) * 0.5,
      );
    else if (fly && t < 4.5) paintGhostBomb(k.g, { x: 6.5, y: 4.5 }, 4.6 - t, 0, BIGGER);
    else if (t > 4.5) flames(k, [cell(6, 4), cell(7, 4), cell(6, 3), cell(6, 5), cell(5, 4)], (t - 4.5) / 0.5);
    if (t < 2.5) k.key('Space', 10, 1.2, t > 1.4);
    else k.tag('Let go!', 10, 1.2);
  },
});

export const lives = (s: Settings): Picture => ({
  view: VIEW,
  loop: 5,
  still: 3.4,
  draw(k, t) {
    board(k, open);
    if (t < 1.2) {
      tank(k, s, { x: 3, y: 3.5, angle: 0 }, 0, t, { name: 'You' });
    } else if (t > 2.4) tank(k, s, { x: 8.5, y: 2.5, angle: Math.PI }, 0, t, { name: 'You', shield: t < 4.4 });
    flames(k, [cell(2, 3), cell(3, 3), cell(1, 3), cell(2, 2), cell(2, 4), cell(4, 3)], (t - 1.1) / 0.6);
    tank(k, s, { x: 10.5, y: 5, angle: Math.PI }, 1, t);
    for (let i = 0; i < Math.min(5, s.lives); i++) {
      k.disc(1 + i * 0.8, 6.2, 0.32, '#1d1712');
      k.disc(1 + i * 0.8, 6.2, 0.26, i < s.lives - (t > 1.2 ? 1 : 0) ? '#e2402b' : '#4a423c');
    }
    if (t > 2.4 && t < 4.4) k.tag('Shielded', 8.5, 4);
  },
});

export const win = (s: Settings): Picture => ({
  view: VIEW,
  loop: 3,
  still: 1,
  draw(k, t) {
    board(k, plan('............ ..#......#.. ............ ............ ............ ..#......#.. ............'));
    for (const [x, y] of [
      [2.5, 3.5],
      [9.5, 2.5],
      [8.5, 5.5],
    ]) {
      k.disc(x, y, 0.4, '#3a2a1c');
      k.disc(x + 0.2, y + 0.2, 0.2, '#191410');
      k.mark(false, x, y, 4);
    }
    tank(k, s, { x: 6, y: 3.5, angle: t * 2.1 }, 0, t, { name: 'You' });
    k.say('Last tank standing!', 6, 1.4, { size: 6.5, color: KRAFT });
  },
});

export const robots = (s: Settings): Picture => ({
  view: VIEW,
  loop: 4,
  still: 1,
  draw(k, t) {
    board(k, plan('############ #..........# #..........# #..##..##..# #..........# #..........# ############'));
    const bots = robotsFor(s, 1);
    const sway = Math.sin((t * Math.PI) / 2) * 0.6;
    const spots = [
      [9.5, 2.2],
      [9.5, 4.8],
      [6.5, 4.8],
      [6.5, 2.2],
      [4.5, 4.8],
      [4.5, 2.2],
      [2.5, 2.2],
    ];
    tank(k, s, { x: 2.5, y: bots ? 4.8 : 3.5, angle: 0 }, 0, t, { name: 'You' });
    spots
      .slice(0, bots)
      .forEach(([x, y], i) =>
        tank(
          k,
          s,
          { x: x + sway, y, angle: Math.cos((t * Math.PI) / 2) > 0 ? 0 : Math.PI },
          i + 1,
          t,
          bots > 3 ? {} : { name: ROBOTS[i] },
        ),
      );
  },
});
