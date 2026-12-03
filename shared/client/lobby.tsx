import { useEffect, useLayoutEffect, useMemo, useRef } from 'preact/hooks';
import { same } from '../../kit/ui/dom.ts';
import { COLORS, SEATS, liveOf, type Person, type RoomView } from '../protocol.ts';
import { TalkMark } from './call.tsx';
import { Copy } from './copy.tsx';
import { blocked, crowd, headcount, hostName, isHost, range } from './facts.ts';
import type { Manifest } from './game.ts';
import { gameOf, games, partOf } from './games.ts';
import { clear, teach } from './howto.tsx';
import { inviteLink, watchLink } from './links.ts';
import { picks } from './memory.ts';
import { HomeTip } from './home.tsx';
import type { Session } from './session.ts';
import type { Talk, Voice } from './voice.ts';
import { CastTv } from './tv.tsx';

/** What the lobby draws from. Its parts are only drawn once there is a room. */
type In = { s: Session; room: RoomView };
const at = ({ s, room }: In) => ({ room, id: s.id });

export const Tiles = ({ code }: { code: string }) => <>{[...code].map((c, i) => <i key={i}>{c}</i>)}</>;

// ---- who is here ----
function Seat({ p, me, host, talk }: { p: Person; me: boolean; host: boolean; talk: Talk }) {
  return <li class={p.connected ? '' : 'away'} data-who={p.id} style={{ '--c': COLORS[p.color] }}>
    <i /><TalkMark talk={talk} /><b>{p.name}</b><small>{[me && 'You', host && 'Host', !p.connected && 'Away'].filter(Boolean).join(', ')}</small>
  </li>;
}
export const Party = ({ s, room, v }: In & { v: Voice }) => <>
  {!s.spectating && <HomeTip />}
  <div id="invite">
    <p>Room code<span id="crowd">{crowd(room)}</span></p><div class="tiles" id="bigcode"><Tiles code={s.code} /></div>
    <Copy id="copy" link={() => inviteLink(s.code)}>Copy invite link</Copy><Copy id="copywatch" link={() => watchLink(s.code)}>Copy spectator link</Copy>
    {!s.spectating && <CastTv s={s} />}
  </div>
  <ul id="seats" aria-label="Players">
    {room.players.map(p => <Seat key={p.id} p={p} me={p.id === s.id} host={p.id === room.host} talk={v.talk(p.id)} />)}
    {Array.from({ length: Math.max(0, (gameOf(room.game)?.info.players[1] ?? SEATS) - room.players.length) }, (_, i) => <li key={`free${i}`} class="free" aria-hidden="true"><i /></li>)}
  </ul>
</>;

// ---- choosing a game ----
const SHELF = 9; // slots on the shelf; ones without a game yet stay empty
/** A game's box, as on the shelf. Its art is our own file, bundled at build time. */
const Cover = ({ g, note }: { g: Manifest; note: string }) => <>
  <div class="art" aria-hidden="true" dangerouslySetInnerHTML={{ __html: g.art }} /><b>{g.info.name}</b><span>{g.info.tagline}</span><small>{note}</small>
</>;
export function Pick({ s, room }: In) {
  const host = isHost(at({ s, room }));
  const pick = (g: Manifest) => { void partOf(g)().catch(() => {}); s.send({ t: 'pick', game: g.info.id, settings: picks(g.info).get() }); };
  return <>
    <h2 id="pickhead">{host ? 'Choose a game' : `${hostName(room)} is choosing a game`}</h2>
    <div id="shelf">
      {games.map(g => {
        const why = blocked(room, g.info);
        // One that doesn't fit still opens, to read how to play and set it up.
        return <button key={g.info.id} class={why ? 'cover unfit' : 'cover'} disabled={!host} onClick={() => pick(g)}><Cover g={g} note={why || range(g.info.players)} /></button>;
      })}
      {Array.from({ length: Math.max(0, SHELF - games.length) }, (_, i) => <div key={i} class="slot" aria-hidden="true" />)}
    </div>
  </>;
}

// ---- setting it up ----
function learn() {
  const e = document.getElementById('howto')!;
  e.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  e.focus({ preventScroll: true });
}
/** `live` shows only those the host can change partway through a match. */
export function Choices({ s, room, g: { info }, live }: In & { g: Manifest; live?: boolean }) {
  const host = isHost(at({ s, room }));
  const set = (k: string, value: number) => {
    picks(info).set({ ...picks(info).get(), [k]: value });
    s.send({ t: 'set', key: k, value });
  };
  const n = headcount(room);
  return <>{(live ? liveOf(info.settings) : Object.entries(info.settings)).map(([k, { label, options }]) => <label key={k}>{label}
    <select value={String(room.settings[k])} disabled={!host} onChange={e => set(k, Number(e.currentTarget.value))}>
      {options.map(([v, words, most]) => {
        // Too small for everyone here. Still shown if chosen, so the host can see why they can't start.
        const small = most !== undefined && n > most;
        return <option key={v} value={String(v)} disabled={small}>{small ? `${words} (fits ${most})` : words}</option>;
      })}
    </select>
  </label>)}</>;
}
/** Which choices seat fewer than this many, as one string, so the settings are redrawn only when that changes. */
const tooSmall = (info: Manifest['info'], n: number) => Object.entries(info.settings).flatMap(([k, v]) => v.options.filter(o => o[2] !== undefined && n > o[2]).map(o => `${k}=${o[0]}`)).join();
const GEAR = 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68 1.65 1.65 0 0 0 10 3.17V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9c.26.6.85 1 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z';
/** A click on the dim around a dialog closes it. */
export const outside = (e: PointerEvent) => {
  const d = e.currentTarget as HTMLDialogElement, r = d.getBoundingClientRect();
  if (e.target === d && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)) d.close();
};
/** Keyed by its game, so each one starts afresh. The page is about the game: its cover, what it is, and how to play. Settings are in a dialog behind the gear, which everyone can open and only the host can change. */
export function Setup({ s, room, g }: In & { g: Manifest }) {
  const { info } = g, host = isHost(at({ s, room })), why = blocked(room, info), key = same([room.settings, host]), howto = useRef<HTMLElement>(null), box = useRef<HTMLDialogElement>(null);
  // Redrawn only on a real change, so a choice doesn't flicker back while it is on its way to the server. Preact skips a component that is the very same one as before, but not plain elements.
  const settings = useMemo(() => <Choices s={s} room={room} g={g} />, [key, tooSmall(info, headcount(room))]);
  useLayoutEffect(() => teach(howto.current!, info.name, partOf(g), () => room.settings), [key]);
  useLayoutEffect(() => { const box = howto.current!; return () => clear(box); }, []);
  // The match started, or the host changed, while it was open.
  useEffect(() => { if (room.phase !== 'setup') box.current?.close(); }, [room.phase]);
  return <>
    <button id="change" hidden={!host} onClick={() => s.send({ t: 'pick', game: '' })}><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M17 10H4m6-6-6 6 6 6" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" /></svg>Back to games</button>
    <div id="chosen">
      <div id="box"><div class="cover"><Cover g={g} note={range(info.players)} /></div></div>
      <p id="about">{info.about}</p>
      <div id="play">
        <div id="go">
          {host && <button id="start" class="go" disabled={!!why} onClick={() => s.send({ t: 'start' })}>{headcount(room) > 1 || why ? 'Start game' : 'Practice alone'}</button>}
          {!host && <p id="wait" role="status">{why || `Waiting for ${hostName(room)} to start`}</p>}
          <button id="gear" title="Settings" aria-label="Settings" aria-haspopup="dialog" onClick={() => box.current!.showModal()}><svg viewBox="0 0 24 24" aria-hidden="true"><path d={GEAR} fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" /></svg></button>
        </div>
        {host && why && <p id="why" role="status">{why}</p>}
      </div>
      <div id="more"><button id="learn" onClick={learn}>How to play</button>{g.extra && <button id="extra" title="Opens in a new tab" onClick={() => window.open(g.extra!.href, '_blank', 'noopener')}>{g.extra.label}</button>}</div>
    </div>
    <dialog id="rules" ref={box} aria-labelledby="ruleshead" onPointerDown={outside}>
      <h2 id="ruleshead">Settings</h2>
      {!host && <p>Only {hostName(room)} can change these.</p>}
      <div id="settings" role="group" aria-label="Game settings">{settings}</div>
      <div id="rulesbtns">
        {host && <button id="reset" disabled={Object.entries(info.settings).every(([k, v]) => room.settings[k] === v.value)} onClick={() => { picks(info).set({}); s.send({ t: 'reset' }); }}>Reset</button>}
        <button id="closerules" class="go" onClick={() => box.current!.close()}>Done</button>
      </div>
    </dialog>
    <article id="howto" tabIndex={-1} ref={howto} />
  </>;
}
