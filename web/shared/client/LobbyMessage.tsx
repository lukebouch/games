import { useState } from 'preact/hooks';
import { MAX_LOBBY_MESSAGE } from '../protocol.ts';
import './lobby-message.css';

type Props = { text?: string; save?: (text: string) => void | Promise<void> };

export function LobbyMessage({ text = '', save }: Props) {
  const [draft, edit] = useState<string | null>(null);
  const [status, setStatus] = useState<'idle' | 'saving' | 'failed'>('idle');
  const saving = status === 'saving';
  if (save && draft !== null) {
    const submit = async (value: string) => {
      setStatus('saving');
      try {
        await save(value);
        edit(null);
        setStatus('idle');
      } catch {
        setStatus('failed');
      }
    };
    return (
      <div class="lobby-message">
        <label>
          Lobby message
          <textarea
            autoFocus
            rows={3}
            maxLength={MAX_LOBBY_MESSAGE}
            placeholder="Back at 7:30. Pick a team while you wait!"
            value={draft}
            disabled={saving}
            onInput={e => edit(e.currentTarget.value)}
          />
        </label>
        <div class="message-actions">
          <button
            class="go primary"
            disabled={saving || !draft.trim() || draft.trim() === text}
            onClick={() => submit(draft.trim())}
          >
            {text ? 'Save changes' : 'Post message'}
          </button>
          <button disabled={saving} onClick={() => edit(null)}>
            Cancel
          </button>
          {text && (
            <button disabled={saving} onClick={() => submit('')}>
              Clear message
            </button>
          )}
          <small>
            {draft.length}/{MAX_LOBBY_MESSAGE}
          </small>
        </div>
        {status === 'failed' && <p role="alert">Couldn’t save the message. Try again.</p>}
      </div>
    );
  }
  if (!text && !save) return null;
  return (
    <div class={text ? 'lobby-message' : 'message-actions'}>
      {text && (
        <div role="status">
          <strong>Lobby message</strong>
          <p dir="auto">{text}</p>
        </div>
      )}
      {save && (
        <button
          onClick={() => {
            setStatus('idle');
            edit(text);
          }}
        >
          {text ? 'Edit message' : 'Add lobby message'}
        </button>
      )}
    </div>
  );
}
