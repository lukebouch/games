import type { ComponentChildren } from 'preact';
import { mmss } from '../../../kit/format.ts';
import type { Row } from './journal.ts';

/** Links to a player's lines, and to one line. */
export type PlayerLink = (id: number) => ComponentChildren;
export type LineLink = (row: Row, label: string) => ComponentChildren;

/** Rows on a page of the timeline. */
export const PAGE = 40;
export const count = (n: number) => n.toLocaleString();
/** To the hundredth of a second. */
export const exactTime = (s: number) => mmss(s, Math.floor) + '.' + String(Math.round(s * 100) % 100).padStart(2, '0');

export function Pages({
  start,
  size,
  total,
  move,
}: {
  start: number;
  size: number;
  total: number;
  move: (n: number) => void;
}) {
  return (
    <div class="j-pages">
      <span aria-live="polite">
        {total ? `${count(start + 1)}–${count(Math.min(start + size, total))} of ${count(total)}` : 'No matches'}
      </span>
      {size < PAGE && total > size * 4 && (
        <label>
          Page{' '}
          <input
            type="number"
            inputMode="numeric"
            min={1}
            max={Math.ceil(total / size)}
            value={Math.floor(start / size) + 1}
            onChange={e => {
              const input = e.currentTarget;
              if (input.value && input.validity.valid) move((Number(input.value) - 1) * size);
              else input.value = String(Math.floor(start / size) + 1);
            }}
          />
        </label>
      )}
      {total > size && (
        <>
          <button type="button" disabled={!start} onClick={() => move(Math.max(0, start - size))}>
            Previous
          </button>
          <button type="button" disabled={start + size >= total} onClick={() => move(start + size)}>
            Next
          </button>
        </>
      )}
    </div>
  );
}
