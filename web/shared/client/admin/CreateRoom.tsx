import { useRef, useState } from 'preact/hooks';
import { keptOpen, type NewRoom, type RoomSummary } from '../../monitor.ts';
import { CODE, MAX_LOBBY_MESSAGE } from '../../protocol.ts';
import { roomPath } from './routes.ts';
import { dateOf } from './ui.tsx';

export function CreateRoom() {
  const modal = useRef<HTMLDialogElement>(null);
  const [code, setCode] = useState('');
  const [text, setText] = useState('');
  const [hours, setHours] = useState<NewRoom['hours']>(2);
  const [error, fail] = useState('');
  const [busy, wait] = useState(false);
  const create = async () => {
    if (busy) return;
    if (code && !CODE.test(code)) return fail('Use 3 letters or numbers, or leave the code blank.');
    wait(true);
    fail('');
    try {
      const res = await fetch('/admin/api/rooms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Admin-Action': 'create' },
        body: JSON.stringify({ code, text, hours } satisfies NewRoom),
      });
      if (res.status === 401) return location.reload();
      if (res.status === 409) return fail((await res.json()).error);
      if (!res.ok) throw new Error();
      const path = roomPath(await res.json());
      modal.current?.close();
      location.assign(path);
    } catch {
      fail('Couldn’t create the room. Check the connection and try again.');
    } finally {
      wait(false);
    }
  };
  return (
    <>
      <button class="primary" aria-haspopup="dialog" onClick={() => modal.current?.showModal()}>
        Create room
      </button>
      <dialog
        class="admin-dialog"
        ref={modal}
        aria-labelledby="create-title"
        onCancel={e => {
          if (busy) e.preventDefault();
        }}
        onClose={() => fail('')}
      >
        <form
          onSubmit={e => {
            e.preventDefault();
            void create();
          }}
        >
          <div>
            <h2 id="create-title" tabIndex={-1} autoFocus={matchMedia('(pointer: coarse)').matches}>
              Create room
            </h2>
            <p class="subtle">You’ll stay in the admin panel.</p>
          </div>
          <label>
            Room code
            <input
              type="text"
              value={code}
              placeholder="Random if blank"
              maxLength={3}
              autoFocus={matchMedia('(pointer: fine)').matches}
              autoComplete="off"
              autoCapitalize="characters"
              spellcheck={false}
              disabled={busy}
              onInput={e => {
                setCode(e.currentTarget.value.toUpperCase());
                fail('');
              }}
            />
          </label>
          <div>
            <label>
              Keep open when empty
              <select
                value={String(hours)}
                disabled={busy}
                onChange={e => {
                  const value = e.currentTarget.value;
                  setHours(value === 'manual' ? value : (Number(value) as 0 | 1 | 2));
                }}
              >
                <option value="1">1 hour</option>
                <option value="2">2 hours</option>
                <option value="manual">Until released</option>
                <option value="0">Standard · 1 minute</option>
              </select>
            </label>
            <small>
              {hours
                ? 'Persistent room. The first admin to join becomes host.'
                : 'The first player to join becomes host.'}
            </small>
          </div>
          <div>
            <label>
              Lobby message
              <textarea
                placeholder="Optional · We’ll start at 7:30!"
                rows={3}
                value={text}
                maxLength={MAX_LOBBY_MESSAGE}
                disabled={busy}
                onInput={e => setText(e.currentTarget.value)}
                onKeyDown={e => {
                  if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
                    e.preventDefault();
                    e.currentTarget.form?.requestSubmit();
                  }
                }}
              />
            </label>
            <small>
              {text.length}/{MAX_LOBBY_MESSAGE}
            </small>
          </div>
          {error && (
            <p class="error" role="alert">
              {error}
            </p>
          )}
          <div class="actions">
            <button type="button" disabled={busy} onClick={() => modal.current?.close()}>
              Cancel
            </button>
            <button type="submit" class="primary" disabled={busy}>
              {busy ? 'Creating…' : 'Create room'}
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}

export function Persistence({ room, now }: { room: RoomSummary; now: number }) {
  const [state, set] = useState<'idle' | 'confirm' | 'saving' | 'failed'>('idle');
  const until = room.keepOpenUntil;
  if (until === undefined) return null;
  const active = keptOpen(until, now);
  const release = async () => {
    set('saving');
    try {
      const res = await fetch('/admin/api/rooms/' + room.code + '/release', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Admin-Action': 'release' },
        body: JSON.stringify({ instance: room.instance }),
      });
      if (res.status === 401) return location.reload();
      if (!res.ok) throw new Error();
      location.assign('/admin');
    } catch {
      set('failed');
    }
  };
  return (
    <div class="persistence">
      <div>
        <strong>{active ? 'Persistent room' : 'Room released'}</strong>
        <small>
          {active
            ? until === 'manual'
              ? 'Stays open until released.'
              : 'Kept open until ' + dateOf(until) + '.'
            : 'Closes after a minute empty.'}
          {!room.host && ' Waiting for an admin to host.'}
        </small>
      </div>
      {active &&
        (state === 'confirm' ? (
          <div class="actions">
            <span>Close if empty? Anyone playing can stay.</span>
            <button onClick={() => set('idle')}>Cancel</button>
            <button class="primary" onClick={release}>
              Confirm release
            </button>
          </div>
        ) : (
          <button disabled={state === 'saving'} onClick={() => set('confirm')}>
            {state === 'saving' ? 'Releasing…' : 'Release room'}
          </button>
        ))}
      {state === 'failed' && (
        <p role="alert" class="error">
          Couldn’t release the room. Refresh and try again.
        </p>
      )}
    </div>
  );
}
