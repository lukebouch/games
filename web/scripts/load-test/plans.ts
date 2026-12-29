// What a load test's players do in each game, and the settings of each of its rooms.
import type { ClientMsg, GameInfo, Settings } from '../../shared/protocol.ts';
import { defaultsOf, optionsFor, seatsFor } from '../../shared/protocol.ts';
import * as K from '../../games/splashdown/fight/messages.ts';
import { PISTOL } from '../../games/splashdown/fight/numbers.ts';
import type { Page, Script } from '../bytes/client.ts';
import { PLANS, wander } from '../bytes/plans.ts';

/**
 * Settings whose default is a different one each match. Rooms take turns at each choice instead, so that two runs play
 * the same ones.
 */
const TURNS: Record<string, string[]> = {
  paintball: ['map'],
  splashdown: ['sky', 'twist'],
  'night-shift': ['map'],
  'moving-day': ['house'],
};
const DRAWN = -1;

/** The game's own defaults, as a host who changes nothing gets, with `set` on top. */
export function settingsFor(info: GameInfo, room: number, players: number, set: Settings): Settings {
  const s = { ...defaultsOf(info.settings), ...set };
  for (const key of TURNS[info.id] ?? []) {
    if (s[key] !== DRAWN) continue;
    const fit = optionsFor(info.settings[key], s).filter(
      ([v]) => v !== DRAWN && seatsFor(info, { ...s, [key]: v }) >= players,
    );
    if (fit.length) s[key] = fit[room % fit.length][0];
  }
  return s;
}

/** Runs about the plane and then the island, and fires at whoever of another side is near, with the gun in hand. */
function islander(random: () => number): Script {
  const move = wander(random, 2);
  let seq = 0;
  let yaw = random() * 6 - 3;
  let pitch = 0;
  let burst = 0;
  return {
    tick(c: Page): ClientMsg | null {
      const v = c.view;
      const me = c.own?.me;
      if (v?.phase !== 'play') return null;
      const mine = v.players.find((p: K.PlayerView) => p.id === c.id);
      const { dx, dy } = move();
      let near: number[] | undefined;
      let far = Infinity;
      if (me && mine) {
        for (const p of v.players as K.PlayerView[]) {
          if (!p.p || p.id === c.id || (mine.team >= 0 && p.team === mine.team)) continue;
          const d = Math.hypot(p.p[0] - me.x, p.p[2] - me.z);
          if (d < far) {
            far = d;
            near = p.p;
          }
        }
      }
      let b = K.holding(me?.gun ?? PISTOL);
      let fwd = dy;
      let side = dx;
      if (near) {
        yaw = Math.atan2(me.x - near[0], me.z - near[2]) + (random() - 0.5) * 0.08;
        pitch = Math.atan2(near[1] - me.y, far);
        if (far > 12) fwd = 1;
        if (far < 45 && burst <= 0 && random() < 0.03) burst = 24 + Math.round(random() * 60);
      } else {
        yaw += (random() - 0.5) * 0.05;
      }
      // Let go now and then, as some guns fire once a press.
      if (burst-- > 0 && burst % 12) b |= K.FIRE;
      seq++;
      if (seq % 1200 > 1190 || random() < 0.004) b |= K.JUMP;
      return { t: 'input', match: 0, data: { a: 'run', k: [K.pack(seq, K.tidy({ b, side, fwd, yaw, pitch }))] } };
    },
  };
}

/** Made afresh for each match and each connection, as the server counts a player's controls from 1 again. */
export function scriptFor(game: string, random: () => number): Script {
  if (game === 'splashdown') return islander(random);
  const plan = PLANS.find(p => p.game === game);
  if (!plan?.script) throw new Error(`${game} has no script in scripts/bytes/plans.ts`);
  return plan.script(random);
}

/** The number a control carries, which the server's `own.ack` gives back once it has run it. */
export function seqOf(data: unknown): number | null {
  const d = data as { seq?: unknown; k?: unknown[][] } | null;
  const seq = d?.seq ?? d?.k?.at(-1)?.[0];
  return typeof seq === 'number' ? seq : null;
}
/** Shots of theirs in a view, in the two games on Paintball's engine. */
export const shotsIn = (game: string, view: any, id: number): number =>
  game === 'paintball' || game === 'splashdown'
    ? (view?.events ?? []).filter((e: any) => e.e === 'shot' && e.by === id).length
    : 0;
