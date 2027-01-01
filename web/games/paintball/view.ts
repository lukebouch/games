// What everyone is told of a match, 30 times a second, what each player is told on their own, and what whoever runs the
// server can look at.
import { AWAY, sent, stance, stateOf } from '../../engine/match/states.ts';
import { mmss } from '../../kit/format.ts';
import { TICK } from '../../shared/protocol.ts';
import type { MatchStats } from '../../shared/server/match.ts';
import type { PaintballMatch } from './match.ts';
import type { Player } from './players.ts';
import { swingOf } from './physics.ts';
import {
  gunBits,
  mm,
  PEERING,
  RESPAWNING,
  SLOSHING,
  UNARMED,
  type Own,
  type PlayerView,
  type View,
} from './protocol.ts';
import { isHill, MODE_NAMES, RING_OUT, specOf, TEAM_NAMES } from './rules.ts';

function bitsOf(p: Player) {
  let bits = p.away ? AWAY : 0;
  if (p.back) bits |= RESPAWNING;
  if (!p.alive) return bits;
  bits |= stateOf(p) | gunBits(p.weapon.gun) | p.shine;
  if (p.weapon.down) bits |= UNARMED;
  if (swingOf(p.weapon) >= 0) bits |= SLOSHING;
  if (p.peers) bits |= PEERING;
  return bits;
}
/** `suffix` goes after a robot's name. */
function playerView(m: PaintballMatch, p: Player, suffix: string): PlayerView {
  const { body, bot } = p;
  const style = bot && m.crew?.style(p);
  return {
    id: p.id,
    ...(bot ? { bot: bot + suffix, ...(style ? { style } : {}) } : {}),
    color: p.color,
    team: p.team,
    score: m.score.of(p),
    splats: p.splats,
    outs: p.outs,
    ...(p.ice && { ice: { p: sent(p.ice), left: p.back, warm: p.ice.warm, by: p.ice.by } }),
    f: bitsOf(p),
    life: p.life,
    ...(p.rank > 1 ? { rank: p.rank } : {}),
    ...(p.alive && body.ride ? { car: body.ride.car } : {}),
    ...(p.alive ? { p: stance(p) } : {}),
  };
}
/** What only some modes have. */
function addMode(view: View, m: PaintballMatch) {
  if (m.round) view.round = { ...m.round };
  if (m.onHill) view.hill = { ...m.hill };
  if (!m.flags) return;
  view.flags = m.flags.list.map(f => ({
    state: f.state,
    p: sent(f),
    ...(f.by ? { by: f.by } : {}),
    ...(f.state === 'dropped' ? { left: mm(f.left * TICK) } : {}),
  })) as View['flags'];
  // A gun lies where it was put down only while its owner is in.
  const guns = m.players.flatMap(({ id, alive, weapon: { gun, down } }) =>
    alive && down ? [{ by: id, gun, p: sent({ x: down[0], y: down[1], z: down[2] }) }] : [],
  );
  if (guns.length) view.guns = guns;
}
/** Everything but what has happened since the last view. `clock` is the music's. */
export function viewOf(m: PaintballMatch, clock: number, robotSuffix: string): View {
  const { barrage, ring } = m;
  const view: View = {
    tick: m.ticks,
    clock,
    phase: m.phase.name,
    left: mm(m.phase.left * TICK),
    map: m.map,
    mode: m.settings.mode,
    players: m.players.map(p => playerView(m, p, robotSuffix)),
    events: [],
  };
  if (m.teams) view.teams = m.teamScores;
  if (m.overtime && m.phase.is('play')) view.overtime = 1;
  if (ring) view.ring = { x: mm(ring.x), z: mm(ring.z), r: mm(ring.r), s: mm(ring.s) };
  if (m.phase.is('over')) view.won = m.won;
  if (barrage.nades.length) view.nades = barrage.nadeViews();
  if (barrage.sentries.list.length) view.sentries = barrage.sentries.view();
  addMode(view, m);
  return view;
}

/** `isChoosing` is whether they may still choose their gun. */
export function ownOf(p: Player, isChoosing: boolean): Own {
  const { ack } = p.inbox;
  const kit = { streak: p.streak, grenades: p.grenades, sentries: p.sentries };
  const rank = { n: p.rank, points: Math.floor(p.points + 1e-6) };
  if (p.alive)
    return {
      ack,
      kit,
      rank,
      me: { ...p.body, ...p.weapon },
      life: p.life,
      ...(p.respawns !== undefined && { respawns: p.respawns }),
      shield: p.shield,
      ...(isChoosing ? { pick: 1 as const } : {}),
      ...(p.outside ? { outside: RING_OUT - p.outside } : {}),
    };
  if (p.fate) return { ack, kit, rank, out: p.fate, by: p.by };
  return { ack, kit, rank, ...(p.back ? { back: p.back, by: p.by, gun: p.weapon.gun } : {}) };
}

function statusOf(p: Player) {
  if (p.away) return 'Away';
  if (p.alive) return 'Alive';
  if (p.ice) return 'Frozen';
  return p.back ? 'Respawning' : 'Out';
}
export function statsOf(m: PaintballMatch): MatchStats {
  const [red, blue] = m.teamScores;
  const isPlaying = m.phase.is('play');
  return {
    facts: {
      Map: m.world.name,
      Mode: MODE_NAMES[m.settings.mode],
      ...(m.round && { Round: m.round.number, Attacking: TEAM_NAMES[m.round.attack] }),
      Phase: m.overtime && isPlaying ? 'overtime' : m.phase.name,
      'Time left': m.exploring && isPlaying ? 'No limit' : mmss(m.phase.left * TICK),
      ...(m.teams && { Red: red, Blue: blue }),
      ...(m.ring && { 'Still in': m.players.filter(p => !p.fate).length }),
      Robots: m.seats.robots.length,
    },
    players: m.players.map(p => ({
      id: p.id,
      name: m.nameOf(p),
      stats: {
        ...(m.teams && { Team: TEAM_NAMES[p.team] }),
        Status: statusOf(p),
        ...(m.flags && { Captures: p.caps }),
        ...(m.freezeTag && { Rescues: p.saves }),
        ...(isHill(m.settings.mode) && { 'Hill seconds': m.scoreOf(p) }),
        ...(m.exploring ? { Gun: specOf(p.weapon.gun).name } : { Splats: p.splats, Outs: p.outs, Rank: p.rank }),
      },
    })),
  };
}
