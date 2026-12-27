// What an admin does for this player from the admin page: see Help in protocol.ts.
import { render } from 'preact';
import { ease } from '../../kit/canvas/battery.ts';
import type { PageHelp } from '../protocol.ts';
import * as A from './audio.ts';
import { names } from './memory.ts';
import { $ } from './page.ts';
import type { Session } from './session.ts';
import type { Voice } from './voice.ts';

const card = $('help');
/** How long it is up for someone whose mouse a game has, who can't press OK without stopping to play. */
const LOCKED_MS = 25_000;
let notes: string[] = [];
let unmute: (() => void) | undefined;
let timer = 0;

function close() {
  clearTimeout(timer);
  notes = [];
  unmute = undefined;
  if (card.matches(':popover-open')) card.hidePopover();
  render(null, card);
  if (document.body.dataset.screen === 'game') (document.activeElement as HTMLElement | null)?.blur();
}
/** Over everything, without taking the keyboard or the mouse from a game. */
function show(s: Session) {
  render(
    <>
      <h2>From the admin</h2>
      {notes.map((text, i) => (
        <p key={i}>{text}</p>
      ))}
      <div class="btns">
        {unmute && (
          <button
            id="helpunmute"
            class="go"
            onClick={() => {
              unmute?.();
              close();
            }}
          >
            Unmute
          </button>
        )}
        <button id="helpok" class={unmute ? '' : 'go'} onClick={close}>
          {unmute ? 'Not now' : 'OK'}
        </button>
      </div>
    </>,
    card,
  );
  // Opened again, it is above any dialog opened since.
  if (card.matches(':popover-open')) card.hidePopover();
  card.showPopover();
  A.effect(A.joinSound, s.room?.clock ?? 0);
  clearTimeout(timer);
  if (document.pointerLockElement) timer = window.setTimeout(close, LOCKED_MS);
}

export function helped(h: PageHelp, s: Session, v: Voice, reload: () => void) {
  switch (h.do) {
    case 'reload':
      return reload();
    case 'ease':
      return ease(h.on);
    case 'mute':
      if (!v.muted) v.toggleMute();
      return s.tell('The admin muted you. Unmute whenever you like.');
    case 'redial':
      return v.redial();
    case 'rename':
      names.setHere(h.name);
      v.renamed(s.code, h.name);
      return s.tell(`The admin changed your name to ${h.name}.`);
    case 'unmute':
      unmute = () => {
        if (v.muted) v.toggleMute();
      };
      notes.push('You’re muted. Would you like to unmute?');
      return show(s);
    case 'say':
      notes = [...notes, h.text].slice(-3);
      show(s);
  }
}
