// What a spectator sees: the whole field, or somebody on it from behind, whom they choose or have chosen for them.
import { Director, type Runner } from '../director.ts';
import { Flyer } from '../flyer.ts';
import { sees } from '../world.ts';
import { forDevice } from '../../kit/input/device.ts';
import { onKey } from '../../kit/input/guard.ts';
import type { Coverage } from '../../shared/client/broadcast.tsx';
import { ALIVE, AWAY } from '../match/states.ts';
import type { Body } from './bodies.ts';
import type { Play } from './play.ts';
import type { Shoulder } from './shoulder.ts';

/** Seconds between two looks at who is worth watching. */
const EVERY = 0.25;
/** Seconds for which somebody who did something is worth watching. */
const HOT = 4;
/** How high over their feet somebody sees from. */
const EYES = 1.4;
/** How far across the field is seen from over it, in degrees. */
const FOV = 60;
/** Pixels past which a press on the field was a drag. */
const DRAGGED = 6;

type Row = Pick<Coverage['rows'][number], 'color' | 'stat' | 'carrier'>;
/** What a game tells of who plays it. */
export type Told = {
  /** What makes them worth watching where they are. */
  standing(id: number, at: Body): Pick<Runner, 'carrier' | 'hill' | 'danger'>;
  /** They neither see nor are seen. */
  hides(id: number): boolean;
  /** What a TV says of the match and of each player, `at` being where they are if they are up, and shows on its map. */
  coverage(
    shot: string,
    up: Runner[],
  ): {
    title: string;
    field: Omit<NonNullable<Coverage['field']>, 'w' | 'd'>;
    rows(id: number, at: Runner | undefined): Row;
  };
};

export class Spectator {
  /** Who the camera is behind, or 0 for the whole field. */
  watching = 0;
  /** It is left to choose for them. */
  auto = true;
  private readonly play: Pick<Play, 'ctx' | 'field' | 'match' | 'eyes' | 'bodies' | 'hud'> & {
    readonly shoulder: Shoulder;
  };
  private readonly told: Told;
  private readonly flyer: Flyer;
  private readonly director = new Director();
  /** When it next looks who is worth watching. */
  private nextAt = 0;
  /** Who last did something, and when. */
  private hot = 0;
  private hotAt = 0;

  constructor(
    play: Spectator['play'],
    canvas: HTMLElement,
    prefs: () => { sens: number; invert: boolean },
    told: Told,
  ) {
    this.play = play;
    this.told = told;
    const { signal } = play.ctx;
    const { spectating } = play.match;
    this.flyer = new Flyer(canvas, signal, spectating, prefs, () => this.watching);
    if (spectating) canvas.onclick = () => this.clicked();
  }
  private clicked() {
    const { drag } = this.flyer;
    if (drag.moved > DRAGGED) drag.moved = 0;
    else this.cycle(1);
  }
  /** `scores` puts the scores up, or takes them down. */
  listen(scores: () => void) {
    const steer = (by: 1 | -1) => () => {
      if (this.watching) this.cycle(by);
    };
    onKey(this.play.ctx.signal, {
      ArrowRight: () => this.cycle(1),
      KeyD: steer(1),
      ArrowLeft: () => this.cycle(-1),
      KeyA: steer(-1),
      Space: () => this.soar(),
      KeyB: scores,
    });
  }

  /** Somebody did something worth seeing. */
  notice(id: number, now: number) {
    this.hot = id;
    this.hotAt = now;
  }
  /** On to the next of the whole field and everyone on it, or the one before. */
  cycle(by: number) {
    const { latest } = this.play.match;
    if (!latest) return;
    const ids = [0, ...latest.players.filter(p => !(p.f & AWAY)).map(p => p.id)];
    const i = ids.indexOf(this.auto ? 0 : this.watching);
    this.auto = false;
    this.watching = ids[(Math.max(0, i) + by + ids.length) % ids.length];
  }
  /** Space: to fly over the field, or from there back to letting it choose. */
  soar() {
    if (!this.auto && !this.watching) {
      this.auto = true;
      this.nextAt = 0;
    } else {
      this.auto = false;
      this.watching = 0;
    }
  }

  /** Has the camera watch for a frame. */
  look(now: number, dt: number) {
    const before = this.watching;
    if (now >= this.nextAt) {
      this.nextAt = now + EVERY;
      this.survey(now);
    }
    const { bodies, shoulder, match, eyes, field } = this.play;
    const b = this.watching ? bodies.get(this.watching) : undefined;
    if (b && (b.shown || b.out >= 0)) {
      this.flyer.on = false;
      shoulder.follow(b, dt, this.watching !== before);
      return;
    }
    if (this.flyer.fly(match.world, eyes.cam, now, dt)) this.auto = false;
    field.cam.fov = FOV;
  }
  /** Chooses whom to be behind if that is left to it, and tells a TV what is on the field. */
  private survey(now: number) {
    const { match, bodies, ctx, hud } = this.play;
    const { view, world } = match;
    const up = view.players.flatMap(p => {
      const b = bodies.get(p.id);
      if (!b?.shown || b.out >= 0 || p.f & AWAY) return [];
      const { x, y, z, yaw } = b;
      return [{ id: p.id, team: p.team, x, y, z, yaw, ...this.told.standing(p.id, b) }];
    });
    if (this.auto && view.phase !== 'over') this.watching = view.phase === 'play' ? this.choose(up, now) : 0;
    const { rows, title, field } = this.told.coverage(this.shot(), up);
    ctx.broadcast?.({
      phase: view.phase,
      focus: this.watching,
      teams: view.teams,
      title,
      field: { w: world.w, d: world.d, ...field },
      rows: view.players.map(p => {
        const at = up.find(q => q.id === p.id);
        return { id: p.id, name: hud.name(p.id), x: at?.x, z: at?.z, out: !(p.f & ALIVE), ...rows(p.id, at) };
      }),
    });
  }
  private choose(up: Runner[], now: number) {
    const { world } = this.play.match;
    const { hides } = this.told;
    const hot = now - this.hotAt < HOT ? this.hot : 0;
    return this.director.choose(
      now,
      up,
      hot,
      (p, q) => !hides(p.id) && !hides(q.id) && sees(world, p.x, p.y + EYES, p.z, q.x, q.y + EYES, q.z),
    );
  }
  private shot() {
    if (!this.watching) return 'Field view';
    return this.auto ? this.director.caption : 'Player cam';
  }

  /** Says whom they watch, and how to watch something else. */
  hint() {
    const { ctx, hud } = this.play;
    const whom = this.watching ? `Watching ${hud.name(this.watching)}` : 'Flying over the field';
    ctx.hint(`${whom}. ${forDevice(this.watching ? BEHIND_HOW : flyingHow(this.auto))}`);
  }
}
const BEHIND_HOW = {
  keys: 'Left and right change who you watch, Space flies over the field. B shows the scores.',
  pad: 'Left and right change who you watch, A flies over the field. Y shows the scores.',
  touch: 'Tap to change who you watch, or tap the scores for the rest.',
};
function flyingHow(auto: boolean) {
  const does = auto ? 'stays here' : 'lets it choose';
  return {
    keys: `WASD flies, E and Q up and down, drag to look. Left and right watch someone, Space ${does}. B shows the scores.`,
    pad: `The sticks fly, the triggers go up and down. Left and right watch someone, A ${does}. Y shows the scores.`,
    touch: 'Drag to look around. Tap to change who you watch, or tap the scores for the rest.',
  };
}
