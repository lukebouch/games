// The pocket map uses the actual floor and the owner's keys. It never tracks anyone else.
import './plan.css';
import { places, type Place, type Trip, type Route } from './directions.ts';
import {
  BOXES,
  CAR,
  CROPS,
  DOORS,
  H,
  NPCS,
  OUT,
  RED_LINE,
  STREETS,
  TOP,
  TOWN,
  W,
  outside,
  roomAt,
  type NpcId,
  type Spot,
} from './level.ts';
import { Button, h, type ComponentChild } from '../../kit/ui/parts.ts';

export type Position = Spot & { yaw: number; level: number };

const names: Record<NpcId, string> = {
  trader: 'Trader',
  kc1: 'Kev',
  angry: 'Angry',
  kc2: 'Kyle',
  kc3: 'Karl',
  clothes: 'Clothes',
  food: 'Burgers',
  garage: 'Garage',
};
const ink = '#d8f3ff';
const gold = '#ffdc7c';
const floor = '#153950';
const mint = '#8ffac4';

function label(x: number, y: number, words: string, size = 2.55, fill = ink) {
  return h(
    'text',
    {
      x,
      y: y + size * 0.35,
      fill,
      'font-size': size,
      stroke: floor,
      'stroke-width': 0.8,
      'paint-order': 'stroke',
      'text-anchor': 'middle',
      'stroke-linejoin': 'round',
    },
    words,
  );
}
function rectangle(x: number, y: number, width: number, height: number, fill: string) {
  return h('rect', { x, y, width, height, fill });
}

function buildings(town: boolean) {
  return BOXES.filter(b => (town ? b.y0 < 0 : b.y0 >= 0)).map(b => {
    const thick = b.k === 'wall' || b.k === 'low' || b.k === 'fence';
    const color = thick ? '#96c7df' : b.k === 'car' ? gold : '#477996';
    return rectangle(b.x0, b.y0, b.x1 - b.x0, b.y1 - b.y0, color);
  });
}

// At a counter the marker can cover a vendor's name. Put the name to one side then.
function vendors(town: boolean, p: Spot) {
  return NPCS.filter(n => outside(n) === town).map(n => {
    let x: number = n.id === 'kc1' ? n.x - 0.65 : n.x;
    let y = n.y + (town ? -3.8 : 2.1);
    if (!town && Math.abs(p.x - n.x) < 6 && p.y > y - 3.5 && p.y < y + (n.id === 'angry' ? 6 : 3.5)) {
      y = n.y;
      const left = p.x > n.x;
      if (n.id === 'kc1') {
        x = left ? 23.2 : 29.5;
        y = left ? 19.8 : 20.6;
      } else if (n.id === 'angry') {
        x = 31;
        y = 20.9;
      } else x += (left ? -1 : 1) * (n.id === 'kc3' ? 4.9 : 5.9);
    }

    return h(
      'g',
      null,
      h('circle', { cx: n.x, cy: n.y, r: 0.85, fill: gold, stroke: floor, 'stroke-width': 0.3 }),
      label(x, y, names[n.id], town ? 3 : 2.4, gold),
      n.id === 'angry' && label(x, y + 2.45, 'Man', 2.4, gold),
    );
  });
}

function doorMarks(level: number) {
  return DOORS.map(({ box: b, level: key, name }) => {
    const x = (b.x0 + b.x1) / 2;
    const y = (b.y0 + b.y1) / 2;
    const open = level >= key;
    return h(
      'g',
      { class: open ? 'ld-unlocked' : 'ld-locked' },
      h('title', null, name + (open ? ' · open' : ' · locked')),
      h('rect', {
        x: x - 1.65,
        y: y - 1.65,
        width: 3.3,
        height: 3.3,
        rx: 0.55,
        fill: open ? mint : gold,
        stroke: floor,
        'stroke-width': 0.35,
      }),
      open
        ? h('path', { d: `M${x - 1} ${y}l.72 .73 1.34 -1.6`, fill: 'none', stroke: floor, 'stroke-width': 0.5 })
        : h('text', { x, y: y + 0.8, fill: floor, 'text-anchor': 'middle', 'font-size': 2.35 }, key === 4 ? 'K' : key),
    );
  });
}

function trail(trip: Trip | null, town: boolean) {
  if (!trip) return null;
  const steps = trip.path.filter(s => (town ? s.y < 1 : s.y > -1));
  const end = trip.path.at(-1);
  if (!end || !steps.length) return null;
  const points = steps.map(s => s.x + ',' + s.y).join(' ');
  return h(
    'g',
    { class: 'ld-trail', fill: 'none', 'stroke-linejoin': 'round', 'stroke-linecap': 'round' },
    h('polyline', { points, stroke: '#0a2236', 'stroke-width': 1.28 }),
    h('polyline', { points, stroke: mint, 'stroke-width': 0.76, 'stroke-dasharray': '1.1 1.25' }),
    outside(end) === town && h('circle', { cx: end.x, cy: end.y, r: 1.8, stroke: mint, 'stroke-width': 0.58 }),
  );
}

function prison(p: Position, trip: Trip | null) {
  return [
    rectangle(RED_LINE, 0, W - RED_LINE, 18, '#90374750'),
    h('path', { d: `M${RED_LINE} 0v18`, stroke: '#ff7474', 'stroke-width': 0.6, 'stroke-dasharray': '1 0.6' }),
    CROPS.map(p => rectangle(p.x - 0.7, p.y - 0.7, 1.4, 1.4, '#416f66')),
    buildings(false),
    trail(trip, false),
    label(7, 12, 'Room 3'),
    label(26, 6, 'No', 2.45),
    label(26, 9, 'Escape', 2.45),
    label(26, 12, 'Zone', 2.45),
    label(46, 9.5, 'Warden'),
    label(OUT.x - 5, 2.4, 'Exit ↑', 2.4, gold),
    label(10, 26.6, 'No Guards'),
    label(30, 28, 'Chill room'),
    label(50, 26, 'Smelter'),
    label(5.4, 42.8, 'Hall'),
    label(30, 42, 'Farm'),
    label(50, 42, 'Mine'),
    vendors(false, p),
    doorMarks(p.level),
  ];
}
function streets(p: Position, trip: Trip | null) {
  return [
    STREETS.map(([x, y, x1, y1]) => rectangle(x, y, x1 - x, y1 - y, '#305e77')),
    rectangle(48, TOWN, 5, -TOWN, '#305e77'),
    buildings(true),
    trail(trip, true),
    label(CAR.x1 + 14, (CAR.y0 + CAR.y1) / 2, '← Getaway car', 3.1, gold),
    label(OUT.x - 11, -4, 'Prison ↓', 3),
    vendors(true, p),
  ];
}

function arrow(p: Position) {
  // The view starts looking north at π. Positive yaw turns towards the west.
  return h('path', {
    transform: `translate(${p.x} ${p.y}) rotate(${180 - (p.yaw * 180) / Math.PI})`,
    d: 'M0 -2.4 1.8 1.7 0 .95 -1.8 1.7Z',
    fill: '#ff7639',
    stroke: '#fff',
    'stroke-width': 0.35,
    'stroke-linejoin': 'round',
  });
}

// The next door also gets a written direction. Someone who cannot read the drawing can still follow it.
const next = [
  'Keycard 1 · Kev in the Chill room',
  'Keycard 2 · Kyle in No Guards',
  'Keycard 3 · Karl in Room 3',
  'Escape key · Beat the Warden',
  'All doors open · Leave by the Warden’s room',
];
const compass = ['North', 'Northeast', 'East', 'Southeast', 'South', 'Southwest', 'West', 'Northwest'];
const facing = (yaw: number) => compass[((Math.round(((Math.PI - yaw) * 4) / Math.PI) % 8) + 8) % 8];
const directions = [
  'From the Hall, go east to the Farm and Mine. Go north from the Farm for the Chill room or from the Mine for the Smelter. The keycard doors lead west, then north, then east to the Warden.',
  'Buy a disguise in the southwest, then find the garage in the east. The getaway car is in the northwest.',
];
export type Selection = 'choose' | 'back' | Place | null;

function planner(goal: Place | null, pick: (p: Selection) => void) {
  return h(
    'section',
    { class: 'ld-plan ld-planner', 'aria-label': 'Directions' },
    h('h3', null, 'Where to?'),
    h(
      'div',
      { class: 'ld-places' },
      places.map(p =>
        h(Button, {
          act: () => pick(p),
          keep: true,
          focus: p.name,
          pressed: p === goal,
          children: p.name,
        }),
      ),
      goal && h(Button, { act: () => pick(null), keep: true, focus: 'clear', children: 'Clear route' }),
      h(Button, { act: () => pick('back'), keep: true, focus: 'back', children: 'Back' }),
    ),
  );
}

function description(trip: Trip | null) {
  if (!trip) return 'No walking route';
  if (trip.door)
    return trip.door.level === 4 ? 'Beat the Warden for the escape key' : 'Need ' + next[trip.door.level - 1];
  return trip.metres < 2 ? 'You’re here' : Math.round(trip.metres) + ' m on foot';
}

export type Plan = { position: Position; town: boolean; goal: Place | null; picking: boolean };
export function floorPlan(
  { position: p, town, goal, picking }: Plan,
  route: Route,
  change: (town: boolean) => void,
  pick: (choice: Selection) => void,
  close: ComponentChild,
) {
  if (picking) return planner(goal, pick);
  const trip = goal && route.find(p, goal);
  const tab = (toTown: boolean) =>
    h(Button, {
      act: () => change(toTown),
      keep: true,
      focus: toTown ? 'town' : 'prison',
      pressed: town === toTown,
      children: toTown ? 'Town' : 'Prison',
    });
  return h(
    'section',
    { class: 'ld-plan', 'aria-label': 'Escape plan' },
    h('div', { class: 'ld-map-tabs' }, tab(false), tab(true)),
    h(
      'svg',
      {
        role: 'img',
        'aria-label': (town ? 'Town map. ' : 'Prison map. ') + directions[+town],
        viewBox: town ? `0 ${TOP - 2} ${W} ${4 - TOP}` : `-2 -2 ${W + 4} ${H + 4}`,
      },
      town ? streets(p, trip) : prison(p, trip),
      outside(p) === town && arrow(p),
    ),
    h(
      'div',
      { class: 'ld-map-note' },
      h('strong', null, roomAt(p)),
      h('span', { class: 'ld-map-bearing' }, 'Facing ' + facing(p.yaw).toLowerCase()),
      goal
        ? h('p', { class: 'ld-destination', role: 'status' }, h('b', null, goal.name), description(trip))
        : h('p', null, town ? 'Get keys and gas at the Garage.' : next[p.level]),
      h(
        'div',
        { class: 'ld-map-key' },
        h('span', null, h('b', null, '●'), 'Trade'),
        town
          ? h('span', null, h('b', null, '←'), 'Getaway car')
          : [
              h('span', null, h('b', null, '1'), 'Keycard door'),
              h('span', null, h('b', null, 'K'), 'Escape key'),
              h('span', null, h('b', { class: 'ld-map-open' }, '✓'), 'Open door'),
            ],
      ),
    ),
    h(
      'div',
      { class: 'ld-plan-actions' },
      h(Button, { act: () => pick('choose'), keep: true, focus: 'route', children: goal ? 'Change' : 'Route' }),
      close,
    ),
  );
}
