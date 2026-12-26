import { render } from 'preact';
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
  paintball: 'Fieldside',
  splashdown: 'Surf report',
  'hung-out-to-dry': 'The Air Show',
  jailbreak: 'Breakout',
  'night-shift': 'Museum watch',
  'boom-party': 'Tank league',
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

export function broadcast(id: string, signal: AbortSignal) {
  const rail = document.createElement('section');
  rail.id = 'broadcast';
  rail.dataset.show = id;
  document.querySelector('#game aside')!.prepend(rail);
  // Sample only the board, never the page or a private player view. A short buffer
  // keeps the finish in memory without reading back a 3D scene or encoding video.
  const film: HTMLCanvasElement[] = [];
  let due = 0;
  let end = 0;
  let start = 0;
  let previous = 0;
  signal.addEventListener('abort', () => {
    render(null, rail);
    rail.remove();
    film.length = 0;
  });
  return (v: Coverage) => {
    const now = performance.now();
    const over = v.phase === 'over';
    if (signal.aborted || (now < due && (!over || end))) return;
    if (now - previous > 1000 && !end) film.length = 0;
    previous = now;
    due = now + 120;
    if (!start) start = now;
    if (over && !end) end = now;
    const intro = !over && now - start < 4200;
    // During introductions rotate the featured name without moving the game camera.
    const front = intro ? v.rows[Math.floor((now - start) / 1400)] : v.rows.find(p => p.id === v.focus);
    const rows = front ? [front, ...v.rows.filter(p => p !== front)] : v.rows;
    const page = Math.floor((now - start) / 4200);
    const radar = v.field && !over;
    const count = Math.max(
      2,
      Math.min(7, Math.floor((innerHeight - 160 - (radar ? innerWidth * 0.12 : 0)) / Math.max(60, innerWidth * 0.05))),
    );
    const rest = rows.slice(1);
    const offset = (page * (count - 1)) % Math.max(1, rest.length);
    const shown =
      rows.length <= count
        ? rows
        : [
            rows[0],
            ...rest
              .slice(offset)
              .concat(rest)
              .slice(0, count - 1),
          ];
    const replay = over && film.length > 5 && now - end < film.length * 140;
    render(
      <>
        <header>
          <small>{over ? 'Final' : intro ? 'Lineup' : 'Live'}</small>
          {shows[id]}
        </header>
        <h3>{intro ? 'Meet the players' : v.title}</h3>
        {v.teams?.length === 2 && (
          <div class="tally">
            <b>Red {v.teams[0]}</b>
            <b>{v.teams[1]} Blue</b>
          </div>
        )}
        {replay ? (
          <div class="finish">
            Final play · Replay
            <canvas />
          </div>
        ) : (
          !over && <Radar {...v} />
        )}
        {shown.map(p => (
          <div class={p === front ? 'subject' : ''} key={p.id} style={{ borderColor: ink(p) }}>
            <strong>{p.name}</strong>
            <small>
              {p.stat}
              {p.out && ' · Out'}
            </small>
          </div>
        ))}
      </>,
      rail,
    );
    if (replay) {
      const c = rail.querySelector('canvas')!;
      const f = film[Math.floor((now - end) / 140)];
      if (c.width !== f.width || c.height !== f.height) {
        c.width = f.width;
        c.height = f.height;
      }
      c.getContext('2d')?.drawImage(f, 0, 0);
    } else if (v.phase === 'play' && v.board?.width && v.board.height) {
      const c = film.length < 24 ? document.createElement('canvas') : film.shift()!;
      const scale = 320 / Math.max(v.board.width, v.board.height);
      const w = Math.max(1, Math.round(v.board.width * scale));
      const h = Math.max(1, Math.round(v.board.height * scale));
      if (c.width !== w || c.height !== h) {
        c.width = w;
        c.height = h;
      }
      const context = c.getContext('2d');
      context?.clearRect(0, 0, w, h);
      context?.drawImage(v.board, 0, 0, w, h);
      film.push(c);
    }
  };
}
