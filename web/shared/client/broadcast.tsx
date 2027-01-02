// The strip beside a match on a TV, with who is playing, how they stand and a map from above.
import { render } from 'preact';
import { clamp } from '../../kit/math.ts';
import { COLORS } from '../protocol.ts';

type Entry = {
  id: number;
  name: string;
  stat: string;
  color: number | string;
  out?: boolean;
  x?: number;
  z?: number;
  carrier?: boolean;
};
export type Coverage = {
  phase: string;
  title: string;
  focus?: number;
  rows: Entry[];
  teams?: readonly number[];
  field?: {
    w: number;
    d: number;
    hill?: { x: number; z: number; w: number; d: number };
    flags?: { x: number; z: number; color: string }[];
    ring?: { x: number; z: number; r: number };
    initialRadius?: number;
  };
  /** Only inexpensive 2D boards opt into the closing replay. */
  board?: HTMLCanvasElement;
};
const shows: Record<string, string> = {
  'moving-day': 'Moving Day',
  'signal-cabin': 'Signal Cabin',
  paintball: 'Fieldside',
  splashdown: 'Surf report',
  'putter-cove': 'Putter Cove',
  'hung-out-to-dry': 'The Air Show',
  jailbreak: 'Breakout',
  'moon-market': 'Moon Market',
  'night-shift': 'Museum watch',
  'rapid-rescue': 'Rapid Rescue',
  'boom-party': 'Tank league',
  'doodle-dash': 'Doodle Dash',
  'button-bonk': 'Button Bonk',
  'tanks-rebirth': 'Tabletop Live',
  'last-wizard-standing': 'Battle report',
};
const ink = (p: Entry) => (typeof p.color === 'string' ? p.color : COLORS[p.color]);

function Radar({ rows, focus, field }: Coverage) {
  if (!field) return null;
  // The arena origin is at midfield. Keep the same scale through eliminations and cuts.
  const { w, d, hill, flags, ring, initialRadius = 0 } = field;
  const scale = Math.min(186 / Math.max(w, initialRadius * 2), 94 / Math.max(d, initialRadius * 2));
  const dots = rows.filter(p => p.x !== undefined && p.z !== undefined);
  return (
    <svg viewBox="-105 -60 210 120" aria-label="Positions from above">
      <rect
        x={(-w * scale) / 2}
        y={(-d * scale) / 2}
        width={w * scale}
        height={d * scale}
        fill="#ffffff0a"
        stroke="#ffffff50"
      />
      {ring && <circle cx={ring.x * scale} cy={ring.z * scale} r={ring.r * scale} fill="#65f4ee18" stroke="#65f4ee" />}
      {hill && (
        <rect
          x={(hill.x - hill.w / 2) * scale}
          y={(hill.z - hill.d / 2) * scale}
          width={hill.w * scale}
          height={hill.d * scale}
          fill="#ffcf3f55"
          stroke="#ffcf3f"
        />
      )}
      {flags?.map(f => (
        <path
          transform={`translate(${f.x * scale} ${f.z * scale})`}
          d="M0 0V-13L10 -9L0 -6"
          stroke="white"
          fill={f.color}
        />
      ))}
      {dots.map(p => (
        <g key={p.id} transform={`translate(${p.x! * scale} ${p.z! * scale})`}>
          {p.id === focus && <circle r="9" stroke="white" fill="none" />}
          <circle r="5" fill={ink(p)} stroke="#101621" />
          {p.carrier && <path d="M0 0V-13L10 -9L0 -6" stroke="white" fill="gold" />}
        </g>
      ))}
    </svg>
  );
}

/** Milliseconds between two looks at the match, that the line-up is shown for, and that each name in it is in front. */
const EVERY = 120;
const LINEUP = 4200;
const EACH = 1400;
/** How the end is played again: this many of the last pictures of a board, this wide, each up for so many milliseconds. */
const FILM = 24;
const FILM_SIZE = 320;
const FILM_EACH = 140;
/** Fewer pictures than this show nothing, and after a gap this long the ones before it are of something else. */
const TOO_FEW = 5;
const GAP = 1000;

/** What a TV shows beside a match: who plays, how they stand, and at the end the last of it again. */
export function broadcast(id: string, signal: AbortSignal) {
  const rail = document.createElement('section');
  rail.id = 'broadcast';
  rail.dataset.show = id;
  document.querySelector('#game aside')!.prepend(rail);
  const film = new Film();
  let due = 0;
  let end = 0;
  let start = 0;
  let previous = 0;
  signal.addEventListener('abort', () => {
    render(null, rail);
    rail.remove();
    film.clear();
  });
  return (v: Coverage) => {
    const now = performance.now();
    const over = v.phase === 'over';
    const finishing = over && !end;
    if (signal.aborted || (now < due && !finishing)) return;
    if (now - previous > GAP && !end) film.clear();
    previous = now;
    due = now + EVERY;
    start ||= now;
    if (finishing) end = now;
    const replaying = over && film.runs(now - end);
    render(<Rail show={shows[id]} v={v} age={now - start} replaying={replaying} />, rail);
    if (replaying) film.play(rail.querySelector('canvas')!, now - end);
    else if (v.phase === 'play' && v.board?.width && v.board.height) film.take(v.board);
  };
}

/**
 * The last pictures of the board: never of the page or of a player's own view. So few of them are kept in memory that no
 * 3D scene is read back and no video encoded.
 */
class Film {
  private readonly pictures: HTMLCanvasElement[] = [];
  clear() {
    this.pictures.length = 0;
  }
  take(board: HTMLCanvasElement) {
    const c = this.pictures.length < FILM ? document.createElement('canvas') : this.pictures.shift()!;
    const scale = FILM_SIZE / Math.max(board.width, board.height);
    const w = Math.max(1, Math.round(board.width * scale));
    const h = Math.max(1, Math.round(board.height * scale));
    resize(c, w, h);
    const g = c.getContext('2d');
    g?.clearRect(0, 0, w, h);
    g?.drawImage(board, 0, 0, w, h);
    this.pictures.push(c);
  }
  /** Whether there is more to show `ms` after it began. */
  runs(ms: number) {
    return this.pictures.length > TOO_FEW && ms < this.pictures.length * FILM_EACH;
  }
  play(on: HTMLCanvasElement, ms: number) {
    const picture = this.pictures[Math.floor(ms / FILM_EACH)];
    resize(on, picture.width, picture.height);
    on.getContext('2d')?.drawImage(picture, 0, 0);
  }
}
/** Setting a size wipes a canvas, even one that already has it. */
function resize(c: HTMLCanvasElement, w: number, h: number) {
  if (c.width === w && c.height === h) return;
  c.width = w;
  c.height = h;
}

type RailProps = { show: string; v: Coverage; /** Milliseconds since it began. */ age: number; replaying: boolean };
function Rail({ show, v, age, replaying }: RailProps) {
  const over = v.phase === 'over';
  const lineup = !over && age < LINEUP;
  // In the line-up each name takes a turn in front, without moving the game's camera.
  const front = lineup ? v.rows[Math.floor(age / EACH)] : v.rows.find(p => p.id === v.focus);
  const state = lineup ? 'Lineup' : 'Live';
  return (
    <>
      <header>
        <small>{over ? 'Final' : state}</small>
        {show}
      </header>
      <h3>{lineup ? 'Meet the players' : v.title}</h3>
      {v.teams?.length === 2 && (
        <div class="tally">
          <b>Red {v.teams[0]}</b>
          <b>{v.teams[1]} Blue</b>
        </div>
      )}
      {replaying && (
        <div class="finish">
          Final play · Replay
          <canvas />
        </div>
      )}
      {!over && <Radar {...v} />}
      {pageOf(v, front, age).map(p => (
        <div class={p === front ? 'subject' : ''} key={p.id} style={{ borderColor: ink(p) }}>
          <strong>{p.name}</strong>
          <small>
            {p.stat}
            {p.out && ' · Out'}
          </small>
        </div>
      ))}
    </>
  );
}
/** As many players as there is room for: whoever is in `front` stays, and the rest take turns. */
function pageOf(v: Coverage, front: Entry | undefined, age: number) {
  const rows = front ? [front, ...v.rows.filter(p => p !== front)] : v.rows;
  const radar = v.field && v.phase !== 'over' ? innerWidth * 0.12 : 0;
  const count = clamp(Math.floor((innerHeight - 160 - radar) / Math.max(60, innerWidth * 0.05)), 2, 7);
  if (rows.length <= count) return rows;
  const [first, ...rest] = rows;
  const offset = (Math.floor(age / LINEUP) * (count - 1)) % rest.length;
  return [first, ...[...rest.slice(offset), ...rest].slice(0, count - 1)];
}
