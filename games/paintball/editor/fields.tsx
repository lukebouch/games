// The editors for each kind of field, registered as any other would be (see seams.ts). `openings`, `gaps` and `points` get a JSON box for now.
import { useEffect, useState } from 'preact/hooks';
import type { Field } from '../pieces/index.ts';
import { round } from './doc.ts';
import { fieldEditor, type FieldProps } from './seams.ts';
import { wrongFor } from './text.ts';

/** A number box that only says what it holds once it is a number, and gives it back between `min` and `max` when let go. */
export function NumberBox({ value, min, max, step, onChange, onDone, label, placeholder }: { value: number | undefined; min?: number; max?: number; step: number; onChange(v: number): void; onDone?(): void; label: string; placeholder?: string }) {
  const [text, setText] = useState(value === undefined ? '' : String(value));
  useEffect(() => { if (value === undefined ? text !== '' : +text !== value || text === '') setText(value === undefined ? '' : String(value)); }, [value]);
  const take = (t: string, done: boolean) => {
    setText(t);
    const v = parseFloat(t);
    if (!Number.isFinite(v)) return;
    const c = round(Math.max(min ?? -Infinity, Math.min(max ?? Infinity, v)), 10000);
    if (done || c === v) onChange(c);
    if (done) { setText(String(c)); onDone?.(); }
  };
  return <input class="pe-num" type="number" aria-label={label} min={min} max={max} step={step} value={text} placeholder={placeholder}
    onInput={e => take(e.currentTarget.value, false)} onChange={e => take(e.currentTarget.value, true)} onBlur={() => onDone?.()}
    onKeyDown={e => { if (e.key === 'Enter') { take(e.currentTarget.value, true); e.currentTarget.blur(); } }} />;
}
/** A colour, by picker or as text. */
export function ColourBox({ value, onChange, onDone, label }: { value: string; onChange(v: string): void; onDone?(): void; label: string }) {
  const [text, setText] = useState(value);
  useEffect(() => setText(value), [value]);
  const full = /^#[0-9a-f]{3}$/i.test(value) ? '#' + value.slice(1).split('').map(c => c + c).join('') : value;
  return <span class="pe-colour">
    <input type="color" aria-label={label} value={/^#[0-9a-f]{6}$/i.test(full) ? full : '#000000'} onInput={e => onChange(e.currentTarget.value)} onChange={() => onDone?.()} />
    <input type="text" aria-label={`${label} as text`} value={text} spellcheck={false} maxLength={7}
      onInput={e => { const t = e.currentTarget.value.trim().toLowerCase(); setText(t); if (/^#[0-9a-f]{3}([0-9a-f]{3})?$/.test(t)) onChange(t); }} onBlur={() => { setText(value); onDone?.(); }} />
  </span>;
}

function NumberField({ field, name, value, onChange, context }: FieldProps) {
  const f = field as Extract<Field, { kind: 'number' }>, v = typeof value === 'number' ? value : f.is, done = () => context.editor.seal();
  return <span class="pe-numfield">
    <input type="range" aria-label={`${name} slider`} min={f.min} max={f.max} step={f.step} value={v} onInput={e => onChange(round(+e.currentTarget.value, 10000))} onChange={done} />
    <NumberBox label={name} value={v} min={f.min} max={f.max} step={f.step} onChange={onChange} onDone={done} />
  </span>;
}
fieldEditor('number', NumberField);
fieldEditor('colour', ({ name, value, onChange, context }) => <ColourBox label={name} value={String(value)} onChange={onChange} onDone={() => context.editor.seal()} />);
fieldEditor('choice', ({ field, name, value, onChange }) => <select aria-label={name} value={String(value)} onChange={e => onChange(e.currentTarget.value)}>
  {(field as Extract<Field, { kind: 'choice' }>).of.map(o => <option key={o} value={o}>{o}</option>)}
</select>);
fieldEditor('yes', ({ name, value, onChange }) => <input type="checkbox" aria-label={name} checked={!!value} onChange={e => onChange(e.currentTarget.checked)} />);

/** Until something better is registered: the value as JSON, checked before it is used. */
function JsonField({ field, name, value, onChange, context }: FieldProps) {
  const shown = JSON.stringify(value), [text, setText] = useState(shown);
  useEffect(() => setText(shown), [shown]);
  let wrong: string | null = null, v: unknown;
  try { v = JSON.parse(text); wrong = wrongFor(field.kind, v); } catch { wrong = 'That isn’t JSON yet.'; }
  const apply = () => { if (!wrong && text !== shown) { onChange(v); context.editor.seal(); } };
  return <span class="pe-json">
    <textarea aria-label={name} rows={Math.min(5, 1 + Math.floor(text.length / 34))} spellcheck={false} value={text} onInput={e => setText(e.currentTarget.value)}
      onKeyDown={e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) apply(); if (e.key === 'Escape') setText(shown); }} onBlur={apply} />
    {wrong ? <small class="pe-bad">{wrong}</small> : text !== shown ? <small>Applied when you leave the box, or with Ctrl+Enter.</small> : null}
  </span>;
}
for (const k of ['openings', 'gaps', 'points', 'dabs'] as const) fieldEditor(k, JsonField);
