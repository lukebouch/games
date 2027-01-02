// Going round the lobby, the results and any dialog with a controller.
import { nextSpot, reachable, stepping } from '../../kit/input/focus.ts';
import { padReader, steps, type Pad } from './pad.ts';

type Spot = HTMLButtonElement | HTMLSelectElement | HTMLInputElement;
type Step = { dx: number; dy: number; on: boolean };

/** How far a frame of the right stick scrolls the lobby, in pixels, and a press of LB or RB moves a slider. */
const SCROLL = 18;
const SLIDE = 5;
/** What a controller gets to outside a dialog. */
const SPOTS = [
  '#update button',
  '#asks',
  '#handover',
  '#call',
  '#mic',
  '#hangup',
  '#openoptions',
  '#roomfold',
  '#scan',
  '#past',
  '#shelf button',
  '#setup button',
  '#setup select',
  '#howto summary',
  '#endbtns button',
  '#stage [data-press] button',
].join(', ');
const RETRY = '#stage :is(.loading, [data-loading]) button';
/** Never the first to be on, as they aren't what somebody came for. */
const ASIDE = ['asks', 'handover', 'reload', 'openoptions', 'call', 'mic', 'hangup', 'roomfold', 'scan', 'past'];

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
  // Every other button plays the game, where there is one.
  if (p?.hit('menu')) document.getElementById('reload')?.click();
  if (p?.hit('view')) viewing?.();
  const dialog = document.querySelector<HTMLDialogElement>('dialog[open]');
  const where = whereAbouts(dialog);
  if (!p || !where) {
    stepped(0, 0, now);
    return;
  }
  if (document.body.dataset.screen === 'lobby' && p.right.y)
    (dialog?.querySelector('#results ol') ?? document.getElementById('lobby')!).scrollTop += p.right.y * SCROLL;
  const { dx, dy } = steps(p);
  const step = { dx, dy, on: !!stepped(dx, dy, now) };
  const spots = reachable(document.querySelectorAll<Spot>(where));
  if (p.hit('B')) goBack(dialog, spots);
  else {
    const at = spots.find(e => e === document.activeElement);
    if (at) use(p, at, spots, step, dialog);
    else if (step.on || p.hit('A')) firstOf(spots)?.focus();
  }
}

/** What there is to go round, or nothing while the controller plays the game. */
function whereAbouts(dialog: HTMLDialogElement | null) {
  const { screen, phase } = document.body.dataset;
  // A game that didn't load has nothing to play, only a button to try again. A dialog takes the controller from the
  // game.
  const stuck = screen === 'game' && phase === 'match' && !!document.querySelector(RETRY);
  if (screen !== 'lobby' && phase !== 'ended' && !stuck && !dialog?.matches(':modal')) return null;
  if (dialog) return 'dialog[open] :is(button, input, select)';
  return stuck ? RETRY : SPOTS;
}
function goBack(dialog: HTMLDialogElement | null, spots: Spot[]) {
  const maps = dialog?.querySelector<HTMLButtonElement>('#allmaps[aria-expanded=true]');
  if (maps) maps.click();
  else if (dialog) dialog.close();
  else spots.find(e => e.id === 'change')?.click();
}
const firstOf = (spots: Spot[]) =>
  spots.find(e => e.classList.contains('go')) ?? spots.find(e => !ASIDE.includes(e.id));

function use(p: Pad, at: Spot, spots: Spot[], step: Step, dialog: HTMLDialogElement | null) {
  if (at instanceof HTMLInputElement && at.type === 'range' && slide(p, at, step)) return;
  // A dialog's rows are what is one under another: a box to tick is at the start of its own, and a slider in the
  // middle.
  const rowOf = dialog ? (e: Element) => e.closest('label') ?? e : undefined;
  if (step.on) nextSpot(spots, at, step.dx, step.dy, rowOf)?.focus();
  const back = +p.hit('LB');
  const by = +p.hit('RB') - back;
  if (at instanceof HTMLSelectElement) choose(at, +p.hit('A', 'RB') - back);
  // LB and RB step through a showcase too, from either arrow.
  else if (by && at.closest('#showcase'))
    document.querySelector<HTMLButtonElement>(`#showcase .${by > 0 ? 'next' : 'prev'}`)?.click();
  else if (p.hit('A')) at.click();
}
/** Whether that was all that was asked of a slider: anything but going up or down from it. */
function slide(p: Pad, at: HTMLInputElement, { dx, on }: Step) {
  const by = +p.hit('RB') - +p.hit('LB') || (on ? dx : 0);
  if (by) {
    at.valueAsNumber += by * SLIDE;
    for (const type of ['input', 'change']) at.dispatchEvent(new Event(type, { bubbles: true }));
  }
  return !!(by || dx);
}
function choose(at: HTMLSelectElement, by: number) {
  if (!by) return;
  at.selectedIndex = (at.selectedIndex + by + at.length) % at.length;
  at.dispatchEvent(new Event('change'));
}
