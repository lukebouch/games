// Splashdown's screen: how to play for the lobby, and the island, which is fetched on its own.
import { field, openField } from './screen/open.ts';
import { wire } from './fight/messages.ts';
import { GAME } from './rules.ts';
import { island } from './island-file.ts';
import './sound/player.ts';
import { tutorial } from './tutorial.ts';
import art from './art.svg';
import './style.css';

field.prefetch();

/**
 * The lobby shows how to play from when the game is picked, so the island is fetched and built from then on, ready to
 * be lit for whichever day the match has.
 */
function prepare() {
  void field()
    .then(a => a.prebuild())
    .catch(() => {});
}

export const splashdown = GAME.client({
  art,
  tutorial: s => {
    prepare();
    return tutorial(s);
  },
  open(ctx) {
    void island().catch(() => {});
    return openField(ctx);
  },
  wire: wire as never,
});
