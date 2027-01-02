// Turns at drawing a secret word while everyone else guesses it.
import * as G from './rules.ts';
import { read } from './input.ts';
import { Artist } from './artist.ts';
import { Drawing } from './drawing.ts';
import { SKETCHES, SKETCH_WORDS } from './sketches.ts';
import { WORDS, pickChoices } from './words.ts';
import { TICK } from '../../shared/protocol.ts';
import { plural } from '../../kit/format.ts';
import type { GameMatch, ServerContext } from '../../kit/game.ts';
import { clamp, pick, round } from '../../kit/math.ts';
import { Events } from '../../kit/match/events.ts';
import { endMusic, shift } from '../../kit/match/music.ts';
import { Phases } from '../../kit/match/phase.ts';
import { Seats } from '../../kit/match/seats.ts';
import { leaders, outcome, ranked } from '../../kit/match/standings.ts';
import { byId, isRobot } from '../../kit/robots.ts';

type Seat = {
  id: number;
  color: number;
  score: number;
  turnScore: number;
  guessed: boolean;
  liked: number;
  close: number;
  closeWord: string;
  ack: number;
  lastChatAt: number;
  nextBotGuessAt: number;
};

/** Seconds between two things that somebody says. */
const CHAT_EVERY = 0.25;
/** Seconds a robot takes to choose a word, and when it stands in for someone who has just dropped out. */
const ROBOT_PICKS = 1.2;
const STAND_IN_PICKS = 1.5;
/** What a guess is worth: at least this, more the sooner it comes, and more again for the first. */
const HIT = 120;
const HIT_SOONER = 380;
const HIT_FIRST = 50;
/** And to whoever drew it. */
const DREW = 55;
const DREW_SOONER = 65;
/** Hints come from this far before the end, as part of the turn, spread over this much of it. */
const HINTS_FROM = 0.55;
const HINTS_OVER = 0.37;
/** Said in place of the word, if a robot would have guessed it by mistake. */
const WRONG = 'banana';

/** From `least` seconds, up to `more` longer. */
const between = (least: number, more: number) => least + Math.random() * more;
const isLetter = (ch: string) => ch !== ' ' && ch !== '-';

export class DoodleDashMatch implements GameMatch<G.View, G.Own, G.Input> {
  seats: Seats<Seat>;
  phase = new Phases<G.Phase>('choose', G.CHOOSE_TIME);
  time = 0;
  round = 1;
  drawer = 0;
  result: string | null = null;

  private ctx: ServerContext<G.Settings>;
  private events = new Events<G.Event>();
  private drawnThisRound = new Set<number>();
  private usedWords = new Set<string>();
  private choices: string[] = [];
  private word = '';
  private revealed = new Set<number>();
  private hintTimes: number[] = [];
  private guessedCount = 0;

  private drawing = new Drawing();

  private chat: G.ChatMsg[] = [];
  private chatSeq = 0;

  private robotPickAt = 0;
  /** A robot at work, if one is drawing. */
  private artist: Artist | null = null;

  constructor(ctx: ServerContext<G.Settings>) {
    this.ctx = ctx;
    this.seats = new Seats(
      ctx,
      (id, color): Seat => ({
        id,
        color,
        score: 0,
        turnScore: 0,
        guessed: false,
        liked: 0,
        close: 0,
        closeWord: '',
        ack: 0,
        lastChatAt: -10,
        nextBotGuessAt: 0,
      }),
      G.NAMES,
    );
    this.seats.addPeople();
    this.seats.staff(ctx.settings.robots);
    this.startNextTurn();
  }

  private hand(s: Seat, fromId: number) {
    if (this.drawer === fromId) this.drawer = s.id;
    if (this.drawnThisRound.delete(fromId)) this.drawnThisRound.add(s.id);
  }

  private isBotControlled(id: number): boolean {
    return isRobot(id) || !this.seats.connected(id);
  }

  private addChat(who: number, name: string, color: number, text: string, kind: G.ChatMsg['kind']) {
    this.chat.push({ id: ++this.chatSeq, who, name, color, text, kind });
    if (this.chat.length > G.MAX_CHAT) this.chat.splice(0, this.chat.length - G.MAX_CHAT);
  }

  private startNextTurn() {
    const list = this.seats.list;
    if (!list.length) {
      this.drawer = 0;
      this.word = '';
      this.choices = [];
      this.phase.enter('over', G.OVER);
      endMusic(this.ctx, 'draw');
      return;
    }

    let next = list.find(s => !this.drawnThisRound.has(s.id));
    if (!next) {
      if (this.round >= this.ctx.settings.rounds) {
        this.enterOver();
        return;
      }
      this.round++;
      this.drawnThisRound.clear();
      next = list[0];
    }

    this.drawer = next.id;
    this.drawnThisRound.add(next.id);
    this.word = '';
    this.revealed.clear();
    this.hintTimes = [];
    this.guessedCount = 0;
    this.drawing.begin();
    this.artist = null;

    for (const s of list) {
      s.turnScore = 0;
      s.guessed = false;
      s.liked = 0;
      s.closeWord = '';
      s.nextBotGuessAt = this.time + between(6, 10);
    }

    const pool = this.isBotControlled(this.drawer) ? SKETCH_WORDS : WORDS;
    this.choices = pickChoices(3, this.usedWords, pool);
    if (this.choices.length < 3) this.choices = pickChoices(3, new Set(), pool);
    this.robotPickAt = this.time + ROBOT_PICKS;

    this.phase.enter('choose', G.CHOOSE_TIME);
    this.events.must({ e: 'turn', id: this.drawer });
    this.addChat(0, '', -1, `${this.seats.name(this.drawer)} is choosing a word...`, 'sys');
  }

  private startDrawing(chosen: string) {
    this.word = chosen;
    this.usedWords.add(chosen);
    this.choices = [];
    this.revealed.clear();
    this.guessedCount = 0;

    const drawTime = this.ctx.settings.time;
    this.hintTimes = this.hintsFor(chosen).map(part => drawTime * part);
    const steps = SKETCHES[chosen];
    this.artist = steps && this.isBotControlled(this.drawer) ? new Artist(steps, this.time) : null;

    for (const s of this.seats.list) {
      s.nextBotGuessAt = this.time + between(5, 9);
    }

    this.phase.enter('play', drawTime);
    this.events.must({ e: 'start' });
    this.addChat(0, '', -1, `${this.seats.name(this.drawer)} is drawing now!`, 'sys');
  }

  /** When a letter of the word is shown, as parts of the turn that are left. Less than half of them ever are. */
  private hintsFor(word: string) {
    const letters = [...word].filter(isLetter).length;
    const most = Math.min(this.ctx.settings.hints, Math.max(0, Math.floor((letters - 1) / 2)));
    return Array.from({ length: most }, (_, i) => HINTS_FROM - (i * HINTS_OVER) / most);
  }

  /** `why` is said before what the word was. */
  private enterReveal(why = '') {
    if (this.phase.is('reveal', 'over')) return;
    this.artist = null;
    this.phase.enter('reveal', G.REVEAL_TIME);
    this.events.must({ e: 'reveal', word: this.word });
    this.addChat(0, '', -1, `${why}The word was "${this.word}".`, 'sys');
  }

  private enterOver() {
    this.drawer = 0;
    this.word = '';
    this.choices = [];
    this.artist = null;
    this.phase.enter('over', G.OVER);
    endMusic(this.ctx, this.winners().length === 1 ? 'champ' : 'draw');
  }

  private revealOneLetter() {
    const candidates = Array.from(this.word, (ch, i) => (isLetter(ch) && !this.revealed.has(i) ? i : -1)).filter(
      i => i >= 0,
    );
    if (!candidates.length) return;
    this.revealed.add(pick(candidates));
    this.events.add({ e: 'hint' });
  }

  private allGuessed(): boolean {
    const guessers = this.seats.list.filter(s => s.id !== this.drawer);
    return guessers.length > 0 && guessers.every(s => s.guessed);
  }

  private handleGuess(seat: Seat, rawText: string) {
    const text = rawText.trim();
    if (!text || this.time - seat.lastChatAt < CHAT_EVERY) return;
    seat.lastChatAt = this.time;
    const say = () => this.addChat(seat.id, this.seats.name(seat.id), seat.color, text, 'chat');
    if (!this.phase.is('play') || !this.word) {
      say();
      return;
    }
    const guess = G.normalizeGuess(text);
    const word = G.normalizeGuess(this.word);
    if (seat.id === this.drawer || seat.guessed) {
      // They know the word, and may not give it away.
      if (!word || !guess.includes(word)) say();
    } else if (guess === word) {
      this.hit(seat);
    } else if (G.isCloseGuess(text, this.word)) {
      // Only they are told.
      seat.close++;
      seat.closeWord = text;
    } else {
      say();
    }
  }
  private hit(seat: Seat) {
    const ratio = clamp(this.phase.left / Math.max(1, this.ctx.settings.time), 0, 1);
    const pts = Math.round(HIT + ratio * HIT_SOONER) + (this.guessedCount ? 0 : HIT_FIRST);
    seat.guessed = true;
    this.guessedCount++;
    award(seat, pts);
    const drawer = this.seats.find(this.drawer);
    if (drawer) award(drawer, Math.round(DREW + ratio * DREW_SOONER));
    const name = this.seats.name(seat.id);
    this.addChat(seat.id, name, seat.color, `${name} guessed the word! (+${pts})`, 'hit');
    this.events.must({ e: 'hit', id: seat.id, pts });
    if (this.allGuessed()) this.enterReveal('Everyone guessed it! ');
  }

  private tickRobots() {
    const drawn = !!this.drawer && this.isBotControlled(this.drawer);
    if (this.phase.is('choose') && drawn && this.time >= this.robotPickAt) {
      const chosen = this.choices.find(w => w in SKETCHES) ?? this.choices[0];
      if (chosen) this.startDrawing(chosen);
      return;
    }
    if (!this.phase.is('play')) return;
    if (drawn) this.artist?.tick(this.time, this.drawing);
    this.robotsGuess();
  }
  private robotsGuess() {
    const { time } = this.ctx.settings;
    const progress = clamp((time - this.phase.left) / Math.max(1, time), 0, 1);
    for (const s of this.seats.list) {
      if (s.id === this.drawer || s.guessed || !this.isBotControlled(s.id) || this.time < s.nextBotGuessAt) continue;
      s.nextBotGuessAt = this.time + between(7, 11);
      // They get better as the turn goes on, and have little to go by until something is drawn.
      const chance = this.drawing.ops.length
        ? clamp((progress - 0.18) * 0.75, 0, 0.65)
        : clamp((progress - 0.55) * 0.3, 0, 0.2);
      this.handleGuess(s, Math.random() < chance && this.word ? this.word : this.wrongWord());
    }
  }
  private wrongWord() {
    const wrong = pick(WORDS);
    return G.normalizeGuess(wrong) === G.normalizeGuess(this.word) ? WRONG : wrong;
  }

  input(id: number, i: G.Input) {
    const seat = this.seats.find(id);
    if (!seat) return;
    seat.ack++;
    switch (i.a) {
      case 'pick':
        if (this.phase.is('choose') && id === this.drawer && i.i < this.choices.length)
          this.startDrawing(this.choices[i.i]);
        break;
      case 'guess':
        this.handleGuess(seat, i.text);
        break;
      case 'react':
        this.react(seat, i.up);
        break;
      default:
        if (this.phase.is('play') && id === this.drawer) this.drawAs(i);
    }
  }
  private drawAs(i: Extract<G.Input, { a: 'draw' | 'fill' | 'undo' | 'redo' | 'clear' }>) {
    if (i.a === 'draw') this.drawing.draw(i.id, i);
    else if (i.a === 'fill') this.drawing.fill(i.c, i.x, i.y);
    else this.drawing[i.a]();
  }
  private react(seat: Seat, up: boolean) {
    const liked = up ? 1 : -1;
    if (!this.phase.is('play') || seat.id === this.drawer || seat.liked === liked) return;
    seat.liked = liked;
    this.events.add({ e: 'react', id: seat.id, up });
  }

  join(id: number, color: number) {
    const existing = this.seats.find(id);
    if (existing) return;
    const s = this.seats.newcomer(
      id,
      color,
      robots => ranked(robots, r => -r.score)[0],
      (seat, fromId) => this.hand(seat, fromId),
    );
    s.nextBotGuessAt = this.time + between(8, 8);
  }

  leave(_id: number) {
    // Disconnected player keeps their seat; if they were drawing, robot logic can pick/draw if needed.
    if (this.phase.is('choose') && this.drawer && !this.seats.connected(this.drawer)) {
      this.robotPickAt = Math.min(this.robotPickAt, this.time + STAND_IN_PICKS);
    }
  }

  remove(id: number) {
    const s = this.seats.find(id);
    if (!s) return;
    const wasDrawer = this.drawer === id;
    if (this.ctx.settings.robots) {
      this.seats.vacate(s, (seat, fromId) => this.hand(seat, fromId));
      if (wasDrawer && this.phase.is('choose')) this.robotPickAt = this.time + ROBOT_PICKS;
    } else {
      this.seats.drop(s);
      if (wasDrawer) {
        if (this.phase.is('choose')) this.startNextTurn();
        else if (this.phase.is('play')) this.enterReveal('The drawer left! ');
      } else if (this.phase.is('play') && this.allGuessed()) {
        this.enterReveal('Everyone guessed it! ');
      }
    }
  }

  tick() {
    const { phase } = this;
    const up = phase.tick();
    this.time += TICK;

    if (phase.is('over')) {
      if (up) this.end();
      return;
    }

    this.tickRobots();

    if (phase.is('choose')) {
      if (up) {
        const chosen = this.choices[0] ?? pick(WORDS);
        this.startDrawing(chosen);
      }
      return;
    }

    if (phase.is('play')) {
      while (this.hintTimes.length > 0 && phase.left <= this.hintTimes[0]) {
        this.hintTimes.shift();
        this.revealOneLetter();
      }
      if (phase.left <= G.HURRY) shift(this.ctx, 'hurry', ['battle']);
      if (up) {
        this.enterReveal("Time's up! ");
      }
      return;
    }

    if (phase.is('reveal')) {
      if (up) this.startNextTurn();
    }
  }

  private end() {
    this.result = this.headline();
  }

  private winners() {
    return leaders(this.seats.list, s => s.score);
  }

  private headline(): string {
    const { list } = this.seats;
    if (!list.length) return 'Match ended';
    if (list.length === 1) return `${plural(list[0].score, 'point')} scored`;
    if (!list.some(s => s.score > 0)) return 'Nobody scored a point!';
    return outcome(this.winners().map(s => this.seats.name(s.id)));
  }

  view(): G.View {
    const playing = this.phase.is('play');
    const shown = this.phase.is('reveal') ? this.word : '';
    const mask = playing ? G.buildMask(this.word, this.revealed) : shown;

    return {
      time: round(this.time),
      clock: round(this.ctx.music.now()),
      phase: this.phase.name,
      left: round(this.phase.left),
      round: this.round,
      rounds: this.ctx.settings.rounds,
      drawer: this.drawer,
      drawerName: this.drawer ? this.seats.name(this.drawer) : '',
      mask,
      lengths: playing || shown ? G.wordLengths(this.word) : [],
      players: [...this.seats.list].sort(byId).map(s => ({
        id: s.id,
        color: s.color,
        score: s.score,
        turnScore: s.turnScore,
        guessed: s.guessed,
        drawing: s.id === this.drawer && this.phase.is('choose', 'play'),
        liked: s.liked,
      })),
      draw: this.drawing.ops,
      drawRev: this.drawing.rev,
      chat: this.chat,
      events: this.events.take(),
    };
  }

  viewFor(id: number): G.Own {
    const seat = this.seats.find(id);
    if (!seat) return { ack: 0, word: null, choices: null, close: 0, closeWord: '' };
    const isDrawer = id === this.drawer;
    return {
      ack: seat.ack,
      history: isDrawer && this.phase.is('play') ? this.drawing.history : undefined,
      word: (isDrawer && this.phase.is('play')) || this.phase.is('reveal') ? this.word : null,
      choices: isDrawer && this.phase.is('choose') ? [...this.choices] : null,
      close: seat.close,
      closeWord: seat.closeWord,
    };
  }
}

function award(s: Seat, pts: number) {
  s.score += pts;
  s.turnScore += pts;
}

export const doodleDash = G.GAME.server({ input: read, start: ctx => new DoodleDashMatch(ctx) });
