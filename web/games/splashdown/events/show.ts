// The server sends one start tick. Everyone, including a late arrival or spectator, can work out
// what is up, where it stands and how long is left from that and the state of the prizes.
import { forDevice } from '../../../kit/input/device.ts';
import { TICK } from '../../../shared/protocol.ts';
import { groundAt, type World } from '../../../engine/world.ts';
import { CINDER, ISLAND, PARROT } from '../maps.ts';
import type { Show } from '../parts.ts';
import { jumpKey } from '../rides/scene.ts';
import { EACH, ON } from '../rides/told.ts';
import type { Pin } from '../screen/minimap.ts';
import { CLOSING, islandOf, LASTS, NOTICE, within } from './islands.ts';
import { ebb, exposed, offsetAt, tidalWater, TREASURE } from './keys.ts';
import { PADS, TRIP } from './midway.ts';
import { Eruption, PREHEAT } from './peak.ts';
import { bulletin, signs } from './signs.ts';
import { drawPeak, rumble } from './eruption.ts';
import { drawKeys, uncover } from './treasure.ts';
import { drawFair, rockets } from './carnival.ts';

const press = () => forDevice({ keys: 'Press G', pad: 'Press Left', touch: 'Tap Take' });

export const showEvent: Show = s => {
  let base: World | null = null;
  let w: World;
  let map = -1;
  let start = 0;
  let age = -Infinity;
  let before = -Infinity;
  let shown = 0;
  let offset = 0;
  let lava: Eruption | null = null;
  let dug = 0,
    tickets = 0;
  let pins: Pin[] | null = null;
  const riders = PADS.map(() => 0);

  function end() {
    lava?.end();
    lava = null;
    if (offset) {
      ebb(w, 0);
      s.field.tide(0);
      offset = 0;
    }
    start = 0;
    age = before = -Infinity;
    pins = null;
    riders.fill(0);
    dug = tickets = 0;
  }

  return {
    is: 'island-event',
    world(plain, v) {
      if (plain !== base) {
        end();
        base = plain;
        map = islandOf(plain);
        // Keep the browser's cached island pristine across matches, just as the host does.
        w =
          map !== CINDER && map !== PARROT
            ? plain
            : { ...plain, under: plain, ...(map === PARROT ? tidalWater(plain) : {}) };
      }
      const next = v.phase === 'play' ? v.islandEvent?.[0] : undefined;
      if (start && start !== next) end();
      if (!next) return w;
      start = next;
      shown = age = (v.tick - start) * TICK;
      if (map === CINDER && age >= -PREHEAT) {
        lava ??= new Eruption(w, start);
        lava.step(age);
      }
      if (map === PARROT) {
        offset = offsetAt(age);
        ebb(w, offset);
        s.field.tide(offset);
      }
      return w;
    },
    view(v, o) {
      if (!start) return;
      const first = before === -Infinity;
      const closing = LASTS - CLOSING;
      if (first && age < closing) s.news(bulletin(map, age < 0), map === CINDER);
      if (!first && before < 0 && age >= 0)
        s.say(['Boardwalk Carnival', 'Cinder Peak erupts!', 'The tide is going out'][map], false);
      if (map === PARROT) {
        const opened = v.islandEvent[1] ?? 0;
        if (dug !== opened) {
          if (!first) uncover(s, opened & ~dug);
          pins = null;
          dug = opened;
        }
        if (before < CLOSING && age >= CLOSING && !first) s.say('Low tide · Dig at the gold crosses', false);
        if (!first && before < closing - 6 && age >= closing - 6 && age < closing)
          s.news('The tide turns in six seconds. Get ready to leave the grottoes!', true);
        if (before < closing && age >= closing) {
          pins = [];
          s.say('The tide is coming in · Head for shore', true);
        }
      }
      if (map === ISLAND) {
        if (before < closing && age >= closing) {
          pins = [];
          s.say('Boardwalk Carnival · Fireworks finale!', false);
        }
        riders.fill(0);
        for (let i = 0; i < v.riders.length; i += EACH)
          if (ON[v.riders[i + 1]] === 'fair') riders[v.riders[i + 2]] = v.riders[i];
        const won = o.tickets ?? 0;
        if (!first && won !== tickets) s.say('Carnival prize! Check the launch pad', true);
        tickets = won;
      }
      before = age;
    },
    frame(dt, tick, part) {
      if (!start) return;
      const t = (shown = (tick + part - start) * TICK);
      if (map === ISLAND) rockets(s, t, dt);
      if (map === CINDER) rumble(s, t, dt);
    },
    draw(_, __, at) {
      if (!start) return;
      if (map === CINDER && lava) drawPeak(s, w, lava, shown);
      if (map === PARROT) drawKeys(s, age, dug);
      if (map === ISLAND) drawFair(s, shown, riders, at);
    },
    heave(x, z) {
      if (!offset) return null;
      return Math.min(0, Math.max(offset, groundAt(w, x, z) - base!.deeps![0].y));
    },
    pins: () => (start ? (pins ??= signs(w, map, dug)) : []),
    warn() {
      const m = s.me();
      if (!start || !m || m.floored) return null;
      if (m.rail?.on === 'fair') return `${jumpKey()} to leave early`;
      if (map === CINDER && lava && m.y < groundAt(w, m.x, m.z) + 4) {
        const q = lava.channels.find(p => Math.hypot(p.x - m.x, p.z - m.z) < 14);
        if (q && age < q.at + 3)
          return age < q.at ? `Lava reaches this road in ${Math.ceil(q.at - age)} s` : 'Lava on the road! Go around';
      }
      return null;
    },
    ask() {
      const m = s.me();
      if (!start || !m || age < 0) return null;
      if (map === PARROT && exposed(age) && TREASURE.some((p, i) => !(dug & (1 << i)) && within(w, m, p)))
        return `${press()} to dig up the treasure`;
      if (map !== ISLAND) return null;
      const i = PADS.findIndex(p => within(w, m, p));
      if (i < 0) return null;
      if (age + TRIP >= LASTS) return 'The last ride has left';
      if (riders[i]) return 'Ride in progress';
      return `${press()} to ride ${PADS[i].name}` + (tickets & (1 << i) ? ' again' : ' for a prize');
    },
    air: () => (s.me()?.rail?.on === 'fair' ? { yaw: 0, roll: 0, up: 1, back: 5 } : null),
    meters() {
      const m = s.me();
      if (!start || !m || m.floored || m.aboard || m.air) return [];
      if (m.rail?.on === 'fair') return [{ label: PADS[m.rail.n].name, n: (m.rail.t * TICK) / TRIP, c: '#ffd94f' }];
      const near =
        map === ISLAND
          ? Math.hypot(m.x - 186, m.z - 169) < 70
          : map === CINDER
            ? !!lava?.channels.some(p => Math.hypot(p.x - m.x, p.z - m.z) < 48)
            : TREASURE.some(p => Math.hypot(p.x - m.x, p.z - m.z) < 44);
      if (!near) return [];
      const n = age < 0 ? -age / NOTICE : 1 - age / LASTS;
      const tide =
        age < 0 ? 'Low tide' : age < CLOSING ? 'Falling tide' : age < LASTS - CLOSING ? 'Low tide' : 'Rising tide';
      const name = ['Carnival', 'Eruption', tide][map];
      return [
        { label: age < 0 ? `${name} in ${Math.ceil(-age)} s` : name, n, c: ['#ffd94f', '#ff683b', '#55f5e9'][map] },
      ];
    },
  };
};
