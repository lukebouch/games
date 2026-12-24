// A bare page that draws the models for scripts/splashdown-models.ts, lit much as on the field.
import { lit } from '../paintball/shading.ts';
import { AmbientLight, BoxGeometry, BufferAttribute, Color, DirectionalLight, HemisphereLight, Mesh, MeshLambertMaterial, PCFSoftShadowMap, PerspectiveCamera, Scene, WebGLRenderer } from 'three';
import { booth, face, figures } from './poster/booth.ts';
import { Boxes } from '../../kit/three/boxes.ts';
import { shapes } from '../../kit/three/shapes-on.ts';
import { POSE, fighter, handFov, hands, type Hold, type Pose, BACK, FEET, HEAD } from '../paintball/models.ts';
import { GRENADE, MACHINE, PISTOL, RIFLE, RPG, SNIPER, TEAM_COLORS, THERMAL, specOf, type Gun } from '../paintball/rules.ts';
import type { Rig } from '../../kit/three/rig.ts';
import { GOLD } from '../paintball/look.ts';
import { BLUNDERBUSS, BOUNCER, BUBBLES, SLINGSHOT, type OddGun } from './arms/guns.ts';
import { FLYING } from './arms/models.ts';
import { bush, duck, inHand, pad, pot, smoke as fog, sprigs, sprinkler, tent } from './arms/things.ts';
import { THINGS } from './arms/rules.ts';
import { itemOf } from './slots.ts';
import { COLORS } from '../../shared/protocol.ts';
import { kit } from '../../shared/client/tutorial.ts';
import { STANDS } from './flight.ts';
import { canopy, heap, hung, lying } from './chute.ts';
import { find, plane, smock } from './models.ts';
import { mess, onHead } from './gull/models.ts';
import { gunModel, skin } from '../paintball/guns.ts';
import { SOAKERS } from './arms/soakers.ts';
import { streakMaterial } from '../paintball/motion-blur.ts';
import { crate, smoke } from './drops/models.ts';
import { flames, grapnel, wornHook, wornJets, wornKey } from './gadgets/models.ts';
import { worn, wornFin } from './sea/models.ts';
import * as Park from './parklife/models.ts';
import { CATCHES } from './parklife/fish.ts';
import { catching } from './parklife/fishes.ts';
import { FLEET, fleetCounts } from './fleet/shots.ts';
import { PROPS } from './props-shots.ts';
import { RAILWAY, railwayCounts } from './railway/shots.ts';
import { defaults } from './rules.ts';
import { tutorial } from './tutorial.ts';
import { KINDS } from './gear.ts';
import type { Shape } from './chute.ts';
import { indexWorld } from '../paintball/world.ts';
import { shots as wardrobe } from './wardrobe/page.ts';
import { dressed } from './wardrobe/clothes.ts';
import { lookOf } from './wardrobe/deal.ts';

skin(SOAKERS);

type Shot = { /** Drawn as finely as your own hands are. */ fine?: boolean; eye: [number, number, number]; to: [number, number, number]; fov?: number; size?: number; ground?: number; grass?: boolean; draw: (b: Boxes, film: Boxes) => void };
const crowd = (b: Boxes) => STANDS.forEach(([x, z, yaw], i) => { b.rig.reset().move(x, 0, z).ry(yaw); fighter(b.rig, { ...POSE, c: COLORS[i % COLORS.length], team: -1, outfit: i % 3 }); });
const ride = (down: number, full = true) => (b: Boxes) => { plane(b.rig.reset(), 1.3, down); if (full) crowd(b); };
/** Someone under a canopy, their chest at `x`, `y`, `z`. */
const jumper = (b: Boxes, i: number, x: number, y: number, z: number, a: Partial<Shape>) => {
  const s = { open: 1, head: 0, nose: -0.2, bank: 0, left: 0, right: 0, ...a };
  canopy(hung(b.rig, x, y, z, s), s, COLORS[i], 1);
  const hand = (e: -1 | 1, p: number) => [e * 0.36, 1.12 - 0.72 * p, -0.12] as const;
  fighter(hung(b.rig, x, y, z, s).move(0, -1.25, 0), { ...POSE, c: COLORS[i], outfit: i % 3, team: -1, air: true, hands: [hand(-1, s.left), hand(1, s.right)] });
};
const FLAT = indexWorld({ name: '', w: 64, d: 64, terrain: { h: new Float32Array(64 * 64) }, boxes: [], ladders: [], water: [], lamps: [], flags: [], palette: { azimuth: 0, elevation: 45 } } as never);
/** Eight of them in a row. */
const loot = (gap: number, from = 0) => (b: Boxes) => KINDS.slice(from, from + 8).forEach((k, i) => find(b.rig.reset().move((3.5 - i) * gap, 0, 0), k, k === 'smock' ? 0.35 : 2.2 + i * 0.35));
const SOAK = [RIFLE, SNIPER, PISTOL, MACHINE, RPG] as const, ODD: readonly OddGun[] = [BLUNDERBUSS, BOUNCER, BUBBLES, SLINGSHOT];
/** Someone holding a gun of these, `yaw` round. */
const armed = (b: Boxes, x: number, z: number, yaw: number, gun: Gun, i: number, more = {}) => fighter(b.rig.reset().move(x, 0, z).ry(yaw), { ...POSE, c: COLORS[i % COLORS.length], team: -1, outfit: i % 3, gun, ...more });
/** What someone sees of their own hands, looking along -z from the middle, eight at once in a grid. */
const held = (list: Partial<Hold>[]) => (b: Boxes) => list.forEach((h, i) => hands(b.rig.reset().move((i % 3 - 1) * 2.1, 1.1 - Math.floor(i / 3) * 1.7, -1.4), { c: COLORS[i % 4], outfit: 0, ammo: 9, reload: -1, kick: 0, bobX: 0, bobY: 0, lagX: 0, lagY: 0, tall: false, draw: 0, item: BLUNDERBUSS, aim: 0, ...h }));
/** What is worn or carried, on whoever has it. */
const wearing = (b: Boxes, yaw: number) => [0, 1, 2, 3, 4].forEach(i => {
  const r = b.rig, on = (f: () => void) => { r.m.set(BACK); f(); };
  fighter(r.reset().move((2 - i) * 1.7, i === 1 ? 0.5 : 0, 0).ry(yaw + 0.35), { ...POSE, c: COLORS[i], outfit: i % 3, team: -1, air: i === 1 });
  if (i === 0 || i === 2) { on(() => worn(r)); for (const f of FEET) { r.m.set(f); wornFin(r); } }
  if (i === 1 || i === 2) on(() => wornJets(r, i === 2));
  if (i === 1) on(() => flames(r, false, 1, 1));
  if (i === 3) { on(() => wornHook(r, false)); grapnel(r.reset().move(-1.7 - 0.85, 2.1, 0).ry(1)); }
  if (i === 4) on(() => wornKey(r, 0));
});
/** Someone in Paintball's own clothes, `yaw` round, doing something. */
const doing = (b: Boxes, x: number, z: number, yaw: number, i: number, p: Partial<Pose>, y = 0) => fighter(b.rig.reset().move(x, y, z).ry(yaw), { ...POSE, c: TEAM_COLORS[i & 1], team: i & 1, outfit: i % 3, ...p });
/** Everything someone can be doing at once, in two rows. */
const moves = (yaw: number) => (b: Boxes) => ([
  {}, { stride: 0.4, pace: 1 }, { stride: 1.6, pace: 1 }, { stride: 3, pace: 1, bare: true }, { crouch: 1 }, { crouch: 1, stride: 1, pace: 0.4 }, { climb: true, stride: 1 }, { air: true }, { reload: 0.5 },
  { pitch: 0.7 }, { pitch: -0.7 }, { peer: true }, { bare: true }, { sit: true, bare: true }, { sit: 0.5, bare: true }, { swim: { stroke: 1, hard: 1, flat: 0 }, bare: true }, { wings: true, rank: 4 }, { out: 0.1 },
] as Partial<Pose>[]).forEach((p, i) => doing(b, (4 - i % 9) * 1.35, Math.floor(i / 9) * 2.6 - 1, yaw, i, p));
/** What someone sees of their own hands, as they do. */
const own = (h: Partial<Hold>): Shot => ({ eye: [0, 0, 0], to: [0, 0, -1], fov: handFov(false), size: 3, ground: -1.65, fine: true, draw: b => hands(b.rig.reset(), { c: TEAM_COLORS[0], outfit: 0, ammo: 12, reload: -1, kick: 0, bobX: 0, bobY: 0, lagX: 0, lagY: 0, tall: false, draw: 0, item: RIFLE, aim: 0, ...h }) });
/** Everything there is a picture of. */
const SHOTS: Record<string, Shot> = {
  person: { eye: [0, 1.5, -4.4], to: [0, 0.95, 0], fov: 34, size: 5, ground: 0, draw: b => [0.35, 1.6, Math.PI - 0.4, -0.9].forEach((yaw, i) => doing(b, (1.5 - i) * 1.05, 0, yaw, i, i === 3 ? { stride: 1.2, pace: 1 } : {})) },
  moves: { eye: [0, 3.2, -10.5], to: [0, 0.8, 0], fov: 44, size: 8, ground: 0, draw: moves(0.4) },
  'moves-side': { eye: [0, 3.2, -10.5], to: [0, 0.8, 0], fov: 44, size: 8, ground: 0, draw: moves(1.5) },
  'moves-behind': { eye: [0, 3.2, -10.5], to: [0, 0.8, 0], fov: 44, size: 8, ground: 0, draw: moves(2.8) },
  ...Object.fromEntries([['rifle', { item: RIFLE }], ['sniper', { item: SNIPER, ammo: 3, c: TEAM_COLORS[1] }], ['pistol', { item: PISTOL, ammo: 5 }], ['machine', { item: MACHINE, ammo: 30, c: TEAM_COLORS[1] }], ['rpg', { item: RPG, ammo: 1 }], ['reload', { reload: 0.5, ammo: 0 }], ['aim', { aim: 1 }], ['balloon', { item: GRENADE }], ['gold', { gold: true }], ['blunderbuss', { item: BLUNDERBUSS, ammo: 2 }], ['bouncer', { item: BOUNCER, ammo: 8 }], ['bubbles', { item: BUBBLES, ammo: 9 }], ['slingshot', { item: SLINGSHOT, ammo: 3 }], ['binoculars', { item: THERMAL }], ...THINGS.map(k => [k, { item: itemOf(k), thing: (r: Rig, c: string) => inHand(r, k, c) }] as const)].map(([n, h]) => [`own-${n as string}`, own(h as Partial<Hold>)])),
  ...FLEET,
  ...RAILWAY, ...PROPS,
  plane: { eye: [27, 9, -31], to: [0, 2, 3], fov: 52, size: 40, ground: -60, draw: ride(0) },
  behind: { eye: [16, 6, 42], to: [0, 2, 6], fov: 48, size: 40, ground: -60, draw: ride(1) },
  below: { eye: [30, -44, -34], to: [0, 0, 3], fov: 42, size: 40, ground: -60, draw: ride(1) },
  // From the back row: the ramp shut, on its way and down, and the freight behind them.
  shut: { eye: [0.4, 1.65, -5], to: [-0.2, 1.4, 6], fov: 74, size: 24, ground: -230, draw: ride(0) },
  lowering: { eye: [0.4, 1.65, 3], to: [-0.2, 1.4, 12], fov: 74, size: 24, ground: -230, draw: ride(0.5, false) },
  hold: { eye: [0.4, 1.65, -5], to: [-0.2, 1.4, 6], fov: 74, size: 24, ground: -230, draw: ride(1) },
  lip: { eye: [0.4, 1.65, 11], to: [0, -4, 22], fov: 74, size: 24, ground: -230, draw: ride(1) },
  freight: { eye: [0.4, 1.65, 5], to: [0, 1.2, -9], fov: 74, size: 24, ground: -230, draw: ride(1, false) },
  under: { eye: [0, 5.2, 10.5], to: [0, 4, 0], fov: 74, size: 40, ground: -100, draw: b => jumper(b, 0, 0, 1.25, 0, {}) },
  canopies: { eye: [6, 7, -15], to: [0, 5, 0], fov: 60, size: 40, ground: -60, draw: b => { jumper(b, 0, -6, 2, 0, { bank: 0.8, right: 1, head: -0.4 }); jumper(b, 1, 4, 3, 5, { left: 1, right: 1, nose: 0 }); jumper(b, 3, 12, 1, 12, { open: 0.35, nose: -0.3 }); } },
  heap: { eye: [4, 3.4, 5], to: [0, 0.3, -3.5], fov: 55, size: 10, ground: 0, draw: b => { const q = heap(FLAT, { by: 1, p: [0, 0, 0], yaw: 0 }, null); lying(b.rig, q, COLORS[0], 99); fighter(b.rig.reset().move(1.2, 0, 0.6), { ...POSE, c: COLORS[0], team: -1 }); } },
  settling: { eye: [9, 5, 9], to: [0, 2.5, -2], fov: 60, size: 14, ground: 0, draw: b => { for (const [i, t] of [0.5, 1, 1.5].entries()) lying(b.rig, heap(FLAT, { by: i + 1, p: [(i - 1) * 9, 0, 0], yaw: 0 }, null), COLORS[i], t); } },
  loot: { eye: [0, 2.6, -11], to: [0, 0.9, 0], fov: 46, size: 8, ground: 0, draw: loot(1.75) },
  gear: { eye: [0, 2.6, -11], to: [0, 0.9, 0], fov: 46, size: 8, ground: 0, draw: loot(1.75, 8) },
  arms: { eye: [0, 2.6, -11], to: [0, 0.9, 0], fov: 46, size: 8, ground: 0, draw: loot(1.75, 21) },
  'arms-2': { eye: [0, 2.4, -7], to: [0, 0.9, 0], fov: 46, size: 8, ground: 0, draw: b => (['pad', 'tent', 'sprinkler', 'bush'] as const).forEach((k, i) => find(b.rig.reset().move((1.5 - i) * 1.8, 0, 0), k, 2.2 + i)) },
  // The five water guns: as they are, half empty and in gold, then in the hands, with a grenade and midway through filling up.
  soakers: { eye: [-3.4, 0.8, -1.3], to: [0, 0.15, 0], fov: 46, size: 4, ground: -9, draw: b => [COLORS[0], GOLD].forEach((c, k) => SOAK.forEach((g, i) => gunModel(b.rig.reset().move(0, 1.25 - Math.floor(i / 2) * 0.46 - k * 1.4, (0.5 - i % 2) * 2 + 0.2).scale(0.72), g, k ? c : COLORS[i % 4], specOf(g).hopper * (k ? 1 : 0.6), 0))) },
  'soaker-hands': { eye: [0, 0, 1.4], to: [0, 0, 0], fov: 68, size: 6, ground: -9, draw: held([...SOAK.map(item => ({ item, ammo: specOf(item).hopper * 0.7 })), { item: GRENADE }]) },
  'soaker-refill': { eye: [0, 0, 1.4], to: [0, 0, 0], fov: 68, size: 6, ground: -9, draw: held([...SOAK.map(item => ({ item, ammo: 0, reload: 0.6 })), { item: RIFLE, gold: true, ammo: 12 }]) },
  soaking: { eye: [-1.5, 2, -6.2], to: [0, 1, 0], fov: 44, size: 6, ground: 0, draw: b => { SOAK.forEach((g, i) => armed(b, (2 - i) * 1.4, 0, 0.5, g, i, i === 4 ? {} : { reload: i === 2 ? 0.5 : -1 })); armed(b, -4, 1, 0, RIFLE, 1, { out: 0.2, paint: COLORS[0] }); } },
  'odd-guns': { eye: [-1.5, 2, -5.4], to: [0, 1, 0], fov: 44, size: 6, ground: 0, draw: b => ODD.forEach((g, i) => armed(b, (1.5 - i) * 1.45, 0, 0.5, g, i)) },
  'odd-side': { eye: [-7, 1.6, -0.6], to: [0, 1.15, -0.6], fov: 42, size: 6, ground: 0, draw: b => ODD.forEach((g, i) => armed(b, i * 0.02, (1.5 - i) * 1.6 - 0.2, 0, g, i, { reload: -1 })) },
  'odd-close': { eye: [-2.6, 0.8, -1.1], to: [0, 0, 0], fov: 46, size: 4, ground: -9, draw: b => ODD.forEach((g, i) => gunModel(b.rig.reset().move(0, 0.55 - Math.floor(i / 2) * 1.05, (0.5 - i % 2) * 1.6 + 0.1).scale(1.05), g, COLORS[i], 9, 0)) },
  'odd-hands': { eye: [0, 0, 1.4], to: [0, 0, 0], fov: 68, size: 6, ground: -9, draw: held([...ODD.map(item => ({ item })), { item: SLINGSHOT, ammo: 0 }, { item: BLUNDERBUSS, kick: 1 }]) },
  'thing-hands': { eye: [0, 0, 1.4], to: [0, 0, 0], fov: 68, size: 6, ground: -9, draw: held(THINGS.map(k => ({ item: itemOf(k), thing: (r, c) => inHand(r, k, c) }))) },
  'in-the-air': { eye: [-3, 1.2, -2.2], to: [0, 0.9, 0], fov: 40, size: 5, ground: 0, draw: (b, f) => { ODD.forEach((g, i) => { for (let k = 0; k < 3; k++) { const at = (o: Boxes) => o.rig.reset().move(0, 0.4 + k * 0.72 + (i & 1) * 0.1, (1.5 - i) * 0.9 + k * 0.13); FLYING[g](at(b), COLORS[i], 0.8 + k * 0.4, i * 5 + k, at(f)); } }); } },
  things: { eye: [1.5, 3, -8.5], to: [0, 0.8, 0], fov: 50, size: 9, ground: 0, draw: b => { armed(b, 4.6, -0.4, 0.2, BLUNDERBUSS, 0); tent(b.rig.reset().move(2.4, 0, 0.6).ry(0.35), COLORS[0], 1, 0, 0); duck(b.rig.reset().move(0, 0, 0).ry(0.4), COLORS[1]); pad(b.rig.reset().move(-1.9, 0, -0.6), COLORS[2]); sprinkler(b.rig.reset().move(-3.6, 0, 0), COLORS[3], 0.6, 0, true); bush(b.rig.reset().move(-5.2, 0, 0.6).ry(0.2), 4, 0); pot(b.rig.reset().move(0.6, 0, -2), COLORS[4], 0.4); } },
  'things-worn': { eye: [-1.5, 2.6, 7.5], to: [0, 0.9, 0], fov: 50, size: 9, ground: 0, draw: b => { tent(b.rig.reset().move(3, 0, 0), COLORS[0], 1, 0, 0); tent(b.rig.reset().move(-0.6, 0, 0).ry(Math.PI - 0.3), COLORS[1], 0.92, 0.05, 11); duck(b.rig.reset().move(-3, 0, 0.6).ry(2.8), COLORS[1], 0.6); pad(b.rig.reset().move(-4.6, 0, 1), COLORS[2], 0.8, 0.9); armed(b, 1.3, 1.6, 0.3, BOUNCER, 2); sprigs(b.rig.reset().move(1.3, 0, 1.6).ry(0.3)); armed(b, -1.9, 2.6, 2.6, SLINGSHOT, 3); sprigs(b.rig.reset().move(-1.9, 0, 2.6).ry(2.6)); } },
  gadgets: { eye: [0, 2.4, -8.4], to: [0, 1, 0], fov: 46, size: 7, ground: 0, draw: b => (['scuba', 'fins', 'jets', 'hook', 'key'] as const).forEach((k, i) => find(b.rig.reset().move((2 - i) * 1.75, 0, 0), k, 2 + i * 0.4)) },
  // From behind and from in front: a tank and fins, a jetpack, both, a hook, and a key.
  wearing: { eye: [0, 2.2, -8.6], to: [0, 1, 0], fov: 50, size: 7, ground: 0, draw: b => wearing(b, 0) },
  'wearing-behind': { eye: [0, 2.2, -8.6], to: [0, 1, 0], fov: 50, size: 7, ground: 0, draw: b => wearing(b, Math.PI) },
  'loot-25m': { eye: [0, 1.65, -25], to: [0, 0.8, 0], fov: 40, size: 14, ground: 0, grass: true, draw: loot(3, 8) },
  crate: { eye: [7, 5, -11], to: [0, 3.6, 0], fov: 60, size: 14, ground: 0, draw: b => { const a = { open: 1, head: 0.4, nose: 0, bank: 0.1, left: 0, right: 0 }; canopy(hung(b.rig, -4, 3.6, 0, a).scale(1.5), a, '#ff8a1f', 1); crate(hung(b.rig, -4, 3.6, 0, a).move(0, -1.6, 0), false); crate(b.rig.reset().move(3, 0, 0), true); (['goldRifle', 'smock', 'paint', 'boots'] as const).forEach((k, i) => find(b.rig.reset().move(3 + [1.5, 0, -1.5, 0][i], 0, [0, 1.5, 0, -1.5][i]), k, 1)); } },
  smoke: { eye: [10, 2, -75], to: [6, 22, 0], fov: 50, size: 60, ground: 0, draw: b => { smoke(b.rig.reset(), 3); crate(b.rig.reset(), true); } },
  // A cloud of thrown smoke from 14 metres off, somebody beside it.
  fog: { eye: [0, 2, -14], to: [0, 1.6, 0], fov: 60, size: 12, ground: 0, draw: (b, f) => { fog(b.rig.reset().move(0, 1.6, 0), f.rig.reset().move(0, 1.6, 0), COLORS[0], 1, 1, 0, 0.4, -14, Math.PI, 0, 1, 0.6); doing(b, 5.5, -2, 0.4, 0, {}); } },
  // Things to do in the park, and everything there is to catch.
  park: { eye: [1, 3.6, -11.5], to: [0, 0.9, 0], fov: 50, size: 10, ground: 0, draw: b => { const tip = { x: 0, y: 0, z: 0 }, at = (x: number, z: number, yaw: number) => b.rig.reset().move(x, 0, z).ry(yaw); Park.stall(at(-5.2, 1.4, 2.8), 4, 6, 1); Park.pitch(at(-1.9, 0, 0.6), 0, true, tip); Park.viewfinder(at(0.3, 0, 0.5), 0.2, 0.05, 0); Park.campfire(at(2.8, -0.5, 0.6), 1, 20, 0.7, 2.2); Park.flames(at(2.8, -0.5, 0.6), 20, 0.7, 2.2); Park.spring(at(6.2, 3, 0), 3, 1); Park.steam(at(6.2, 3, 0), 3, 1); Park.mast(at(0.6, 4, 0.4), 0, 1, true); } },
  viewer: { eye: [-1.5, 1.9, -2.6], to: [0, 1.05, 0], fov: 34, size: 5, ground: 0, draw: b => { Park.viewfinder(b.rig.reset().move(-0.55, 0, 0).ry(0.3), 0.2, 0.05, 0); Park.viewfinder(b.rig.reset().move(0.75, 0, 0).ry(2.7), 0.1, -0.1, 0); } },
  stall: { eye: [1.2, 2, 4.6], to: [0, 1.25, -0.6], fov: 44, size: 6, ground: 0, draw: b => Park.stall(b.rig.reset(), 4, 6, 1) },
  camp: { eye: [2.2, 2.4, 3.6], to: [0, 0.4, 0], fov: 44, size: 6, ground: 0, draw: b => Park.campfire(b.rig.reset(), 1, -1, 1, 1) },
  spring: { eye: [2.8, 3, 5.4], to: [0, 0.4, 0], fov: 46, size: 7, ground: 0, draw: b => { Park.spring(b.rig.reset(), 2, 1); Park.steam(b.rig.reset(), 2, 1); } },
  kites: { eye: [0, 0.8, -8], to: [0, 0.2, 0], fov: 50, size: 8, ground: -9, draw: b => [0, 1, 2, 3, 4].forEach(i => Park.kite(b.rig.reset().move((i - 2) * 2.3, 1.2, 0), i, i, 1)) },
  catches: { eye: [-0.01, 3.4, -8.6], to: [0, 0, 0], fov: 47, size: 9, ground: -3, draw: b => CATCHES.forEach((_, i) => catching(b.rig.reset().move((2.5 - i % 6) * 1.7, 1.9 - Math.floor(i / 6) * 1.25, 0).ry(Math.PI / 2 + 0.35), i, 0.5, 0.2)) },
  // Whoever a gull has got, in one hat and another, and what missed.
  pooped: { eye: [0, 3, -6], to: [0, 1.1, 0], fov: 42, size: 6, ground: 0, draw: b => { for (let i = 0; i < 5; i++) { fighter(b.rig.reset().move((2 - i) * 1.2, 0, 0).ry(i === 3 ? 2.8 : 0.4 - i * 0.2), { ...POSE, c: COLORS[i], team: -1, crouch: i === 4 ? 1 : 0, wear: dressed({ ...lookOf(7, i + 1), hat: i * 2 }, { t: 1, bare: false, laden: false, covered: false }) }); b.rig.m.set(HEAD); onHead(b.rig); mess(b.rig.reset().move((2 - i) * 1.1, 0, -1.6), i); } } },
  smock: { eye: [1.1, 1.8, -5.4], to: [0, 0.95, 0], fov: 38, size: 5, ground: 0, draw: b => [[-1.95, 0.3, 0], [-0.65, 0.1, 1], [0.65, -0.1, 2], [1.95, 2.6, 1]].forEach(([x, yaw, outfit], i) => { b.rig.reset().move(x, 0, 0).ry(yaw); fighter(b.rig, { ...POSE, outfit, c: COLORS[i], team: i & 1 }); smock(b.rig.reset().move(x, 0, 0).ry(yaw)); }) },
  ...wardrobe(FLAT),
};
booth(+(new URLSearchParams(location.search).get('day') ?? 3));
const W = innerWidth, H = innerHeight, gl = new WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }), scene = new Scene(), sun = new DirectionalLight('#fff3da', 2.6), boxes = figures(5000), film = new Boxes(800, streakMaterial());
gl.setSize(W, H); gl.shadowMap.enabled = true; gl.shadowMap.type = PCFSoftShadowMap; document.body.append(gl.domElement);
scene.background = new Color('#dfe6c4'); boxes.mesh.receiveShadow = true;
const land = new Mesh(new BoxGeometry(400, 1, 400), new MeshLambertMaterial({ color: '#b9bf58' })); land.receiveShadow = true; lit(land.material as MeshLambertMaterial); land.geometry.setAttribute('light', new BufferAttribute(new Float32Array(24 * 4).fill(1), 4));
const sea = new Mesh(new BoxGeometry(9000, 1, 9000), new MeshLambertMaterial({ color: '#3aa3dc' }));
sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03;
scene.add(boxes.mesh, film.mesh, land, sea, sun, sun.target, new HemisphereLight('#cfeaff', '#8fae6a', 1.5), new AmbientLight('#fff', 0.35));

function show(name: string) {
  const s = SHOTS[name], cam = new PerspectiveCamera(s.fov ?? 45, W / H, 0.1, 6000), k = s.size ?? 20, c = sun.shadow.camera;
  cam.position.set(...s.eye); cam.lookAt(...s.to);
  sun.target.position.set(0, k > 20 ? 14 : 0, 0); sun.position.set(k, k * 1.7, s.fine ? k * 0.8 : -k * 1.2);
  c.left = c.bottom = -k; c.right = c.top = k; c.near = 0.1; c.far = k * 5; c.updateProjectionMatrix();
  land.position.y = (s.ground ?? 0) - 0.5; sea.position.y = land.position.y - 0.6;
  face(scene, cam.position, sun); boxes.fine = !!s.fine; boxes.begin(); film.begin(); s.draw(boxes, film);
  if (s.grass) for (let i = 0; i < 900; i++) { const x = Math.sin(i * 12.9898) * 9, z = Math.cos(i * 78.233) * 12 - 9; boxes.rig.reset().up(0.05, 0.28, 0.05, i & 1 ? '#5da23c' : '#8fd05f', x, 0, z); }
  boxes.end(); film.end(); gl.render(scene, cam);
}
/** How many boxes each model takes. */
function counts() {
  const of = (draw: () => void) => { boxes.begin(); boxes.rig.reset(); draw(); return boxes.count; };
  /** The most and the average of 24 people, near and far, by how far off they are. */
  const people = (away: number) => { shapes.eye = { x: 0, y: 0, z: away }; const n = Array.from({ length: 24 }, (_, i) => of(() => fighter(boxes.rig, { ...POSE, c: COLORS[i], team: i & 1, rank: 1 + i % 4, wear: dressed(lookOf(7, i + 1), { t: 0, bare: false, laden: false, covered: false }) }))); return `${Math.max(...n)} at most, ${Math.round(n.reduce((a, b) => a + b) / 24)} on average`; };
  return { people: people(5), 'people at 20 m': people(20), 'people at 45 m': people(45), 'people at 90 m': people(90), ...fleetCounts(boxes), ...railwayCounts(boxes), plane: of(() => plane(boxes.rig, 1, 1)), canopy: of(() => canopy(boxes.rig, { open: 1, head: 0, nose: 0, bank: 0, left: 0, right: 0 }, COLORS[0], 1)), worn: of(() => smock(boxes.rig)), ...Object.fromEntries(KINDS.map(k => [k, of(() => find(boxes.rig, k, 1))])), out: { tent: of(() => tent(boxes.rig, COLORS[0], 1, 0, 10)), duck: of(() => duck(boxes.rig, COLORS[0])), pad: of(() => pad(boxes.rig, COLORS[0])), sprinkler: of(() => sprinkler(boxes.rig, COLORS[0])), bush: of(() => bush(boxes.rig, 1, 0)), fog: of(() => fog(boxes.rig, boxes.rig, COLORS[0], 1, 0, 0, 0, 0, 0, 0, 1.2, 0.75)), 'fog far': of(() => fog(boxes.rig, boxes.rig, COLORS[0], 1, 0, 30, 0, 0, 0, 0, 1.2, 0.75)), bubble: of(() => FLYING[BUBBLES](boxes.rig, COLORS[0], 1, 1, boxes.rig)), hands: ODD.map(item => of(() => held([{ item }])(boxes))), 'hands on things': THINGS.map(k => of(() => held([{ item: itemOf(k), thing: (r, c) => inHand(r, k, c) }])(boxes))) } };
}
/** One of how to play's pictures, by itself over everything, at a moment or at its still one. */
function card(n: number, at?: number, party = 0) {
  const { picture } = tutorial({ ...defaults(), party }).chapters[0].steps[n], cv = document.createElement('canvas'), g = cv.getContext('2d')!;
  cv.width = W; cv.height = W * 9 / 16; cv.style.cssText = 'position:fixed;inset:0'; document.body.append(cv);
  g.scale(W / picture.view[2], W / picture.view[2]);
  picture.draw(kit(g, picture.view), at ?? picture.still);
}
declare global { interface Window { models?: { names: string[]; show: typeof show; counts: typeof counts; card: typeof card } } }
window.models = { names: Object.keys(SHOTS), show, counts, card };
