import './style.css';
import './load.css';
import './touch.ts'; // says whether a finger is used, before any game has loaded
import { render, type ComponentChild } from 'preact';
import { onKey } from '../../kit/input/guard.ts';
import { same, text } from '../../kit/ui/dom.ts';
import { CODE, ROOM_SETTINGS, SMALL, TICK, liveOf, type RoomView, type Setting, type Settings } from '../protocol.ts';
import * as A from './audio.ts';
import { Ahead } from './ahead.ts';
import { Restarting, Update, refresh, reloadNow } from './update.tsx';
import { drawDeploy, followDeploys, swapping } from './deploy.tsx';
import { drawCheck, untold } from './check.tsx';
import { helped } from './help.tsx';
import { contain } from './contain.ts';
import { BUILD, comingBack, updated } from './fresh.ts';
import { benched, crowd, hostName, inGame, moved } from './facts.ts';
import type { Manifest } from './game.ts';
import { gameOf, partOf } from './games.ts';
import { drawHeirs, handOver } from './heirs.tsx';
import { drawPictures, onPictures, picturing } from './howto.tsx';
import { joinScreen, showCode } from './join.ts';
import { inviteLink, watchLink } from './links.ts';
import { Party, Pick, Setup } from './lobby.tsx';
import { End, Roster } from './match.tsx';
import { lastRoom, names, roomPicks, tokens, tvMemory } from './memory.ts';
import { menu, onView } from './menu.ts';
import { followOverlays } from './overlays.ts';
import { hasPad, onPad } from './pad.ts';
import { $ } from './page.ts';
import { Play } from './play.ts';
import { Session } from './session.ts';
import { drawRoomSettings } from './settings.tsx';
import { MUTE_KEY } from './call.tsx';
import { ANSWER_KEY, askers, drawAsks, howToAnswer, openAsks } from './asks.tsx';
import { MUTES, closeOptions, drawOptions, gameOptions, openOptions } from './options.tsx';
import { Title, Tools, pageName } from './toolbar.tsx';
import { LOBBY, onVolume, toggleMute, useVolume } from './volume.ts';
import { Voice } from './voice.ts';
import { closeVoiceTest } from './voicetest.tsx';
import { newRoom, offerCode, tried } from './unlock.tsx';
import { Waiting } from './waiting.tsx';
import { Pair, hidePointer, onTv, pressToFill, stayAwake } from './tv.tsx';
import { catchAll, flush, reportTo } from './report.ts';
import { resting } from './resting.ts';
import { capped, ease, saving } from '../../kit/canvas/battery.ts';
import { FrameCounter } from './frameRates.ts';
import { device } from './device.ts';
import * as probe from './probe.ts';
import { drawing } from '../../kit/three/quality.ts';
import { FPS_KEY, countFrame, fpsShown, toggleFps } from './fps.ts';

catchAll();

const now = () => performance.now() / 1000;
const s = new Session(
  {
    // Which room, so that Cloudflare can tell which server has it (web/edge). Who they are is only said once connected.
    open: small => {
      const room = CODE.test(s.code) ? `${small ? '&' : '?'}room=${s.code}` : '';
      return new WebSocket(location.origin.replace(/^http/, 'ws') + (small ? SMALL : '/ws') + room);
    },
    now,
    later: (run, ms) => void setTimeout(run, ms),
    tokens,
    tv: tvMemory,
    roomSettings: roomPicks.get,
    clock: { reset: A.resetClock, sample: A.clockSample },
    updating: swapping,
    lasting: () => play.lasting && !play.loading,
  },
  {
    changed: draw,
    entered,
    room: update,
    view: (v, own) => play.seen(v, own),
    news: t => play.feed(t),
    call: (c, relay) => voice.joined(c, relay),
    nocall: (refused, wait) => voice.turned(refused, wait),
    signal: (from, c, data) => voice.heard(from, c, data),
    tune: (match, o) => probe.setTune(`${s.code}/${match}`, o),
    help: h => helped(h, s, voice, () => reloadNow(s)),
    unlocked: (code, result) => tried(s, code, result),
    adrift: () => play.banner('Reconnecting…'),
    left,
  },
);
const play = new Play(s, roster, draw, of => voice.hearing(of), { give: gameOptions, open: openOptions });
const ahead = new Ahead(id => {
  const g = gameOf(id);
  return g && partOf(g);
});
const voice = new Voice({
  send: m => s.send(m),
  changed: draw,
  tell: t => {
    s.tell(t);
    play.feed(t);
  },
  spoke: () => s.touched(),
});
s.name = names.get();
reportTo(
  () => s.connected,
  m => s.send(m),
);

const blur = () => (document.activeElement as HTMLElement | null)?.blur();
/**
 * Back on a new connection, as the same player in the same room: until its first word, the game on screen may carry on.
 */
let again = false;
let pendingBuild = '';
function entered(back: boolean, restarted: boolean) {
  // For a room, wait for its first snapshot unless the server explicitly restarted.
  if (refresh(s, s.build, restarted)) return;
  untold();
  newRoom();
  flush();
  // The server kept their place in the call, so the call goes on. They may have left it meanwhile.
  if (!s.spectating && !s.quick) {
    if (back) voice.again();
    else voice.entered(s.code, s.name);
  }
  again = back && play.lasting;
  if (!again) play.close(); // otherwise it waits for the room, to see whether it can carry on
  // A TV's address stays /tv, so that it can be bookmarked.
  if (s.quick) history.replaceState(null, '', location.pathname);
  else if (!s.isTv) {
    history.replaceState(null, '', s.spectating ? watchLink(s.code) : inviteLink(s.code));
    lastRoom.set(s.code);
  }
  document.body.toggleAttribute('data-watching', s.spectating);
  const pairing = s.isTv && !s.code;
  if (!s.waiting && !pairing) return;
  useVolume(LOBBY);
  A.stopMusic(); // the room may have just closed
  document.body.dataset.game = '';
  document.body.dataset.screen = pairing ? 'pair' : 'waiting';
  blur();
}
/** The host, or an admin, hears of each new person asking to join the call, wherever they are. */
function tellAskers(room: RoomView, was: RoomView | null) {
  const asking = askers(s).filter(p => !was?.players.some(q => q.id === p.id && q.asking));
  if (!asking.length) return;
  A.effect(A.joinSound, room.clock);
  const names = asking.map(p => p.name).join(' and ');
  s.notice = `${names} ${asking.length === 1 ? 'asks' : 'ask'} to join the call. ${howToAnswer()}`;
  play.feed(s.notice);
}
/** Says what the host, or an admin, changed partway through a match. */
function tellChanges(g: Manifest, room: RoomView, was: RoomView) {
  const by = room.setBy ?? room.host;
  const who = by === s.id ? 'You' : (room.players.find(p => p.id === by)?.name ?? hostName(room));
  const changed = (settings: [string, Setting][], before: Settings, after: Settings) => {
    for (const [k, { label, options }] of settings) {
      const words = before[k] !== after[k] && options.find(o => o[0] === after[k])?.[1];
      if (words) play.feed(`${who} set ${label} to ${words}`);
    }
  };
  changed(liveOf(g.info.settings), was.settings, room.settings);
  changed(Object.entries(ROOM_SETTINGS), was.roomSettings, room.roomSettings);
}
/** Puts the game on screen, or keeps the one that is there. */
function showGame(g: Manifest, room: RoomView, was: RoomView | null, back: boolean) {
  if (back && play.resume(room)) return;
  // Someone given a seat partway through stops watching and plays.
  const seated = !!was && benched(was, s.id) !== benched(room, s.id);
  if (play.on && was?.matches === room.matches && !seated) return;
  play.open(g);
  if (room.phase === 'match' && !s.spectating && benched(room, s.id))
    play.feed('Every seat is taken, so you’re watching. Whoever watched goes first next match.');
}
function update(room: RoomView, was: RoomView | null) {
  wake();
  if (room.phase !== 'match' && (!was || was.phase === 'match') && refresh(s, pendingBuild || s.build)) return;
  // An admin's render switches hold for the match they were set in.
  probe.inMatch(room.phase === 'match' ? `${s.code}/${room.matches}` : '');
  if (was && room.players.some(p => !was.players.some(q => q.id === p.id))) A.effect(A.joinSound, room.clock);
  // Before the music, which isn't fetched where it is turned off.
  // The game's levels while it is played; the lobby's from its result screen on.
  useVolume(room.phase === 'match' ? room.game : LOBBY);
  if (!s.quick) voice.saw(room, s.id);
  tellAskers(room, was);
  offerCode(s, room);
  A.setCues(room.music);
  const g = inGame(room) ? gameOf(room.game) : undefined;
  const { dataset } = document.body;
  dataset.screen = g ? 'game' : 'lobby';
  dataset.phase = room.phase;
  dataset.game = g?.info.id ?? '';
  if (moved(was, room)) {
    closeOptions();
    scrollTo(0, 0);
    $('lobby').scrollTop = 0;
    blur();
  }
  const back = again;
  again = false;
  if (g && was && inGame(was) && was.matches === room.matches) tellChanges(g, room, was);
  play.saw(room);
  ahead.saw(room);
  if (g) {
    closeVoiceTest(); // it has the microphone
    showGame(g, room, was, back);
  } else play.close();
}
function left() {
  if (s.incompatible) refresh(s, s.build);
  else if (pendingBuild) refresh(s, pendingBuild);
  lastRoom.set(s.code); // the hour counts from leaving
  ease(false); // it was asked for in that room
  closeOptions();
  useVolume(LOBBY);
  voice.leftRoom();
  A.stopMusic();
  play.close();
  ahead.saw(null);
  document.body.dataset.screen = 'join';
  delete document.body.dataset.watching;
  if (document.fullscreenElement) void document.exitFullscreen();
  showCode();
}
function leave() {
  history.replaceState(null, '', location.pathname);
  s.leave();
}

/** A screen that only watches is left alone, so it shouldn't go to sleep. */
const awake = () => stayAwake(s.isTv || (s.spectating && s.joined));
document.addEventListener('visibilitychange', awake);
// The network is back, or the page is looked at again after a sleep that may have taken its connection with it.
addEventListener('online', () => s.nudge());
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') s.nudge();
});
hidePointer();
followOverlays();

// ---- drawing ----
const put = (id: string, what: ComponentChild) => render(what, $(id));
function draw() {
  const { room } = s;
  text($('error'), s.error);
  text($('notice'), s.notice);
  put('restart', <Restarting s={s} />);
  awake();
  if (!onTv()) drawCheck(s);
  if (s.isTv && !s.code) put('pair', <Pair s={s} />);
  // Back from a reconnect, what was there stays until the first word of the room.
  if (s.joined && !s.waiting && !room) return;
  document.title = pageName(s);
  drawOptions(s, voice);
  drawAsks(s);
  drawRoomSettings(s);
  put('title', <Title s={s} place={play.place} />);
  put('tools', <Tools s={s} v={voice} handOver={handOver} leave={leave} />);
  if (s.waiting) put('waiting', <Waiting s={s} />);
  drawHeirs(s);
  put('update', <Update s={s} build={pendingBuild || s.build} />);
  drawDeploy();
  if (!room) return;
  if (!s.quick) {
    const g = gameOf(room.game);
    put('party', <Party s={s} v={voice} room={room} />);
    put('pick', <Pick s={s} room={room} />);
    put('setup', g && <Setup key={g.info.id} s={s} room={room} g={g} />);
  }
  put('end', <End s={s} room={room} />);
  text($('gamecrowd'), crowd(room));
  roster();
}
let listed = '';
/** Games mark players as often as they like, so this only draws when something differs. */
function roster() {
  if (!s.room) return;
  const key = same([s.room.players, play.marks, s.id, s.spectating, s.room.players.map(p => voice.talk(p.id))]);
  if (key === listed) return;
  listed = key;
  put('roster', <Roster s={s} v={voice} room={s.room} marks={play.marks} />);
}
followDeploys(build => {
  pendingBuild = build === BUILD ? '' : build;
  if (build) s.build = build; // the page can change under a connection that stays
  if (!refresh(s, build)) put('update', <Update s={s} build={pendingBuild || s.build} />);
});
if (onTv()) {
  document.body.dataset.tv = '';
  document.body.dataset.screen = 'pair';
  pressToFill();
  A.startAudio(); // silent until something is pressed
  s.showTv(comingBack()?.code); // back to the room it showed before reloading itself
  draw();
} else {
  for (const e of document.querySelectorAll<HTMLElement>('.built')) text(e, updated());
  draw();
  joinScreen(s);
}

/** `drawn` is whether what the game draws on was sent this match; `reports` how many FPS reports went before. */
let counter: { code: string; match: number; frames?: FrameCounter; drawn?: boolean; reports: number } | undefined;
document.addEventListener('visibilitychange', () => {
  counter = undefined;
});
function reportFrames(ms: number) {
  const room = s.room;
  if (document.hidden || !s.connected || room?.phase !== 'match' || !room.seated?.includes(s.id)) {
    counter = undefined;
    return;
  }
  const match = room.matches;
  if (!counter || counter.code !== s.code || counter.match !== match) {
    counter = { code: s.code, match, reports: 0 };
    s.send({ t: 'device', match, ...device() });
  }
  // A loading card stutters, and nobody is playing yet.
  if (play.loading) {
    counter.frames = undefined;
    return;
  }
  if (!counter.frames) {
    counter.frames = new FrameCounter(ms);
    probe.restart();
    return;
  }
  const rates = counter.frames.frame(ms);
  if (!rates) return;
  s.send({ t: 'fps', match, ...rates, ...drawing(ms), ...probe.detail() });
  // Said again with what the game draws on, once the refresh rate can be guessed, or after half a minute without.
  const more = !counter.drawn && probe.canvas();
  if (more && (more.hz || ++counter.reports >= 6)) {
    counter.drawn = true;
    s.send({ t: 'device', match, ...device(), ...more });
  }
}

/**
 * Every refresh of the screen is drawn, however fast it is, up to the player's FPS cap. The battery saver draws about
 * 30 a second.
 */
const SAVING = 25;
let last = performance.now();
let owed = 0;
let paced = last;
/**
 * Whether the FPS cap lets this refresh be drawn. Keeps to the cap on average where it doesn't divide the screen's
 * rate, as 60 does 144 Hz.
 */
function due(ms: number, cap: number) {
  const gap = 1000 / cap;
  const since = ms - paced;
  if (since >= 0 && since < gap - 1) return false; // a millisecond early is close enough, as refreshes jitter
  paced = since >= gap && since < gap * 2 ? ms - (since % gap) : ms;
  return true;
}
const menus = contain();
const pictures = contain();
function frame(ms: number, rested: boolean) {
  if (rested) last = ms - TICK * 1000; // as if it had been drawing all along
  if (saving() && ms - last < SAVING && ms >= last) return;
  const cap = capped();
  if (cap && !due(ms, cap)) return;
  const interval = Math.max(0, ms - last);
  const dt = Math.min(0.1, interval / 1000);
  const busy = performance.now();
  last = ms;
  owed += dt;
  countFrame(ms);
  reportFrames(ms);
  menus(() => menu(ms / 1000));
  pictures(() => drawPictures(ms / 1000));
  // Also while it reconnects, so that you can still look around, and move for as long as that can be guessed at.
  for (; owed >= TICK; owed -= TICK) {
    if (s.room?.phase === 'match' && s.joined) play.tick();
  }
  play.frame(now(), dt, owed / TICK);
  probe.frame(interval, performance.now() - busy);
}
/** With no game, moving picture, controller or FPS counter, it rests: keys, clicks and messages don't wait for a frame. */
const wake = resting(() => play.on || picturing() || hasPad() || fpsShown(), frame);
onPictures(wake);
addEventListener('gamepadconnected', wake);
setInterval(() => s.sync(), 2000);

// ---- everywhere ----
onKey(
  new AbortController().signal,
  Object.fromEntries(
    Object.entries(MUTES).map(([code, ch]) => [
      code,
      () => {
        if (!s.joined) return false;
        toggleMute(ch);
      },
    ]),
  ),
  { buttons: true },
);
onVolume(draw);
onKey(
  new AbortController().signal,
  {
    [MUTE_KEY]: () => {
      if (!voice.on) return false;
      voice.toggleMute();
    },
  },
  { buttons: true },
);
onKey(new AbortController().signal, { [ANSWER_KEY]: () => openAsks(s) }, { buttons: true });
onKey(new AbortController().signal, { [FPS_KEY]: toggleFps }, { buttons: true });
onView(() => openAsks(s));
// Anything done here says they haven't forgotten they are in a room, as does talking in its call.
for (const e of ['pointerdown', 'keydown', 'wheel'])
  addEventListener(e, () => s.touched(), { capture: true, passive: true });
addEventListener(
  'pointermove',
  e => {
    if (e.movementX || e.movementY) s.touched();
  },
  true,
);
onPad(() => s.touched());
addEventListener('gamepadconnected', e => {
  if (e.gamepad.mapping !== 'standard') s.tell('This browser can’t read your controller. Try another browser.');
});
addEventListener('click', e => {
  if ((e.target as Element).closest?.('button')) A.click();
});
document.addEventListener('fullscreenchange', draw);
