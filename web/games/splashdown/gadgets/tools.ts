// The server's side of the jetpack and the hook: who is using one and what they wear, for everyone else to see.
import { mm } from '../../../engine/control.ts';
import type { Jumper } from '../jumper.ts';
import { jumper, type Host, type Part } from '../parts.ts';
import { endOf, pulled } from './step.ts';

/** How many numbers each line has in Told.lines, and what is added up in Told.kit. */
export const LINE = 5;
export const JETS_ON = 1;
export const HOOK_ON = 2;
export const KEY_ON = 4;
export type Told = {
  /** Who is flying on a jetpack now. */
  jetting: number[];
  /** Hooks that are out, LINE numbers each: whose, where the end is, and 1 once it has caught. */
  lines: number[];
  /**
   * Who has a jetpack, a hook or a golden key on them, two numbers each: their id, then JETS_ON, HOOK_ON and KEY_ON
   * added up.
   */
  kit: number[];
};
/** Whether a ride has hold of them. */
export const held = (b: Jumper) => !!b.rail && b.rail.on !== 'flung';
export const tools = (host: Host): Part => ({
  // Whatever else carries them has neither, and their hook has let go. What only threw them leaves them both.
  moved(p) {
    const b = jumper(p);
    if (b.drive || b.seat || held(b)) {
      delete b.jet;
      delete b.line;
    }
  },
  floored(p) {
    const b = jumper(p);
    delete b.jet;
    delete b.line;
  },
  out(p) {
    const b = jumper(p);
    delete b.jet;
    delete b.line;
    delete b.fuel;
    delete b.gripped;
  },
  view() {
    const jetting: number[] = [];
    const lines: number[] = [];
    const kit: number[] = [];
    for (const p of host.players) {
      if (p.alive) {
        const b = jumper(p);
        const has = (b.jets ? JETS_ON : 0) + (b.hook ? HOOK_ON : 0) + (b.key ? KEY_ON : 0);
        if (b.jet) jetting.push(p.id);
        if (b.line) {
          const at = endOf(b, b.line);
          lines.push(p.id, mm(at.x), mm(at.y), mm(at.z), pulled(b) ? 1 : 0);
        }
        if (has) kit.push(p.id, has);
      }
    }
    return { jetting, lines, kit };
  },
});
