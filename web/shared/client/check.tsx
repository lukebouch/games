// Looks this browser over on the front page and in the lobby, so that people can put it right while they wait rather
// than once a game is on.
import { render } from 'preact';
import { browserOf, issuesOf, summary, type Found, type Issue } from './checks.ts';
import { Copy } from './copy.tsx';
import { probeGraphics } from './device.ts';
import { $ } from './page.ts';
import type { Session } from './session.ts';

export const kind = browserOf(navigator.userAgent, { brave: 'brave' in navigator, touches: navigator.maxTouchPoints });
let session: Session;
let found: Found = {};
let checking = false;
/** Issues they have put away. */
const hidden = new Set<Issue['id']>();
let runs = 0;

const wait = (ms: number) => new Promise<void>(done => setTimeout(done, ms));
/** Nobody has a game on screen, whose own work would be measured. */
const idle = () => document.body.dataset.screen !== 'game';

/** Whether a socket to the server opens. Marked, so that it can be told from the one the game uses. */
const reaches = () =>
  new Promise<boolean>(done => {
    const ws = new WebSocket(`${location.origin.replace(/^http/, 'ws')}/ws?check`);
    const end = (ok: boolean) => {
      clearTimeout(late);
      ws.onopen = ws.onclose = null;
      ws.close();
      done(ok);
    };
    const late = setTimeout(end, 8000, false);
    ws.onopen = () => end(true);
    ws.onclose = () => end(false);
  });

/** The screen's refreshes for a second or two. None if the page was hidden or a game began, as then they say nothing. */
const refreshes = () =>
  new Promise<number[] | undefined>(done => {
    const gaps: number[] = [];
    let last = 0;
    // A hidden page gets no frames at all.
    const late = setTimeout(done, 6000, undefined);
    const next = (ms: number) => {
      if (document.hidden || !idle()) {
        clearTimeout(late);
        return done(undefined);
      }
      if (last) gaps.push(ms - last);
      last = ms;
      if (gaps.length < 45) return void requestAnimationFrame(next);
      clearTimeout(late);
      done(gaps);
    };
    requestAnimationFrame(next);
  });

let mic: PermissionStatus | undefined;
async function microphone() {
  try {
    mic ??= await navigator.permissions.query({ name: 'microphone' as PermissionName });
    mic.onchange = () => {
      found = { ...found, micBlocked: mic!.state === 'denied' };
      draw();
    };
    return mic.state === 'denied';
  } catch {
    return false; // this browser doesn't say
  }
}

async function run() {
  const n = ++runs;
  checking = true;
  const learn = (more: Found) => {
    if (n !== runs) return;
    found = { ...found, ...more };
    draw();
  };
  learn({ graphics: probeGraphics() });
  await Promise.all([
    microphone().then(micBlocked => learn({ micBlocked })),
    // A second try, as the server may be restarting.
    reaches()
      .then(async ok => ok || (await wait(3000), reaches()))
      .then(reached => learn({ reached })),
    // Not while the page is still settling.
    wait(1200)
      .then(refreshes)
      .then(gaps => learn({ gaps })),
  ]);
  if (n !== runs) return;
  checking = false;
  draw();
}

const Fix = ({ i }: { i: Issue }) => (
  <li data-issue={i.id}>
    <b>{i.title}</b>
    <p>{i.effect}</p>
    <ol>
      {i.steps.map(step => (
        <li key={step}>{step}</li>
      ))}
    </ol>
    {i.address && (
      <div>
        <code>{i.address}</code>
        <Copy id={`fix-${i.id}`} link={() => i.address!}>
          Copy address
        </Copy>
      </div>
    )}
  </li>
);

function Check({ s }: { s: Session }) {
  const issues = issuesOf(found, kind).filter(i => !(s.joined && i.id === 'connection'));
  const things = `${issues.length} ${issues.length === 1 ? 'thing' : 'things'} to fix before you play`;
  if (!issues.length) {
    // In a room there is no need to say that all is well.
    if (s.joined) return null;
    return <p>{checking ? 'Checking your browser…' : '✓ Your browser is ready to play'}</p>;
  }
  if (issues.every(i => hidden.has(i.id)))
    return (
      <button
        id="checkshow"
        onClick={() => {
          hidden.clear();
          draw();
        }}
      >
        {things}
      </button>
    );
  return (
    <section aria-labelledby="checkhead">
      <h2 id="checkhead">{things}</h2>
      <ul>
        {issues.map(i => (
          <Fix key={i.id} i={i} />
        ))}
      </ul>
      <div>
        <button id="checkagain" disabled={checking} onClick={() => void run()}>
          {checking ? 'Checking…' : 'Check again'}
        </button>
        <button
          id="checkhide"
          onClick={() => {
            for (const i of issues) hidden.add(i.id);
            draw();
          }}
        >
          Hide
        </button>
      </div>
    </section>
  );
}
function draw() {
  render(<Check s={session} />, $('check'));
  tell();
}
/** What the server was last told on this connection. */
let told = '';
/** On a new connection the server may know nothing of it. */
export const untold = () => void (told = '');
/** Tells the server of a player's browser, for an admin to help them with. */
function tell() {
  if (checking || !session.joined || session.spectating || session.quick || !session.connected) return;
  const what = summary(found, kind);
  const key = JSON.stringify(what);
  if (key === told) return;
  told = key;
  session.send({ t: 'checked', ...what });
}

/** Up to date with whether they are in a room. The first time, it starts looking. */
export function drawCheck(s: Session) {
  const first = !session;
  session = s;
  if (first) void run();
  else draw();
}
