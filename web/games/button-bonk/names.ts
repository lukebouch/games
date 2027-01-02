import { NAMES } from './rules.ts';
import type { GameContext } from '../../shared/client/game.ts';
import { isRobot, robotName } from '../../kit/robots.ts';

/** What to call whoever has an id. */
export const nameOf = (ctx: Pick<GameContext, 'players'>, id: number) =>
  isRobot(id) ? robotName(NAMES, id) : (ctx.players().find(p => p.id === id)?.name ?? 'Someone');
