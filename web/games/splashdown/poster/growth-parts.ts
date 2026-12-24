// Which of a world's boxes grow, and what each plant they make up is to be drawn as. The boxes say which piece they are of (`part`, paintball/level.ts), and a day has given them its colours (skies/dress.ts).
import type { Box, Part, World } from '../../paintball/world.ts';
import { DAYS } from '../skies/days.ts';
import { FAMILIES, type Family, familyNumber, inkOf, parsed } from './families.ts';
import type { Prim } from './growth-shapes.ts';
import { dayOf } from './today.ts';

/** Trees and bushes that are drawn whole, by their piece: which of its boxes are none of it, if any. */
const WHOLE: Record<string, ((b: Box) => boolean) | null> = {
  fir: null, larch: null, tree: null, maple: null, birch: null, cottonwood: null, 'apple-tree': null, sakura: null, willow: null, 'italian-cypress': null, 'stone-pine': null, 'coconut-palm': null, thicket: null, bracken: null, 'dwarf-pine': null, sagebrush: null,
  // Their decks, ladders and lanterns are built.
  sequoia: b => !b.breeze && !GIANT.has(b.c), 'swing-tree': b => !b.breeze && b.c !== '#6f4d35' && b.c !== '#5c3f2c', treehouse: b => !HOUSED.has(b.c) && !(b.x1 - b.x0 > 2 && b.x1 - b.x0 < 7 && b.off && b.y1 - b.y0 > 1),
};
const GIANT = new Set(['#a0522f', '#8a4527', '#b8653b']), HOUSED = new Set(['#8c5a35', '#3f9148', '#4faa52', '#66bd5c']);

/** The rest is drawn box by box, each as a simple shape that fills it, and somewhat over. */
type Rule = (b: Box, wide: number, tall: number) => readonly [Prim, number] | null;
const stalk: Rule = (b, wide, tall) => b.hide ? null : inkOf(b.c) === 'bark' || tall < wide * 3.4 && tall > 0.2 && wide < 0.3 ? ['ball', 1.15] : ['blade', 1.15];
const EACH: Record<string, Rule> = {
  stump: (_, wide, tall) => wide < 0.31 ? ['ball', 1.2] : tall > 0.3 && tall < 0.35 || tall === 0.12 ? ['ball', 1.15] : ['can', 1.1],
  snag: (_, wide, tall) => tall < 0.42 ? ['ball', 1.1] : wide < 0.5 ? ['can', 1.05] : ['can', 1.12],
  'twisted-tree': b => b.glow || b.c === '#2d3142' ? null : b.breeze ? ['ball', 1.2] : ['can', 1.1],
  'tall-stalks': stalk, 'corn-maze': b => b.breeze || b.veil ? stalk(b, Math.max(b.x1 - b.x0, b.z1 - b.z0), b.y1 - b.y0) : null,
  ivy: () => ['ball', 1.3], cactus: () => ['can', 1.05],
  'giant-mushrooms': (_, wide, tall) => tall > wide ? ['can', 1.08] : wide > 0.9 ? ['dome', 1.04] : ['ball', 1.1],
  'tulip-rows': (_, wide) => wide < 0.3 ? ['ball', 1.15] : null,
  // Ears and their tips lie along the rows in rolls, over stalks that stay as built.
  'wheat-field': (b, wide, tall) => b.breeze && wide > 0.3 ? ['can', tall > 0.2 ? 1.5 : 1.1] : null,
};
export function primOf(b: Box): readonly [Prim, number] | null { const r = b.part && !b.axle && !b.hide && EACH[b.part.piece]; return r ? r(b, Math.max(b.x1 - b.x0, b.z1 - b.z0), b.y1 - b.y0) : null; }
/** The outline of a dome (growth-shapes.ts), from its crown to its rim: how far out and how high, in shares of its width and height. */
const DOME = [[0, 0.5], [0.24, 0.42], [0.42, 0.18], [0.5, -0.2]] as const;
/** The boxes with each mushroom's cap, which is two or three slabs one on another, as one, and its spots laid on that. They come in that order: slabs, then spots. */
export function capped(boxes: readonly Box[]): Box[] {
  const out: Box[] = [];
  for (let i = 0; i < boxes.length; i++) {
    const b = boxes[i], slab = (q: Box | undefined) => !!q && q.part === b.part && !q.deco && q.x1 - q.x0 > q.y1 - q.y0;
    if (b.part?.piece !== 'giant-mushrooms' || !slab(b)) { out.push(b); continue; }
    let n = i; while (slab(boxes[n + 1]) && Math.abs(boxes[n + 1].x0 + boxes[n + 1].x1 - b.x0 - b.x1) < 0.02 && boxes[n + 1].y0 > b.y0) n++;
    const cap = { ...b, y1: boxes[n].y1 }, x = (b.x0 + b.x1) / 2, z = (b.z0 + b.z1) / 2, wide = (b.x1 - b.x0) * 1.04, tall = cap.y1 - cap.y0;
    out.push(cap);
    for (i = n; boxes[i + 1]?.part === b.part && boxes[i + 1].deco && boxes[i + 1].y0 > b.y0 && Math.hypot((boxes[i + 1].x0 + boxes[i + 1].x1) / 2 - x, (boxes[i + 1].z0 + boxes[i + 1].z1) / 2 - z) < wide / 2; i++) {
      const s = boxes[i + 1], dx = (s.x0 + s.x1) / 2 - x, dz = (s.z0 + s.z1) / 2 - z, r = Math.hypot(dx, dz) / wide, k = DOME.findIndex(([o]) => o >= r), [[r0, y0], [r1, y1]] = [DOME[Math.max(1, k) - 1], DOME[Math.max(1, k)]], y = b.y0 + tall * (0.5 + y0 + (y1 - y0) * (r - r0) / (r1 - r0)), lean = Math.atan2((y0 - y1) * tall, (r1 - r0) * wide), a = Math.atan2(dx, dz), w = (s.x1 - s.x0) * 0.62;
      // As flat as a coin, leaning out with the cap where it lies.
      out.push({ ...s, x0: x + dx - w, x1: x + dx + w, z0: z + dz - w, z1: z + dz + w, y0: y - w * 0.2, y1: y + w * 0.2, ry: a, rx: lean, xFirst: true });
    }
  }
  return out;
}
const whole = (b: Box) => { if (!b.part || b.axle) return false; const not = WHOLE[b.part.piece]; return not !== undefined && !not?.(b); };
/** Whether this layer draws it, so that whatever draws the rest of the boxes needn't. */
export const isGrowth = (b: Box): boolean => !!b.part && (whole(b) || !!primOf(b));

/** One tree or bush: a model of growth-shapes.ts, where it stands, how it is turned, stretched and inked. */
export type Plant = { kind: string; way: number; x: number; y: number; z: number; turn: number; wide: number; tall: number; leaf: number; spot: number; /** Its height and half its width in metres. */ high: number; r: number };

const RANK = (c: string) => { const [r, g, b] = parsed(c); return 0.35 * r + 0.5 * g + 0.15 * b; };
/** What bare and frosted twigs are painted in. In paper there is still a green crown under the snow. */
const BARE = new Set<Family>(['grey', 'slate', 'cream', 'rock', 'sand', 'pink', 'bark', 'wood']);
/** The ink of leaves in a colour. Turned ones that would come out as wood are gold, as brown is no colour for a whole tree. */
const GOLD = FAMILIES.indexOf('gold'), leafInk = (c: string, winter = false) => { const f = inkOf(c); return winter && BARE.has(f) ? FAMILIES.indexOf('leaf') : f === 'wood' || f === 'bark' ? GOLD : familyNumber(c); };
const num = (v: unknown, rest = 1) => typeof v === 'number' ? v : rest, clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

/** Every plant of a world that is drawn whole. */
export function plantsOf(w: World): Plant[] {
  const of = new Map<Part, Box[]>(), out: Plant[] = [];
  for (const b of w.boxes) if (whole(b) && !b.hide) { const l = of.get(b.part!); if (l) l.push(b); else of.set(b.part!, [b]); }
  const winter = DAYS[dayOf(w)]?.season === 'winter';
  let n = 0;
  for (const [p, l] of of) {
    const s = p.set, seed = n++, any = (seed * 0.618) % 1 * 6.283, quarter = -p.turn * Math.PI / 2;
    // Its leaves, dark to light. What snow lies on them the shader does.
    const leaves = l.filter(b => (b.breeze || b.veil) && !b.glow && !(b.y1 - b.y0 < 0.26 && b.c === (b.top ?? '') ) && b.x1 - b.x0 > 0.5).map(b => b.c).sort((a, b) => RANK(a) - RANK(b)), c = leaves[Math.floor(leaves.length * 0.6)] ?? '#4f9a47', leaf = leafInk(c, winter), light = leafInk(leaves[Math.floor(leaves.length * 0.9)] ?? c, winter);
    const put = (kind: string, ways: number, tall: number, wide: number, high: number, r: number, turn = quarter, spot = light, x = p.x, y = p.y, z = p.z) => out.push({ kind, way: seed % ways, x, y, z, turn, wide, tall, leaf, spot, high, r });
    if (p.piece === 'thicket') {
      const bits = l.filter(b => !b.breeze && !b.veil).map(b => b.c), spot = familyNumber(bits[0] ?? c);
      // A shrub to each of the boxes at the foot of one.
      for (const b of l) if (b.veil && Array.isArray(b.breeze) && b.breeze[0] === 0) { const t = (b.y1 - b.y0) / 0.66, r = (b.x1 - b.x0) * 0.64; out.push({ kind: 'thicket', way: out.length % 2, x: (b.x0 + b.x1) / 2, y: b.y0, z: (b.z0 + b.z1) / 2, turn: b.ry ?? 0, wide: r, tall: t * 1.04, leaf: leafInk(b.c, winter), spot, high: t, r }); }
      continue;
    }
    const h = num(s.h), k = num(s.k);
    switch (p.piece) {
      case 'fir': case 'larch': put(p.piece, p.piece === 'fir' ? 3 : 2, h / 10, h / 10, h, h * 0.27, any); break;
      case 'tree': put('tree', 3, k, k, 5.6 * k, 2 * k, any); break;
      case 'maple': put('maple', 2, k, k, 5.6 * k, 2.4 * k); break;
      case 'cottonwood': put('cottonwood', 1, k, k, 5.4 * k, 2.4 * k); break;
      case 'apple-tree': put('apple-tree', 1, k, k, 4.4 * k, 2.1 * k, any, familyNumber(l.find(b => b.x1 - b.x0 < 0.4 * k && inkOf(b.c) === 'red')?.c ?? c)); break;
      case 'dwarf-pine': case 'sagebrush': put(p.piece, 1, k, k, 1.2 * k, 1.8 * k, quarter); break;
      // It stands on the ground whatever height it was given.
      case 'bracken': put('bracken', 2, k, k, 1.3 * k, 2.2 * k, any, light, p.x, Math.min(...l.filter(b => !b.breeze).map(b => b.y0)) + 0.1); break;
      case 'sakura': case 'swing-tree': case 'treehouse': put(p.piece, 1, 1, 1, p.piece === 'sakura' ? 5.8 : 12, 4.2); break;
      case 'willow': put('willow', 1, k, k, 6.6 * k, 3 * k); break;
      case 'italian-cypress': put(p.piece, 1, h / 8, 1, h, 1, any); break;
      case 'stone-pine': put(p.piece, 1, (h + 1.9) / 8.9, 1, h + 2, 3.4); break;
      case 'coconut-palm': put(p.piece, 1, h / 6, 1, h + 0.7, 4.3); break;
      case 'sequoia': put(s.through ? 'sequoia-way' : 'sequoia', s.through ? 1 : 3, h / 31, 1, h * 1.06, 6.4); break;
      case 'birch': {
        const g = clamp((h / 9) ** 0.5, 0.85, 1.2); put('birch', 2, h / 9, g, h, 1.8 * g, any);
        // Its twin leans out beside it.
        if (num(s.seed) % 3 === 0) { const [x, z] = [[0.95, 0.42], [-0.42, 0.95], [-0.95, -0.42], [0.42, -0.95]][p.turn]; put('birch', 2, h * 0.7 / 9, 0.72 * g, h * 0.7, 1.4 * g, any + 2, light, p.x + x, p.y, p.z + z); }
      }
    }
  }
  return out;
}
