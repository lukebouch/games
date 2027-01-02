// The game in the browser: puts its parts together, and shows them each view.
import './style.css';
import art from './art.svg';
import { Board } from './board.ts';
import { Brush } from './brush.ts';
import { Cards } from './cards.ts';
import { Chat } from './chat.ts';
import { Gallery } from './gallery.ts';
import { Header } from './header.ts';
import { GAME, NAMES, type Event, type Input, type Own, type Phase, type Settings, type View } from './rules.ts';
import { coverageOf, hintOf, noteOf, placeholderOf, type Seen } from './seen.ts';
import * as sounds from './sounds.ts';
import { tutorial } from './tutorial.ts';
import { effect, type Kit } from '../../shared/client/audio.ts';
import type { Context, Screen } from '../../kit/game.ts';
import { mmss } from '../../kit/format.ts';
import { isRobot, robotName } from '../../kit/robots.ts';
import { el, show } from '../../kit/ui/dom.ts';

/** The last seconds, each of which ticks. */
const TICKING = 10;

class Doodle implements Screen<View, Own> {
  private readonly ctx: Context<Settings, Input>;
  private readonly board: Board;
  private readonly brush: Brush;
  private readonly header: Header;
  private readonly cards: Cards;
  private readonly chat: Chat;
  private readonly gallery?: Gallery;
  private last: View | null = null;
  private phase: Phase | '' = '';
  /** How often you have been told you were close, and the last second that ticked. */
  private closes = 0;
  private ticked = -1;

  constructor(ctx: Context<Settings, Input>) {
    this.ctx = ctx;
    const { stage, signal, spectating, myId } = ctx;
    const send = (i: Input) => ctx.send(i);
    const mayDraw = () => this.mayDraw;
    if (!ctx.broadcast) this.gallery = new Gallery(stage, signal);
    this.board = new Board({ mayDraw, send, filled: () => this.click(), signal });
    this.brush = new Brush(this.board.canvas, mayDraw, {
      undo: () => this.edit('undo'),
      clear: () => this.edit('clear'),
    });
    this.board.brush = this.brush;
    this.header = new Header(up => {
      if (!spectating) send({ a: 'react', up });
    });
    this.cards = new Cards({
      myId,
      nameOf: id => this.nameOf(id),
      pick: i => {
        send({ a: 'pick', i });
        this.click();
      },
    });
    this.chat = new Chat({ signal, spectating, say: text => send({ a: 'guess', text }) });
    const canvas = el('div', 'dd-canvas-box', this.board.canvas, ...this.cards.all);
    const left = el('div', 'dd-board', canvas, this.brush.root);
    stage.append(el('div', 'dd-wrap', this.header.root, el('div', 'dd-body', left, this.chat.root)));
    addEventListener('keydown', e => this.key(e), { signal });
  }
  private get mayDraw() {
    const { ctx, last } = this;
    return !ctx.spectating && last?.phase === 'play' && last.drawer === ctx.myId;
  }
  private nameOf(id: number) {
    if (isRobot(id)) return robotName(NAMES, id);
    return this.ctx.players().find(p => p.id === id)?.name ?? 'Someone';
  }
  private play(sound: (k: Kit) => void) {
    effect(sound, this.last?.clock ?? 0);
  }
  private click() {
    this.play(sounds.click);
  }
  private edit(a: 'undo' | 'clear') {
    if (!this.mayDraw) return;
    this.ctx.send({ a });
    this.click();
  }
  private key(e: KeyboardEvent) {
    if (document.activeElement === this.chat.input || !this.mayDraw) return;
    const k = e.key.toLowerCase();
    if (e.metaKey || e.ctrlKey) {
      if (k !== 'z') return;
      e.preventDefault();
      this.edit('undo');
    } else if (e.altKey) return;
    else if (k === 'z') this.edit('undo');
    else if (k === 'c') this.edit('clear');
    else this.brush.key(k);
  }

  get resultAction() {
    return this.gallery?.action;
  }
  rejoined() {
    this.chat.forget();
  }
  view(v: View, own: Own) {
    const { ctx, board, brush, chat } = this;
    const { spectating, myId } = ctx;
    this.last = v;
    const drawing = !spectating && v.drawer === myId;
    const seen: Seen = { v, own, me: v.players.find(p => p.id === myId), spectating, drawing };
    const over = v.phase === 'over';
    ctx.clock(over ? '0:00' : mmss(v.left));
    ctx.place(`Round ${v.round}/${v.rounds}`);
    ctx.hint(hintOf(seen));
    ctx.banner(over ? 'Match Over!' : '');
    ctx.marks(new Map(v.players.map(p => [p.id, { note: noteOf(p) }])));
    ctx.broadcast?.(coverageOf(v, id => this.nameOf(id)));
    this.header.show(seen);
    show(brush.root, this.mayDraw);
    if (this.phase !== v.phase) {
      this.phase = v.phase;
      if (!this.mayDraw) board.drop();
      brush.show();
    }
    const placeholder = placeholderOf(seen);
    if (chat.input.placeholder !== placeholder) chat.input.placeholder = placeholder;
    board.view(v);
    if (v.phase === 'reveal') this.gallery?.keep(v, board.canvas);
    this.cards.show(seen);
    chat.show(v.chat);
    if (own.close > this.closes) {
      this.closes = own.close;
      chat.close(own.closeWord);
      this.play(sounds.close);
    }
    this.hear(v);
  }
  private hear({ events, phase, left }: View) {
    for (const e of events) {
      const sound = this.soundOf(e);
      if (sound) this.play(sound);
    }
    const second = phase === 'play' && left <= TICKING && left > 0 ? Math.ceil(left) : -1;
    if (second > 0 && second !== this.ticked) this.play(sounds.tick);
    this.ticked = second;
  }
  private soundOf(e: Event) {
    switch (e.e) {
      case 'hit':
        return e.id === this.ctx.myId ? sounds.correctMe : sounds.correctOther;
      case 'start':
        return sounds.turnStart;
      case 'hint':
        return sounds.hint;
      case 'reveal':
        return sounds.reveal;
    }
  }
}

export const doodleDash = GAME.client({ art, tutorial, open: ctx => new Doodle(ctx) });
