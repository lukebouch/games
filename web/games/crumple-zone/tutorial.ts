// How to play, drawn flat from above and run by the game's own physics.
import * as G from './rules.ts';
import * as P from './physics.ts';
import type { Arena } from './arenas.ts';
import { BINS, MOST_CRUSH, OUTLINE, PART, WHEEL_AT, type Car } from './car.ts';
import { demoDamage } from './deform.ts';
import { COLORS } from '../../shared/protocol.ts';
import { plural } from '../../kit/format.ts';
import { along, film, ramp, type Kit, type Picture, type Tutorial } from '../../shared/client/tutorial.ts';

const INK = '#1d1712';
/** Flat dirt with nothing on it, for the physics to run on. */
const PEN: Arena = { name: '', about: '', theme: 'day', w: 60, h: 40, mud: 0, walls: [], posts: [], patches: [], oil: [], ramps: [], bales: [], spawns: [] };
const RULES: P.Rules = { damage: 1, edge: 0 };

/** The ground: packed dirt with ruts. Pictures are in metres, y up the picture being south, so a car's left is drawn on its left. */
function dirt(k: Kit) {
  const { g } = k;
  g.fillStyle = '#9b7a55'; g.fillRect(k.x, k.y, k.w, k.h);
  g.globalAlpha = 0.1; g.strokeStyle = '#5a4128'; g.lineWidth = 0.25;
  for (let i = 0; i < 9; i++) { g.beginPath(); g.ellipse(k.x + k.w * ((i * 0.37) % 1), k.y + k.h * ((i * 0.61) % 1), 3 + (i % 3), 1.2, i, 0, 6.3); g.stroke(); }
  g.globalAlpha = 1;
}
/** A car from above, crush and all. */
function car(k: Kit, c: Pick<Car, 'x' | 'y' | 'h' | 'crush' | 'parts' | 'engine'>, color: string, num: number, smoke = 0) {
  const { g } = k;
  g.save(); g.translate(c.x, -c.y); g.rotate(-c.h); g.lineJoin = 'round';
  // Wheels first, under the body.
  WHEEL_AT.forEach(([x, y], i) => { if (c.parts[PART.wheelFL + i] > 0) { g.fillStyle = INK; g.fillRect(x - 0.38, -y - 0.17, 0.76, 0.34); } });
  const pts = Array.from({ length: BINS }, (_, i) => { const o = OUTLINE[i], d = c.crush[i]; return [o.x - o.nx * d, -(o.y - o.ny * d)]; });
  g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath();
  g.fillStyle = color; g.fill();
  // Crushed metal is darker and scraped.
  g.save(); g.clip();
  pts.forEach(([x, y], i) => { const f = c.crush[i] / MOST_CRUSH(i); if (f > 0.05) { g.fillStyle = `rgba(40,28,20,${Math.min(0.6, f)})`; g.beginPath(); g.arc(x, y, 0.4 + f * 0.8, 0, 6.3); g.fill(); } });
  g.restore();
  g.lineWidth = 0.1; g.strokeStyle = INK; g.stroke();
  g.fillStyle = '#2c3238'; g.beginPath(); g.roundRect(-1.35, -0.72, 2.05, 1.44, 0.25); g.fill();
  g.fillStyle = c.parts[PART.glassF] > 0 ? '#a9d6e5' : '#2c3238'; g.beginPath(); g.moveTo(0.95, -0.68); g.lineTo(0.95, 0.68); g.lineTo(0.6, 0.62); g.lineTo(0.6, -0.62); g.fill();
  g.fillStyle = color; g.beginPath(); g.roundRect(-1.05, -0.6, 1.4, 1.2, 0.2); g.fill();
  g.fillStyle = '#fff'; g.beginPath(); g.arc(-0.35, 0, 0.42, 0, 6.3); g.fill();
  g.rotate(Math.PI / 2); g.fillStyle = INK; g.font = '700 0.55px "Bricolage Grotesque"'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(num), 0, 0.37);
  g.restore();
  if (smoke > 0) for (let i = 0; i < 4; i++) { g.fillStyle = `rgba(60,60,60,${Math.max(0, 0.45 * smoke - i * 0.08)})`; g.beginPath(); g.arc(c.x + Math.cos(c.h) * 1.4 + i * 0.5, -c.y - Math.sin(c.h) * 1.4 - i * 0.7, 0.4 + i * 0.25, 0, 6.3); g.fill(); }
}
/** How much engine a car has left, over it. */
const gauge = (k: Kit, c: Pick<Car, 'x' | 'y' | 'engine'>, dy = 3) => k.tag(`${Math.round(c.engine * 100)}%`, c.x, -c.y - dy, { color: c.engine > 0.6 ? '#d7f0c0' : c.engine > 0.3 ? '#ffe08a' : '#ff9d8a' });
const copy = (c: Car) => ({ ...c, crush: [...c.crush], parts: [...c.parts] });

/** Runs cars on the flat, each with its own controls over time. */
function run(seconds: number, cars: { x: number; y: number; h: number; k: (t: number) => P.Control }[]) {
  return film(seconds, () => {
    const all = cars.map((c, i) => P.newCar(i + 1, c));
    return t => { P.step(PEN, all, [], id => cars[id - 1].k(t), RULES, 1 / 60); return all.map(copy); };
  });
}

const drive = run(4, [{ x: -8, y: 3, h: 0, k: t => ({ dx: t > 1 && t < 3.3 ? 0.7 : 0, dy: -0.6, hb: false, horn: false }) }]);
const steer: Picture = { view: [-12, -7.3, 26], loop: 4, still: 2, draw(k, t) {
  dirt(k); const [c] = drive(t);
  car(k, c, COLORS[0], 7);
  k.key('W', 7, 4.2, true); k.key('D', 9.6, 4.2, t > 1 && t < 3.3);
} };
// A T-bone: red's nose into blue's door.
const tbone = run(3.2, [
  { x: -16, y: 0, h: 0, k: () => ({ dx: 0, dy: -1, hb: false, horn: false }) },
  { x: 0, y: 0, h: Math.PI / 2, k: () => P.IDLE },
]);
const side: Picture = { view: [-11, -5.6, 20], loop: 3.8, still: 2.9, draw(k, t) {
  dirt(k); const [a, b] = tbone(Math.min(t, 3.2));
  car(k, b, COLORS[1], 22); car(k, a, COLORS[0], 7);
  gauge(k, a); gauge(k, b, 3.6);
  if (t > 2.4) k.say('T-BONE!', b.x, -b.y + 3.2, { size: 6, color: '#ffd34d' });
} };
// Reversing into someone: red's tail into blue's side.
const backing = run(3.2, [
  { x: -10, y: 0, h: Math.PI, k: () => ({ dx: 0, dy: 1, hb: false, horn: false }) },
  { x: 0, y: 0, h: Math.PI / 2, k: () => P.IDLE },
]);
const reverse: Picture = { view: [-11, -5.6, 20], loop: 3.8, still: 2.9, draw(k, t) {
  dirt(k); const [a, b] = backing(Math.min(t, 3.2));
  car(k, b, COLORS[1], 22); car(k, a, COLORS[0], 7);
  gauge(k, a); gauge(k, b, 3.6);
  k.key('S', -8.5, 4, t < 2.4);
} };
// What a wreck looks like, and what each kind of damage does.
const wreck = { ...P.newCar(1, { x: 0, y: 0, h: 0 }), ...demoDamage('wreck'), engine: 0.18 };
const wear: Picture = { view: [-7, -3.94, 14], loop: 3, still: 1, draw(k, t) {
  dirt(k);
  car(k, wreck, COLORS[3], 41, 0.6 + Math.sin(t * 6) * 0.2);
  k.tag('Lost a wheel: it pulls', 3.4, 3.1, { color: '#fff6e0' }); k.arrow(2.6, 2.6, 1.7, 1.1);
  k.tag('Bent nose: less steering', 3.6, -2.9, { color: '#fff6e0' }); k.arrow(3.2, -2.4, 2.3, -0.4);
  k.tag('Steam: the engine cooks', -3.6, -2.9, { color: '#fff6e0' }); k.arrow(-1.8, -2.4, 0.9, -0.9);
  k.tag('Low engine: misfires', -3.6, 3.1, { color: '#fff6e0' }); k.arrow(-2.2, 2.6, 0.5, 0.3);
} };
/** The goal of each mode, acted out. */
function goal(mode: number): Picture {
  return { view: [-13, -7.3, 26], loop: 4, still: 2.5, draw(k, t) {
    dirt(k);
    const hulk = (x: number, y: number, n: number, c: number) => car(k, { ...P.newCar(1, { x, y, h: n }), ...demoDamage(n > 1 ? 'nose' : 'wreck'), engine: 0 }, COLORS[c], 3 + c, 0.8);
    const me = along(t, [0, -10, -3], [2, 0, 0], [4, 9, 3]);
    if (mode === G.LAST) {
      hulk(-4, 4, 0.4, 2); hulk(5, -4, 2.2, 3);
      car(k, { ...P.newCar(1, { x: me.x, y: me.y, h: me.angle }), engine: 0.4 }, COLORS[0], 7);
      k.say('Last one running wins', 0, -5.6, { size: 5 });
    } else if (mode === G.POINTS) {
      car(k, { ...P.newCar(2, { x: 1.2, y: 0, h: Math.PI / 2 }), ...demoDamage(t > 2 ? 'tbone' : 'new'), engine: t > 2 ? 0.6 : 1 }, COLORS[1], 22);
      const a = along(t, [0, -12, 0], [2, -2.2, 0], [4, -4, 0]);
      car(k, { ...P.newCar(1, { x: a.x, y: a.y, h: 0 }), engine: 1 }, COLORS[0], 7);
      if (t > 2) k.say(`+${Math.round(40 * ramp(t, 2, 2.4))}`, 1.2, -3.5 - (t - 2) * 0.6, { size: 6, color: '#8ef06a' });
    } else {
      const holder = t < 2 ? 1 : 0, x = 1.2;
      car(k, { ...P.newCar(2, { x, y: 0, h: Math.PI / 2 }), engine: 0.8 }, COLORS[1], 22);
      const a = along(t, [0, -12, 0], [2, -2.2, 0], [4, -4, 0]);
      car(k, { ...P.newCar(1, { x: a.x, y: a.y, h: 0 }), engine: 1 }, COLORS[0], 7);
      k.say('♛', holder ? x : a.x, -2.8, { size: 7, color: '#ffc83a' });
      k.say(holder ? 'Blue has the crown' : 'Hit them to take it', 0, -5.8, { size: 4.5 });
    }
  } };
}

export const tutorial = (s: G.Settings): Tutorial => ({
  goal: s.mode === G.LAST ? `Be the last car still running, within ${plural(s.minutes, 'minute')}. Every car has one engine and one life.`
    : s.mode === G.POINTS ? `Score the most in ${plural(s.minutes, 'minute')}: a point for every percent of engine you knock off someone, and ${G.WRECK_POINTS} for wrecking them. Wrecked cars come back after ${G.RESPAWN} seconds.`
    : `Wear the crown for longest in ${plural(s.minutes, 'minute')}. Pick it up, then keep it: a solid hit takes it off you.`,
  controls: [
    ['Keyboard', '[W] gas, [S] brake then reverse, [A] [D] steer, [Space] handbrake, [H] horn, [C] camera, the mouse looks around, hold [Q] to look back'],
    ['Controller', '[RT] gas, [LT] brake then reverse, left stick steers, [A] handbrake, [X] horn, [Y] camera, right stick looks around, hold [B] to look back'],
    ['Touch', 'Drag on the left to steer, with Gas, Brake, Handbrake and Horn on the right'],
  ],
  chapters: [{ title: 'Smashing', steps: [
    { title: 'Drive', text: 'An old car on mud: heavy, slow to turn and quick to slide. The **handbrake** swings the back round.', picture: steer },
    { title: 'Hit them side on', text: 'Doors don’t protect anything. Your nose is a **reinforced ram**, so hitting someone’s side costs you little and them a lot.', picture: side },
    { title: 'Back into them', text: 'The **engine is in the front**. Reversing into people saves it, and the back crumples a long way first.', picture: reverse },
    { title: 'What breaks', text: 'Metal bends where it’s hit. Bumpers hang and fall off, doors fly, glass shatters and wheels bend or come off, and each changes how the car drives. Steam means the **radiator** has gone and is slowly cooking the engine. Fire means **one more hit**.', picture: wear },
    { title: ['Last car running', 'Points for damage', 'Crown'][s.mode] ?? 'Win', text: ['When an engine dies, the hulk stays where it is. Push it into people.', 'Big hits score most. A wrecked car comes back as new, so keep hitting.', 'Whoever wears it scores every second. Hit them hard enough and it’s yours.'][s.mode] ?? '', picture: goal(s.mode) },
  ] }],
  tips: [
    'A nose crushed far enough starts hurting the engine too, so share the hits between the front and the back.',
    'Deep mud slows everyone down. Pin people in it.',
    s.arena === 1 || s.arena === G.SURPRISE ? 'On The Crumble the edge falls in as the match goes. Whoever goes over is out.' : 'Hay bales soak up a hit. Concrete doesn’t.',
  ],
});
