import { Sketch } from '../../kit/three/sketch.ts';
import { along, film, ramp, type Picture, type Tutorial } from '../../shared/client/tutorial.ts';
import { drawItem, drawMover, drawPanel, drawTruck } from './models.ts';
import { kindOf, type ItemKind } from './items.ts';
import { BED, housePanels, type House } from './house.ts';
import { IDLE, newItem, step, type World } from './physics.ts';
import type { Settings } from './rules.ts';

// Just the landing. Let the solver decide how high the TV comes back up.
const landing = film(1.4, () => {
  const h: House = { name: '', w: 20, h: 12, truck: { x: 12, y: 8 }, pet: 'cat',
    panels: [], ground: [], spots: [], starts: [], nav: [], rooms: [] };
  const tv = newItem(2, kindOf('tv'), 4, 4, 2.4);
  const world: World = { items: [newItem(1, kindOf('mattress'), 4, 4), tv], pet: null,
    movers: [], panels: housePanels(h).map(() => 0), mods: { note: null, vase: 0, neighbour: 0 }, truck: { x: 12, go: 0 } };
  return () => { step(world, h, () => IDLE, 1 / 60); return tv.z; };
});

type Scene = 'carry' | 'jam' | 'window' | 'pack' | 'leave';
function picture(scene: Scene, still: number): Picture {
  return { view: [0, 0, 640], still, loop: scene === 'leave' ? 7 : 4, draw(k, t) {
    const s = new Sketch(k.g, 640, 360), r = s.rig;
    const street = scene === 'pack' || scene === 'leave';
    k.box(0, 0, 640, 360, '#185d55');
    // See the landing from outside the window, and look down into the truck.
    if (scene === 'window') s.look(3.3, 5.8, 7, 0, 1.4, 0, 31);
    else if (street) s.look(-2, 10.5, 9, 0, .8, 0, 27);
    else s.look(-2, 6, 7, 0, .6, 0, 25);
    s.layer = 0; s.flat(-10, -10, 10, 5, 0, street ? '#739398' : '#ffda86'); s.layer = 1;
    function item(kind: ItemKind, x: number, z: number, y = 0) {
      drawItem(r.push().move(x, z, y), { id: 1, kind: kindOf(kind), hp: 100 }, t); r.pop();
    }
    function mover(x: number, z: number, reverse = false, holding = true, heave = false) {
      drawMover(r.push().move(x, z, 0).ry(reverse ? Math.PI : 0),
        { color: reverse ? 1 : 0, hold: +holding, vx: 3, vy: 0, heave, flat: 0, wind: 0 }, t);
      r.pop();
    }
    let caption = '';
    if (street) {
      const tail = -2.4 + 2.6 * ramp(t, 5, 7) ** 2;
      drawTruck(r.push().move(tail, 0, 0), t, 1); r.pop();
      item('sofa', tail + 2.3, BED);
      if (scene === 'pack') {
        const x = along(t, [0, -4.6, 0], [2, -2, 0], [3, -.1, 0]).x;
        const z = BED * ramp(x, tail - 2, tail);
        mover(x - .72, BED * ramp(x - .72, tail - 2, tail), false, t < 3);
        item('box', x, z + .85 - .05 * ramp(t, 3, 3.2));
        caption = t < 2.4 ? 'Up the ramp' : 'Stack small things';
      } else {
        const f = ramp(t, 4.6, 5.7);
        mover(tail - 2.4 + 3.1 * f, BED * f + 3 * f * (1 - f), false, false);
        caption = t < .65 ? 'Keys!' : t < 5 ? 'Leaving in ' + Math.ceil(5 - t) : 'Jump on!';
      }
    } else if (scene === 'window') {
      r.box(3.5, 2.4, 5, '#a9def4', -2.55, 1.2, 0);
      drawPanel(r, { x0: -.9, x1: -.8, y0: -1.35, y1: 1.35, z0: 2.4, z1: 4.6, kind: 'window' }, t < .55 ? 0 : -1, t);
      const f = ramp(t, .2, 1.2);
      item('mattress', -1.95 + 3.1 * f, 2.4 * (1 - f ** 3));
      item('tv', -1.8 + 2.95 * ramp(t, 1.55, 2.4), t < 2.4 ? 2.4 : landing(t - 2.4));
      caption = t < 1.5 ? 'Mattress first' : 'Then the TV';
    } else {
      const jam = scene === 'jam', push = jam && t > 1.4 && t < 2;
      for (const y of [-2.55, .55]) drawPanel(r, { kind: 'brick', x0: -.08, x1: .08, y0: y, y1: y + 2, z0: 0, z1: 2.4 }, 0, t);
      const a = jam ? .35 * (1 - ramp(t, 1.5, 1.9)) : -.46 * (1 - ramp(t, .2, 1.25));
      const x = jam ? -.65 + (push ? .04 * Math.sin(t * 42) : 0) + 2.4 * ramp(t, 1.65, 2.7) : -1.8 + 3.6 * ramp(t, .55, 3.55);
      r.push().move(x, 0, 0).ry(-a);
      item('sofa', 0, .14); mover(-1.5, 0, false, true, push); mover(1.5, 0, true, true, push); r.pop();
      caption = jam ? t < 1.4 ? 'Stuck!' : t < 2.5 ? 'Heave!' : 'Frame −$40' : '●●   End first';
    }
    s.paint(); k.tag(caption, 320, 316);
  } };
}

export const tutorial = (s: Settings): Tutorial => ({
  goal: `Pack the truck in ${s.time} minutes and get everyone aboard. Damage comes out of your pay.`,
  controls: [
    ['Keyboard', 'Walk with [W] [A] [S] [D] or arrows. [Space], [E] or click to grab or let go. [Shift], [F] or right click to heave. Turn with [Q] and [R] or the wheel.'],
    ['Controller', 'Walk with the left stick or D-pad. [A] grabs or lets go. [X] or [RT] heaves. Turn with [LB] and [RB].'],
    ['Touch', 'Drag on the left to walk. Tap Grab to pick up or let go. Use Heave to shove. Turn appears when you carry alone.'],
  ],
  chapters: [
    { title: 'Out of the house', steps: [
      { title: 'Grab an end', text: 'Face the sofa and press Grab once. Each circle needs a mover. Walk together to steer it through the door. You can drag it alone.', picture: picture('carry', 2) },
      { title: 'Heave', text: 'Back up and straighten it. Or heave together to force it through. On your own, heave twice. The customer charges for the frame.', picture: picture('jam', 1.48) },
      { title: 'The quick way', text: 'A window costs $60. A TV costs $280. Drop the mattress first and the TV will bounce.', picture: picture('window', 2.78) },
    ] },
    { title: 'At the truck', steps: [
      { title: 'Pack it', text: 'Take furniture all the way in and let go. Small things stack on top. Hold Heave to wind up a throw, then release.', picture: picture('pack', 3.2) },
      { title: 'Leaving', text: 'The keys arrive at half the job’s value or with 45 seconds left. Grab the cab door to leave. Grab again to cancel. Someone else can pull you out. When the truck moves, jump on.', picture: picture('leave', 5.25) },
    ] },
  ],
  tips: [
    'The piano rolls back down the ramp.',
    'Take the pet to the cab for $150.',
    'Heave with empty hands to barge. It works on geese.',
    'Pack 80% of the value before leaving early for a speed bonus.',
    'Each person left behind costs $50. Robots don’t count.',
  ],
});
