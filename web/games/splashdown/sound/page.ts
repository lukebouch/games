// A page to hear the island's music and ambience on, without playing: scripts/splashdown-sound.ts opens it. It goes
// through all the game goes through, but for the game itself.
import { clockSample, effect, setCues, startAudio } from '../../../shared/client/audio.ts';
import { arenaAudio } from '../../../engine/spatial.ts';
import { groundAt } from '../../../engine/world.ts';
import { el } from '../../../kit/ui/dom.ts';
import { island } from '../island.ts';
import type { Stage } from '../parts.ts';
import { PLACES } from '../places.ts';
import { Outdoors } from './ambience.ts';
import { FINE, type Day } from './day.ts';
import { MOMENTS, PIECES, want, type Moment } from './moments.ts';
import { tuningOf } from './music.ts';
import { ears } from './player.ts';
import { DISTRICTS, FADE, REGIONS, districtAt, nearness, type District } from './regions.ts';
import { THEMES } from './themes.ts';
import { dark } from './wilds.ts';

const COLOURS: Record<District, string> = {
  peaks: '#8fa3bd',
  grove: '#2f7d4f',
  lake: '#3b8fd1',
  canyon: '#c8643a',
  fair: '#e0559b',
  coast: '#1f9fa8',
  farm: '#d8a52a',
  temple: '#7a5bc0',
  swamp: '#6d7f3a',
};
document.head.append(
  el(
    'style',
    '',
    `
  :root { font: 15px/1.45 system-ui, sans-serif; color: #1c2733; background: #eef3f2; }
  body {
    margin: 0; padding: 20px; display: grid; gap: 20px; align-items: start;
    grid-template-columns: minmax(300px, 640px) minmax(280px, 1fr);
  }
  h1 { font-size: 22px; margin: 0; } h2 { font-size: 15px; margin: 18px 0 8px; } p { margin: 6px 0; max-width: 62ch; }
  canvas { width: 100%; border-radius: 12px; touch-action: none; cursor: crosshair; }
  button, select {
    font: inherit; padding: 7px 12px; border: 1px solid #b9c7c5; border-radius: 9px;
    background: #fff; color: inherit; cursor: pointer;
  }
  button.on { background: #1c2733; color: #fff; border-color: #1c2733; } .row { display: flex; flex-wrap: wrap; gap: 7px; }
  label { display: grid; grid-template-columns: 150px 1fr; gap: 10px; align-items: center; margin: 7px 0; }
  #now { font-variant-numeric: tabular-nums; min-height: 3em; }
  @media (max-width: 760px) { body { grid-template-columns: 1fr; } }`,
  ),
);

const world = island();
const cam = { x: -73, y: 12, z: -52, yaw: 0, pitch: 0 };
const audio = arenaAudio(cam);
const clock = () => performance.now() / 1000;
const ended = new AbortController();
const sound: Stage['sound'] = (s, x, y, z, loud = 1, motion) => {
  const route = audio.source(world, { x, y, z }, loud, motion);
  if (route) effect(s, clock() - 0.2, route);
};
const tell: Stage['tell'] = (s, side = 0, loud = 1) => effect(s, clock() - 0.2, audio.local(side, loud));
const stage = {
  signal: ended.signal,
  world: () => world,
  field: {
    cam: {
      position: cam,
      rotation: {
        get y() {
          return cam.yaw;
        },
      },
    },
  },
  sound,
  tell,
} as unknown as Stage;
const outdoors = new Outdoors(stage);
const state = {
  seed: 7,
  moment: null as Moment | null,
  level: 1,
  ring: 0,
  fight: 0,
  under: 0,
  day: { ...FINE } as Day,
  on: false,
};

const left = el('div', '');
const right = el('div', '');
const map = document.createElement('canvas');
const said = el('p', '');
said.id = 'now';
map.width = 1280;
map.height = 1120;
left.append(map, said);
right.append(el('h1', '', 'Splashdown’s sound'));
document.body.append(left, right);
const group = (title: string) => {
  const row = el('div', 'row');
  right.append(el('h2', '', title), row);
  return row;
};
const button = (row: HTMLElement, text: string, press: () => void, on?: () => boolean) => {
  const b = el('button', '', text);
  b.onclick = () => {
    begin();
    press();
    show();
  };
  row.append(b);
  if (on) lit.push([b, on]);
  return b;
};
const lit: [HTMLElement, () => boolean][] = [];
const show = () => {
  for (const [b, on] of lit) b.classList.toggle('on', on());
};
function begin() {
  startAudio();
  if (!state.on) {
    state.on = true;
    play();
  }
}
/** A match's music from its beginning. This page's clock stands in for the server's. */
function play() {
  for (let i = 0; i < 12; i++) clockSample(clock(), clock());
  setCues([{ mode: 'island', seed: state.seed, start: clock() + 0.2, from: 0 }]);
}
function go(x: number, z: number) {
  cam.x = x;
  cam.z = z;
  cam.y = groundAt(world, x, z) + 1.65;
  state.moment = null;
}

const districts = group('Districts');
for (const d of DISTRICTS)
  button(
    districts,
    THEMES[d].name,
    () => {
      const q = REGIONS.find(r => r.is === d)!;
      go(q.x, q.z);
    },
    () => state.moment === null && districtAt(cam.x, cam.z) === d,
  );
const moments = group('Moments');
for (const m of MOMENTS)
  button(
    moments,
    PIECES[m].name,
    () => {
      state.moment = state.moment === m ? null : m;
    },
    () => state.moment === m,
  );
const slider = (name: string, key: 'level' | 'ring' | 'fight' | 'under') => {
  const i = document.createElement('input');
  const l = el('label', '', name);
  i.type = 'range';
  i.min = '0';
  i.max = '1';
  i.step = '0.05';
  i.value = String(state[key]);
  i.oninput = () => {
    begin();
    state[key] = Number(i.value);
  };
  l.append(i);
  right.append(l);
};
right.append(el('h2', '', 'What is going on'));
slider('How far along it is', 'level');
slider('The ring closing', 'ring');
slider('Shots about', 'fight');
slider('Under water', 'under');
const days = group('The day');
const choose = <T extends string>(name: string, of: readonly T[], now: T, set: (v: T) => void) => {
  const s = document.createElement('select');
  s.ariaLabel = name;
  for (const v of of) s.append(new Option(v, v, false, v === now));
  s.onchange = () => {
    begin();
    set(s.value as T);
  };
  days.append(s);
};
choose('Hour', ['dawn', 'day', 'golden', 'dusk', 'night'], 'day', v => {
  state.day.hour = v;
});
choose('Season', ['spring', 'summer', 'autumn', 'winter'], 'summer', v => {
  state.day.season = v;
});
choose('Weather', ['clear', 'cloud', 'fog', 'rain', 'storm', 'snow'], 'clear', v => {
  Object.assign(state.day, {
    weather: v,
    rain: v === 'rain' || v === 'storm' ? 0.8 : 0,
    storm: v === 'storm' ? 0.8 : 0,
    snow: v === 'snow' ? 0.8 : 0,
  });
});
const match = group('The match');
button(match, 'Another match', () => {
  state.seed = Math.floor(Math.random() * 2 ** 31);
  play();
});
button(match, 'Won', () => {
  ears.won = true;
  setCues([{ mode: 'islandEnd', seed: state.seed, start: clock() + 0.1, from: 0 }]);
});
button(match, 'Lost', () => {
  ears.won = false;
  setCues([{ mode: 'islandEnd', seed: state.seed, start: clock() + 0.1, from: 0 }]);
});
button(match, 'Play on', play);
right.append(
  el(
    'p',
    '',
    'Click or drag on the map to walk about. The music turns at the next bar line, so give it a few seconds, and thins out between places.',
  ),
);

const g = map.getContext('2d')!;
const S = 2;
const land = new ImageData(640, 560);
for (let z = 0; z < 560; z++) {
  for (let x = 0; x < 640; x++) {
    const cap = world.terrain.cap[z * 640 + x] ?? '#000000';
    const wet = groundAt(world, x - 319.5, z - 279.5) < -0.6;
    const i = 4 * (z * 640 + x);
    for (let k = 0; k < 3; k++)
      land.data[i + k] = wet
        ? [120, 190, 220][k]
        : Math.round(parseInt(cap.slice(1 + 2 * k, 3 + 2 * k), 16) * 0.55 + 105);
    land.data[i + 3] = 255;
  }
}
const flat = document.createElement('canvas');
flat.width = 640;
flat.height = 560;
flat.getContext('2d')!.putImageData(land, 0, 0);
function draw() {
  g.drawImage(flat, 0, 0, map.width, map.height);
  const at = (x: number, z: number) => [(x + 320) * S, (z + 280) * S] as const;
  for (const q of REGIONS) {
    g.fillStyle = COLOURS[q.is];
    for (const [r, a] of [
      [q.r + FADE, 0.13],
      [q.r, 0.3],
    ]) {
      g.globalAlpha = a;
      g.beginPath();
      g.arc(...at(q.x, q.z), r * S, 0, 7);
      g.fill();
    }
  }
  g.globalAlpha = 1;
  g.font = '600 21px system-ui';
  g.textAlign = 'center';
  g.fillStyle = '#14202b';
  for (const p of PLACES) g.fillText(p.name, ...at(p.x, p.z));
  g.beginPath();
  g.arc(...at(cam.x, cam.z), 11, 0, 7);
  g.fillStyle = '#fff';
  g.fill();
  g.lineWidth = 6;
  g.strokeStyle = '#14202b';
  g.stroke();
}
const walk = (e: PointerEvent) => {
  const r = map.getBoundingClientRect();
  begin();
  go(((e.clientX - r.left) / r.width) * 640 - 320, ((e.clientY - r.top) / r.height) * 560 - 280);
  show();
};
map.onpointerdown = e => {
  map.setPointerCapture(e.pointerId);
  walk(e);
};
map.onpointermove = e => {
  if (e.buttons) walk(e);
};
/** The keys a match can be in, from C up. */
const KEYS = ['C', 'C sharp', 'D', 'E flat', 'E', 'F', 'F sharp', 'G'];
let was = clock();
function frame() {
  const now = clock();
  const dt = Math.min(0.1, now - was);
  const d = districtAt(cam.x, cam.z);
  was = now;
  Object.assign(ears, {
    known: true,
    x: cam.x,
    z: cam.z,
    ring: state.ring,
    fight: state.fight,
    under: state.under,
    dark: dark(state.day),
    snow: state.day.snow,
  });
  if (state.moment) want(state.moment, state.level);
  if (state.on) {
    audio.follow();
    outdoors.frame(dt, now * 60, state.fight, state.under, state.day);
  }
  const { root, bpm } = tuningOf(state.seed);
  const heard = state.moment ? PIECES[state.moment].name : THEMES[d].name;
  const there = Math.round(nearness(d, cam.x, cam.z) * 100);
  said.textContent = `${heard}, ${there}% there. Match ${state.seed}: in ${KEYS[root - 48]}, ${bpm} beats a minute.`;
  draw();
  requestAnimationFrame(frame);
}
show();
frame();
