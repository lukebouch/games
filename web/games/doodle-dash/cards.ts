// What covers the canvas between turns: the words to choose from, how the turn went, and the final scores.
import type { PlayerView } from './rules.ts';
import { podiumOf, type Seen } from './seen.ts';
import { COLORS } from '../../shared/protocol.ts';
import { ranked } from '../../kit/match/standings.ts';
import { button, el, keyed, show, text } from '../../kit/ui/dom.ts';

const MEDALS = ['🥇', '🥈', '🥉'];

type Asks = { myId: number; nameOf(id: number): string; pick(i: number): void };

export class Cards {
  private readonly asks: Asks;
  private readonly title = heading();
  private readonly choices = el('div', 'dd-choices');
  private readonly choose = card('dd-choose', this.title, this.choices);
  private readonly word = el('div', 'dd-reveal-word');
  private readonly scores = el('ul', 'dd-score-list');
  private readonly reveal = card('dd-reveal', heading('The word was'), this.word, this.scores);
  private readonly final = el('ol', 'dd-score-list dd-podium-list');
  private readonly podium = card('dd-podium', heading('Final Scores'), this.final);
  readonly all = [this.choose, this.reveal, this.podium];
  /** The words that there are buttons for. */
  private offered = '';
  private readonly update = keyed();

  constructor(asks: Asks) {
    this.asks = asks;
  }
  show(s: Seen) {
    const { phase, mask, players } = s.v;
    show(this.choose, phase === 'choose');
    show(this.reveal, phase === 'reveal');
    show(this.podium, phase === 'over');
    if (phase === 'choose') this.offer(s);
    else this.offered = '';
    if (phase !== 'reveal' && phase !== 'over') return;
    if (phase === 'reveal') text(this.word, mask);
    const rows = players.map(p => [p.id, this.asks.nameOf(p.id), p.color, p.score, p.turnScore]);
    this.update(phase, rows, () => {
      if (phase === 'reveal') {
        const order = ranked(
          players,
          p => p.turnScore,
          p => p.score,
        );
        this.scores.replaceChildren(...order.map(p => this.turnOf(p)));
      } else {
        this.final.replaceChildren(...podiumOf(players).map(({ player, place }) => this.finalRow(player, place)));
      }
    });
  }
  private offer({ v, own, drawing }: Seen) {
    const words = (drawing && own.choices) || null;
    text(this.title, words ? 'Choose a word to draw!' : `${v.drawerName} is choosing a word...`);
    // The buttons stay the same ones, or a click on one could be lost.
    const offered = words ? words.join('|') : 'wait';
    if (offered === this.offered) return;
    this.offered = offered;
    this.choices.replaceChildren(...(words ?? []).map((w, i) => button('dd-choice-btn', () => this.asks.pick(i), w)));
  }
  private turnOf(p: PlayerView) {
    const cls = p.turnScore > 0 ? 'dd-scored' : '';
    return el('li', cls, ...this.who(p), el('span', 'dd-spts', `+${Math.max(0, p.turnScore)}`));
  }
  private finalRow(p: PlayerView, place: number | null) {
    const rank = el('span', 'dd-rank', place === null ? '–' : (MEDALS[place - 1] ?? `#${place}`));
    return el('li', place === 1 ? 'dd-winner' : '', rank, ...this.who(p), el('span', 'dd-spts', `${p.score} pts`));
  }
  private who({ id, color }: PlayerView) {
    const { myId, nameOf } = this.asks;
    const dot = el('i', 'dd-dot');
    dot.style.background = COLORS[color] ?? '#888';
    return [dot, el('span', 'dd-sname', nameOf(id) + (id === myId ? ' (you)' : ''))];
  }
}
const heading = (words = '') => el('h3', 'dd-overlay-title', words);
function card(cls: string, ...children: HTMLElement[]) {
  const e = el('div', `dd-overlay ${cls}`, ...children);
  e.hidden = true;
  return e;
}
