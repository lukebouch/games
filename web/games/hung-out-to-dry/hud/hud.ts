// What is written and drawn over the game. It only says what it is told, and keeps nothing about the match.
import * as rules from '../rules.ts';
import type { Steer } from '../flying/steer.ts';
import { board, result, raceCard } from './board.ts';
import { gauges, lineBox } from './gauges.ts';
import { Hints } from './hints.ts';
import { Layout } from './layout.ts';
import { LEARNING, RACE, RULE, flown } from './lesson.ts';
import { menuButton } from './menu.ts';
import { Signs, type Seen } from './signs.ts';
import { replaying } from '../../../shared/client/replay.ts';
import type { PerspectiveCamera } from 'three';
import type { Context } from '../../../kit/game.ts';
import { device, forDevice } from '../../../kit/input/device.ts';
import { el, replay, show, text } from '../../../kit/ui/dom.ts';
import { mount } from '../../../kit/ui/mount.ts';
import { Countdown, Intro } from '../../../kit/ui/parts.ts';

type Ctx = Context<rules.Settings, rules.Input>;
/** This frame, and what the server says is yours. */
type Now = Seen & { own: rules.Own };
type About = {
  canvas: HTMLCanvasElement;
  /** What draws it, and where that is. */
  cam: PerspectiveCamera;
  eye: { x: number; y: number; z: number };
  steer: Steer;
  who: (id: number) => string;
  /** How piece `i` of a line is dyed. */
  worn: (id: number, i: number, kind: number) => number;
};
/** Who someone looking on is shown, in words too, and whether that is chosen for them. */
type Watching = { id: number; what: string; auto: boolean };
/** 'good' is yours, 'bad' is a loss, 'quiet' is only read aloud, and the rest is only worth knowing. */
type Tone = 'good' | 'bad' | 'quiet' | '';
/** How long, in milliseconds, news is up, and anything else, and how to change who is watched. */
const NEWS = 1900;
const WORDS = 2600;
const EXPLAINED = 30_000;

export class Hud {
  private ctx: Ctx;
  private about: About;
  private learning = flown.get() < LEARNING;
  private layout: Layout;
  private signs: Signs;
  private line: ReturnType<typeof lineBox>;
  private card?: ReturnType<typeof raceCard>;
  private standing: ReturnType<typeof board>;
  private gauges: ReturnType<typeof gauges>;
  private final: ReturnType<typeof result>;
  private hints: Hints;
  private intro: ReturnType<typeof introduction>;
  private word = el('div', 'hd-word');
  /** Until you are back after a crash. */
  private wait = el('i', 'hd-ring');
  private back = el('div', 'hd-back', 'Back in ', this.wait);
  /** Where the mouse steers, where it flies straight, and how to have the game hold it. */
  private cross = el('div', 'hd-cross');
  private middle = el('div', 'hd-middle');
  private ask = el('div', 'hd-ask');
  private wordTill = 0;
  /** What was last delivered, how long your score shows it, and that what left the line went there. */
  private gained = 0;
  private gainTill = 0;
  private home = false;
  /** Something has been delivered. */
  private brought = false;
  private last = 0;
  private fuel = 1;
  private counted: boolean;
  private opened = performance.now();

  constructor(ctx: Ctx, about: About) {
    const { signal, stage, spectating } = ctx;
    const { word, back, middle, cross, ask } = this;
    this.ctx = ctx;
    this.about = about;
    this.counted = spectating;
    const root = el('div', 'hd-hud');
    const under = el('div', 'hd-tags');
    stage.append(root);
    root.append(under);
    this.layout = new Layout(root, under, spectating);
    this.signs = new Signs(under, ctx, about, this.learning);
    this.line = lineBox(root, signal);
    this.standing = board(root, ctx, about.who);
    const racing = ctx.settings.mode === rules.RALLY;
    if (racing) this.card = raceCard(root, signal);
    this.gauges = gauges(root, signal, racing);
    this.final = result(ctx, about.who);
    word.role = 'status';
    back.hidden = cross.hidden = middle.hidden = ask.hidden = true;
    root.append(word, back, middle, cross, ask);
    this.hints = new Hints(root, signal, about.steer, racing);
    this.intro = introduction(ctx, this.learning);
    menuButton(stage, signal);
  }

  /** One thing at a time, over the middle. */
  say(words: string, tone: Tone = '') {
    if (replaying()) return;
    const { word } = this;
    word.className = `hd-word ${tone}`;
    word.textContent = words;
    replay(word, 'on');
    this.layout.stale();
    this.wordTill = performance.now() + (tone ? NEWS : WORDS);
  }
  /** You delivered this many, which your score shows. */
  gain(n: number) {
    this.brought = this.home = true;
    if (replaying()) return;
    this.gained = n;
    this.gainTill = performance.now() + NEWS;
    this.say(`You delivered ${n}`, 'quiet');
  }

  // ---- every frame ----
  frame(width: number, height: number, seen: Now) {
    const now = performance.now();
    const dt = Math.min(0.1, (now - this.last) / 1000);
    const { snap, me, own } = seen;
    const { spectating } = this.ctx;
    this.last = now;
    this.layout.look(now, width, height);
    this.signs.frame(this.layout.room, dt, now, seen, this.brought);
    this.fly(!spectating && snap.phase !== 'over' ? me : null, seen, dt, now);
    const out = !spectating && snap.phase === 'play' && !me && own.out > 0;
    show(this.back, out);
    if (out) {
      text(this.wait, String(Math.ceil(own.out)));
      this.wait.style.setProperty('--f', (own.out / rules.OUT).toFixed(2));
    }
    if (now > this.wordTill) this.word.classList.remove('on');
    this.aim(width, height, !me && snap.phase === 'play');
  }
  /** What is left to your plane, if it is `up`, and which keys to try with it. */
  private fly(up: Seen['me'], { snap, own }: Now, dt: number, now: number) {
    const { steer } = this.about;
    this.gauges.show(up, own, !!up && up.fuel < this.fuel, now / 1000);
    if (up) {
      // The same on the buttons under a thumb.
      steer.mark('boost', Math.round(up.fuel * 50) / 50, up.dry);
      if (!snap.rally) steer.mark('fire', own.pins + Math.round(own.pinIn * 10) / 10, !own.pins);
      steer.mark('roll', Math.round((1 - up.roll / 1.5) * 25) / 25, up.roll > 0);
      if (snap.phase === 'play') this.hints.flew(up, own, dt);
      this.fuel = up.fuel;
    }
    this.hints.show((this.learning || !!snap.rally) && !!up && device() !== 'touch');
  }
  /** The crosshair, where the mouse steers. */
  private aim(width: number, height: number, down: boolean) {
    const { canvas, steer } = this.about;
    const { cross, middle, ask } = this;
    cross.hidden = middle.hidden = !steer.byMouse || down;
    ask.hidden = !steer.wantsMouse;
    text(ask, steer.prefs.mouse ? 'Click to steer with the mouse' : 'Click, then hold right-click to look around');
    canvas.style.cursor = cross.hidden ? '' : 'none';
    if (cross.hidden) return;
    const { x, y } = steer.crosshair;
    cross.style.transform = `translate(${(width / 2 + x).toFixed(1)}px,${(height / 2 + y).toFixed(1)}px)`;
  }

  // ---- whenever a view comes ----
  view(view: rules.View, watching: Watching, split?: string) {
    const { ctx, layout } = this;
    const over = view.phase === 'over';
    if (!view.rally && !this.counted && view.phase === 'play') {
      this.counted = true;
      flown.set(Math.min(99, flown.get() + 1));
    }
    const id = ctx.spectating ? watching.id : ctx.myId;
    const theirs = over ? undefined : view.players.find(p => p.id === id);
    this.standing.show(view, layout.rows, performance.now() < this.gainTill ? this.gained : 0);
    this.card?.show(view, theirs, split);
    this.line.show(view.rally ? null : (theirs ?? null), {
      dye: i => this.about.worn(id, i, +theirs!.kinds[i]),
      span: layout.span,
      on: layout.on,
      home: this.home || view.events.some(e => e.e === 'bank' && e.id === id),
      mine: !ctx.spectating,
    });
    this.home = false;
    if (ctx.spectating) ctx.hint(over ? '' : watching.what + this.howToWatch(watching.auto));
    this.broadcast(view, watching);
    ctx.marks(new Map(view.players.map(p => [p.id, { note: String(p.score) }])));
    this.intro.show(
      view.phase === 'ready'
        ? { left: Math.ceil(view.left), team: view.players.find(p => p.id === ctx.myId)?.team ?? rules.SOLO }
        : null,
    );
    this.final.show(view);
  }
  /** What a TV has beside the game. */
  private broadcast(view: rules.View, watching: Watching) {
    this.ctx.broadcast?.({
      phase: view.phase,
      title: watching.what,
      focus: watching.id,
      teams: view.teams,
      rows: view.players.map(p => ({
        id: p.id,
        name: this.about.who(p.id),
        color: rules.colorOf(p),
        stat: p.rally
          ? `${p.score} ${p.score === 1 ? 'gate' : 'gates'}`
          : `${p.score} points · ${p.kinds.length} in tow`,
      })),
    });
  }
  /** How to change who is watched is said for a while, and how to change it back for as long as that is so. */
  private howToWatch(auto: boolean) {
    if (!auto)
      return forDevice({
        keys: '. Space goes back to choosing for you.',
        pad: '. A goes back to choosing for you.',
        touch: '. Tap for the next.',
      });
    if (performance.now() - this.opened >= EXPLAINED) return '';
    return forDevice({ keys: '. Left and right change who you watch.', touch: '. Tap to change.' });
  }
}

/** Which team you are on and what it is all about, over the count to the start. */
function introduction({ stage, signal, spectating, settings }: Ctx, learning: boolean) {
  const racing = settings.mode === rules.RALLY;
  const rule = racing || learning || spectating;
  const lesson = racing ? RACE : RULE;
  return mount<{ left: number; team: number }>(
    stage,
    signal,
    ({ left, team }) => [
      rule || team >= 0
        ? Intro({
            over: team >= 0 ? `You are on the ${rules.TEAM_NAMES[team]} team` : undefined,
            name: rule ? lesson.name : '',
            tip: (learning || racing) && !spectating ? lesson.tip : '',
          })
        : null,
      Countdown({ left, from: 3 }),
    ],
    { cls: 'hd-intro' },
  );
}
