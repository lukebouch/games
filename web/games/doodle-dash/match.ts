import * as G from './rules.ts';
import { read } from './input.ts';
import { SKETCHES, SKETCH_WORDS, WORDS, pickChoices, type SketchStep } from './words.ts';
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

type RobotDrawState = {
  steps: SketchStep[];
  stepIdx: number;
  pointIdx: number;
  currentOpId: number;
  nextAt: number;
};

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

  private draw: G.DrawOp[] = [];
  private drawRev = 0;
  private opSeq = 0;
  private lastClientStroke = -1;
  private lastServerOpId = -1;

  private chat: G.ChatMsg[] = [];
  private chatSeq = 0;

  private robotPickAt = 0;
  private robotDraw: RobotDrawState | null = null;

  constructor(ctx: ServerContext<G.Settings>) {
    this.ctx = ctx;
    this.seats = new Seats(ctx, (id, color): Seat => ({
      id, color, score: 0, turnScore: 0, guessed: false, liked: 0,
      close: 0, closeWord: '', ack: 0, lastChatAt: -10, nextBotGuessAt: 0,
    }), G.NAMES);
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
    this.draw = [];
    this.drawRev++;
    this.lastClientStroke = -1;
    this.lastServerOpId = -1;
    this.robotDraw = null;

    for (const s of list) {
      s.turnScore = 0;
      s.guessed = false;
      s.liked = 0;
      s.closeWord = '';
      s.nextBotGuessAt = this.time + 6 + Math.random() * 10;
    }

    const pool = this.isBotControlled(this.drawer) ? SKETCH_WORDS : WORDS;
    this.choices = pickChoices(3, this.usedWords, pool);
    if (this.choices.length < 3) this.choices = pickChoices(3, new Set(), pool);
    this.robotPickAt = this.time + 1.2;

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

    // Schedule progressive hint reveals in the second half of the turn.
    const revealable: number[] = [];
    for (let i = 0; i < chosen.length; i++) {
      if (chosen[i] !== ' ' && chosen[i] !== '-') revealable.push(i);
    }
    const maxHints = Math.min(this.ctx.settings.hints, Math.max(0, Math.floor((revealable.length - 1) / 2)));
    const drawTime = this.ctx.settings.time;
    this.hintTimes = [];
    for (let i = 0; i < maxHints; i++) {
      const frac = 0.55 - (i * 0.37) / Math.max(1, maxHints);
      this.hintTimes.push(drawTime * frac);
    }

    // Prepare procedural sketch if a robot is drawing.
    const steps = SKETCHES[chosen];
    if (steps && this.isBotControlled(this.drawer)) {
      this.robotDraw = { steps, stepIdx: 0, pointIdx: 0, currentOpId: 0, nextAt: this.time + 0.7 };
    } else {
      this.robotDraw = null;
    }

    for (const s of this.seats.list) {
      s.nextBotGuessAt = this.time + 5 + Math.random() * 9;
    }

    this.phase.enter('play', drawTime);
    this.events.must({ e: 'start' });
    this.addChat(0, '', -1, `${this.seats.name(this.drawer)} is drawing now!`, 'sys');
  }

  private enterReveal(reason?: string) {
    if (this.phase.is('reveal', 'over')) return;
    this.robotDraw = null;
    this.phase.enter('reveal', G.REVEAL_TIME);
    this.events.must({ e: 'reveal', word: this.word });
    const msg = reason ?? `The word was "${this.word}".`;
    this.addChat(0, '', -1, msg, 'sys');
  }

  private enterOver() {
    this.drawer = 0;
    this.word = '';
    this.choices = [];
    this.robotDraw = null;
    this.phase.enter('over', G.OVER);
    endMusic(this.ctx, this.winners().length === 1 ? 'champ' : 'draw');
  }

  private revealOneLetter() {
    const candidates: number[] = [];
    for (let i = 0; i < this.word.length; i++) {
      const ch = this.word[i];
      if (ch !== ' ' && ch !== '-' && !this.revealed.has(i)) candidates.push(i);
    }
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
    if (!text) return;
    if (this.time - seat.lastChatAt < 0.25) return;
    seat.lastChatAt = this.time;

    const name = this.seats.name(seat.id);

    if (!this.phase.is('play') || !this.word) {
      this.addChat(seat.id, name, seat.color, text, 'chat');
      return;
    }

    const normGuess = G.normalizeGuess(text);
    const normWord = G.normalizeGuess(this.word);

    // Drawer and players who already guessed cannot spoil the word.
    if (seat.id === this.drawer || seat.guessed) {
      if (normWord && normGuess.includes(normWord)) return;
      this.addChat(seat.id, name, seat.color, text, 'chat');
      return;
    }

    // Exact match!
    if (normGuess === normWord) {
      seat.guessed = true;
      const ratio = clamp(this.phase.left / Math.max(1, this.ctx.settings.time), 0, 1);
      const firstBonus = this.guessedCount === 0 ? 50 : 0;
      const pts = Math.round(120 + ratio * 380) + firstBonus;
      seat.score += pts;
      seat.turnScore += pts;
      this.guessedCount++;

      const drawerSeat = this.seats.find(this.drawer);
      if (drawerSeat) {
        const drawerPts = Math.round(55 + ratio * 65);
        drawerSeat.score += drawerPts;
        drawerSeat.turnScore += drawerPts;
      }

      this.addChat(seat.id, name, seat.color, `${name} guessed the word! (+${pts})`, 'hit');
      this.events.must({ e: 'hit', id: seat.id, pts });

      if (this.allGuessed()) {
        this.enterReveal(`Everyone guessed it! The word was "${this.word}".`);
      }
      return;
    }

    // Close guess: private nudge only!
    if (G.isCloseGuess(text, this.word)) {
      seat.close++;
      seat.closeWord = text;
      return;
    }

    // Regular wrong guess
    this.addChat(seat.id, name, seat.color, text, 'chat');
  }

  private tickRobots() {
    if (this.phase.is('choose') && this.drawer && this.isBotControlled(this.drawer) && this.time >= this.robotPickAt) {
      const chosen = this.choices.find(w => w in SKETCHES) ?? this.choices[0];
      if (chosen) this.startDrawing(chosen);
      return;
    }

    if (!this.phase.is('play')) return;

    // Robot drawing progression
    if (this.robotDraw && this.isBotControlled(this.drawer) && this.time >= this.robotDraw.nextAt) {
      const rd = this.robotDraw;
      if (rd.stepIdx < rd.steps.length && this.draw.length < G.MAX_OPS) {
        const step = rd.steps[rd.stepIdx];
        if (step.t === 'f') {
          this.draw.push({ id: ++this.opSeq, t: 'f', c: step.c, x: step.x, y: step.y });
          rd.stepIdx++;
          rd.pointIdx = 0;
          rd.currentOpId = 0;
          rd.nextAt = this.time + 0.55;
        } else {
          // Draw 4 points (2 vertices) at a time so strokes animate smoothly
          const chunk = step.p.slice(rd.pointIdx, rd.pointIdx + 6);
          if (rd.pointIdx === 0) {
            const opId = ++this.opSeq;
            rd.currentOpId = opId;
            this.draw.push({ id: opId, t: 's', c: step.c, w: step.w, p: chunk });
          } else {
            const last = this.draw.at(-1);
            if (last && last.id === rd.currentOpId && last.t === 's') {
              last.p = [...last.p, ...chunk];
            }
          }
          rd.pointIdx += 6;
          if (rd.pointIdx >= step.p.length) {
            rd.stepIdx++;
            rd.pointIdx = 0;
            rd.currentOpId = 0;
            rd.nextAt = this.time + 0.45;
          } else {
            rd.nextAt = this.time + 0.12;
          }
        }
      }
    }

    // Robot guessing
    const elapsed = this.ctx.settings.time - this.phase.left;
    const progress = clamp(elapsed / Math.max(1, this.ctx.settings.time), 0, 1);
    for (const s of this.seats.list) {
      if (s.id === this.drawer || s.guessed || !this.isBotControlled(s.id)) continue;
      if (this.time < s.nextBotGuessAt) continue;
      s.nextBotGuessAt = this.time + 7 + Math.random() * 11;

      const hasDrawing = this.draw.length > 0;
      const solveChance = hasDrawing ? clamp((progress - 0.18) * 0.75, 0, 0.65) : clamp((progress - 0.55) * 0.3, 0, 0.2);
      if (Math.random() < solveChance && this.word) {
        this.handleGuess(s, this.word);
      } else {
        let wrong = pick(WORDS);
        if (G.normalizeGuess(wrong) === G.normalizeGuess(this.word)) wrong = 'banana';
        this.handleGuess(s, wrong);
      }
    }
  }

  input(id: number, i: G.Input) {
    const seat = this.seats.find(id);
    if (!seat) return;
    seat.ack++;

    if (i.a === 'pick') {
      if (this.phase.is('choose') && id === this.drawer && i.i < this.choices.length) {
        this.startDrawing(this.choices[i.i]);
      }
      return;
    }

    if (i.a === 'draw') {
      if (!this.phase.is('play') || id !== this.drawer) return;
      const last = this.draw.at(-1);
      if (last && last.t === 's' && last.id === this.lastServerOpId && this.lastClientStroke === i.id && last.c === i.c && last.w === i.w) {
        if (last.p.length < G.MAX_POINTS_PER_OP) {
          const room = G.MAX_POINTS_PER_OP - last.p.length;
          last.p = [...last.p, ...i.p.slice(0, room)];
        }
      } else if (this.draw.length < G.MAX_OPS) {
        const opId = ++this.opSeq;
        this.lastClientStroke = i.id;
        this.lastServerOpId = opId;
        this.draw.push({ id: opId, t: 's', c: i.c, w: i.w, p: i.p.slice(0, G.MAX_POINTS_PER_OP) });
      }
      return;
    }

    if (i.a === 'fill') {
      if (!this.phase.is('play') || id !== this.drawer) return;
      if (this.draw.length < G.MAX_OPS) {
        this.lastClientStroke = -1;
        this.lastServerOpId = -1;
        this.draw.push({ id: ++this.opSeq, t: 'f', c: i.c, x: i.x, y: i.y });
      }
      return;
    }

    if (i.a === 'undo') {
      if (!this.phase.is('play') || id !== this.drawer) return;
      if (this.draw.length > 0) {
        this.draw.pop();
        this.drawRev++;
        this.lastClientStroke = -1;
        this.lastServerOpId = -1;
      }
      return;
    }

    if (i.a === 'clear') {
      if (!this.phase.is('play') || id !== this.drawer) return;
      if (this.draw.length > 0) {
        this.draw = [];
        this.drawRev++;
        this.lastClientStroke = -1;
        this.lastServerOpId = -1;
      }
      return;
    }

    if (i.a === 'guess') {
      this.handleGuess(seat, i.text);
      return;
    }

    if (i.a === 'react') {
      if (!this.phase.is('play') || id === this.drawer) return;
      const next = i.up ? 1 : -1;
      if (seat.liked !== next) {
        seat.liked = next;
        this.events.add({ e: 'react', id, up: i.up });
      }
    }
  }

  join(id: number, color: number) {
    const existing = this.seats.find(id);
    if (existing) return;
    const s = this.seats.newcomer(id, color, robots => ranked(robots, r => -r.score)[0], (seat, fromId) => this.hand(seat, fromId));
    s.nextBotGuessAt = this.time + 8 + Math.random() * 8;
  }

  leave(_id: number) {
    // Disconnected player keeps their seat; if they were drawing, robot logic can pick/draw if needed.
    if (this.phase.is('choose') && this.drawer && !this.seats.connected(this.drawer)) {
      this.robotPickAt = Math.min(this.robotPickAt, this.time + 1.5);
    }
  }

  remove(id: number) {
    const s = this.seats.find(id);
    if (!s) return;
    const wasDrawer = this.drawer === id;
    if (this.ctx.settings.robots) {
      this.seats.vacate(s, (seat, fromId) => this.hand(seat, fromId));
      if (wasDrawer && this.phase.is('choose')) this.robotPickAt = this.time + 1.2;
    } else {
      this.seats.drop(s);
      if (wasDrawer) {
        if (this.phase.is('choose')) this.startNextTurn();
        else if (this.phase.is('play')) this.enterReveal(`The drawer left! The word was "${this.word}".`);
      } else if (this.phase.is('play') && this.allGuessed()) {
        this.enterReveal(`Everyone guessed it! The word was "${this.word}".`);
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
        this.enterReveal(`Time's up! The word was "${this.word}".`);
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
    const mask = this.phase.is('play')
      ? G.buildMask(this.word, this.revealed)
      : this.phase.is('reveal')
        ? this.word
        : '';
    const lengths = (this.phase.is('play') || this.phase.is('reveal')) && this.word
      ? G.wordLengths(this.word)
      : [];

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
      lengths,
      players: [...this.seats.list].sort(byId).map(s => ({
        id: s.id,
        color: s.color,
        score: s.score,
        turnScore: s.turnScore,
        guessed: s.guessed,
        drawing: s.id === this.drawer && (this.phase.is('choose') || this.phase.is('play')),
        liked: s.liked,
      })),
      draw: this.draw,
      drawRev: this.drawRev,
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
      word: (isDrawer && this.phase.is('play')) || this.phase.is('reveal') ? this.word : null,
      choices: isDrawer && this.phase.is('choose') ? [...this.choices] : null,
      close: seat.close,
      closeWord: seat.closeWord,
    };
  }
}

export const doodleDash = G.GAME.server({ input: read, start: ctx => new DoodleDashMatch(ctx) });
