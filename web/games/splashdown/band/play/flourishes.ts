// What each does to show off: a run up or down to the chord, and something to land on it with.
import { DRUMS, type Drum } from '../../sound/bank.ts';
import type { Chord, Instrument, Note, Page } from '../../sound/score.ts';
import type { Kind } from '../kinds.ts';
import { beside, onto, stepOf, within, type Hand } from './tune.ts';

class Flourish {
  readonly notes: Note[] = [];
  readonly p: Page;
  readonly h: Hand;
  /** The beat of the bar it lands on, and how many beats it takes to get there. */
  readonly on: number;
  readonly lead: number;
  /** One of three ways to do it, and whether it goes up. */
  readonly which: number;
  readonly up: boolean;
  /** How many notes there are to a run. */
  readonly many: number;
  private readonly c: Chord;
  constructor(p: Page, c: Chord, h: Hand, on: number, lead: number) {
    this.p = p;
    this.c = c;
    this.h = h;
    this.on = on;
    this.lead = lead;
    this.which = Math.floor(p.chance() * 3);
    this.up = p.chance() < 0.65;
    this.many = Math.max(4, Math.round(lead * 8));
  }
  put(i: Instrument, m: number, at: number, d: number, g: number, from?: number) {
    this.notes.push({ i, n: m, at: Math.max(0, at), d, g, pan: 0, ...(from ? { from } : {}) });
  }
  hit(drum: Drum, at: number, g: number) {
    this.notes.push({ i: 'drums', n: DRUMS.indexOf(drum), at: Math.max(0, at), d: 99, g, pan: 0 });
  }
  /** So many notes of the scale, one after another, that end on the chord at `mid` when it lands, which it returns. */
  run(many: number, mid: number, each: (deg: number, at: number, k: number) => void) {
    const end = onto(this.c, this.on, mid + this.h.high * 2);
    for (let k = 0; k < many; k++) each(end + (this.up ? k - many : many - k), (k * this.lead) / many, k);
    return end;
  }
  /** The note of the chord under that one. */
  under(deg: number) {
    return beside(this.c, this.on, deg, -1);
  }
}

const SHOWS: Record<Kind, (f: Flourish) => void> = {
  guitar(f) {
    const { p, h, on, lead, many } = f;
    f.run(many, stepOf(p, 70), (d, at, k) => f.put('steel', within(p.deg(d), 40, 80), at, 0.4, 0.26 + 0.012 * k));
    for (let k = 0; k < 6; k++) f.put('steel', p.tone(k, 45 + h.high * 2, on), lead + k * 0.02, 2.2, 0.2);
  },
  bass(f) {
    const { p, on, lead, which, many } = f;
    f.run(Math.min(8, many), stepOf(p, 45), (d, at) => f.put('bass', within(p.deg(d), 28, 56), at, 0.24, 0.4));
    f.put('bass', p.low(28, on), lead, 1.4, 0.6, which ? -5 : 7);
    f.hit('cajonHigh', lead, 0.26);
    f.hit('cajon', lead, 0.3);
  },
  washboard(f) {
    const { lead, which, many } = f;
    for (let k = 0; k < many; k++) f.hit(k % 2 ? 'cabasa' : 'wood2', (k * lead) / many, 0.14 + (0.16 * k) / many);
    f.hit('guiro', Math.max(0, lead - 0.35), 0.3);
    f.hit((['flexatone', 'finger', 'triangle'] as const)[which], lead, 0.24);
    f.hit('cajon', lead, 0.3);
  },
  pan(f) {
    const { p, lead, many } = f;
    const end = f.run(many, stepOf(p, 80), (d, at, k) =>
      f.put('steelpan', within(p.deg(d), 52, 91), at, 0.5, 0.3 + 0.015 * k),
    );
    for (let k = 0; k < 9; k++)
      f.put(
        'steelpan',
        within(p.deg(k % 2 ? f.under(end) : end), 52, 91),
        lead + k / 8,
        k === 8 ? 1.4 : 0.3,
        0.42 - 0.02 * k,
      );
  },
  fiddle(f) {
    const { p, lead, many } = f;
    const end = f.run(many, stepOf(p, 81), (d, at, k) =>
      f.put('fiddle', within(p.deg(d), 55, 91), at, lead / many + 0.12, 0.7 + 0.03 * k),
    );
    f.put('fiddle', within(p.deg(end), 55, 91), lead, 1.3, 0.54, -1);
    f.put('fiddle', within(p.deg(f.under(end)), 55, 88), lead, 1.2, 0.3);
  },
  alphorn(f) {
    const { p, h, on, lead, which, up } = f;
    const n = Math.max(3, Math.round(lead * 5));
    for (let k = 0; k < n; k++)
      f.put('horn', within(p.tone(k + 1, 45 + h.high * 3, on), 43, 79), (k * lead) / n, lead / n, 0.44);
    f.put(
      'horn',
      within(p.tone(n + (up ? 1 : -2), 45 + h.high * 3, on), 43, 79),
      lead,
      1.9,
      0.64,
      which ? -2 : undefined,
    );
  },
  organ(f) {
    const { p, on, lead, many } = f;
    f.run(many, stepOf(p, 84), (d, at) => f.put('pipes', within(p.deg(d), 55, 96), at, (lead / many) * 1.1, 0.26));
    for (let k = 0; k < 6; k++) f.put('pipes', p.tone(k, 55, on), lead, 1.5, 0.17);
    f.put('pipes', p.low(36, on), lead, 1.5, 0.34);
  },
  drums(f) {
    const { lead, which, up, many } = f;
    for (let k = 0; k < many; k++)
      f.hit(
        (['congaHigh', 'tomHigh', 'tom', 'taiko2'] as const)[
          up ? 3 - Math.floor((4 * k) / many) : Math.floor((4 * k) / many)
        ],
        (k * lead) / many,
        0.3 + (0.12 * k) / many,
      );
    f.hit('taiko', lead, 0.6);
    f.hit(which ? 'crash' : 'gong', lead, which ? 0.16 : 0.24);
  },
  accordion(f) {
    const { p, on, lead, many } = f;
    const end = f.run(many, stepOf(p, 78), (d, at) =>
      f.put('concertina', within(p.deg(d), 57, 86), at, lead / many, 0.36),
    );
    for (let k = 0; k < 8; k++) f.put('concertina', within(p.deg(end + (k % 2)), 57, 86), lead + k / 8, 0.13, 0.4);
    for (let k = 0; k < 3; k++) f.put('concertina', p.tone(k, 57, on), lead + 1, 0.5, 0.26);
  },
  conch(f) {
    const { p, h, on, lead, which } = f;
    f.put('horn', within(p.tone(which + 1, 50 + h.high * 3, on), 43, 74), Math.max(0, lead - 0.5), 2.2, 0.6, -12);
    f.put('trombone', within(p.low(38, on), 34, 60), Math.max(0, lead - 0.5), 2, 0.4, -12);
  },
};

/** The notes of it, on a page of its own, on the chord it lands on. */
export function showOff(kind: Kind, p: Page, c: Chord, h: Hand, on: number, lead: number): Note[] {
  const f = new Flourish(p, c, h, on, lead);
  SHOWS[kind](f);
  return f.notes;
}
