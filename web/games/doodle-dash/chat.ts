// The guesses and whatever else is said, and where you type your own.
import { COLORS } from '../../shared/protocol.ts';
import { el } from '../../kit/ui/dom.ts';
import type { ChatMsg } from './rules.ts';

/** Lines kept, and how near the end of them, in pixels, still counts as reading the last. */
const LINES = 100;
const AT_END = 48;
/** The longest a guess can be. */
const LONGEST = 80;

type Asks = { signal: AbortSignal; spectating: boolean; say(text: string): void };

export class Chat {
  readonly input = el('input', 'dd-input');
  readonly root: HTMLElement;
  private readonly log = el('div', 'dd-log');
  /** The last message shown. */
  private last = 0;

  constructor({ signal, spectating, say }: Asks) {
    const { log, input } = this;
    log.setAttribute('role', 'log');
    log.setAttribute('aria-live', 'polite');
    Object.assign(input, { type: 'text', maxLength: LONGEST, autocomplete: 'off', spellcheck: false });
    input.placeholder = 'Type your guess here...';
    const send = el('button', 'dd-send', 'Send');
    send.type = 'submit';
    const form = el('form', 'dd-form', input, send);
    form.hidden = spectating;
    form.addEventListener(
      'submit',
      e => {
        e.preventDefault();
        const text = input.value.trim();
        if (spectating || !text) return;
        say(text);
        input.value = '';
      },
      { signal },
    );
    this.root = el('div', 'dd-chat', log, form);
  }
  /** On a new connection everything said is sent again. */
  forget() {
    this.last = 0;
    this.log.replaceChildren();
  }
  show(chat: ChatMsg[]) {
    for (const m of chat) {
      if (m.id <= this.last) continue;
      this.last = m.id;
      this.add(lineOf(m));
    }
  }
  /** Only you are told that you were close. */
  close(word: string) {
    this.add(el('div', 'dd-msg dd-msg-close', `"${word}" is close!`));
  }
  private add(line: HTMLElement) {
    const { log } = this;
    const reading = log.scrollHeight - log.scrollTop - log.clientHeight < AT_END;
    log.append(line);
    while (log.childElementCount > LINES) log.firstElementChild?.remove();
    if (reading) log.scrollTop = log.scrollHeight;
  }
}
function lineOf({ kind, name, color, text }: ChatMsg) {
  if (kind !== 'chat') return el('div', `dd-msg dd-msg-${kind}`, text);
  const who = el('strong', 'dd-msg-who', `${name}: `);
  if (color >= 0 && COLORS[color]) who.style.color = COLORS[color];
  return el('div', 'dd-msg', who, text);
}
