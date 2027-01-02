// What is over the canvas: the round, the word as far as you may see it, and liking what is drawn or not.
import type { Seen } from './seen.ts';
import { button, el, keyed, show, text } from '../../kit/ui/dom.ts';

export class Header {
  private readonly round = el('span', 'dd-round', 'Round 1 / 3');
  private readonly label = el('span', 'dd-word-label');
  private readonly word = el('div', 'dd-word-text');
  private readonly like: HTMLButtonElement;
  private readonly dislike: HTMLButtonElement;
  private readonly status = el('span', 'dd-status');
  private readonly update = keyed();
  readonly root: HTMLElement;

  constructor(react: (up: boolean) => void) {
    this.like = button('dd-react-btn', () => react(true), '👍');
    this.like.title = 'Like this drawing';
    this.dislike = button('dd-react-btn', () => react(false), '👎');
    this.dislike.title = 'Dislike this drawing';
    this.root = el(
      'div',
      'dd-top',
      this.round,
      el('div', 'dd-word-box', this.label, this.word),
      el('div', 'dd-top-right', this.like, this.dislike, this.status),
    );
  }
  show(s: Seen) {
    const { v, me, drawing, spectating } = s;
    text(this.round, `Round ${v.round} / ${v.rounds}`);
    const [label, word] = wordOf(s);
    text(this.label, label);
    this.update('word', word ?? [v.mask, v.lengths], () => {
      this.word.replaceChildren(...(word === null ? blanks(s) : [word]));
    });
    const reacts = !spectating && v.phase === 'play' && !drawing;
    show(this.like, reacts);
    show(this.dislike, reacts);
    this.like.classList.toggle('active', me?.liked === 1);
    this.dislike.classList.toggle('active', me?.liked === -1);
    text(this.status, statusOf(s));
    this.status.classList.toggle('dd-status-hit', !!me?.guessed);
  }
}
function statusOf({ v, me, drawing, spectating }: Seen) {
  if (spectating) return 'Spectating';
  if (drawing && v.phase === 'play') return 'Drawing';
  return me?.guessed ? 'Guessed!' : '';
}
/** What it says of the word, with null for the word itself with its letters blank. */
function wordOf({ v, own, drawing }: Seen): [label: string, word: string | null] {
  switch (v.phase) {
    case 'choose':
      return drawing ? ['YOUR TURN', 'Pick a word to draw!'] : ['WAITING', `${v.drawerName} is choosing...`];
    case 'over':
      return ['GAME OVER', 'Match Complete'];
    case 'reveal':
      return ['THE WORD WAS', v.mask.toUpperCase()];
    case 'play':
      return drawing && own.word ? ['DRAW THIS', own.word.toUpperCase()] : ['GUESS THIS', null];
  }
}
function blanks({ v }: Seen) {
  return v.mask.split(' ').flatMap((part, i) => {
    const letters = [...part].map(ch => el('span', ch === '_' ? 'dd-char dd-blank' : 'dd-char', ch));
    const group = el('span', 'dd-word-part', ...letters);
    if (v.lengths[i]) group.append(el('sup', 'dd-len', String(v.lengths[i])));
    return i ? [el('span', 'dd-word-gap'), group] : [group];
  });
}
