// Tries out what the voice call needs before anyone is in it: a microphone that picks them up, sound they can hear, and
// a network that lets calls through. Nothing said here leaves the browser.
import { render } from 'preact';
import { micProblem, micSteps, SOUND_STEPS, type MicProblem } from './checks.ts';
import { kind } from './check.tsx';
import { Copy } from './copy.tsx';
import { $ } from './page.ts';
import { outside } from './settings.tsx';
import { ICE, LOUD, MIC_WANTED } from './voice.ts';

const dialog = $<HTMLDialogElement>('voicetest');
/** Seconds without a word before it says what might be wrong. */
const PATIENCE = 6;

type Test = {
  ctx: AudioContext | null;
  mic: MediaStream | null;
  state: 'asking' | 'listening' | 'quiet' | 'heard' | MicProblem;
  sound: '' | 'played' | 'yes' | 'no';
  network: 'checking' | 'open' | 'strict';
  pc: RTCPeerConnection | null;
  timer: number;
};
/** The one under way. Whatever an earlier one still finds out is ignored. */
let test: Test | null = null;

async function listen(t: Test) {
  for (const track of t.mic?.getTracks() ?? []) track.stop();
  clearInterval(t.timer);
  t.mic = null;
  t.state = 'asking';
  draw();
  let mic: MediaStream;
  try {
    if (!navigator.mediaDevices) throw new DOMException('Needs https', 'NotFoundError');
    mic = await navigator.mediaDevices.getUserMedia({ audio: MIC_WANTED });
  } catch (e) {
    if (t !== test) return;
    t.state = micProblem((e as Error).name);
    draw();
    return;
  }
  if (t !== test) {
    for (const track of mic.getTracks()) track.stop();
    return;
  } // closed meanwhile
  t.mic = mic;
  t.state = 'listening';
  mic.getAudioTracks()[0].onended = () => {
    if (t !== test) return;
    clearInterval(t.timer);
    t.state = 'none';
    draw();
  };
  draw();
  if (t.ctx) measure(t, t.ctx, mic);
}
function measure(t: Test, ctx: AudioContext, mic: MediaStream) {
  const node = ctx.createAnalyser();
  const data = new Float32Array(node.fftSize);
  ctx.createMediaStreamSource(mic).connect(node);
  const began = performance.now();
  let loud = 0;
  t.timer = window.setInterval(() => {
    node.getFloatTimeDomainData(data);
    const level = Math.sqrt(data.reduce((a, v) => a + v * v, 0) / data.length);
    // Straight to the page, as it changes too often to draw everything again.
    dialog.querySelector<HTMLElement>('#miclevel i')?.style.setProperty('--level', String(Math.min(1, level * 6)));
    if (level > LOUD) loud++;
    const was = t.state;
    // More than a click or a knock.
    if (loud >= 4) t.state = 'heard';
    else if (performance.now() - began > PATIENCE * 1000) t.state = 'quiet';
    if (t.state !== was) draw();
  }, 60);
}

/** Whether calls can go straight out: this browser is told its own address from outside. Otherwise the relay is left. */
function network(t: Test) {
  const done = (found: 'open' | 'strict') => {
    clearTimeout(late);
    if (t !== test || t.network !== 'checking') return;
    t.network = found;
    draw();
  };
  const late = setTimeout(done, 8000, 'strict');
  try {
    const pc = (t.pc = new RTCPeerConnection({ iceServers: ICE }));
    pc.onicecandidate = e => {
      if (e.candidate?.type === 'srflx') done('open');
    };
    pc.createDataChannel('test');
    pc.createOffer().then(
      o => pc.setLocalDescription(o),
      () => done('strict'),
    );
  } catch {
    done('strict');
  }
}

/** Two notes, as loud as somebody talking and whatever the volume of the games. */
function chime(t: Test) {
  const c = t.ctx;
  if (!c) return;
  void c.resume();
  [523, 784].forEach((hz, i) => {
    const at = c.currentTime + 0.05 + i * 0.25;
    const tone = c.createOscillator();
    const gain = c.createGain();
    tone.frequency.value = hz;
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(0.25, at + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, at + 0.6);
    tone.connect(gain).connect(c.destination);
    tone.start(at);
    tone.stop(at + 0.65);
  });
  t.sound = 'played';
  draw();
}

/** From a press, as browsers only let sound start with one. */
export function openVoiceTest() {
  if (dialog.open) return;
  let ctx: AudioContext | null = null;
  try {
    ctx = new AudioContext();
    void ctx.resume();
  } catch {
    /* no level to show */
  }
  const t: Test = { ctx, mic: null, state: 'asking', sound: '', network: 'checking', pc: null, timer: 0 };
  test = t;
  void listen(t);
  network(t);
  dialog.showModal();
}
export const closeVoiceTest = () => dialog.close();

const Steps = ({ all }: { all: string[] }) => (
  <ol>
    {all.map(s => (
      <li key={s}>{s}</li>
    ))}
  </ol>
);
const MIC_WORDS: Record<Test['state'], string> = {
  asking: 'Your browser may ask to use the microphone. Choose Allow.',
  listening: 'Say something…',
  heard: '✓ Your microphone works',
  quiet: 'We can’t hear you',
  blocked: 'The microphone is blocked',
  none: 'No microphone was found',
  busy: 'The microphone couldn’t be started',
};
function Mic({ t }: { t: Test }) {
  const { state } = t;
  const fix = state === 'asking' || state === 'listening' || state === 'heard' ? null : micSteps(state, kind);
  const name = t.mic?.getAudioTracks()[0]?.label;
  return (
    <li data-test="mic" data-ok={state === 'heard' || undefined} data-bad={!!fix || undefined}>
      <h3>Microphone</h3>
      <p role="status">{MIC_WORDS[state]}</p>
      {t.mic && state !== 'none' && (
        <>
          <div id="miclevel" aria-hidden="true">
            <i />
          </div>
          {name && <small>Using {name}</small>}
        </>
      )}
      {fix && (
        <>
          <Steps all={fix.steps} />
          {fix.address && (
            <div class="row">
              <code>{fix.address}</code>
              <Copy id="fix-voice" link={() => fix.address!}>
                Copy address
              </Copy>
            </div>
          )}
          <button id="micagain" onClick={() => void listen(t)}>
            Try again
          </button>
        </>
      )}
    </li>
  );
}
function Sound({ t }: { t: Test }) {
  const say = (sound: Test['sound']) => () => {
    t.sound = sound;
    draw();
  };
  return (
    <li data-test="sound" data-ok={t.sound === 'yes' || undefined} data-bad={t.sound === 'no' || undefined}>
      <h3>Sound</h3>
      <p role="status">
        {t.sound === 'yes'
          ? '✓ You can hear sound'
          : t.sound === 'no'
            ? 'Let’s find your sound'
            : t.sound
              ? 'Did you hear two notes?'
              : 'Check that you’ll hear everyone.'}
      </p>
      {t.sound === 'no' && <Steps all={SOUND_STEPS} />}
      <div class="row">
        {t.sound === 'played' && (
          <>
            <button id="heardyes" onClick={say('yes')}>
              Yes
            </button>
            <button id="heardno" onClick={say('no')}>
              No
            </button>
          </>
        )}
        <button id="chime" disabled={!t.ctx} onClick={() => chime(t)}>
          {t.sound ? 'Play again' : 'Play a sound'}
        </button>
      </div>
    </li>
  );
}
const Network = ({ t }: { t: Test }) => (
  <li data-test="network" data-ok={t.network === 'open' || undefined}>
    <h3>Network</h3>
    <p role="status">
      {t.network === 'checking'
        ? 'Checking…'
        : t.network === 'open'
          ? '✓ Your network allows voice calls'
          : 'Your network or a VPN limits voice calls. They may still work. If people can’t hear you, turn off the VPN or try another network.'}
    </p>
  </li>
);
function draw() {
  const t = test;
  if (!t) return;
  render(
    <>
      <h2 id="voicetesthead">Test voice</h2>
      <p>Only needed if you’ll join the voice call. Nobody can hear you here.</p>
      <ul>
        <Mic t={t} />
        <Sound t={t} />
        <Network t={t} />
      </ul>
      <button id="closevoicetest" onClick={closeVoiceTest}>
        Done
      </button>
    </>,
    dialog,
  );
}

dialog.addEventListener('pointerdown', outside);
dialog.addEventListener('close', () => {
  const t = test;
  test = null;
  if (!t) return;
  clearInterval(t.timer);
  for (const track of t.mic?.getTracks() ?? []) track.stop();
  t.pc?.close();
  void t.ctx?.close();
  render(null, dialog);
});
$('voicecheck').onclick = openVoiceTest;
