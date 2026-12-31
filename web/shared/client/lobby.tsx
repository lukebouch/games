import type { ComponentChild } from 'preact';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { same } from '../../kit/ui/dom.ts';
import { COLORS, type Person } from '../protocol.ts';
import { LobbyMessage } from './LobbyMessage.tsx';
import { TalkMark } from './call.tsx';
import { Copy } from './copy.tsx';
import { blocked, crowd, headcount, hostName, range, sitting } from './facts.ts';
import type { Manifest } from './game.ts';
import { partOf, shelfOf } from './games.ts';
import { clear, teach } from './howto.tsx';
import { inviteLink, watchLink } from './links.ts';
import { picks } from './memory.ts';
import { HomeTip } from './home.tsx';
import type { Talk, Voice } from './voice.ts';
import { openVoiceTest } from './voicetest.tsx';
import { CastTv } from './tv.tsx';
import { GameCode } from './unlock.tsx';
import { Journal } from './match.tsx';
import { mayChange, type In } from './choices.ts';
import { GameSettings, openRoomSettings } from './settings.tsx';
import { NextUp, QueueButton, setUp } from './queue.tsx';
import { GameShuffle } from './shuffle.ts';
import { Icon } from './icon.tsx';
import './shuffle.css';
import { Ballot, standings, voteCount } from './vote.tsx';

export const Tiles = ({ code }: { code: string }) => (
  <>
    {[...code].map((c, i) => (
      <i key={i}>{c}</i>
    ))}
  </>
);

// ---- who is here ----
function Seat({ p, me, host, talk }: { p: Person; me: boolean; host: boolean; talk: Talk }) {
  return (
    <li class={p.connected ? '' : 'away'} data-who={p.id} style={{ '--c': COLORS[p.color] }}>
      <i />
      <TalkMark talk={talk} />
      <b>{p.name}</b>
      <small>{[me && 'You', host && 'Host', !p.connected && 'Away'].filter(Boolean).join(', ')}</small>
    </li>
  );
}
/** On a small screen the room folds away under one button, and its code is in the bar at the top. */
export function Party({ s, room, v }: In & { v: Voice }) {
  const [open, setOpen] = useState(false);
  const n = room.players.length;
  return (
    <>
      {!s.spectating && <HomeTip />}
      <button id="roomfold" aria-expanded={open} aria-controls="party-room" onClick={() => setOpen(!open)}>
        {`Room · ${n} ${n === 1 ? 'player' : 'players'}`}
        <span aria-hidden="true">{open ? '▴' : '▾'}</span>
      </button>
      <div id="party-room" class={open ? 'open' : ''}>
        <div id="invite">
          <p>
            Room code<span id="crowd">{crowd(room)}</span>
          </p>
          <div class="tiles" id="bigcode">
            <Tiles code={s.code} />
          </div>
          <Copy id="copy" link={() => inviteLink(s.code)}>
            Copy invite link
          </Copy>
          <Copy id="copywatch" link={() => watchLink(s.code)}>
            Copy spectator link
          </Copy>
          {!s.spectating && <CastTv s={s} />}
          <button id="openroom" aria-haspopup="dialog" onClick={openRoomSettings}>
            Room settings
          </button>
          {/* During a call it would take the microphone from it on an iPhone. */}
          {!s.spectating && !v.on && (
            <button id="testvoice" aria-haspopup="dialog" onClick={openVoiceTest}>
              Test voice
            </button>
          )}
        </div>
        <ul id="seats" aria-label="Players">
          {room.players.map(p => (
            <Seat key={p.id} p={p} me={p.id === s.id} host={p.id === room.host} talk={v.talk(p.id)} />
          ))}
        </ul>
      </div>
      {(room.phase === 'pick' || room.phase === 'setup') && (
        <LobbyMessage
          key={s.code}
          text={room.lobbyMessage}
          save={!s.spectating && mayChange({ s, room }) ? text => s.send({ t: 'lobbyMessage', text }) : undefined}
        />
      )}
    </>
  );
}

// ---- choosing a game ----
/** A game's box, as on the shelf. Its art is our own file, bundled at build time. */
const Cover = ({ g, note, votes }: { g: Manifest; note: string; votes?: ComponentChild }) => (
  <>
    <div class="art" aria-hidden="true" dangerouslySetInnerHTML={{ __html: g.art }} />
    {g.author && (
      <i class="author">
        by <em>{g.author}</em>
      </i>
    )}
    <div class="caption">
      <b>{g.info.name}</b>
      <span>{g.info.tagline}</span>
      <small>
        {note}
        {votes}
      </small>
    </div>
  </>
);
/** Games by somebody else (Manifest.author) are folded away under a button, below ours. */
export function Pick({ s, room }: In) {
  const [open, setOpen] = useState(false);
  const host = mayChange({ s, room });
  const games = shelfOf(room);
  const others = games.filter(g => g.author);
  const shuffle = useMemo(() => new GameShuffle(), [s.code]);
  useLayoutEffect(() => {
    if (room.game) shuffle.see(room.game, room.settings);
  }, [shuffle, room.game, room.settings]);
  const canVote = !host && !s.spectating && !!room.votes;
  const othersCount = Object.values(room.votes ?? {}).filter(v => others.some(g => g.info.id === v)).length;
  const pick = (g: Manifest) => setUp(s, g);
  const ours = games.filter(g => !g.author);
  const surprise = () => {
    const game = shuffle.next(
      ours.map(g => g.info),
      headcount(room),
      info => picks(info).get(),
    );
    if (game) pick(ours.find(g => g.info === game)!);
  };
  const cover = (g: Manifest) => {
    const why = blocked(room, g.info);
    const turns = headcount(room) > g.info.players[1] ? ' · Take turns' : '';
    const id = g.info.id;
    const mine = room.votes?.[s.id] === id;
    const voters = room.players.filter(p => room.votes?.[p.id] === id);
    // One that doesn't fit still opens, to read how to play and set it up.
    return (
      <button
        key={id}
        class={why ? 'cover unfit' : 'cover'}
        disabled={!host && !canVote}
        aria-pressed={canVote ? mine : undefined}
        onClick={() => (host ? pick(g) : s.send({ t: 'vote', game: mine ? '' : id }))}
      >
        <Cover
          g={g}
          note={why || range(g.info.players) + turns}
          votes={(canVote || voters.length > 0) && <Ballot voters={voters} />}
        />
      </button>
    );
  };
  return (
    <div id="shelf">
      <div class="picktitle">
        <h2 id="pickhead">
          {host ? 'Choose a game' : room.host ? `${hostName(room)} is choosing a game` : 'Waiting for the host to join'}
        </h2>
        {host && ours.some(g => !blocked(room, g.info)) && (
          <button id="shuffle" title="Set up a random game. Try each one before repeating." onClick={surprise}>
            <Icon d="M2 5h2c5 0 7 10 12 10h2m-3-3 3 3-3 3M2 15h2c1.5 0 2.9-1 4-2.4M12 7.5C13 6 14.5 5 16 5h2m-3-3 3 3-3 3" />
            Shuffle
          </button>
        )}
        {room.phase === 'pick' && <QueueButton key={s.code + host} s={s} room={room} />}
      </div>
      <NextUp s={s} room={room} />
      {room.votes && headcount(room) > 1 && (
        <p id="votehint" role="status">
          {canVote
            ? room.votes[s.id]
              ? 'Pick another game to change your vote, or the same one to undo it.'
              : 'Vote for a game. Everyone can see your vote.'
            : standings(games, room.votes)}
        </p>
      )}
      <div class="covers">{ours.map(cover)}</div>
      {others.length > 0 && (
        <>
          <button id="othersfold" aria-expanded={open} aria-controls="others" onClick={() => setOpen(!open)}>
            Games by others{othersCount > 0 && ' · ' + voteCount(othersCount)}
            <span aria-hidden="true">{open ? '▴' : '▾'}</span>
          </button>
          <div id="others" class="covers" hidden={!open}>
            {others.map(cover)}
          </div>
        </>
      )}
      {host && !room.unlocked && <GameCode s={s} />}
    </div>
  );
}

// ---- setting it up ----
function learn() {
  const e = document.getElementById('howto')!;
  e.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  e.focus({ preventScroll: true });
}
const GEAR =
  'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06' +
  'a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4' +
  'a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15' +
  'a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06' +
  'a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68 1.65 1.65 0 0 0 10 3.17V3a2 2 0 1 1 4 0v.09' +
  'a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06' +
  'A1.65 1.65 0 0 0 19.4 9c.26.6.85 1 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z';
/**
 * Keyed by its game, so each one starts afresh. The page is about the game: its cover, what it is, and how to play.
 * Settings are in a dialog behind the gear, which everyone can open and only the host or an admin can change.
 */
export function Setup({ s, room, g }: In & { g: Manifest }) {
  const { info } = g;
  const host = mayChange({ s, room });
  const why = blocked(room, info);
  const turns = why ? '' : sitting(room, info);
  const key = same([room.settings, host]);
  const howto = useRef<HTMLElement>(null);
  const box = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const flush = useRef(() => {});
  useLayoutEffect(() => teach(howto.current!, info.name, partOf(g), () => room.settings), [key]);
  useLayoutEffect(() => {
    const box = howto.current!;
    return () => clear(box);
  }, []);
  // The match started, or the host changed, while it was open.
  useEffect(() => {
    if (room.phase !== 'setup') box.current?.close();
  }, [room.phase]);
  return (
    <>
      <button id="change" hidden={!host} onClick={() => s.send({ t: 'pick', game: '' })}>
        <svg viewBox="0 0 20 20" aria-hidden="true">
          <path
            d="M17 10H4m6-6-6 6 6 6"
            fill="none"
            stroke="currentColor"
            stroke-width="2.5"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
        </svg>
        Back to games
      </button>
      <div id="chosen">
        <Cover g={g} note={range(info.players)} />
        <div id="play">
          <div id="go">
            {host && (
              <button
                id="start"
                class="go"
                disabled={!!why}
                onClick={() => {
                  flush.current();
                  s.send({ t: 'start' });
                }}
              >
                {headcount(room) > 1 || why ? 'Start game' : 'Practice alone'}
              </button>
            )}
            {!host && (
              <p id="wait" role="status">
                {!room.host ? 'Waiting for the host to join' : why || `Waiting for ${hostName(room)} to start`}
              </p>
            )}
            <button
              id="gear"
              title="Settings"
              aria-label="Settings"
              aria-haspopup="dialog"
              onClick={() => {
                box.current!.showModal();
                setOpen(true);
              }}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path
                  d={GEAR}
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                />
              </svg>
            </button>
          </div>
          {host && why && (
            <p id="why" role="status">
              {why}
            </p>
          )}
          {turns && (
            <p id="turns" role="status">
              {turns}
            </p>
          )}
        </div>
        <p id="about">{info.about}</p>
        <div id="more">
          <button id="learn" onClick={learn}>
            How to play
          </button>
          <Journal room={room} />
          {room.phase === 'setup' && !!room.queue?.games.length && (
            <QueueButton key={s.code + host} s={s} room={room} />
          )}
        </div>
      </div>
      <GameSettings s={s} room={room} g={g} box={box} open={open} flush={flush} closed={() => setOpen(false)} />
      <article id="howto" tabIndex={-1} ref={howto} />
    </>
  );
}
