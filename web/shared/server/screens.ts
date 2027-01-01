import { randomInt } from 'node:crypto';
import type { WebSocket } from 'ws';
import { TV_CODE } from '../protocol.ts';
import type { Listed } from './directory.ts';

const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';

/** Whoever has the `key` a code was given with can have it back. `show` puts a room on it, then says why it couldn't, if so. */
type Screen = { key: string; ws: WebSocket; show: (room: Listed, done: (refusal: string | null) => void) => void };

/** TVs that are connected, by their code. */
export class Screens {
  private byCode = new Map<string, Screen>();

  get(code: string) {
    return this.byCode.get(code);
  }

  /** Its code back, unless another TV has it now. Another tab with the same one gives it up. */
  claim(wanted: string, screen: Screen) {
    const holder = this.byCode.get(wanted);
    const free = !holder || holder.key === screen.key;
    const code = screen.key && TV_CODE.test(wanted) && free ? wanted : this.newCode();
    this.byCode.set(code, screen);
    return code;
  }

  release(code: string, ws: WebSocket) {
    if (this.byCode.get(code)?.ws === ws) this.byCode.delete(code);
  }

  private newCode() {
    for (;;) {
      const code = Array.from({ length: 4 }, () => LETTERS[randomInt(LETTERS.length)]).join('');
      if (!this.byCode.has(code)) return code;
    }
  }
}
