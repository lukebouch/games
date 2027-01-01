// Splashdown's screen: how to play for the lobby, and the island, which is fetched on its own.
import { getReady, handOver } from './screen/ahead.ts';
import { field, openField } from './screen/open.ts';
import { wire } from './fight/messages.ts';
import { GAME } from './rules.ts';
import { island } from './island-file.ts';
import './sound/player.ts';
import { tutorial } from './tutorial.ts';
import art from './art.svg';
import './style.css';

field.prefetch();

export const splashdown = GAME.client({
  art,
  tutorial,
  prepare: ahead => void getReady(ahead),
  open(ctx) {
    handOver();
    void island(ctx.settings.map).catch(() => {});
    return openField(ctx);
  },
  wire: wire as never,
});
