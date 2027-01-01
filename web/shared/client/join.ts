// The front page. The form is in index.html, so that it shows at once. The games' covers follow.
import { text } from '../../kit/ui/dom.ts';
import { CODE, QUICK } from '../protocol.ts';
import { comingBack } from './fresh.ts';
import { startAudio } from './audio.ts';
import { games } from './games.ts';
import { pastedInvite, roomCode } from './links.ts';
import { lastRoom, names } from './memory.ts';
import { $ } from './page.ts';
import type { Session } from './session.ts';

const nameBox = $<HTMLInputElement>('name');
const codeBox = $<HTMLInputElement>('room');
const tiles = [...$('tiles').querySelectorAll('i')];
const paintball = games.find(g => g.info.id === 'paintball');
let watching = false;
function showTiles() {
  codeBox.value = codeBox.value.toUpperCase().replace(/[^A-Z0-9]/g, '');
  tiles.forEach((t, i) => {
    t.textContent = codeBox.value[i] ?? '';
    t.className = i === Math.min(codeBox.value.length, 2) ? 'at' : '';
  });
}
/** Types in the code from the address, or else the last room this browser was in. */
export function showCode() {
  codeBox.value = location.hash ? roomCode(location.hash) : lastRoom.get();
  showTiles();
}
function showMode() {
  const on = watching;
  $('online').hidden = on || !paintball;
  $('who').hidden = $('create').hidden = nameBox.disabled = on;
  text($('swap'), on ? 'Play instead' : 'Spectate a room');
  text($('enter'), on ? 'Spectate room' : 'Join room');
  text(
    $('codehelp'),
    on
      ? 'Enter a code or paste a link to watch. You can wait for the room to open without taking a seat.'
      : 'Enter a friend’s code, paste an invite link, or make up a code to start a new room.',
  );
}
export function joinDraft() {
  return { draft: true, code: codeBox.value, name: nameBox.value, spectating: watching };
}
export function joinScreen(s: Session) {
  function enter(code: string, joining: boolean) {
    if (!nameBox.reportValidity()) return;
    if (joining && !CODE.test(code)) {
      s.complain('Enter a 3-character room code.');
      codeBox.focus();
      return;
    }
    const spectating = watching;
    const name = spectating ? undefined : nameBox.value.trim();
    if (name !== undefined) names.set(name);
    startAudio();
    s.enter({ code, spectating, name });
  }
  nameBox.value = s.name;
  codeBox.oninput = () => {
    showTiles();
    if (s.error) s.complain('');
  };
  codeBox.onpaste = e => {
    const text = e.clipboardData?.getData('text/plain');
    if (!text || /^[a-z0-9]{1,2}$/i.test(text)) return; // let them paste part of a code at the cursor
    e.preventDefault();
    const invite = pastedInvite(text, location.href);
    codeBox.value = invite?.code ?? '';
    showTiles();
    if (!invite) return s.complain('Paste a 3-character room code or a Bonus Room invite link.');
    watching = invite.watching ?? watching;
    showMode();
    s.complain('');
  };
  showCode();
  watching = new URLSearchParams(location.search).has('watch');
  // Opening another invite in the same tab can change only the hash, with no page load.
  addEventListener('hashchange', () => {
    if (s.joined) return;
    showCode();
    watching = new URLSearchParams(location.search).has('watch');
    showMode();
    s.complain('');
  });
  $('swap').onclick = () => {
    watching = !watching;
    showMode();
    s.complain('');
  };
  // As pictures, since art put straight into a page that is hidden later would hide the gradients other copies of it
  // use.
  $('covers').replaceChildren(
    ...games
      .slice(0, 3)
      .map(g => Object.assign(new Image(), { alt: '', src: `data:image/svg+xml,${encodeURIComponent(g.art)}` })),
  );
  showMode();
  if (watching) codeBox.focus();
  $('form').onsubmit = e => {
    e.preventDefault();
    enter(codeBox.value, true);
  };
  if (paintball) {
    $<HTMLImageElement>('quickart').src = `data:image/svg+xml,${encodeURIComponent(paintball.art)}`;
    $('quick').onclick = () => {
      startAudio();
      s.enter({ code: QUICK, spectating: false });
    };
    const count = async () => {
      if (document.hidden || s.joined || watching) return;
      try {
        const response = await fetch('/quick');
        const { players } = await response.json();
        text($('population'), players ? `${players} playing online · 4 vs 4` : 'Play online · 4 vs 4');
      } catch {
        /* Quick Play still works without a count. */
      }
    };
    void count();
    setInterval(count, 15_000);
  }
  $('create').onclick = () => enter('', false);
  const back = comingBack();
  if (back?.draft) {
    nameBox.value = back.name;
    codeBox.value = back.code;
    watching = back.spectating;
    showTiles();
    showMode();
  } else if (back && (back.code === QUICK || CODE.test(back.code))) {
    startAudio(); // silent until something is pressed
    s.restarting = !!back.restarted; // still on the way back in
    s.enter({ ...back, name: back.spectating ? undefined : back.name });
  }
}
