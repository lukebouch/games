// The moving pictures of the tutorial, all in one small museum.
import { GLOW, LIGHTS, RANGE, alarmDelay, haulFor, inLight, type Settings } from './rules.ts';
import { defineMap, type Museum, type Vec } from './map.ts';
import { lightReach, paintBadger, paintBars, paintFossil, paintLoot, paintMuseum, paintRaccoon } from './paint.ts';
import { along, ramp, type Kit, type Picture } from '../../shared/client/tutorial.ts';

const OUT_OF_SIGHT = { x: -9, y: -9 };
/** Most pictures have no cell, so its door goes where nobody sees it. */
const museum = (tiles: string): Museum => {
  const m = defineMap({ name: '', tiles, galleries: [['Gallery', 1, 1, 14, 7]] });
  return m.door ? m : Object.assign(m, { door: OUT_OF_SIGHT });
};
const main = museum(`
################
#..............#
#..P...C...P...#
#..............#
X..............X
#......P....C..#
#..P...........#
#..............#
################`);
const jail = museum(`
################
#..............#
#..............#
#......JJ......#
#......JJ......#
#......D.......#
#..............#
#..............#
################`);
const VIEW: Picture['view'] = [0, 0.1, 16];
const BEAM = 26; // degrees either side, as it is unless the host changes it

type Guard = Vec & { aim: number; stun?: number; lit?: number };
type Raccoon = Vec & { color: number; carry?: number; walk?: number; flip?: boolean; work?: number; name?: string };
type Statue = [plinth: number, pose: number, color?: number, name?: string];
type Scene = {
  m?: Museum;
  beam?: number;
  guard?: Guard;
  run?: Raccoon[];
  statues?: Statue[];
  /** Cases whose exhibit is gone. */
  empty?: number[];
  /** The colors of whoever is in the cell. */
  caged?: number[];
  /** Only what the guard can see is there at all. */
  pov?: boolean;
  /** Seconds the right exit is jammed for. */
  jam?: number;
  alarm?: boolean;
};

/** A moment in the museum. Darkness goes over everything outside the light. */
function scene(k: Kit, t: number, s: Scene) {
  const { g } = k;
  const m = s.m ?? main;
  k.box(0, 0, 16, 9.2, '#0c0d1c');
  paintMuseum(g, m);
  if (s.jam) {
    k.box(15, 4, 1, 1, '#1a0c14cc');
    k.say(String(s.jam), 15.5, 4.5, { size: 3.6, color: '#ff9a8a' });
  }
  for (const thing of standing(g, m, t, s).sort((a, b) => a.y - b.y)) thing.paint();
  paintDark(g, m, s);
  if (s.alarm) {
    g.strokeStyle = '#ff4632';
    g.lineWidth = 0.18;
    g.strokeRect(1.1, 1.1, 13.8, 6.8);
  }
  paintNames(k, m, s);
}

type Ctx = Kit['g'];
/** Everything that stands up, to be painted from the back to the front. */
function standing(g: Ctx, m: Museum, t: number, s: Scene) {
  const { guard } = s;
  const things: { y: number; paint: () => void }[] = [];
  const add = (p: Vec, paint: () => void) => {
    if (isSeen(m, s, p)) things.push({ y: p.y, paint });
  };
  m.cases.forEach((c, i) => {
    if (!s.empty?.includes(i)) add(c, () => paintLoot(g, i, c.x, c.y - 0.2, 0.52));
  });
  for (const [i, pose, color] of s.statues ?? []) {
    const p = m.plinths[i];
    add(p, () => paintRaccoon(g, p, { pose, color, lift: 0.36 }));
  }
  for (const r of s.run ?? [])
    add(r, () => {
      paintRaccoon(g, r, { color: r.color, walk: r.walk, flip: r.flip });
      if (r.carry !== undefined) paintLoot(g, r.carry, r.x, r.y - 0.85, 0.48);
    });
  if (m.jail.length) {
    const paint = () => {
      s.caged?.forEach((color, i) => paintRaccoon(g, { x: m.cell.x - 0.5 + i, y: m.cell.y + 0.3 }, { color }));
      paintBars(g, m, 0);
    };
    things.push({ y: m.cell.y, paint });
  }
  if (guard) {
    const paint = () => paintBadger(g, guard, { aim: guard.aim, color: 6, walk: 0, stunned: !!guard.stun, now: t });
    things.push({ y: guard.y, paint });
  }
  return things;
}

function isSeen(m: Museum, { pov, guard, beam = BEAM }: Scene, p: Vec) {
  if (!pov || !guard) return true;
  return inLight(m, { x: guard.x, y: guard.y, aim: guard.aim, stun: guard.stun ?? 0, lit: guard.lit ?? -1 }, p, beam);
}

/** Darkens all but what the guard's light touches. Without a guard it is only dim. */
function paintDark(g: Ctx, m: Museum, { guard, beam = BEAM, pov }: Scene) {
  g.save();
  g.beginPath();
  g.rect(0, 0, 16, 9.2);
  if (!guard) {
    g.fillStyle = '#11143a';
    g.globalAlpha = 0.3;
    g.fill();
  } else if (guard.lit === undefined) {
    const half = (beam * Math.PI) / 180;
    for (let i = 0; i <= 180; i++) {
      const inBeam = !guard.stun && (Math.abs(i - 90) * Math.PI) / 90 <= half;
      const a = guard.aim - Math.PI + (i * Math.PI) / 90;
      const d = lightReach(m, guard, a, inBeam ? RANGE : GLOW);
      if (i) g.lineTo(guard.x + Math.cos(a) * d, guard.y + Math.sin(a) * d);
      else g.moveTo(guard.x + Math.cos(a) * d, guard.y + Math.sin(a) * d);
    }
    g.closePath();
    g.fillStyle = pov ? '#0c0e2bd8' : '#11143ab0';
    g.fill('evenodd');
  }
  g.restore();
}

/** Names, and how far along whoever is holding on is. */
function paintNames(k: Kit, m: Museum, s: Scene) {
  for (const r of s.run ?? []) {
    if (r.name) k.say(r.name, r.x, r.y - (r.carry !== undefined ? 1.35 : 0.98), { size: 3.4 });
    if (r.work) {
      k.ring(r.x, r.y, 0.55, '#0008', 0.16);
      k.ring(r.x, r.y, 0.55, '#f5c65a', 0.11, -Math.PI / 2, -Math.PI / 2 + r.work * Math.PI * 2);
    }
  }
  for (const [i, , , name] of s.statues ?? []) {
    if (name) k.say(name, m.plinths[i].x, m.plinths[i].y - 1.25, { size: 3.4 });
  }
}

/** Someone on foot, `p` being where `along` has them. */
const walker = (color: number, p: ReturnType<typeof along>, t: number, o: Partial<Raccoon> = {}): Raccoon => ({
  x: p.x,
  y: p.y,
  color,
  walk: p.moving ? t * 14 : 0,
  flip: p.dx < 0,
  ...o,
});

export const steal: Picture = {
  view: VIEW,
  loop: 5.5,
  still: 2.5,
  draw(k, t) {
    const p = along(t, [0, 4.5, 4], [1.2, 6.6, 3.4]);
    const u = ramp(t, 1.3, 4.6);
    scene(k, t, {
      run: [walker(0, p, t, { name: 'You', work: u > 0 && u < 1 ? u : 0, carry: u === 1 ? 0 : undefined })],
      statues: [[2, 1]],
      empty: u === 1 ? [0] : [],
    });
    k.key('Space', 8, 7.4, t > 1.3 && u < 1);
  },
};
export const carry: Picture = {
  view: VIEW,
  loop: 4.5,
  still: 1.6,
  draw(k, t) {
    const p = along(t, [0, 7.5, 3.5], [3, 15, 4.5]);
    const out = t > 3;
    scene(k, t, {
      run: [walker(0, p, t, { name: 'You', carry: out ? undefined : 0 })],
      empty: [0],
      statues: [[1, 2]],
      jam: out ? 15 : 0,
    });
    if (!out) k.arrow(12, 2.4, 14.8, 3.8, '#5ad08f');
    k.tag(out ? 'Delivered! This exit is jammed' : 'Any green exit', 8, 7.6);
  },
};
export const fossil: Picture = {
  view: VIEW,
  loop: 6,
  still: 1.5,
  draw(k, t) {
    const p = along(t, [0, 5, 4.5], [5, 12, 4.5]);
    const q = along(t, [0, 3.7, 4.5], [2, 6.5, 4.5], [5, 4, 6]);
    const isBroken = t > 4.3;
    scene(k, t, { run: [walker(0, p, t), walker(1, q, t)] });
    paintFossil(k.g, { x: p.x, y: p.y - 1 }, isBroken ? undefined : { x: Math.max(p.x - 1.4, q.x), y: p.y - 1 });
    const alone = isBroken ? 'Just the skull · 1 treasure' : 'Wait for me!';
    k.tag(t < 2.2 ? 'Together · 2 treasures' : alone, 8, 7.5);
  },
};
export const pose: Picture = {
  view: VIEW,
  loop: 6,
  still: 3.4,
  draw(k, t) {
    const on = t > 1.2;
    const p = along(t, [0, 9.6, 4], [1.1, 10.6, 3.2]);
    const guard = { x: 3, y: 4.5, aim: along(t, [0, 1.2, 0], [1.6, 1.2, 0], [3.2, -0.25, 0], [6, -0.25, 0]).x };
    scene(k, t, {
      guard,
      run: on ? [] : [walker(0, p, t, { name: 'You' })],
      statues: [[0, 1], [2, 4], ...(on ? [[1, 2, 0, 'You'] satisfies Statue] : [])],
    });
    if (t < 3) k.key('E', 8, 7.4, t > 1.1 && t < 1.7);
    if (t > 3) k.tag('Nothing to see here', 11, 7.4);
  },
};
export const lookout: Picture = {
  view: VIEW,
  loop: 5,
  still: 2,
  draw(k, t) {
    scene(k, t, {
      pov: true,
      guard: { x: 2.5, y: 4.6, aim: 0 },
      statues: [
        [0, 1],
        [1, 2],
        [2, 3],
      ],
    });
    k.say('?', 7.5, 4.1, { size: 6 });
    k.tag('The guard sees only marble', 8, 7.6);
  },
};
export const decoy: Picture = {
  view: VIEW,
  loop: 5,
  still: 3,
  draw(k, t) {
    const off = t > 1.6;
    scene(k, t, {
      run: off ? [walker(0, along(t, [1.6, 10.6, 2.8], [4, 5, 6.5]), t, { name: 'You' })] : [],
      statues: [[1, 2, off ? undefined : 0, off ? 'decoy' : 'You']],
    });
    k.key('Q', 8, 7.5, t > 1.4 && t < 2);
  },
};
export const rescue: Picture = {
  view: VIEW,
  loop: 5,
  still: 2.2,
  draw(k, t) {
    const u = ramp(t, 1.4, 2.9);
    const free = u === 1;
    const p = along(t, [0, 3, 7], [1.2, 7.2, 5.9]);
    scene(k, t, {
      m: jail,
      run: [
        walker(0, p, t, { name: 'You', work: u > 0 && !free ? u : 0 }),
        ...(free
          ? [
              walker(1, along(t, [2.9, 7.5, 5.6], [5, 13, 7]), t, { name: 'Ana' }),
              walker(2, along(t, [2.9, 7.5, 5.6], [5, 2.4, 6.6]), t, { name: 'Ben' }),
            ]
          : []),
      ],
      caged: free ? [] : [1, 2],
    });
    k.key('Space', 8, 8, t > 1.3 && !free);
  },
};
export const beam = (half: number): Picture => ({
  view: VIEW,
  loop: 6,
  still: 1,
  draw(k, t) {
    const a = Math.sin(t * 1.047) * 0.8;
    scene(k, t, {
      pov: true,
      beam: half,
      guard: { x: 3, y: 4.5, aim: a },
      statues: [
        [1, 2],
        [2, 0],
      ],
      run: [walker(0, along(t, [0, 12, 6.8], [6, 12, 6.8]), t)],
    });
    k.mouse(3 + Math.cos(a) * 4, 4.5 + Math.sin(a) * 4);
  },
});
export const grab: Picture = {
  view: VIEW,
  loop: 4,
  still: 1.6,
  draw(k, t) {
    const p = along(t, [0, 10.4, 4.5], [2, 7.6, 4.2]);
    const got = t > 2;
    scene(k, t, { pov: true, guard: { x: 6.7, y: 4.2, aim: 0 }, run: got ? [] : [walker(0, p, t, { flip: true })] });
    k.mouse(9, 4.6, t > 1.8 && t < 2.3);
    if (got) k.say('Got you!', 7.6, 2.9, { size: 5.4, color: '#ffe9a8' });
  },
};
export const fooled: Picture = {
  view: VIEW,
  loop: 5,
  still: 2.4,
  draw(k, t) {
    const s = t > 1.4 && t < 4.4;
    scene(k, t, { guard: { x: 6.6, y: 4.6, aim: 0.6, stun: s ? 1 : 0 }, statues: [[2, 1]] });
    if (s) k.say('That’s real art!', 7.5, 3.1, { size: 5, color: '#ff9a8a' });
    else k.mouse(8, 5.5, t > 1.2 && t < 1.4);
  },
};
export const lights: Picture = {
  view: VIEW,
  loop: 4,
  still: 1.4,
  draw(k, t) {
    const on = t > 1 && t < 1 + LIGHTS;
    scene(k, t, {
      pov: true,
      guard: { x: 3, y: 4.5, aim: 0, lit: on ? 0 : undefined },
      run: [
        walker(0, along(t, [0, 6, 6.8], [1.4, 8.6, 6.8], [4, 8.6, 6.8]), t),
        walker(1, along(t, [0, 14, 5], [4, 13, 3]), t),
      ],
      statues: [[1, 3]],
    });
    k.key('E', 13.6, 7.5, on);
  },
};
export const alarm: Picture = {
  view: VIEW,
  loop: 5,
  still: 3.6,
  draw(k, t) {
    const on = t > 1 + alarmDelay(2);
    const words = () => {
      if (on) return 'Alarm! (they’ve already moved on)';
      return t > 1 ? `Stolen… alarm in ${Math.ceil(3.5 - t)}` : 'A raccoon is stealing';
    };
    scene(k, t, {
      pov: true,
      guard: { x: 3, y: 4.5, aim: -0.1 },
      empty: t > 1 ? [1] : [],
      alarm: on,
      run: [walker(0, along(t, [0, 12.5, 6.6], [1, 12.5, 6.6], [4, 5, 7.2]), t, { carry: t > 1 ? 1 : undefined })],
    });
    k.tag(words(), 8, 1.7);
  },
};
export const sides: Picture = {
  view: [0, 0, 16],
  loop: 4,
  still: 1,
  draw(k, t) {
    k.box(0, 0, 16, 9, '#171836');
    k.say('One guard', 4, 1.3, { size: 5 });
    k.say('Everyone else', 11.6, 1.3, { size: 5 });
    k.g.save();
    k.g.scale(2.6, 2.6);
    paintBadger(k.g, { x: 1.55, y: 2 }, { aim: 0, color: 6, walk: 0, stunned: false, now: t });
    [0, 1, 2].forEach(c => paintRaccoon(k.g, { x: 3.7 + c * 0.8, y: 2 + (c % 2) * 0.2 }, { color: c }));
    k.g.restore();
    k.say('Catch them all,', 4, 7, { size: 3.8 });
    k.say('or last until dawn', 4, 7.9, { size: 3.8 });
    k.say('Carry enough', 11.6, 7, { size: 3.8 });
    k.say('treasure out', 11.6, 7.9, { size: 3.8 });
  },
};
/** How many treasures a few numbers of raccoons owe. */
export const haul = ({ haul: extra }: Settings): Picture => ({
  view: [0, 0, 16],
  loop: 4,
  still: 1,
  draw(k) {
    k.box(0, 0, 16, 9, '#171836');
    k.say('Treasure to carry out', 8, 1.3, { size: 5 });
    [1, 3, 5, 7].forEach((n, i) => {
      const y = 3 + i * 1.5;
      k.say(n === 1 ? '1 raccoon' : `${n} raccoons`, 1, y, { align: 'left', size: 4 });
      for (let j = 0; j < haulFor(n, 16, extra); j++) paintLoot(k.g, j, 6.4 + j * 0.75, y, 0.68);
    });
  },
});
