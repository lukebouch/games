// The editor for a sculpted piece of ground's dabs: a brush. While it is on, dragging on the plan puts a dab down every little way,
// raising the ground or lowering it, or takes out the dabs under it. One stroke is one step to undo. Alt does the other of raise and lower.
import './field-kinds.css';
import { useEffect, useRef, useState } from 'preact/hooks';
import { valueOf } from './doc.ts';
import { BLUE, CREAM, GOLD, INK } from './draw.ts';
import { addDab, eraseDabs, isDabs, toLocal, toMap, type Dab, type Pt } from './field-kinds.ts';
import { NumberBox } from './fields.tsx';
import { BadValue } from './points.tsx';
import { addOverlay, fieldEditor, type FieldProps, type PlanPointer } from './seams.ts';
import { typing } from './plan.tsx';

type Mode = 'raise' | 'lower' | 'erase';
const MODES: [Mode, string, string][] = [['raise', 'Raise', 'Push the ground up'], ['lower', 'Lower', 'Push the ground down, though not below 0'], ['erase', 'Erase', 'Take out the dabs under the brush']];
/** The brush, kept while other pieces are looked at. Off whenever a sculpted piece is first shown, so a click selects as usual. */
const brush = { r: 6, h: 1, mode: 'raise' as Mode };

function DabsField({ name, value, onChange, context }: FieldProps) {
  const { editor: ed, at } = context;
  const [on, setOn] = useState(false), [mode, setMode] = useState(brush.mode), [r, setR] = useState(brush.r), [h, setH] = useState(brush.h);
  brush.mode = mode; brush.r = r; brush.h = h;
  const now = useRef({ on, onChange, at, setOn });
  now.current = { on, onChange, at, setOn };
  useEffect(() => ed.plan?.redraw(), [on, mode, r, value]);

  useEffect(() => {
    let stroke: { last: Pt; alt: boolean } | null = null, hover: Pt | null = null;
    const placed = () => ed.level.pieces[now.current.at[0]];
    const dabs = () => { const p = placed(), v = p && valueOf(p, name); return isDabs(v) ? v : null; };
    const local = (p: PlanPointer): Pt => { const l = ed.level, w = l.w / 2, d = l.d / 2; return toLocal(placed(), Math.max(-w, Math.min(w, p.x)), Math.max(-d, Math.min(d, p.z))); };
    const paint = (q: Pt, alt: boolean) => {
      const l = dabs();
      if (!l) return;
      const m = alt && brush.mode !== 'erase' ? (brush.mode === 'raise' ? 'lower' : 'raise') : brush.mode;
      const n = m === 'erase' ? eraseDabs(l, q, brush.r) : addDab(l, q, brush.r, m === 'raise' ? brush.h : -brush.h);
      if (n !== l) now.current.onChange(n);
    };
    const off = addOverlay({
      order: 60,
      draw(g, plan) {
        const p = placed(), l = dabs();
        if (!now.current.on || !p || !l) return;
        g.lineWidth = 1;
        for (const [x, z, dr, dh] of l) {
          const [px, py] = plan.toScreen(...toMap(p, [x, z]));
          g.beginPath(); g.arc(px, py, dr * plan.scale, 0, Math.PI * 2); g.strokeStyle = (dh > 0 ? GOLD : BLUE) + '55'; g.stroke();
        }
        if (hover) {
          const [px, py] = plan.toScreen(...toMap(p, hover)), rad = brush.r * plan.scale;
          g.beginPath(); g.arc(px, py, rad, 0, Math.PI * 2); g.strokeStyle = INK; g.lineWidth = 3; g.stroke();
          g.strokeStyle = brush.mode === 'erase' ? CREAM : brush.mode === 'raise' ? GOLD : BLUE; g.lineWidth = 1.5; g.setLineDash(brush.mode === 'erase' ? [4, 3] : []); g.stroke(); g.setLineDash([]);
        }
      },
      pointer(p, plan) {
        if (!now.current.on || !placed()) return;
        if (p.type === 'move') { hover = local(p); plan.redraw(); }
        if (p.type === 'down') {
          if (p.button !== 0) return;
          ed.seal();
          stroke = { last: local(p), alt: p.alt };
          paint(stroke.last, p.alt);
          return true;
        }
        if (stroke && p.type === 'move') {
          // A dab every so far along, so a slow stroke and a quick one come out alike.
          const q = local(p), gap = Math.max(0.5, brush.r * 0.4);
          if (Math.hypot(q[0] - stroke.last[0], q[1] - stroke.last[1]) >= gap) { paint(q, stroke.alt); stroke.last = q; }
        }
        if (stroke && p.type === 'up') { stroke = null; ed.seal(); }
      },
      cursor: () => (now.current.on ? 'crosshair' : null),
    });
    // Escape puts the brush down, so a click selects again.
    const key = (e: KeyboardEvent) => {
      if (!now.current.on || typing(e) || e.key !== 'Escape') return;
      e.preventDefault(); e.stopImmediatePropagation(); now.current.setOn(false);
    };
    addEventListener('keydown', key, true);
    return () => { off(); removeEventListener('keydown', key, true); ed.plan?.redraw(); };
  }, [ed, ed.plan, at.join(','), name]);

  if (!isDabs(value)) return <BadValue v={value} what="Dabs are [[x, z, size, height], …], each size more than 0. Put it back with ↺." />;
  const l: Dab[] = value, ups = l.filter(d => d[3] > 0).length;
  return <div class="pe-wide" aria-label={`${name} brush`}>
    <span class="pe-seg">
      <button aria-pressed={on} title={on ? 'Put the brush down (Escape), so a click selects again' : 'Paint on the plan'} onClick={() => setOn(!on)}>{on ? 'Brush on' : 'Brush'}</button>
      {MODES.map(([m, label, title]) => <button key={m} aria-pressed={mode === m} title={title} onClick={() => { setMode(m); setOn(true); }}>{label}</button>)}
    </span>
    <span class="pe-li pe-listhead2" style={{ gridTemplateColumns: 'auto minmax(0,1fr) auto minmax(0,1fr)' }}>
      <span>size</span><NumberBox label="brush size" value={r} min={1} max={60} step={1} onChange={setR} />
      <span>height</span><NumberBox label="brush height" value={h} min={0.5} max={8} step={0.5} onChange={setH} />
    </span>
    <small class="pe-hint">
      {l.length} dab{l.length === 1 ? '' : 's'}{l.length ? `, ${ups} up and ${l.length - ups} down` : ''}.{' '}
      {l.length > 0 && <button class="pe-x" style={{ display: 'inline', width: 'auto' }} title="Take out every dab" onClick={() => { ed.seal(); onChange([]); ed.seal(); }}>Clear</button>}
      <br />With the brush on, drag on the plan to paint; Alt raises for lower and lowers for raise. Size is how far a dab reaches, height how much it adds there. They add up, so go over a place again to build it higher.
    </small>
  </div>;
}

fieldEditor('dabs', DabsField);
