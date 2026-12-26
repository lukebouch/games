// The browser's side of the days: the sky as it is now, all that falls out of it, lightning, rainbows, and what the
// weather sounds like.
import { Color } from 'three';
import { still } from '../../../kit/canvas/motion.ts';
import { saving } from '../../../kit/canvas/battery.ts';
import { clamp } from '../../../kit/math.ts';
import type { Sky } from '../../../engine/heavens.ts';
import type { World } from '../../../engine/world.ts';
import type { Show, Shown, Stage } from '../parts.ts';
import type { View } from '../protocol.ts';
import { PIECE } from '../sounds.ts';
import { gloom } from '../tempest/gloom.ts';
import { Bow } from './bow.ts';
import { DAYS, type Day } from './days.ts';
import { Deck } from './deck.ts';
import { Falling, type Kind } from './falling.ts';
import { Hold } from './hold.ts';
import { darken, gather, lightUp, thin } from './passing.ts';
import { Shelter } from './roofs.ts';
import { Skyline } from './sky.ts';
import { blowing, raining } from './sounds.ts';
import { Storm } from './storm.ts';
import { amount, turned } from './today.ts';

/** How much more cloud than on a fine day it takes for it to close over, and to cover the sky (days.ts Look). */
const THIN = 0.1;
const THICK = 0.24;
/** Wind like this on a day without snow may bring a twister. */
const BLOWY = 1.3;
/** Seconds of the hardest rain that it takes to wash the paint pale. */
const WASH = 12;
/** How hard it has to rain and to blow to be heard. */
const PATTERS = 0.04;
const HOWLS = 1.25;
/** How many drops and leaves there are to save the battery, and for those who asked for less motion. */
const SAVING = 0.5;
const STILL = 0.45;
const WHITE = new Color('#ffffff');

export const showSkies: Show = stage => new SkiesShow(stage);

class SkiesShow implements Shown {
  private readonly stage: Stage;
  /** The match these are for: its world, and which of DAYS it is played on. */
  private on: Match | null = null;
  private readonly falls = new Map<Kind, Falling>();
  private storm: Storm | null = null;
  private bow: Bow | null = null;
  private deck: Deck | null = null;
  private readonly hold = new Hold();
  private readonly hue = new Color();
  /** Seconds that have gone by here, and until the next piece of the rain's and the wind's sound. */
  private time = 0;
  private patter = 0;
  private gale = 0;
  /** How far the rain has washed the paint out by now. It takes it a while, and what is gone is gone. */
  private soaked = 0;

  constructor(stage: Stage) {
    this.stage = stage;
  }

  frame(dt: number, tick: number, part: number) {
    const v = this.stage.view();
    const w = this.stage.world();
    if (!v || !w?.heavens) return;
    this.time += dt;
    const on = this.on?.world === w && this.on.day === DAYS[v.sky[0]] ? this.on : this.begin(v, w);
    const { day, roof } = on;
    const { field, me } = this.stage;
    const u = turned(day, v.sky[1], leftOf(v, this.stage));
    const rain = amount(day, 'rain', u);
    const wind = amount(day, 'wind', u);
    const bolts = amount(day, 'bolts', u);
    const lit = this.storm?.step(v, w, roof, tick + part, bolts, this.time) ?? 0;
    const s = this.skyNow(on.line, u, lit, bolts);
    if (v.phase === 'play') this.soaked = Math.min(1, this.soaked + (rain * dt) / WASH);
    field.skies(s, this.soaked);
    const eye = field.cam.position;
    this.deck?.show(eye, clamp((s.weather.x - THIN) / (THICK - THIN), 0, 1), s.shade, s.cream, field.clock);
    this.bow?.show(eye, w.sun, amount(day, 'bow', u));
    const inside = this.hold.board(v, me());
    this.rainDown(dt, on, u, s, inside);
    this.patter -= dt;
    this.gale -= dt;
    if (v.phase !== 'over') this.sing(rain, wind, inside || roof.at(eye.x, eye.z) > eye.y + 0.3);
  }

  /** Another match: whatever its day may bring is made ready. */
  private begin(v: View, w: World): Match {
    const day = DAYS[v.sky[0]];
    const { falls } = this;
    const { stage } = this.stage.field;
    this.on = { world: w, day, line: new Skyline(day), roof: new Shelter(w) };
    this.storm?.reset();
    this.soaked = 0;
    for (const f of falls.values()) f.dispose();
    falls.clear();
    const brings = (k: 'rain' | 'snow' | 'drift' | 'bolts' | 'bow') => most(day, k) > 0;
    if (brings('rain')) falls.set('rain', new Falling('rain', stage));
    if (brings('snow')) falls.set('snow', new Falling('snow', stage));
    if (brings('drift')) {
      const kind = day.season === 'spring' ? 'petals' : 'leaves';
      falls.set(kind, new Falling(kind, stage));
    }
    if (brings('bolts')) this.storm ??= new Storm(this.stage);
    if (brings('bow')) this.bow ??= new Bow(stage);
    const twisters = (day.look.wind ?? 1) >= BLOWY && !day.white;
    if (most(day, 'cover') > THIN || twisters) this.deck ??= new Deck(stage);
    return this.on;
  }

  /** The day's sky turned as far as `u`, with whatever comes over it. `lit` is how bright a flash is. */
  private skyNow(line: Skyline, u: number, lit: number, bolts: number): Sky {
    const s = line.at(u);
    thin(s, this.stage.field.cam.position.y);
    if (lit) lightUp(s, lit);
    // A day that has its storm by now needs no other.
    const more = gloom.gathers * (1 - Math.min(1, bolts * 3));
    if (more > 0) gather(s, more);
    if (gloom.value > 0) darken(s, gloom.value);
    return s;
  }

  /** Moves all that falls and blows about. `inside` is whether they stand in the plane, which it stays out of. */
  private rainDown(dt: number, { day, roof }: Match, u: number, s: Sky, inside: boolean) {
    const eye = this.stage.field.cam.position;
    const few = (saving() ? SAVING : 1) * (still() ? STILL : 1);
    const wind = amount(day, 'wind', u);
    this.hue.copy(s.air).lerp(WHITE, 0.35);
    for (const [kind, it] of this.falls) {
      let much: number;
      if (kind === 'rain' || kind === 'snow') {
        it.tint(this.hue);
        much = amount(day, kind, u);
      } else {
        much = still() ? 0 : amount(day, 'drift', u);
      }
      it.step(Math.min(dt, 0.05), much * few, eye, wind, roof, inside ? this.hold.has : null);
    }
  }

  /** Rain and wind are heard piece by piece, each as hard as it goes on by then. `under` is under a roof. */
  private sing(rain: number, wind: number, under: boolean) {
    const { tell } = this.stage;
    if (rain > PATTERS && this.patter <= 0) {
      this.patter = PIECE / 2;
      tell(raining(rain, under), 0, 0.7);
    }
    if (wind > HOWLS && this.gale <= 0) {
      this.gale = PIECE / 2;
      tell(blowing(wind), 0, 0.7);
    }
  }
}

type Match = { world: World; day: Day; line: Skyline; roof: Shelter };

/** The most there is of something on a day, before its weather turns or after. */
const most = ({ look, turns }: Day, k: 'rain' | 'snow' | 'drift' | 'bolts' | 'bow' | 'cover') =>
  Math.max(look[k] ?? 0, turns?.look[k] ?? 0);
/** Seconds of play left, for a day to turn by. */
function leftOf(v: View, { left }: Stage): number {
  if (v.phase === 'ready') return Infinity;
  return v.phase === 'play' ? left() : 0;
}
