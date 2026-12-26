// Everything a browser shouldn't send, sent to a game at every point of a match.
import assert from 'node:assert/strict';
import { SPECTATOR } from '../../shared/protocol.ts';
import type { TestMatch } from './match.ts';
import { kindOf, nameOf, phaseOf, sound, start, toPlay, type Profile } from './profile.ts';

const deep = (n: number): unknown => JSON.parse('['.repeat(n) + ']'.repeat(n));
const HOSTILE: unknown[] = [
  undefined,
  null,
  NaN,
  Infinity,
  -Infinity,
  0,
  -0,
  -1,
  0.5,
  1e308,
  -1e308,
  2 ** 53,
  2 ** 53 - 1,
  -(2 ** 53) + 1,
  2 ** 31,
  4294967296,
  1e-320,
  '',
  '0',
  '1',
  'NaN',
  '__proto__',
  'constructor',
  'toString',
  'hasOwnProperty',
  'length',
  '\u0000',
  '💥'.repeat(200),
  true,
  false,
  [],
  [0],
  [[[0]]],
  [null],
  Array(900).fill(0),
  deep(500),
  {},
  { length: 1e9 },
  { id: 1 },
  JSON.parse('{"__proto__":{"a":"run"}}'),
  JSON.parse('{"constructor":{"prototype":{"x":1}}}'),
  { toString: 1, valueOf: 1 },
  [{ toString: 1, valueOf: 1 }],
];
/** Only what didn't come from JSON could be these. */
const UNSENDABLE: unknown[] = ['run', 42n, Symbol('x'), () => 1, new Date(NaN)];
/** Nobody plays under these. */
const STRANGERS: unknown[] = [0, -1, SPECTATOR, 1e9, NaN, '__proto__'];
/** Phases that come before play. */
const EARLY = ['', 'intro', 'grid', 'countdown', 'count'];

/** What was sent, for a report. */
function show(x: unknown) {
  try {
    return JSON.stringify(x)?.slice(0, 120) ?? String(x);
  } catch {
    return String(x);
  }
}
type Message = Record<string, unknown>;
const isMessage = (x: unknown): x is Message => !!x && typeof x === 'object';

export type Garbage = { tries: number; wrong: string[] };
/**
 * Nothing a browser can send throws, breaks a number, or turns up in everyone's view as something it shouldn't be. Says
 * everything that did. Messages are junk or have a part missing (`raw`), or have junk in one part (`fields`).
 */
export function survivesGarbage(p: Profile, throughout: 'raw' | 'fields' = 'raw'): Garbage {
  const t = start(p, 2);
  const vandal = new Vandal(p, t);
  const sendAll = () => (throughout === 'raw' ? vandal.sendJunk() : vandal.sendJunkFields());
  sendAll();
  toPlay(p, t);
  sendAll();
  t.run(3);
  sendAll();
  // Every later phase it has, such as choosing between rounds.
  const seen = new Set([...EARLY, p.play]);
  for (let i = 0; i < 4; i++) {
    if (!t.until(() => !seen.has(phaseOf(t)), 120)) break;
    const phase = phaseOf(t);
    seen.add(phase);
    // It may not be anybody's turn yet.
    for (let k = 0; k < 8 && !t.over && phaseOf(t) === phase; k++) {
      sendAll();
      t.run(1);
    }
  }
  t.run(3);
  vandal.look('everything');
  return { tries: vandal.tries, wrong: [...vandal.wrong] };
}

/** Whoever sends it all, and looks at what the match makes of it. */
class Vandal {
  tries = 0;
  readonly wrong = new Set<string>();
  /** What kind of thing each part of the view was at first. */
  private readonly kinds = new Map<string, string>();
  private seq = 0;
  private readonly p: Profile;
  private readonly t: TestMatch;
  constructor(p: Profile, t: TestMatch) {
    this.p = p;
    this.t = t;
  }

  /** Things that are no message at all, and messages with a part missing. */
  sendJunk() {
    this.eachPerson(id => {
      for (const junk of [...HOSTILE, ...UNSENDABLE]) this.send(id, junk);
      for (const { message } of this.messages(id)) {
        for (const key of Object.keys(message)) {
          const { [key]: _, ...rest } = message;
          this.send(id, rest);
        }
      }
    });
  }
  /** Messages with one part that is junk. */
  sendJunkFields() {
    this.eachPerson(id => {
      for (const { message, again } of this.messages(id)) {
        for (const key of Object.keys(message)) this.spoil(id, key, again);
        for (const [key, value] of Object.entries(message)) {
          if (Array.isArray(value)) this.spoilList(id, message, key, value);
        }
      }
    });
  }
  /** Says so if the view isn't sound, or a part of it became another kind of thing. */
  look(after: string) {
    const { p, t } = this;
    const view: Message = t.view();
    try {
      sound({ v: view, own: t.own(t.people[0].id), all: t.own(SPECTATOR) });
    } catch (e) {
      throw new Error(`${nameOf(p)}, after ${after}: ${(e as Error).message}`);
    }
    for (const [key, value] of Object.entries(view)) {
      if (value === null || value === undefined) continue;
      const kind = kindOf(value);
      const was = this.kinds.get(key);
      if (was === undefined) this.kinds.set(key, kind);
      else if (was !== kind) this.wrong.add(`${nameOf(p)}: view.${key} was a ${was} and is a ${kind} after ${after}`);
    }
  }

  private send(id: number, x: unknown) {
    this.tries++;
    try {
      this.t.input(id, x);
    } catch (e) {
      this.wrong.add(`${nameOf(this.p)} threw on ${show(x)}: ${e}`);
    }
  }
  private eachPerson(vandalize: (id: number) => void) {
    const { t } = this;
    for (const { id } of t.people) {
      vandalize(id);
      t.tick();
      this.look('a round of garbage');
    }
    for (const id of STRANGERS as number[]) {
      for (const junk of HOSTILE) {
        this.send(id, junk);
        t.own(id);
      }
    }
    const plain: Message = {};
    assert.equal(plain.x, undefined, 'a prototype was written to');
    assert.equal(plain.a, undefined, 'a prototype was written to');
  }
  /** What they might properly send now. `again` makes the same afresh, for the `seq` it is given. */
  private messages(id: number) {
    const { view, own } = this.t.seen(id)[0];
    return this.p.inputs(view, own, id, 1).flatMap((message, n) => {
      const again = (seq: number) => this.p.inputs(view, own, id, seq)[n] as Message;
      return isMessage(message) ? [{ message, again }] : [];
    });
  }
  private spoil(id: number, key: string, again: (seq: number) => Message) {
    const { t } = this;
    for (const junk of HOSTILE) {
      // A fresh look each time, so that all but one part is something it would act on.
      const spoilt = { ...again(++this.seq), [key]: junk };
      this.send(id, spoilt);
      if (this.seq % 8 === 0) {
        t.tick();
        this.look(show(spoilt));
      }
    }
    t.tick();
    this.look(`bad ${key}`);
    // A huge `seq` would leave it deaf to the rest.
    t.lucky(() => t.m.join(id, t.people.find(q => q.id === id)!.color));
    this.seq = 0;
  }
  /** Lists inside, such as a batch of controls. */
  private spoilList(id: number, message: Message, key: string, list: unknown[]) {
    const { t } = this;
    const [first] = list;
    for (const junk of HOSTILE) {
      this.send(id, { ...message, [key]: [junk] });
      this.send(id, { ...message, [key]: [...list, junk, ...list] });
      if (Array.isArray(first)) {
        for (let i = 0; i < first.length; i++) {
          const spoilt = first.map((x: unknown, k) => {
            if (k === i) return junk;
            return k === 0 ? ++this.seq : x;
          });
          this.send(id, { ...message, [key]: [spoilt] });
          if (i === 0) t.tick();
        }
      }
      t.tick();
      this.look(`${key} of ${show(junk)}`);
    }
  }
}
