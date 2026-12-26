import { comings, journalOf, who, xy } from '../../kit/match/diary.ts';
import type { Settings } from './rules.ts';
import type { MovingDayMatch } from './match.ts';
import { spec } from './items.ts';

export const journal = (m: MovingDayMatch, settings: Settings, house: number) =>
  journalOf({
    match: 'Moving Day. Settings, house index, note, crew and the job at the start. Positions in metres east and south. Negative ids are robots.',
    at: 'Every second, where each mover is, what they hold, who is robot driven, cargo and damage in dollars.',
    robot: 'Each change of plan. Fetch and carry name an item id, follow names a mover id.',
    event: 'A grip, impact, price in dollars, pet, cab or departure. Item and mover ids are zero when unknown.',
    ...comings(), end: 'The result, invoice and individual totals.',
  },m,{ settings,house,note:m.world.mods.note,crew:m.world.movers.map(({id})=>who(id,m.seats.name(id))),
    items:m.world.items.map(i=>({id:i.id,kind:spec(i).name,at:xy(i)})) });
