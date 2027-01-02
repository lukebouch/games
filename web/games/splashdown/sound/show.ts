// What a player hears of the island: tells the music (player.ts) and what is heard outdoors (ambience.ts) where their
// ears are and what is going on. It all goes by the camera, so whoever watches someone hears what is round them.
import { clamp } from '../../../kit/math.ts';
import { TICK } from '../../../shared/protocol.ts';
import { ALIVE } from '../fight/messages.ts';
import { sideOf } from '../screen/look.ts';
import { planeAt } from '../flight.ts';
import type { Mine, Show } from '../parts.ts';
import { ABOARD, AIR, type View } from '../protocol.ts';
import { today } from '../skies/today.ts';
import { Outdoors } from './ambience.ts';
import { closeness } from './closeness.ts';
import { FINE, type Day } from './day.ts';
import { unask, want, type Moment } from './moments.ts';
import { ears } from './player.ts';
import { regionsOf, REGIONS } from './regions.ts';
import { dark } from './wilds.ts';

/** How near a shot is felt, in metres, how much each one adds, and seconds for that to wear off by two thirds. */
const SHOTS = 45;
const EACH = 0.22;
const CALMS = 3.5;
/** How few are left when it turns tense. */
const FEW = 4;
/** Seconds that being splatted has its own music, before it turns to whoever they watch. */
const MOURN = 9;
/** How near someone coming down, or the plane, must be for whoever watches to be with them, in metres. */
const WITH = 24;
/** How fast they come down, in metres a second, when it is a dive, and when it no longer is. */
const DIVE = 13;
const EASED = 9;
/** Seconds between one look at the sky and the next. */
const OFTEN = 1;
/** Seconds under water before the music goes under too. It is muffled from the first. */
const SOAKED = 1.2;

export const showSound: Show = s => {
  const { signal, field, myId, world, left, me, view } = s;
  const outdoors = new Outdoors(s);
  let seen = 0;
  let first = true;
  let soaked = 0;
  let played = false;
  let mourning = 0;
  let diving = false;
  let stale = 0;
  let day: Day = FINE;
  unask();
  Object.assign(ears, {
    regions: REGIONS,
    known: false,
    ring: 0,
    fight: 0,
    under: 0,
    talk: false,
    guest: 0,
    solo: 0,
    won: null,
  });
  signal.addEventListener('abort', () => {
    unask();
    ears.known = false;
    ears.ring = ears.fight = ears.under = ears.guest = ears.solo = 0;
    ears.talk = false;
  });
  return {
    view(v, o) {
      const cam = field.cam.position;
      for (const e of v.events) {
        if (e.id <= seen) continue;
        seen = e.id;
        if (
          !first &&
          (e.e === 'shot' || e.e === 'boom') &&
          Math.hypot(e.at[0] - cam.x, e.at[1] - cam.y, e.at[2] - cam.z) < SHOTS
        )
          ears.fight = Math.min(1, ears.fight + EACH);
      }
      first = false;
      // Out: only once they have been in, so that nobody who comes late is told they lost.
      if (o.me) played = true;
      else if (played && o.out && v.phase === 'play') {
        played = false;
        mourning = MOURN;
      }
      if (v.phase === 'over' && v.won) {
        const mine = v.players.find(p => p.id === myId);
        ears.won = !mine || (v.teams || v.camps ? v.won.includes(sideOf(v, mine) ?? '') : !!(mine.f & ALIVE));
      }
    },
    frame(dt, tick) {
      const v = view();
      const w = world();
      if (!v || !w) return;
      const cam = field.cam.position;
      const m = me();
      if ((stale -= dt) <= 0) {
        ears.regions = regionsOf(w);
        stale = OFTEN;
        day = today(v) ?? FINE;
      }
      ears.known = true;
      ears.x = cam.x;
      ears.z = cam.z;
      ears.dark = dark(day);
      ears.snow = day.snow;
      ears.talk = !!s.radio();
      ears.fight = Math.max(0, ears.fight - (dt * Math.max(0.05, ears.fight)) / CALMS);
      ears.under = clamp(ears.under + (field.under ? dt : -dt) * 6, 0, 1);
      ears.ring = ringNear(v, m, m ?? cam);
      soaked = field.under ? soaked + dt : 0;
      if (soaked > SOAKED) want('deep');
      mourning = Math.max(0, mourning - dt);
      if (mourning) want('lost');
      diving = !!m?.air && (m.air.open < 0.6 || -m.vy > (diving ? EASED : DIVE));
      const how = wayDown(v, m, cam);
      if (how) want(how);
      else if (v.phase === 'play' && !v.aboard.length) fewLeft(v);
      outdoors.frame(dt, tick, ears.fight, ears.under, day);
    },
  };
  /** How near the ring is to where they are, or 0 while there is none or they are on their way down. */
  function ringNear(v: View, m: Mine | null, at: { x: number; z: number }) {
    if (v.phase !== 'play' || !v.ring || m?.aboard || m?.air) return 0;
    return closeness(v.ring, left(), at.x, at.z);
  }
  /** How they are on their way down, or null once they are. */
  function wayDown(v: View, m: Mine | null, cam: { x: number; y: number; z: number }): Moment | null {
    if (v.phase === 'ready' || m?.aboard) return 'plane';
    if (!m) return aloft(v, cam);
    if (!m.air) return null;
    return diving ? 'fall' : 'canopy';
  }
  /** Whoever watches is with someone on the way down, or in the plane. */
  function aloft(v: View, cam: { x: number; y: number; z: number }) {
    if (v.aboard.length >= ABOARD) {
      const p = planeAt(v.flight, v.aloft * TICK);
      if (Math.hypot(p.x - cam.x, p.y - cam.y, p.z - cam.z) < WITH) return 'plane' as const;
    }
    for (let i = 0; i < v.air.length; i += AIR) {
      const p = v.players.find(q => q.id === v.air[i])?.p;
      if (p && Math.hypot(p[0] - cam.x, p[1] - cam.y, p[2] - cam.z) < WITH)
        return v.air[i + 1] > 0.6 ? ('canopy' as const) : ('fall' as const);
    }
    return null;
  }
};
/** It turns tense when there are only a few left, and more so with each that goes. */
function fewLeft(v: View) {
  let n = 0;
  for (const p of v.players) {
    if (p.f & ALIVE) n++;
  }
  if (n <= FEW && n > 1) want('last', 1 - (n - 2) / FEW);
}
