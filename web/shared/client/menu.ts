import { nextSpot, reachable, stepping } from '../../kit/input/focus.ts';
import { padReader, steps } from './pad.ts';

const read = padReader({ dialogs: true });
const stepped = stepping();
/** What View does, when anything: answers who is asking to join the call. */
let viewing: (() => void) | null = null;
export const onView = (run: () => void) => {
  viewing = run;
};

/** Moves around the lobby and result screens, and any dialog that is up, with a controller. Call once a frame. */
export function menu(now: number) {
  const p = read();
  const { screen, phase } = document.body.dataset;
  // Every other button plays the game, where there is one.
  if (p?.hit('menu')) document.getElementById('reload')?.click();
  if (p?.hit('view')) viewing?.();
  // A game that didn't load has nothing to play, only a button to try again. A dialog takes the controller from the
  // game.
  const stuck =
    screen === 'game' && phase === 'match' && !!document.querySelector('#stage :is(.loading, [data-loading]) button');
  const dialog = document.querySelector<HTMLDialogElement>('dialog[open]');
  if (!p || (screen !== 'lobby' && phase !== 'ended' && !stuck && !dialog?.matches(':modal'))) {
    stepped(0, 0, now);
    return;
  }
  if (screen === 'lobby' && p.right.y) document.getElementById('lobby')!.scrollTop += p.right.y * 18;
  const { dx, dy } = steps(p);
  const step = stepped(dx, dy, now);
  const spots = reachable(
    document.querySelectorAll<HTMLButtonElement | HTMLSelectElement | HTMLInputElement>(
      dialog
        ? 'dialog[open] :is(button, input, select)'
        : stuck
          ? '#stage :is(.loading, [data-loading]) button'
          : '#update button, #asks, #handover, #call, #mic, #hangup, #openoptions, #shelf button, #setup button, #setup select, #howto summary, #endbtns button, #stage [data-press] button',
    ),
  );
  const at = spots.find(e => e === document.activeElement);
  if (dialog && p.hit('B')) {
    dialog.close();
    return;
  }
  if (p.hit('B')) {
    const back = document.getElementById('change');
    if (spots.some(e => e === back)) back!.click();
    return;
  }
  if (!at) {
    if (step || p.hit('A'))
      (
        spots.find(e => e.classList.contains('go')) ??
        spots.find(e => !['asks', 'handover', 'reload', 'openoptions', 'call', 'mic', 'hangup'].includes(e.id))
      )?.focus();
    return;
  }
  if (at instanceof HTMLInputElement && at.type === 'range') {
    const by = +p.hit('RB') - +p.hit('LB') || (step ? dx : 0);
    if (by) {
      at.valueAsNumber += by * 5;
      for (const type of ['input', 'change']) at.dispatchEvent(new Event(type, { bubbles: true }));
    }
    if (by || dx) return;
  }
  // A dialog's rows are what is one under another: a box to tick is at the start of its own, and a slider in the
  // middle.
  if (step) nextSpot(spots, at, dx, dy, dialog ? e => e.closest('label') ?? e : undefined)?.focus();
  if (at instanceof HTMLSelectElement) {
    const by = +p.hit('A', 'RB') - +p.hit('LB');
    if (by) {
      at.selectedIndex = (at.selectedIndex + by + at.length) % at.length;
      at.dispatchEvent(new Event('change'));
    }
  } else if (at.closest('#showcase')) {
    // LB and RB step through a showcase too, from either arrow.
    const by = +p.hit('RB') - +p.hit('LB');
    if (by) document.querySelector<HTMLButtonElement>(`#showcase .${by > 0 ? 'next' : 'prev'}`)?.click();
    else if (p.hit('A')) at.click();
  } else if (p.hit('A')) at.click();
}
