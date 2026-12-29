import { useRef, useState } from 'preact/hooks';
import type { Incident, Mark, RoomDetail, RoomSummary } from '../../monitor.ts';
import { issuePath } from './routes.ts';
import { clock } from './ui.tsx';

/** Take the timestamp and line at the first tap. Never attach the note to a rematch. */
export function MarkIssue({ room, detail, player }: { room: RoomSummary; detail: RoomDetail; player?: number }) {
  const [mark, set] = useState<Mark>();
  const [saved, show] = useState<Incident>();
  const [busy, wait] = useState(false);
  const [error, fail] = useState('');
  const modal = useRef<HTMLDialogElement>(null);
  const start = () => {
    modal.current?.showModal();
    show(undefined);
    fail('');
    set({
      instance: room.instance,
      match: room.match,
      seconds: room.seconds ?? 0,
      line: detail.lines,
      player,
      note: '',
    });
  };
  const save = async () => {
    if (!mark || busy) return;
    wait(true);
    fail('');
    try {
      const res = await fetch('/admin/api/rooms/' + room.code + '/mark', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-admin-action': 'mark' },
        body: JSON.stringify(mark),
      });
      if (res.status === 401) location.reload();
      if (res.status === 409) fail('The player or match changed. This note wasn’t saved.');
      else if (res.status === 429) fail('Too many marks. Try again in a minute.');
      else if (!res.ok) {
        fail('Couldn’t save this note. Try again.');
      } else {
        const item: Incident = await res.json();
        dispatchEvent(new CustomEvent('admin-marked', { detail: item }));
        show(item);
        modal.current?.close();
      }
    } catch {
      fail('Couldn’t save this note. Check the connection and try again.');
    } finally {
      wait(false);
    }
  };
  const active = room.phase === 'match';
  const changed = !active || (mark && (mark.match !== room.match || mark.instance !== room.instance));
  return (
    <>
      {saved && (
        <span role="status">
          Marked at {clock(saved.seconds!)} · <a href={issuePath(saved)}>View issue</a>
        </span>
      )}
      {active && <button onClick={start}>Mark issue</button>}
      <dialog class="admin-dialog" ref={modal} aria-labelledby="mark-title" onClose={() => set(undefined)}>
        <form
          onSubmit={e => {
            e.preventDefault();
            void save();
          }}
        >
          <h2 id="mark-title">Issue at {clock(mark?.seconds ?? 0)}</h2>
          <label>
            Issue note <small>Optional · Only visible to admins</small>
            <input
              autoFocus
              type="text"
              aria-label="Issue note"
              placeholder="What happened?"
              maxLength={180}
              value={mark?.note ?? ''}
              onInput={e => mark && set({ ...mark, note: e.currentTarget.value })}
            />
          </label>
          {changed && <p role="alert">The match ended. You can copy your note before closing.</p>}
          {error && (
            <p role="alert" class="error">
              {error}
            </p>
          )}
          <div class="actions">
            <button type="button" disabled={busy} onClick={() => modal.current?.close()}>
              Cancel
            </button>
            <button class="primary" disabled={busy || changed}>
              {busy ? 'Saving…' : 'Save issue'}
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}
