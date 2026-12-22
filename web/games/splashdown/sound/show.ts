// What a player hears of the island: tells the music (player.ts) and what is heard outdoors (ambience.ts) where their ears are and what is going on. It all goes by the camera, so whoever watches someone hears what is round them.
import { clamp } from '../../../kit/math.ts';
import { TICK } from '../../../shared/protocol.ts';
import { ALIVE } from '../../paintball/protocol.ts';
import { TEAM_NAMES, isTeams } from '../../paintball/rules.ts';
import { circleOf, isClosing } from '../../paintball/ring.ts';
import { waterAt } from '../../paintball/world.ts';
import { planeAt } from '../flight.ts';
import type { Show } from '../parts.ts';
import { ABOARD, AIR, type View } from '../protocol.ts';
import { Outdoors } from './ambience.ts';
import { dayOf, FINE } from './day.ts';
import { unask, want } from './moments.ts';
import { ears } from './player.ts';

/** How near a shot is felt, in metres, how much each one adds, and seconds for that to wear off by two thirds. */
const SHOTS = 45, EACH = 0.22, CALMS = 3.5;
/** How near the ring's edge is felt while it closes, in metres. */
const EDGE = 45;
/** How few are left when it turns tense. */
const FEW = 4;
/** Seconds that being splatted has its own music, before it turns to whoever they watch. */
const MOURN = 9;
/** How near someone coming down, or the plane, must be for whoever watches to be with them, in metres. */
const WITH = 24;
/** How fast they come down, in metres a second, when it is a dive, and when it no longer is. */
const DIVE = 13, EASED = 9;
/** Seconds under water before the music goes under too. It is muffled from the first. */
const SOAKED = 1.2;

/** How close the ring is to catching someone at `x`, `z`, 0 to 1: all of it once it has. Nothing while it holds still, unless they are outside. */
export function closeness(ring: NonNullable<View['ring']>, left: number, x: number, z: number) {
  const c = circleOf(ring, left), out = Math.hypot(x - c.x, z - c.z) - c.r;
  return out > 0 ? 1 : isClosing(ring, left) ? 0.85 * clamp(1 + out / EDGE, 0, 1) : 0;
}

export const showSound: Show = s => {
  const { signal, field, myId, world, left, me, view } = s, outdoors = new Outdoors(s);
  let seen = 0, first = true, soaked = 0, played = false, mourning = 0, diving = false;
  unask(); Object.assign(ears, { known: false, ring: 0, fight: 0, under: 0, won: null });
  signal.addEventListener('abort', () => { unask(); ears.known = false; ears.ring = ears.fight = ears.under = 0; });
  return {
    view(v, o) {
      const cam = field.cam.position;
      for (const e of v.events) {
        if (e.id <= seen) continue;
        seen = e.id;
        if (!first && (e.e === 'shot' || e.e === 'boom') && Math.hypot(e.at[0] - cam.x, e.at[1] - cam.y, e.at[2] - cam.z) < SHOTS) ears.fight = Math.min(1, ears.fight + EACH);
      }
      first = false;
      // Out: only once they have been in, so that nobody who comes late is told they lost.
      if (o.me) played = true; else if (played && v.phase === 'play') { played = false; mourning = MOURN; }
      if (v.phase === 'over' && v.won) { const mine = v.players.find(p => p.id === myId); ears.won = !mine || (isTeams(v.mode) ? v.won.includes(TEAM_NAMES[mine.team]) : !!(mine.f & ALIVE)); }
    },
    frame(dt, tick) {
      const v = view(), w = world();
      if (!v || !w) return;
      const cam = field.cam.position, m = me(), day = dayOf(v) ?? FINE;
      ears.known = true; ears.x = cam.x; ears.z = cam.z;
      ears.fight = Math.max(0, ears.fight - dt * Math.max(0.05, ears.fight) / CALMS);
      const top = waterAt(w, cam.x, cam.y, cam.z), under = top !== undefined && top > cam.y + 0.05;
      ears.under = clamp(ears.under + (under ? dt : -dt) * 6, 0, 1); soaked = under ? soaked + dt : 0;
      if (soaked > SOAKED) want('deep');
      ears.ring = v.phase === 'play' && v.ring && !m?.aboard && !m?.air ? closeness(v.ring, left(), m ? m.x : cam.x, m ? m.z : cam.z) : 0;
      mourning = Math.max(0, mourning - dt);
      if (mourning) want('lost');
      diving = !!m?.air && (m.air.open < 0.6 || -m.vy > (diving ? EASED : DIVE));
      const how = v.phase === 'ready' || m?.aboard ? 'plane' : m ? (m.air ? (diving ? 'fall' : 'canopy') : null) : aloft(v, cam);
      if (how) want(how);
      else if (v.phase === 'play') { let n = 0; for (const p of v.players) if (p.f & ALIVE) n++; if (n <= FEW && n > 1 && !v.aboard.length) want('last', 1 - (n - 2) / FEW); }
      outdoors.frame(dt, tick, ears.fight, ears.under, day);
    },
  };
  /** Whoever watches is with someone on the way down, or in the plane. */
  function aloft(v: View, cam: { x: number; y: number; z: number }) {
    if (v.aboard.length >= ABOARD) { const p = planeAt(v.flight, v.aloft * TICK); if (Math.hypot(p.x - cam.x, p.y - cam.y, p.z - cam.z) < WITH) return 'plane' as const; }
    for (let i = 0; i < v.air.length; i += AIR) { const p = v.players.find(q => q.id === v.air[i])?.p; if (p && Math.hypot(p[0] - cam.x, p[1] - cam.y, p[2] - cam.z) < WITH) return v.air[i + 1] > 0.6 ? 'canopy' as const : 'fall' as const; }
    return null;
  }
};
