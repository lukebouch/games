// Who is ahead: what everyone has earned, what it earns them, and who has won.
import { lastSides } from '../../engine/match/sides.ts';
import { leaders } from '../../kit/match/standings.ts';
import { isRobot } from '../../kit/robots.ts';
import { TICK } from '../../shared/protocol.ts';
import type { PaintballMatch } from './match.ts';
import type { Player } from './players.ts';
import { BLUE, CATCH_UP, OVERTIME, RED, TEAM_NAMES, rankOf, rankStart, rewards, ticks } from './rules.ts';

/** Whole seconds in that many ticks. */
const seconds = (n: number) => Math.floor(n * TICK + 1e-6);

export class Score {
  private readonly m: PaintballMatch;
  constructor(m: PaintballMatch) {
    this.m = m;
  }

  // ---- Match points
  /** Points for what someone did, faster for those behind, and what they earn. */
  earn(p: Player, n: number) {
    if (this.m.phase.is('over')) return;
    const was = p.points;
    p.points += n * (this.isBehind(p) ? CATCH_UP : 1);
    p.rank = rankOf(p.points);
    const got = rewards(was, p.points);
    p.grenades += got.grenades;
    p.sentries += got.sentries;
  }
  /** Puts someone at rank `n`, at the points it starts at, which earns them nothing. False if they were there already. */
  rankAs(p: Player, n: number) {
    if (p.rank === n && p.points === rankStart(n)) return false;
    p.rank = n;
    p.points = rankStart(n);
    return true;
  }
  /**
   * Someone who comes in once the match is under way starts at the lowest rank on their side, or without teams the
   * lowest anyone has, though without what that rank has earned.
   */
  start(p: Player) {
    const { players, teams } = this.m;
    const rank = Math.min(...players.filter(q => q !== p && (!teams || q.team === p.team)).map(q => q.rank));
    if (rank > 1 && rank !== Infinity) this.rankAs(p, rank);
  }
  /** On teams, their side is behind on score. Without, they have less than half the leader's points. */
  private isBehind(p: Player) {
    const { m } = this;
    if (m.teams) {
      const score = this.ofTeams;
      return score[p.team] < score[1 - p.team];
    }
    return p.points * 2 < Math.max(...m.players.map(o => o.points));
  }

  // ---- The match's own score
  /** Seconds count, rather than splats or rounds. */
  private get isTimed() {
    return this.m.onHill && !this.m.round;
  }
  of(p: Player) {
    if (this.m.freezeTag) return p.saves;
    if (this.isTimed) return seconds(p.held);
    return this.m.flags ? p.caps : p.splats;
  }
  get ofTeams(): [number, number] {
    const { m } = this;
    // In Elimination, how many each side has still in.
    const isIn = (team: number) => m.players.filter(p => p.team === team && !p.fate).length;
    if (m.ring) return [isIn(RED), isIn(BLUE)];
    const [red, blue] = m.tally;
    return this.isTimed || m.freezeTag ? [seconds(red), seconds(blue)] : [red, blue];
  }
  /** Sides with anyone still in. */
  private get standing() {
    const { m } = this;
    return new Set(m.players.filter(p => !p.fate).map(p => m.sideOf(p))).size;
  }
  /** Elimination is over when one side is left, or none, or with nobody to play against, when they are out too. */
  get isDecided() {
    const n = this.standing;
    return n === 0 || (n === 1 && !this.m.roam);
  }
  /**
   * Whether the outcome is still in play once the clock has run out: a flag off its stand, the hill contested or held
   * by a side that isn't ahead and has time to be, or the lead shared with more than one side left to break it.
   */
  get isOpen(): boolean {
    const { m } = this;
    if (m.flags) return m.flags.list.some(f => f.state !== 'home');
    if (m.onHill) return m.hill.state === 'held' ? this.canCatchUp(m.hill.holders[0]) : m.hill.state === 'contested';
    const top = m.teams ? this.ofTeams : m.players.map(p => this.of(p));
    const best = Math.max(...top);
    return top.filter(n => n === best).length > 1 && this.standing > 1;
  }
  /** Whether whoever holds the hill, `by`, is no more than level, and could get level in the time there is. */
  private canCatchUp(by: number) {
    const { m } = this;
    const left = m.overtime ? m.phase.left : ticks(OVERTIME);
    const others = m.teams ? [this.ofTeams[1 - by]] : m.players.filter(p => p.id !== by).map(p => this.of(p));
    const best = Math.max(0, ...others);
    const mine = m.teams ? m.tally[by] : m.find(by)!.held;
    return seconds(mine) <= best && seconds(mine + left) >= best;
  }

  /** By score, unless only one side is still here. In Elimination, whoever lasted longest. */
  winners(): string[] {
    const { m } = this;
    const here = m.players.filter(p => isRobot(p.id) || m.seats.person(p.id));
    if (m.ring) {
      const sides = lastSides(
        here.filter(p => p.fate !== 'late'),
        p => m.sideOf(p),
      );
      return sides.map(side => (m.teams ? TEAM_NAMES[side] : m.nameOf(m.find(side)!)));
    }
    if (!m.teams) return leaders(here, p => this.of(p)).map(p => m.nameOf(p));
    const score = this.ofTeams;
    const sides = [RED, BLUE].filter(side => here.some(p => p.team === side));
    return leaders(sides, side => score[side]).map(side => TEAM_NAMES[side]);
  }
}
