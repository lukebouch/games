// Whether a level plays properly, as problems a map maker can act on and where they are. The tests judge every map with
// it. It never throws.
import { faults, pieceFaults } from '../../engine/faults.ts';
import type { Level } from '../../engine/level.ts';
import { buildNav } from '../../engine/nav.ts';
import { judgeFlags, judgeHill } from './judging/fairness.ts';
import { judgeReach, judgeStoreys } from './judging/reach.ts';
import type { Check, Problem, Say } from './judging/report.ts';
import { judgeSight, judgeSpawns } from './judging/spawns.ts';
import { judgeWalk } from './judging/walker.ts';
import { buildLevel } from './level.ts';
import { DEFENSE_ONLY } from './rules.ts';
import { catalogue } from './pieces/index.ts';

export type { Check, Problem };

/** Faults of each piece come first, then those of the whole level. */
function judgeWriting(l: Level, say: Say) {
  const ofPieces = l.pieces.flatMap(p => pieceFaults(l, p, catalogue).map(text => ({ p, text })));
  for (const { p, text } of ofPieces) say('written', `${text}.`, { x: p.x, y: p.y ?? 0, z: p.z });
  for (const text of faults(l, catalogue).slice(ofPieces.length)) say('written', `${text}.`);
}
/**
 * Everything wrong with how a level plays, or an empty list. Slow: most of it is a walker visiting every part of the
 * map. If it isn't written or built properly, says only that.
 */
export function judge(l: Level): Problem[] {
  const problems: Problem[] = [];
  const say: Say = (check, text, at) =>
    problems.push(at ? { check, text, at: { x: at.x, y: at.y, z: at.z } } : { check, text });
  let doing: Check = 'written';
  /** Makes something the rest goes by. Null if it can't be, which is said with `failed`. */
  const attempt = <T>(check: Check, make: () => T, failed: string): T | null => {
    try {
      return make();
    } catch (e) {
      say(check, `${failed}: ${e instanceof Error ? e.message : String(e)}.`);
      return null;
    }
  };
  const run = () => {
    judgeWriting(l, say);
    if (problems.length) return;
    doing = 'builds';
    const w = attempt('builds', () => buildLevel(l), "It can't be built");
    const nav = w && attempt('reach', () => buildNav(w), "Where feet can go can't be worked out");
    if (!nav) return;

    const sides = [0, 1].map(side => w.spawns.filter(s => s.side === side));
    doing = 'spawns';
    const defense = DEFENSE_ONLY.has(w.name);
    judgeSpawns(w, sides, say, defense);
    doing = 'sight';
    judgeSight(w, sides, say);
    doing = 'reach';
    const before = problems.length;
    const found = judgeReach(w, nav, say);
    const isCutOff = problems.length > before;
    // A siege has guard posts right at the point and no flag stands.
    if (!defense) {
      doing = 'hill';
      judgeHill(w, nav, sides, say);
      doing = 'flags';
      judgeFlags(w, nav, sides, say);
    }
    doing = 'storeys';
    judgeStoreys(found, say);
    // Not worth sending a walker where the spawns can't get to.
    if (isCutOff || !w.spawns.length) return;
    doing = 'walker';
    judgeWalk(w, nav, say);
  };
  try {
    run();
  } catch (e) {
    say(doing, `Checking ${doing} went wrong: ${e instanceof Error ? e.message : String(e)}.`);
  }
  return problems;
}
