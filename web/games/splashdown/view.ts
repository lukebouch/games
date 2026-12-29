// What everyone is told of a match, 30 times a second, what each player is told on their own, and what whoever runs the
// server can look at. Each part of the island adds what is its own (match.ts).
import { AWAY, stance, stateOf } from '../../engine/match/states.ts';
import { mmss } from '../../kit/format.ts';
import { fixed } from '../../shared/delta.ts';
import { TICK } from '../../shared/protocol.ts';
import type { MatchStats } from '../../shared/server/match.ts';
import { gunBits, mm, type Own as FightOwn, type PlayerView, type View as FightView } from './fight/messages.ts';
import { RING_OUT, TEAM_NAMES } from './fight/numbers.ts';
import type { Player } from './fight/players.ts';
import type { Splashdown } from './match.ts';
import { jumper } from './parts.ts';
import type { View } from './protocol.ts';
import { SETTINGS, SIDES, SOLO, TOGETHER } from './rules.ts';
import { DAYS as SKIES } from './skies/days.ts';
import { DAYS } from './twists/days.ts';

const cents = (n: number) => Math.round(n * 100) / 100;

function playerView(m: Splashdown, p: Player): PlayerView {
  const { body, bot } = p;
  const style = bot && m.crew!.style(p);
  return {
    id: p.id,
    ...(bot ? { bot, ...(style ? { style } : {}) } : {}),
    color: p.color,
    team: p.team,
    splats: p.splats,
    ...(p.turned || p.downs ? { out: p.turned + p.downs } : {}),
    ...(m.phase.is('over') && !m.teams ? { place: m.placeOf(p) } : {}),
    f: (p.away ? AWAY : 0) | (p.alive ? stateOf(p) | gunBits(p.weapon.gun) : 0),
    life: p.life,
    ...(p.alive && body.ride ? { car: body.ride.car } : {}),
    ...(p.alive ? { p: stance(p) } : {}),
  };
}
/** The fight, but for what has happened since the last view. `clock` is the music's. */
export function fightOf(m: Splashdown, clock: number): FightView {
  const { barrage, ring } = m;
  return {
    tick: m.ticks,
    clock,
    phase: m.phase.name,
    left: mm(m.phase.left * TICK),
    players: m.players.map(p => playerView(m, p)),
    events: [],
    ...(m.teams ? { teams: m.left } : {}),
    ring: { x: mm(ring.x), z: mm(ring.z), r: mm(ring.r), s: mm(ring.s), stages: ring.stages },
    ...(m.phase.is('over') ? { won: m.won } : {}),
    ...(barrage.nades.length ? { nades: barrage.nadeViews() } : {}),
    ...(barrage.sentries.list.length ? { sentries: barrage.sentries.view() } : {}),
  };
}
/** The plane, and everyone in it, on the way down or on wings. */
export function flightView(m: Splashdown) {
  const aboard: number[] = [];
  const air: number[] = [];
  const gliding: number[] = [];
  for (const p of m.players) {
    if (!p.alive) continue;
    const b = jumper(p);
    if (b.aboard) aboard.push(p.id, cents(b.aboard.at.x), cents(b.aboard.at.y), cents(b.aboard.at.z));
    else if (b.air) {
      const { open, head, nose, bank, left, right } = b.air;
      air.push(p.id, cents(open), cents(head), cents(nose), cents(bank), cents(left), cents(right));
    } else if (b.glide) gliding.push(p.id);
  }
  return { flight: fixed(m.flight), ...m.aloft, aboard, air, chutes: m.chutes, gliding } satisfies Partial<View>;
}

export function ownFight(p: Player): FightOwn {
  return {
    ack: p.inbox.ack,
    kit: { streak: p.streak, grenades: p.grenades, sentries: p.sentries },
    ...(p.alive && {
      me: { ...p.body, ...p.weapon },
      life: p.life,
      shield: p.shield,
      ...(p.outside ? { outside: RING_OUT - p.outside } : {}),
    }),
    ...(!p.alive && p.fate && { out: p.fate, by: p.by }),
    ...(p.down && { down: p.down, by: p.by }),
  };
}

function statusOf(p: Player) {
  const b = jumper(p);
  if (p.away) return 'Away';
  if (p.down) return 'Changing sides';
  if (!p.alive) return 'Out';
  if (b.floored) return 'Down';
  if (b.aboard) return 'Aboard';
  return b.air ? 'Parachuting' : 'In play';
}
export function statsOf(m: Splashdown): MatchStats {
  const [red, blue] = m.left;
  const party = m.together ? TOGETHER : SIDES;
  return {
    facts: {
      Map: m.world.name,
      Sides: SETTINGS.party.options[m.teams ? party : SOLO][1],
      ...(m.infests && { Mode: 'Infestation' }),
      Surprise: DAYS[m.day].name,
      Weather: SKIES[m.sky].name,
      Phase: m.phase.name,
      'Time left': mmss(m.phase.left * TICK),
      ...(m.teams && { 'Red still in': red, 'Blue still in': blue }),
      'Still in': m.players.filter(p => !p.fate).length,
      Robots: m.seats.robots.length,
    },
    players: m.players.map(p => ({
      id: p.id,
      name: m.nameOf(p),
      stats: {
        ...(m.teams && { Team: TEAM_NAMES[p.team] }),
        Status: statusOf(p),
        Soaked: p.splats,
        ...(p.alive && { Wetness: `${Math.round(m.wetness(p) * 100)}%` }),
      },
    })),
  };
}
