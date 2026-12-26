// A match written down as it goes, to work out afterwards how it went.
import type { AcornRushMatch, Seat } from './match.ts';
import { H, W, type Hit } from './physics.ts';
import type { Settings } from './rules.ts';
import type { Journal } from '../../kit/match/journal.ts';
import { comings, journalOf, who, xy } from '../../kit/match/diary.ts';

/** What each kind of line means. */
const LEGEND = {
  about:
    'One match. Positions are metres on the field, x right and y down from the top left corner. Robots have negative ids.',
  match: 'This line: the settings, and who played.',
  at: 'Every second: everyone, with what they carry and their score, and how many acorns are about.',
  pick: 'Someone picked up an acorn. n: how many they carry now.',
  home: 'Someone got acorns home. n: how many.',
  bump: 'Someone dashed into someone else. lost: whether they dropped an acorn.',
  ...comings({ remove: 'A person left for good. A robot may take their seat.' }),
};

export class AcornRushDiary {
  private readonly match: AcornRushMatch;
  private readonly journal: Journal;
  constructor(match: AcornRushMatch, settings: Settings) {
    this.match = match;
    this.journal = journalOf(LEGEND, match, {
      settings,
      size: [W, H],
      players: match.seats.list.map(s => this.who(s)),
    });
  }
  private who(seat: Seat) {
    return who(seat.id, this.match.seats.name(seat.id));
  }
  moved(how: 'join' | 'leave' | 'remove', seat: Seat) {
    this.journal.write(how, this.who(seat));
  }
  bump(hit: Hit & { e: 'bump' }, lost: boolean) {
    this.journal.write('bump', { by: hit.id, on: hit.to, at: xy(hit), lost });
  }
  pick(seat: Seat) {
    this.journal.write('pick', { id: seat.id, at: xy(seat), n: seat.carry });
  }
  home(seat: Seat) {
    this.journal.write('home', { id: seat.id, n: seat.carry });
  }
  where() {
    const { seats, acorns } = this.match;
    this.journal.write('at', {
      players: seats.list.map(s => ({
        id: s.id,
        at: xy(s),
        carry: s.carry,
        score: s.score,
        ...(!seats.connected(s.id) && { robot: true }),
      })),
      acorns: acorns.length,
    });
  }
  end(result: string) {
    const players = this.match.seats.list.map(s => ({ ...this.who(s), score: s.score }));
    this.journal.end({ result, players });
  }
  text() {
    return this.journal.text();
  }
}
