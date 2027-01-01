import { maps } from './maps/index.ts';
import { isRobot, robotName } from '../../kit/robots.ts';
import { CREW, lootName as lootOf, type Input, type Settings, type View } from './rules.ts';
import type { Context } from '../../kit/game.ts';

type Ctx = Pick<Context<Settings, Input>, 'players'>;

export const nameOf = (ctx: Ctx, id: number) =>
  isRobot(id) ? robotName(CREW, id) : (ctx.players().find(p => p.id === id)?.name ?? 'Someone');

export const guardName = (ctx: Ctx, { guard }: View) =>
  guard.id && !guard.bot ? nameOf(ctx, guard.id) : 'The night manager';

/** What is in a case tonight. */
export const lootName = (v: View, i: number) => lootOf(maps[v.map], v.loot, i);
