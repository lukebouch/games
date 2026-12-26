// Stops play to say that their device can't keep up with the lighting they chose, and lowers it if they like. A dialog
// has the mouse, and a controller, to itself.
import { button, el } from '../../kit/ui/dom.ts';
import { LOSES } from '../easier.ts';
import { LIGHTING, type Lighting } from '../lighting.ts';

export class SlowDialog {
  private dialog: HTMLDialogElement;
  private cls: string;
  private answer: ((lower: boolean | null) => void) | null = null;
  /** `cls` is its class, and starts the names of what is in it. */
  constructor(into: HTMLElement, cls: string, signal: AbortSignal) {
    this.cls = cls;
    this.dialog = el('dialog', cls);
    this.dialog.setAttribute('aria-labelledby', `${cls}-head`);
    // Esc, or B on a controller, is neither button.
    this.dialog.addEventListener('close', () => this.say(null), { signal });
    into.append(this.dialog);
    signal.addEventListener('abort', () => {
      this.answer = null;
      this.dialog.remove();
    });
  }
  get open() {
    return this.dialog.open;
  }
  /**
   * `answer` is told true to lower it, false to keep it, and null if they closed it without saying. The first two come
   * from a click.
   */
  ask(now: Lighting, to: Lighting, fps: number, answer: (lower: boolean | null) => void) {
    if (this.open) return;
    this.answer = answer;
    const head = el('h2', '', 'Your game is running slowly');
    const steps = el(
      'ol',
      '',
      ...LIGHTING.filter(l => l !== 'Auto').map(l => {
        if (l === now) return el('li', 'now', el('b', '', l), el('small', '', 'Now'));
        if (l === to) return el('li', 'to', el('b', '', l), el('small', '', 'Try this'));
        return el('li', '', el('b', '', l));
      }),
    );
    head.id = `${this.cls}-head`;
    this.dialog.replaceChildren(
      head,
      el(
        'p',
        '',
        `It’s drawing ${fps < 11 ? '10 frames a second or fewer' : `about ${Math.round(fps)} frames a second`}, and 60 is smooth. Your lighting is set to ${now}, which is too much for this device.`,
      ),
      steps,
      el('p', '', `${to} should run more smoothly. ${LOSES[to]} You can change it back in Settings.`),
      el(
        'div',
        `${this.cls}-do`,
        button('go', () => this.say(true), `Switch to ${to}`),
        button('', () => this.say(false), `Keep ${now}`),
      ),
    );
    this.dialog.showModal();
    this.dialog.querySelector<HTMLElement>('.go')!.focus();
  }
  /** Takes it down with no answer, when there is nothing left to ask about. */
  drop() {
    this.answer = null;
    if (this.open) this.dialog.close();
  }
  private say(lower: boolean | null) {
    const answer = this.answer;
    this.answer = null;
    if (this.open) this.dialog.close();
    answer?.(lower);
  }
}
