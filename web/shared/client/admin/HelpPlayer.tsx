// Tech support: what an admin can do for one player, and what their browser says is wrong.
import { useState } from 'preact/hooks';
import type { Reading, RoomSummary } from '../../monitor.ts';
import { MAX_SAY, type Help } from '../../protocol.ts';
import { issuesIn, type Issue } from '../checks.ts';
import { Section } from './ui.tsx';

const steps = ({ title, steps, address }: Issue) =>
  [title, ...steps.map((s, i) => `${i + 1}. ${s}`), address].filter(Boolean).join('\n').slice(0, MAX_SAY);

export function HelpPlayer({ room, p }: { room: RoomSummary; p: Reading }) {
  const [said, tell] = useState('');
  const [failed, fail] = useState(false);
  const [busy, wait] = useState(false);
  const [name, setName] = useState('');
  const [text, setText] = useState('');
  const [sure, ask] = useState(false);
  const quick = room.code.startsWith('quick-');
  const issues = p.checked ? issuesIn(p.checked) : [];

  const help = async (h: Help, done: string) => {
    wait(true);
    let ok = false;
    try {
      const res = await fetch(`/admin/api/rooms/${room.code}/players/${p.id}/help`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-admin-action': 'help' },
        body: JSON.stringify({ instance: room.instance, help: h }),
      });
      if (res.status === 401) location.reload();
      ok = res.ok;
    } catch {
      /* said below */
    }
    wait(false);
    fail(!ok);
    tell(ok ? done : 'That didn’t work. Check that they’re still connected and try again.');
    return ok;
  };
  const act = (h: Help, done: string, label: string) => (
    <button type="button" disabled={busy} onClick={() => void help(h, done)}>
      {label}
    </button>
  );
  return (
    <Section title="Help">
      <div class="help-player">
        {issues.map(i => (
          <div key={i.id} class="help-issue">
            <span>
              <b>{i.title}</b>
              <small>{i.effect}</small>
            </span>
            {p.connected && act({ do: 'say', text: steps(i) }, 'Sent them the steps.', 'Send steps')}
          </div>
        ))}
        {!quick && !issues.length && (
          <p>{p.checked ? '✓ Their browser check found no problems.' : 'Their browser check hasn’t arrived yet.'}</p>
        )}
        <div class="actions">
          {p.connected && (
            <>
              {act({ do: 'reload' }, 'Reloading their page.', 'Reload page')}
              {p.eased
                ? act({ do: 'ease', on: false }, 'Graphics put back.', 'Restore graphics')
                : act({ do: 'ease', on: true }, 'Graphics lowered.', 'Lower graphics')}
              {p.asking && act({ do: 'letin' }, 'Let into the call.', 'Let into call')}
              {p.voice &&
                (p.muted
                  ? act({ do: 'unmute' }, 'Asked them to unmute.', 'Ask to unmute')
                  : act({ do: 'mute' }, 'Muted them.', 'Mute'))}
              {p.voice && act({ do: 'redial' }, 'Reconnecting their voice.', 'Reconnect voice')}
            </>
          )}
          {sure ? (
            <>
              <button type="button" onClick={() => ask(false)}>
                Cancel
              </button>
              <button
                type="button"
                class="primary"
                disabled={busy}
                onClick={() => {
                  ask(false);
                  void help({ do: 'remove' }, 'Removed. They can join again.');
                }}
              >
                Remove {p.name}?
              </button>
            </>
          ) : (
            <button type="button" onClick={() => ask(true)}>
              Remove from room
            </button>
          )}
        </div>
        {p.connected && (
          <form
            onSubmit={async e => {
              e.preventDefault();
              if (await help({ do: 'say', text }, 'Message sent.')) setText('');
            }}
          >
            <input
              type="text"
              aria-label="Message"
              placeholder="Message on their screen"
              maxLength={MAX_SAY}
              value={text}
              onInput={e => setText(e.currentTarget.value)}
            />
            <button disabled={busy || !text.trim()}>Send</button>
          </form>
        )}
        {p.connected && !quick && (
          <form
            onSubmit={async e => {
              e.preventDefault();
              if (await help({ do: 'rename', name }, 'Renamed.')) setName('');
            }}
          >
            <input
              type="text"
              aria-label="New name"
              placeholder={p.name}
              maxLength={14}
              value={name}
              onInput={e => setName(e.currentTarget.value)}
            />
            <button disabled={busy || !name.trim()}>Rename</button>
          </form>
        )}
        <p role="status" class={failed ? 'error' : undefined}>
          {said}
        </p>
      </div>
    </Section>
  );
}
