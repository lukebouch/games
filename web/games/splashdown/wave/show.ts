// What the browser draws, plays and says of the great wave.
import { still } from '../../../kit/canvas/motion.ts';
import { seeded } from '../../../kit/math.ts';
import { TICK } from '../../../shared/protocol.ts';
import { groundAt, type World } from '../../../engine/world.ts';
import type { Mine, Show, Shown, Stage } from '../parts.ts';
import type { Hang } from '../screen/given.ts';
import { seaAt, type Tide } from '../sea/surface.ts';
import { want } from '../sound/moments.ts';
import { Afloat } from './afloat.ts';
import { Noises } from './noises.ts';
import { peril } from './peril.ts';
import { PIECE } from './sounds.ts';
import { Surf } from './surf.ts';
import { DRY } from './tide.ts';
import { EVERY } from './wave.ts';
import { Wrack } from './wrack.ts';

/** Anyone who gets here later than this, in seconds, isn't told it is coming. */
const NEWS = 25;
/** Seconds after which there is no more danger. */
const PAST = 90;
/** For how long before it gets to somebody nothing else is said to them, in seconds. */
const SOON = 20;
/** Seconds after it sets off that it has got to every shore. */
const ARRIVED = 45;
/**
 * How much of a threat it has to be before it has the music (peril.ts), seconds that takes to die away from its height,
 * so that a lull between two waves doesn't end it, and how far eyes are above feet.
 */
const FEARED = 0.08;
const CALMS = 9;
const EYES = 1.6;

/** Something to say to whoever it would reach where they are, or null, and whether that can't wait. */
type Warning = { says: string | null; urgent: boolean };
const NOTHING: Warning = { says: null, urgent: false };

/** Which way it comes from, in words. `way` is where it goes, x to the east and z to the south. */
function whence([x, z]: readonly [number, number]) {
  const ns = z < -0.4 ? 'south' : z > 0.4 ? 'north' : '';
  const ew = x < -0.4 ? 'east' : x > 0.4 ? 'west' : '';
  return ns && ew ? `${ns}-${ew}` : ns || ew;
}

export const showWave: Show = stage => new WaveShow(stage);

class WaveShow implements Shown {
  private readonly stage: Stage;
  private readonly noises: Noises;
  private readonly afloat: Afloat;
  private surf: Surf | null = null;
  /** What the last one left along the shore. */
  private wrack: Wrack | null = null;
  /** Seconds since the start, and when the next piece of its sound is due. */
  private time = 0;
  private next = 0;
  /** How much of a threat it is, for the music. */
  private fear = 0;

  constructor(stage: Stage) {
    this.stage = stage;
    this.noises = new Noises(stage);
    this.afloat = new Afloat(stage);
  }

  frame(dt: number, tick: number, part: number) {
    const { stage } = this;
    const v = stage.view();
    const told = v?.wave;
    const world = stage.world();
    this.time += dt;
    if (this.surf && this.surf.id !== told?.[0]) this.end();
    if (!told?.length) {
      this.wrack?.move(dt, null, () => true);
      return;
    }
    if (!world) return;
    const [id, start, from, size] = told;
    // Whoever is playing is a little ahead of the match as the rest of it is drawn, and so is the water round them.
    const mine = stage.me()?.tide;
    const due = Math.max(0, mine ? mine.t - 1 + part : tick + part - start);
    const surf = this.surf ?? this.begin(world, { id, from, size, t: due });
    const drawn = surf.frame(dt, due, world);
    if (surf.map) this.wrack ??= new Wrack(world, surf.scout, surf.rnd);
    if (!drawn) return;
    const next = surf.run.after(surf.step + 1);
    this.wrack?.move(
      dt,
      c => next?.level[c] !== DRY,
      c => !!surf.been[c],
    );
    if (v?.phase !== 'play') return;
    if (this.time > this.next) {
      this.next = this.time + PIECE / 2;
      this.noises.play(surf);
      this.fear = Math.max(this.threat(surf), this.fear - PIECE / 2 / CALMS);
    }
    // By the camera, as all the music goes, so that whoever watches someone hears what is coming for them.
    if (this.fear > FEARED) want('wave', this.fear);
  }

  private begin(w: World, tide: Tide) {
    const surf = new Surf(this.stage, w, tide, seeded(tide.id));
    this.surf = surf;
    this.wrack = null;
    this.fear = 0;
    this.noises.begin(surf.seconds);
    if (surf.seconds < NEWS)
      this.stage.news(
        `A great wave is coming for the ${whence(surf.way)} shore. Off the beach, everybody, and up somewhere high.`,
        true,
      );
    return surf;
  }

  private end() {
    this.surf?.end();
    this.surf = null;
    this.wrack?.move(0, null, () => true);
    this.afloat.clear();
  }

  private threat({ map, run, scout, seconds, step, t }: Surf) {
    const { x, y, z } = this.stage.field.cam.position;
    return map && seconds < PAST ? peril(scout, run.after(step), t, x, y - EYES, z) : 0;
  }

  /** You, while it has you off your feet. */
  private tumbled(): Mine | null {
    const m = this.stage.me();
    return m && (m.tumble?.t ?? -1) >= 0 ? m : null;
  }

  air() {
    const m = this.tumbled();
    const w = this.stage.world();
    if (!m || !w) return null;
    // From a little way back and clear of the water, or there would be nothing to see but foam.
    const water = seaAt(w, m.x, m.z, m.tide);
    const eye = m.y + EYES;
    return {
      yaw: 0,
      roll: Math.sin(this.time * 3.1) * 0.16,
      up: Math.max(0.7, (water?.y ?? eye) + 1.1 - eye),
      back: 4.2,
    };
  }

  hang(id: number): Hang | null {
    const { stage, time } = this;
    const has = id === stage.myId ? !!this.tumbled() : !!stage.view()?.tumbling.includes(id);
    if (!has) return null;
    if (still()) return { yaw: id, pitch: -1.2, roll: 0 };
    return {
      yaw: time * 2.3 + id,
      pitch: -1.3 + Math.sin(time * 4.1 + id) * 0.9,
      roll: Math.sin(time * 5.3 + id * 2) * 1.2,
      hands: [
        [-0.55, 0.9 + 0.3 * Math.sin(time * 9), -0.25],
        [0.55, 0.9 + 0.3 * Math.cos(time * 8), -0.25],
      ],
    };
  }

  draw(now: number) {
    const { stage, surf } = this;
    const { field } = stage;
    const w = stage.world();
    if (!w) return;
    const { rig } = field.things;
    const sees = (x: number, y: number, z: number, r: number) => field.inView(x, y, z, r);
    this.wrack?.draw(rig, field.cam.position, stage.now(), sees);
    if (!surf) return;
    const { sea } = surf.run.bed;
    if (!still()) surf.gulls.draw(rig, surf.seconds, (x, z) => Math.max(groundAt(w, x, z), sea), sees);
    this.afloat.draw(w, surf.tide(Math.floor(surf.t)), now);
  }

  /** What there is to say of it to whoever it would reach where they are. */
  private warning(): Warning {
    const m = this.stage.me();
    const { surf } = this;
    if (!surf?.map || !m || m.aboard || m.air || surf.seconds > PAST) return NOTHING;
    const { scout, seconds, t } = surf;
    if (m.y > scout.bed.sea + 0.3 && !scout.reaches(m.x, m.y, m.z)) return NOTHING;
    const c = scout.cell(m.x, m.z);
    const wait = c >= 0 && scout.when[c] >= 0 ? scout.when[c] * EVERY - t : 0;
    const s = Math.ceil(wait * TICK);
    if (s > 0 && s < 60) return { says: `The wave gets here in ${s} s: go higher up`, urgent: s <= SOON };
    if (seconds < ARRIVED) return { says: 'The wave is coming: go higher up', urgent: seconds > ARRIVED - SOON };
    return NOTHING;
  }
  /**
   * Its last seconds come before anything else there is to say. Until then whatever G is for does, as that may be a way
   * out.
   */
  warn() {
    const { says, urgent } = this.warning();
    return urgent ? says : null;
  }
  ask() {
    return this.warning().says;
  }

  heave(x: number, z: number) {
    return this.surf?.drawn ? this.surf.rise(x, z) : null;
  }

  flood() {
    const { surf } = this;
    return surf && surf.seconds < PAST ? surf.map : null;
  }
}
