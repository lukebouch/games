// Takes in each view the match sends: who is where, what has happened, and whether you are in play.
import type { Vec } from '../../../engine/control.ts';
import { ALIVE } from '../../../engine/match/states.ts';
import { alarm, back, earn, overtime, point, swap } from '../../../engine/screen/gun-sounds.ts';
import { baseAt, type World } from '../../../engine/world.ts';
import { setIntensity } from '../../../shared/client/audio.ts';
import { replaying } from '../../../shared/client/replay.ts';
import type { Weapon } from '../physics.ts';
import { isLosing, siteOf } from '../hud-rounds.ts';
import { keptUp, type Own, type View } from '../protocol.ts';
import { FREEZE_TAG, OUTFIT_NAMES, outfitOf } from '../rules.ts';
import { Tension } from '../tension.ts';
import type { Play } from './play.ts';

/** Seconds that a new rank is named for. */
const RANK_FOR = 2.4;
/** Seconds the point must have been left alone before losing it is put in words again. */
const WARN_AGAIN = 4;

export class Views {
  /** Where you are said to have come back, until you do. */
  cameAt: Vec | null = null;
  /** What you carry, and your rank, or 0 until you are first told it. */
  kit = { grenades: 0, sentries: 0 };
  private rank = 0;
  private readonly play: Play;
  private readonly tension: Tension;
  /** When the alarm for the point last sounded, and when it was last put in words. */
  private rang = -9;
  private warned = -9;
  /** The last event taken in. */
  private seen = 0;
  constructor(play: Play) {
    this.play = play;
    this.tension = new Tension(play.settings, play.match.myId);
    play.ctx.signal.addEventListener('abort', () => setIntensity(0));
  }

  take(v: View, o: Own) {
    const { match, hud, ahead, shots, cards, countdown, bodies, ctx } = this.play;
    const now = performance.now() / 1000;
    const was = match.latest;
    const w = match.world;
    const { reply } = match.own;
    match.take(v, o, now);
    hud.know(v);
    this.play.orders.view(v, o);
    if (o.reply && o.reply.at !== reply?.at && !replaying()) this.play.orders.answered(o.reply, now);
    if (!replaying()) setIntensity(this.tension.view(v, o, now, !!o.me && !!baseAt(w, o.me.x, o.me.y, o.me.z)));
    this.carry(o, !!was, now);
    ahead.see(v.flags, match.mine?.team ?? -1);
    const fresh = ahead.snap(w, o, v.phase === 'play');
    this.catchUp(was, v, now);
    shots.refuse(o.ack);
    this.hold(ahead.me);
    cards.view(v, o);
    this.own(v, o, !was);
    if (fresh && o.me) this.arrive(w, !was);
    this.outOrIn(o, now);
    if (v.round && was?.round?.number !== v.round.number) {
      countdown.again();
      shots.list = [];
    }
    countdown.heard(was, v);
    if (was) this.score(was, v, now);
    this.alarm(v, now);
    bodies.keep(v.players);
    ctx.marks(new Map(v.players.map(p => [p.id, { out: !(p.f & ALIVE), note: String(p.score) }])));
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
      for (const p of full.paint) shots.paint(p, { restored: true });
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
  /** What of theirs can be in hand. */
  private own(v: View, o: Own, first: boolean) {
    const { input } = this.play;
    input.only = !o.me || v.phase === 'ready' || v.phase === 'switch';
    if (o.me && !o.pick) input.own(o.me.gun);
    else if (first && o.gun !== undefined) input.own(o.gun);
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
  private arrive(w: World, first: boolean) {
    const { match, ahead, input, onlooker, eyes, feel, hud, ears } = this.play;
    const m = ahead.me!;
    const p = match.mine?.p;
    // Our own controls have already turned the server's idea of us, so the spawn itself says which way to face.
    if (this.cameAt) {
      this.faceAs(w, this.cameAt);
      this.cameAt = null;
    } else if (p) {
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
  private faceAs(w: World, [x, y, z]: Vec) {
    const { input } = this.play;
    let nearest = Infinity;
    for (const s of [...w.spawns, ...w.scattered]) {
      const d = Math.hypot(s.x - x, s.y - y, s.z - z);
      if (d >= nearest) continue;
      nearest = d;
      input.yaw = s.yaw;
    }
    input.pitch = 0;
  }
  private score(was: View, v: View, now: number) {
    const { hud, ears, match } = this.play;
    if (!was.overtime && v.overtime && !replaying()) {
      hud.say(`Overtime! ${stakes(v)}`, now);
      ears.tell(overtime);
    }
    const before = was.players.find(p => p.id === match.myId);
    if (!v.round && was.hill && v.hill && before?.score !== match.mine?.score && !match.spectating) ears.tell(point);
  }

  /** The other side is capturing the point: heard every second wherever they are, as it takes most of that to run back. */
  private alarm(v: View, now: number) {
    if (!isLosing(v, this.play.match.mine) || replaying() || now - this.rang < 0.95) return;
    const { hud, ears } = this.play;
    this.rang = now;
    ears.tell(alarm);
    if (now - this.warned > WARN_AGAIN) hud.say(`They’re taking the ${siteOf(v.map)}!`, now);
    this.warned = now;
  }

  /** Takes in what they carry and their rank, and says what is new unless they have only just been `told`. */
  private carry(o: Own, told: boolean, now: number) {
    if (!o.kit) return;
    const { hud, ears, input } = this.play;
    const n = o.rank?.n ?? this.rank;
    // An admin's rank earns nothing, so it is only named.
    const got = [
      several(o.kit.sentries - this.kit.sentries, 'sentry'),
      several(o.kit.grenades - this.kit.grenades, 'grenade'),
    ]
      .filter(Boolean)
      .join(' and ');
    const up = n > this.rank;
    if (this.rank && told && !replaying() && (up || got)) {
      const outfit = outfitOf(n) !== outfitOf(this.rank) && OUTFIT_NAMES[outfitOf(n)];
      const words = [up && `Rank ${n}`, up && outfit, got && `${got[0].toUpperCase()}${got.slice(1)} earned`];
      hud.say(`${words.filter(Boolean).join(' · ')}!`, now, up ? RANK_FOR : undefined);
      ears.tell(earn);
    }
    this.kit = o.kit;
    this.rank = n;
    input.carry(o.kit.grenades, o.kit.sentries);
  }
}
const several = (n: number, one: string) => {
  if (n > 1) return `${n} ${one}s`;
  return n > 0 ? one : '';
};
function stakes(v: View) {
  if (v.mode === FREEZE_TAG) return 'First team ahead wins';
  if (v.hill) return 'The hill is still in play';
  return v.flags ? 'A flag is still out' : 'The next splat wins';
}
