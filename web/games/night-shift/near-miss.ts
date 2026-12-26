// The guard walking right past a raccoon posing, shown again once the night is over.
import { maps } from './maps/index.ts';
import { nameOf } from './names.ts';
import { paintBadger, paintRaccoon } from './paint.ts';
import { CLIP_TIME, OVER, turn, type Clip, type Input, type Settings, type View as Seen } from './rules.ts';
import { pen } from '../../shared/client/draw.ts';
import { still } from '../../kit/canvas/motion.ts';
import type { Stage } from '../../kit/canvas/stage.ts';
import { BODY } from '../../kit/canvas/text.ts';
import { fitWorld } from '../../kit/canvas/view.ts';
import { mmss } from '../../kit/format.ts';
import type { Context } from '../../kit/game.ts';
import { clamp } from '../../kit/math.ts';

/** How far into a clip it is seen who that was. */
const REVEAL = 0.58;
const GOLD = '#ffda68';

/** The one to show now, and how far into it, from 0 to 1. */
type Showing = { clip: Clip; progress: number };
export function clipOn({ report, left }: Seen): Showing | null {
  if (!report || left <= OVER) return null;
  const { clips } = report;
  const time = clamp(clips.length - (left - OVER) / CLIP_TIME, 0, clips.length - 0.001);
  const index = Math.floor(time);
  return { clip: clips[index], progress: time - index };
}

export function viewOfClip(stage: Stage, v: Seen, { plinth }: Clip) {
  const { x, y } = maps[v.map].plinths[plinth];
  return fitWorld(stage, { x: x - 3.5, y: y - 4, w: 7, h: 7 });
}

/** `paintRooms` paints the museum, dark or lit. */
export function paintClip(
  ctx: Context<Settings, Input>,
  stage: Stage,
  v: Seen,
  { clip, progress }: Showing,
  paintRooms: (dark: boolean) => void,
) {
  const { g } = stage;
  const m = maps[v.map];
  const p = m.plinths[clip.plinth];
  const at = still() ? closest(v, clip) : Math.min(1, progress * 1.45) * (clip.path.length - 1);
  const isRevealed = still() || progress > REVEAL;
  paintRooms(true);
  g.fillStyle = '#09091c88';
  g.fillRect(0, 0, m.W, m.H);
  g.save();
  g.beginPath();
  g.arc(p.x, p.y - 0.4, 3.15, 0, 2 * Math.PI);
  g.clip();
  paintRooms(false);
  g.restore();
  if (isRevealed) pen(g).ring(p.x, p.y, 0.7, GOLD, 0.075);
  const look = isRevealed ? { color: clip.color } : { pose: clip.pose };
  paintRaccoon(g, p, { lift: 0.36, flip: clip.plinth % 2 === 1, ...look });
  const { x, y, aim } = guardAt(clip, at);
  const color = ctx.players().find(q => q.id === v.guard.id)?.color ?? 6;
  paintBadger(g, { x, y }, { aim, color, walk: still() ? 0 : at * 2, stunned: false, now: 0 });
  stage.pixels();
  const where = m.galleries[m.galleryAt(p)][0];
  caption(stage, `REPLAY   ·   ${mmss(clip.left)} left   ·   ${where}`, 0.08, '#fff');
  caption(stage, isRevealed ? `That was ${nameOf(ctx, clip.id)}!` : 'Just a statue…', 0.92, GOLD);
}

/** The frame in which the guard was nearest. */
function closest(v: Seen, { plinth, path }: Clip): number {
  const p = maps[v.map].plinths[plinth];
  const away = path.map(([x, y]) => Math.hypot(x - p.x, y - p.y));
  return away.indexOf(Math.min(...away));
}
/** Where the guard was between two frames. */
function guardAt({ path }: Clip, at: number) {
  const i = Math.floor(at);
  const [x, y, aim] = path[i];
  const [nx, ny, nextAim] = path[i + 1] ?? path[i];
  const part = at - i;
  return { x: x + (nx - x) * part, y: y + (ny - y) * part, aim: aim + turn(aim, nextAim) * part };
}

function caption({ g, w, h, dpr }: Stage, text: string, down: number, color: string) {
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = `bold ${Math.min(w / 18, h / 15)}px ${BODY}`;
  g.strokeStyle = '#0c0d1c';
  g.lineWidth = 6 * dpr;
  g.lineJoin = 'round';
  g.strokeText(text, w / 2, h * down, w * 0.95);
  g.fillStyle = color;
  g.fillText(text, w / 2, h * down, w * 0.95);
}
