// The browser's side of treasure hunts: the clues and where they are, the sketch you hold, people digging, and what
// comes up.
import { still } from '../../../kit/canvas/motion.ts';
import { forDevice } from '../../../kit/input/device.ts';
import { Later } from '../later.ts';
import { unaided } from '../jumper.ts';
import type { Show, Shown, Stage } from '../parts.ts';
import type { Own, View } from '../protocol.ts';
import { landOf } from '../wildlife/land.ts';
import { About } from './about.ts';
import { CluesShown } from './clues-shown.ts';
import { Diggers } from './diggers.ts';
import { Easel } from './easel.ts';
import { Hatchlings } from './hatchlings.ts';
import { HolesShown } from './holes-shown.ts';
import { EARTH, carried, patch as drawPatch, whichOf } from './models.ts';
import { flutter, ran, scribble, unfold } from './sounds.ts';
import { REACH, met } from './told.ts';
import './style.css';

const press = () => forDevice({ keys: 'Press G', pad: 'Press Left', touch: 'Tap Take' });

export const showHunt: Show = stage => {
  const about = new About(stage);
  const later = new Later();
  const clues = new CluesShown(stage, about);
  const diggers = new Diggers(stage, about, later);
  const hatchlings = new Hatchlings(stage, about);
  const hand = new Hand(stage);
  const holes = new HolesShown(stage, about, later, (x, z, what) => {
    if (diggers.found(x, z, what)) hand.isMine = true;
  });
  let v: View | null = null;
  let patch: Own['patch'];
  let soil = EARTH;

  function read(next: View, own: Own) {
    const w = stage.world();
    const first = !v;
    v = next;
    if (!w) return;
    // Worked out now, before anything needs it.
    if (first) landOf(w);
    diggers.read(v);
    clues.read(v.clues, v.folk?.who ?? [], w, first);
    holes.read(v.holes, first);
    holes.readOut(v.heaved, first);
    if (own.patch && own.patch[0] !== patch?.[0]) soil = about.soilAt(own.patch[0], own.patch[2]);
    patch = own.patch;
    hand.hold(own.sketch ?? null, holes);
    hatchlings.read(v.mothers);
  }
  /** What there is to do here, in words. */
  function ask() {
    const me = stage.me();
    if (!me || !v || me.perch || !unaided(me) || diggers.amDigging) return null;
    const near = (x: number, y: number, z: number) =>
      Math.hypot(x - me.x, z - me.z) < REACH && Math.abs(y - me.y) < 1.5;
    if (!me.swim && (holes.canDig(near) || (patch && near(...patch)))) return `${press()} to dig`;
    return hand.hasSketch && clues.canSwap(me) ? `${press()} to swap your sketch for this one` : null;
  }

  return {
    is: 'hunt',
    view: read,
    frame(dt, at, part) {
      const tick = at + part;
      holes.setTick(tick);
      hand.easel.frame(dt);
      later.frame(dt);
      diggers.frame(dt, tick);
      hatchlings.frame(dt);
      clues.frame(dt);
      holes.frame(dt);
    },
    seat: id => diggers.seat(id, v),
    hang: id => diggers.hang(id),
    air: () => diggers.air(),
    idle: () => diggers.amDigging,
    wear(id, r) {
      diggers.wear(id, r);
      if (v?.sketched.includes(id)) carried(r);
    },
    draw(now, light, at) {
      if (!v) return;
      const { things } = stage.field;
      const clock = still() ? 0 : now;
      clues.draw(clock);
      holes.draw(clock);
      things.light = light;
      holes.drawOut(clock);
      if (patch && !holes.isAt(patch[0], patch[2]))
        drawPatch(things.rig.reset().move(patch[0], patch[1], patch[2]), soil, whichOf(patch[0], patch[2]));
      hatchlings.draw(clock, at);
      things.light = light;
    },
    ask,
    blocks(ox, oy, oz, dx, dy, dz) {
      const m = v && met(v.clues, ox, oy, oz, dx, dy, dz);
      return m && m.f;
    },
    /** Paper makes no clang. */
    soft: at => clues.isAt(at),
  } satisfies Shown;
};

/** What you hold: numbers as in told.ts Mine, with none in them for one whose ink has run. */
class Hand {
  /** You have just dug up what it led to. */
  isMine = false;
  readonly easel: Easel;
  private held: readonly number[] | null = null;
  private readonly stage: Stage;
  constructor(stage: Stage) {
    this.stage = stage;
    this.easel = new Easel(stage.hud, stage.signal, () => stage.tell(scribble, -0.4, 0.5));
  }
  get hasSketch() {
    return !!this.held?.length;
  }
  hold(now: readonly number[] | null, holes: HolesShown) {
    const was = this.held;
    if (now === was || (now && was && now.length === was.length && now.every((n, i) => n === was[i]))) return;
    const { tell } = this.stage;
    this.held = now;
    this.easel.show(now, this.stage.world());
    const me = this.stage.me();
    if (now?.length) tell(unfold, -0.3, 0.9);
    else if (now) tell(ran, 0, 0.8);
    else if (was?.length && me) {
      // It is of no use once somebody has been there, unless that was you.
      if (holes.isAt(was[6], was[8], true) && !this.isMine) tell(ran, 0, 0.7);
      else tell(flutter, -0.3, 0.6);
    }
    this.isMine = false;
  }
}
