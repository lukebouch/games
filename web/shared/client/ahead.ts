// Tells the game chosen what has been dealt of its next match, while the room waits for it (ClientGame.prepare).
import { same } from '../../kit/ui/dom.ts';
import type { RoomView } from '../protocol.ts';
import type { ClientGame } from './game.ts';
import type { Part } from './load.ts';

export class Ahead {
  private game = '';
  /** What it was last told, if anything. */
  private told = '';
  private off = () => {};
  private readonly partOf: (game: string) => Pick<Part<ClientGame>, 'now' | 'ready'> | undefined;
  constructor(partOf: Ahead['partOf']) {
    this.partOf = partOf;
  }
  /** What the room is now, or null once they have left it. */
  saw(room: RoomView | null) {
    const game = room?.game ?? '';
    if (game !== this.game) {
      if (this.told) this.tell(null);
      this.told = '';
      this.game = game;
    }
    // A match takes over whatever is ready. The next one is news again, even if the same is dealt.
    if (room?.phase === 'match') {
      this.off();
      this.told = '';
      return;
    }
    const ahead = room?.ahead;
    if (ahead === undefined || same(ahead) === this.told) return;
    this.told = same(ahead);
    this.tell(ahead);
  }
  /** At once, or when the game has loaded. */
  private tell(ahead: unknown) {
    this.off();
    const part = this.partOf(this.game);
    if (part?.now) part.now.prepare?.(ahead);
    else if (part && ahead !== null) this.off = part.ready(g => g.prepare?.(ahead));
  }
}
