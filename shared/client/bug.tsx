// Reporting a bug from anywhere: what went wrong in their words, written or said, a picture of the game as it was when they
// asked, and what the page knew, sent to the server for the admin page (shared/server/bugs.ts).
import { render } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { BUILD } from './fresh.ts';
import { $ } from './page.ts';
import { usingPad } from './pad.ts';
import { recentErrors } from './report.ts';
import type { Session } from './session.ts';
import { usingTouch } from './touch.ts';

export const BUG_KEY = 'F8';
/** The longest side of a picture sent, in pixels, and how big it may be once made. The server takes up to 2 MB. */
const SIDE = 1600, MOST = 1_800_000;
/** The longest voice note, in seconds, and the most it may come to. The server takes up to 1 MB. */
const LONGEST = 60, MOST_AUDIO = 950_000;
/** Whether this browser can record one: it needs a microphone, which needs https or localhost. */
const canRecord = () => !!navigator.mediaDevices?.getUserMedia && typeof MediaRecorder === 'function';
const dialog = $<HTMLDialogElement>('bug');
let session: Session | null = null;
/** What the game looked like when they asked: a data: address, or '' for none. */
let shot = '';
/** Asked for by openBug, and taken just after the next frame is drawn, while a WebGL game's picture is still there to read. */
let wanted: ((url: string) => void) | null = null;

/** Opens the report, with a picture of the game as it is now. */
export function openBug(s: Session) {
  if (dialog.open || wanted) return;
  session = s;
  // A page in the background draws nothing, so there would be no next frame.
  const t = setTimeout(() => wanted?.(''), 300);
  wanted = url => { clearTimeout(t); wanted = null; shot = url; draw(); dialog.showModal(); };
}
/** Call right after each frame is drawn. */
export function afterFrame() {
  if (!wanted) return;
  const take = wanted;
  wanted = () => {}; // until it is made, so that a second frame doesn't take another
  void grab().then(take, () => take(''));
}

/** The game's canvases, laid over one another where they are on screen. Nothing on a screen without one. */
async function grab(): Promise<string> {
  const stage = $('stage'), box = stage.getBoundingClientRect();
  const all = [...stage.querySelectorAll('canvas')].filter(c => c.width && c.height && c.getClientRects().length && getComputedStyle(c).visibility !== 'hidden');
  if (!all.length || box.width < 1 || box.height < 1) return '';
  const scale = Math.min(devicePixelRatio, SIDE / box.width, SIDE / box.height);
  const out = document.createElement('canvas');
  out.width = Math.round(box.width * scale); out.height = Math.round(box.height * scale);
  const g = out.getContext('2d')!;
  g.fillStyle = getComputedStyle(document.body).backgroundColor || '#000';
  g.fillRect(0, 0, out.width, out.height);
  for (const c of all) {
    const r = c.getBoundingClientRect();
    g.globalAlpha = +getComputedStyle(c).opacity || 1;
    g.drawImage(c, (r.left - box.left) * scale, (r.top - box.top) * scale, r.width * scale, r.height * scale);
  }
  return encode(out);
}
/** As small a picture as is still worth looking at. */
async function encode(c: HTMLCanvasElement) {
  for (const quality of [0.85, 0.7, 0.5]) {
    const blob = await new Promise<Blob | null>(done => c.toBlob(done, 'image/jpeg', quality));
    if (blob && blob.size <= MOST) return new Promise<string>((done, fail) => { const r = new FileReader(); r.onload = () => done(r.result as string); r.onerror = fail; r.readAsDataURL(blob); });
  }
  return '';
}
/** A picture they chose or pasted, made small enough to send. */
async function picked(file: Blob): Promise<string> {
  const img = await createImageBitmap(file), scale = Math.min(1, SIDE / img.width, SIDE / img.height);
  const c = document.createElement('canvas');
  c.width = Math.round(img.width * scale); c.height = Math.round(img.height * scale);
  c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
  img.close();
  return encode(c);
}

const dataUrl = (blob: Blob) => new Promise<string>((done, fail) => { const r = new FileReader(); r.onload = () => done(r.result as string); r.onerror = fail; r.readAsDataURL(blob); });
/** Stops a recording under way, keeping it or not. */
let stopRecording: ((keep: boolean) => void) | null = null;

/** Talking it through instead of, or as well as, writing it. */
function VoiceNote({ audio, setAudio }: { audio: string; setAudio: (url: string) => void }) {
  const [since, setSince] = useState(0), [, tick] = useState(0), [why, setWhy] = useState('');
  useEffect(() => {
    if (!since) return;
    const t = setInterval(() => tick(n => n + 1), 250);
    return () => clearInterval(t);
  }, [since]);
  const start = async () => {
    setWhy('');
    let mic: MediaStream;
    try { mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); } catch {
      setWhy('Your microphone isn’t available. Allow it in your browser, or write it instead.');
      return;
    }
    const type = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg;codecs=opus'].find(t => MediaRecorder.isTypeSupported(t));
    const r = new MediaRecorder(mic, { ...(type && { mimeType: type }), audioBitsPerSecond: 32_000 }), chunks: Blob[] = [];
    let keep = true;
    const limit = setTimeout(() => r.stop(), LONGEST * 1000);
    r.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
    r.onstop = () => {
      clearTimeout(limit); stopRecording = null; setSince(0);
      for (const t of mic.getTracks()) t.stop();
      if (!keep || !chunks.length) return;
      const blob = new Blob(chunks, { type: r.mimeType || type || 'audio/webm' });
      if (blob.size > MOST_AUDIO) { setWhy('That recording is too long to send.'); return; }
      void dataUrl(blob).then(setAudio, () => setWhy('That recording couldn’t be kept.'));
    };
    stopRecording = k => { keep = k; if (r.state !== 'inactive') r.stop(); };
    r.start(1000);
    setSince(performance.now());
  };
  const secs = since ? Math.floor((performance.now() - since) / 1000) : 0;
  if (since) return <p id="bugvoice" class="recording" role="status"><span class="dot" aria-hidden="true" />{`Recording ${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`}<span class="dim">{` of ${LONGEST / 60}:00`}</span>
    <button type="button" id="stopvoice" onClick={() => stopRecording?.(true)}>Stop</button></p>;
  if (audio) return <p id="bugvoice"><audio controls src={audio} /><button type="button" class="link" onClick={() => setAudio('')}>Remove</button></p>;
  return <>
    {canRecord() && <p id="bugvoice"><button type="button" id="recordvoice" onClick={() => void start()}><span class="dot" aria-hidden="true" />Record a voice note</button></p>}
    {why && <p class="bad" role="alert">{why}</p>}
  </>;
}

/** Everything the page knows that might help, and nothing it doesn't need. */
function facts(s: Session) {
  const { room } = s, { screen = '' } = document.body.dataset;
  return {
    screen, page: location.pathname,
    ...(s.code && { room: s.code }), ...(s.spectating && { spectating: true }),
    ...(room && { game: room.game, phase: room.phase, match: room.matches, players: room.players.length, host: room.host === s.id, ...(room.journal && { journal: room.journal }) }),
    ...(s.joined && { ping: Math.round(s.ping * 1000) }),
    width: innerWidth, height: innerHeight, pixels: devicePixelRatio, touch: usingTouch(), controller: usingPad(),
    place: document.getElementById('place')?.textContent ?? '',
    language: navigator.language,
  };
}

type State = { at: 'writing' } | { at: 'sending' } | { at: 'sent' } | { at: 'failed'; why: string };

function Form({ s }: { s: Session }) {
  const [text, setText] = useState(''), [audio, setAudio] = useState(''), [picture, setPicture] = useState(shot), [state, setState] = useState<State>({ at: 'writing' });
  const said = !!text.trim() || !!audio;
  const box = useRef<HTMLTextAreaElement>(null), file = useRef<HTMLInputElement>(null);
  useEffect(() => box.current?.focus(), []);
  useEffect(() => {
    // A picture pasted anywhere in it is theirs to send.
    const paste = (e: ClipboardEvent) => {
      const f = [...e.clipboardData?.files ?? []].find(f => f.type.startsWith('image/'));
      if (!f) return;
      e.preventDefault();
      void picked(f).then(setPicture, () => {});
    };
    dialog.addEventListener('paste', paste);
    return () => dialog.removeEventListener('paste', paste);
  }, []);
  const send = async (e: Event) => {
    e.preventDefault();
    if (!said || state.at === 'sending') return;
    stopRecording?.(false);
    setState({ at: 'sending' });
    const room = s.room;
    const body = {
      text: text.trim(), build: BUILD, facts: facts(s), errors: recentErrors(), ...(s.name && { name: s.name }),
      ...(room && { settings: room.settings }), ...(picture && { picture }), ...(audio && { audio }),
    };
    try {
      const r = await fetch('/bugs', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
      if (r.ok) { setState({ at: 'sent' }); setTimeout(closeBug, 1500); return; }
      setState({ at: 'failed', why: r.status === 413 ? 'That picture is too big. Take it off and try again.' : r.status === 429 || r.status === 400 ? await r.text() : 'It didn’t send. Try again in a moment.' });
    } catch { setState({ at: 'failed', why: 'It didn’t send. Check your connection and try again.' }); }
  };
  if (state.at === 'sent') return <><h2 id="bughead">Thanks!</h2><p>Your report was sent.</p><button id="closebug" onClick={closeBug}>Done</button></>;
  return <form onSubmit={send}>
    <h2 id="bughead">Report a bug</h2>
    <label for="bugtext">What went wrong? What were you doing just before? Write it, or say it.</label>
    <textarea id="bugtext" ref={box} maxLength={2000} rows={3} value={text} onInput={e => setText(e.currentTarget.value)}
      onKeyDown={e => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) void send(e); }} />
    <VoiceNote audio={audio} setAudio={setAudio} />
    {picture
      ? <figure id="bugshot"><img src={picture} alt="The picture that will be sent" /><button type="button" class="link" onClick={() => setPicture('')}>Remove picture</button></figure>
      : <p id="bugnone">No picture. <button type="button" class="link" onClick={() => file.current?.click()}>Add one</button>{!usingTouch() && ' or paste one here.'}</p>}
    <input ref={file} type="file" accept="image/*" hidden onChange={e => { const f = e.currentTarget.files?.[0]; if (f) void picked(f).then(setPicture, () => {}); e.currentTarget.value = ''; }} />
    <p class="fine">Sent with it: your name, the room and game, and your browser and screen size, so it can be fixed.{audio && ' Your voice note is kept with the report.'}</p>
    {state.at === 'failed' && <p class="bad" role="alert">{state.why}</p>}
    <div class="buttons">
      <button type="button" onClick={closeBug}>Cancel</button>
      <button class="go" id="sendbug" disabled={!said || state.at === 'sending'}>{state.at === 'sending' ? 'Sending…' : 'Send'}</button>
    </div>
  </form>;
}

function draw() { render(null, dialog); render(<Form s={session!} />, dialog); }
export const closeBug = () => dialog.close();
dialog.addEventListener('close', () => {
  shot = '';
  stopRecording?.(false);
  // The browser gives focus back to the button, where Space would press it again instead of going to the game.
  if (document.body.dataset.screen === 'game') (document.activeElement as HTMLElement | null)?.blur();
});
// Outside it closes it, unless they have written something.
dialog.addEventListener('pointerdown', e => {
  const r = dialog.getBoundingClientRect(), written = !!dialog.querySelector<HTMLTextAreaElement>('#bugtext')?.value.trim() || !!dialog.querySelector('#bugvoice audio, #bugvoice.recording');
  if (!written && e.target === dialog && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)) closeBug();
});
