// Takes in each view the match sends: who is where, what has happened, and whether you are in play.
import { ALIVE } from '../../../engine/match/states.ts';
import { back, swap } from '../../../engine/screen/gun-sounds.ts';
import { setIntensity } from '../../../shared/client/audio.ts';
import { replaying } from '../../../shared/client/replay.ts';
import type { Weapon } from '../fight/guns.ts';
import { keptUp } from '../fight/messages.ts';
import type { Own, View } from '../protocol.ts';
import type { Play } from './play.ts';
import { Tension } from './tension.ts';

/** How many wet patches someone who joins is shown, still drying. The rest have had their time. */
const STILL_WET = 60;

export class Views {
  private readonly play: Play;
  private readonly tension: Tension;
  /** The last event taken in. */
  private seen = 0;
  constructor(play: Play) {
    this.play = play;
    this.tension = new Tension(play.total, play.match.myId);
    play.ctx.signal.addEventListener('abort', () => setIntensity(0));
  }

  take(v: View, o: Own) {
    const { match, hud, ahead, shots, countdown, bodies, ctx, isle, carrying, plain } = this.play;
    match.land = isle.world(plain!, v);
    const now = performance.now() / 1000;
    const was = match.latest;
    match.take(v, o, now);
    hud.know(v);
    if (!replaying()) setIntensity(this.tension.view(v, o, now));
    if (o.kit) carrying.kit = o.kit;
    isle.view(v, o);
    const fresh = ahead.snap(match.world, o, v.phase === 'play');
    this.catchUp(was, v, now);
    shots.refuse(o.ack);
    this.hold(ahead.me);
    this.own(v, o);
    if (fresh && o.me) this.arrive(!was);
    this.outOrIn(o, now);
    countdown.heard(was, v);
    bodies.keep(v.players);
    ctx.marks(new Map(v.players.map(p => [p.id, { out: !(p.f & ALIVE), note: String(p.splats) }])));
  }
  /** Everything that has happened since the last view, or if that is too much, how it all stands. */
  private catchUp(was: View | null, v: View, now: number) {
    const { full } = v;
    if (full && !keptUp(was, this.seen, v)) {
      const { shots, spray, hud, field } = this.play;
      this.seen = full.last;
      shots.clear();
      spray.clear();
      hud.clearFeed();
      field.clearPaint();
      for (const p of full.paint.slice(-STILL_WET)) shots.paint(p, { restored: true, gun: p.gun });
      for (const b of full.balls) shots.launch(b, true);
      for (const s of full.feed) hud.splat(v, s, now);
    }
    for (const e of v.events) {
      if (e.id <= this.seen) continue;
      this.seen = e.id;
      this.play.events.heard(e, v, now);
    }
  }
  private hold(m: Weapon | null) {
    if (this.play.feel.takes(m && m.gun)) this.play.ears.tell(swap, 0.16);
  }
  private own(v: View, o: Own) {
    const { input, isle, carrying } = this.play;
    const row = isle.row();
    input.only = !o.me || v.phase === 'ready';
    input.finding = isle.finding();
    if (row) carrying.stow(row, v.phase === 'play');
    else if (o.me) input.own(o.me.gun);
  }
  private outOrIn(o: Own, now: number) {
    const { onlooker, ahead, input } = this.play;
    if (o.me) onlooker.alive();
    else if (!onlooker.dead && ahead.life < 0) {
      onlooker.died(now, o.by ?? 0);
      input.stand();
      input.pick(input.gun);
    }
  }
  /** Back in play, looking the way the spawn does. */
  private arrive(first: boolean) {
    const { match, ahead, input, onlooker, eyes, feel, hud, ears } = this.play;
    const m = ahead.me!;
    const p = match.mine?.p;
    if (p) {
      input.yaw = p[3];
      input.pitch = p[4];
    }
    if (first) input.own(m.gun);
    onlooker.arrived();
    eyes.zoom = 0;
    feel.arrive(m);
    input.stand();
    hud.wipe();
    if (!first) ears.tell(back);
  }
}
