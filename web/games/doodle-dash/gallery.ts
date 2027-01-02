// A sketchbook for this match, made from the paper everyone saw when the answer was revealed.
import { el, show, text } from '../../kit/ui/dom.ts';
import type { View } from './rules.ts';
import './gallery.css';

type Sketch = { round: number; artist: string; word: string; url: string };

export class Gallery {
  private readonly stage: HTMLElement;
  private readonly signal: AbortSignal;
  private readonly sketches: Sketch[] = [];
  private revision = -1;
  constructor(stage: HTMLElement, signal: AbortSignal) {
    this.stage = stage;
    this.signal = signal;
    signal.addEventListener('abort', () => {
      for (const s of this.sketches) URL.revokeObjectURL(s.url);
      this.sketches.length = 0;
    });
  }
  /** The revision goes up at the start of each turn and stays put throughout the reveal, even on a reconnect. */
  keep(v: View, canvas: HTMLCanvasElement) {
    if (v.phase !== 'reveal' || !v.mask || !v.draw.length || v.drawRev === this.revision) return;
    this.revision = v.drawRev;
    const { round, drawerName: artist, mask: word } = v;
    // Save a compressed copy once, without retaining any guesses, private views or full-size canvases.
    canvas.toBlob(blob => {
      if (blob && !this.signal.aborted) this.sketches.push({ round, artist, word, url: URL.createObjectURL(blob) });
    });
  }
  get action() {
    if (!this.sketches.length) return;
    return {
      label: 'View drawings',
      open: () => {
        const dialog = album(this.sketches);
        this.stage.append(dialog);
        dialog.addEventListener('close', () => dialog.remove(), { once: true });
        dialog.showModal();
      },
    };
  }
}

// Keep keyboard and controller focus in the album after a click. The drawing tools give it back to the game.
function button(cls: string, press: () => void, ...children: (Node | string)[]) {
  const b = el('button', cls, ...children);
  b.type = 'button';
  b.onclick = () => {
    b.focus({ preventScroll: true });
    press();
  };
  return b;
}

function album(sketches: Sketch[]) {
  const title = el('h2', '', 'Match drawings');
  title.id = 'dd-sketches';
  const done = button('go', () => dialog.close(), 'Done');
  const back = button('dd-back', grid, 'All drawings');
  const list = el('div', 'dd-prints');
  const picture = el('img');
  const word = el('h3');
  const by = el('p');
  const at = el('div', 'dd-count');
  const save = button(
    'dd-save',
    () => {
      // Download the original pixels. The artist's name, chat and room code stay out of the file.
      const { word, url } = sketches[index];
      const link = el('a');
      link.download = `doodle-dash-${index + 1}-${word.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.png`;
      link.href = url;
      link.click();
    },
    'Save PNG',
  );
  const previous = button('', () => turn(-1), 'Previous');
  const next = button('', () => turn(1), 'Next');
  const details = el('div', 'dd-caption', word, by);
  details.setAttribute('aria-live', 'polite');
  const page = el('div', 'dd-sheet', picture, details, save, el('div', 'dd-pages', previous, at, next));
  const dialog = el('dialog', 'dd-gallery', el('header', '', back, title, done), list, page);
  dialog.setAttribute('aria-labelledby', title.id);
  let index = 0;
  function turn(step: number) {
    index = (index + step + sketches.length) % sketches.length;
    const s = sketches[index];
    picture.src = s.url;
    picture.alt = s.word + ' by ' + s.artist;
    text(word, s.word);
    text(by, credit(s));
    text(at, index + 1 + ' of ' + sketches.length);
  }
  function grid() {
    show(page, false);
    show(list, true);
    show(back, false);
    (list.children[index] as HTMLButtonElement).focus();
  }
  back.hidden = page.hidden = true;
  previous.hidden = next.hidden = sketches.length === 1;
  for (const [i, s] of sketches.entries()) {
    const image = el('img');
    image.loading = 'lazy';
    image.alt = '';
    image.src = s.url;
    const view = () => {
      index = i;
      turn(0);
      show(page, true);
      show(list, false);
      show(back, true);
      back.focus();
      page.scrollTop = 0;
    };
    list.append(button('', view, image, el('b', '', s.word), el('small', '', credit(s))));
  }
  dialog.addEventListener('keydown', e => {
    if (page.hidden || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return;
    e.preventDefault();
    turn(e.key === 'ArrowLeft' ? -1 : 1);
  });
  dialog.addEventListener('cancel', e => {
    if (page.hidden) return;
    e.preventDefault();
    grid();
  });
  return dialog;
}

const credit = (s: Sketch) => s.artist + ' · Round ' + s.round;
