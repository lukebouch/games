import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { MAX_QUEUE, type GameQueue, type RoomView } from '../protocol.ts';
import { mayChange, type In } from './choices.ts';
import { blocked, headcount, range } from './facts.ts';
import type { Manifest } from './game.ts';
import { gameOf, partOf, shelfOf } from './games.ts';
import { Icon } from './icon.tsx';
import { picks } from './memory.ts';
import type { Session } from './session.ts';
import { outside } from './settings.tsx';
import './queue.css';

export function setUp(s: Session, g: Manifest) {
  void partOf(g)().catch(() => {});
  s.send({ t: 'pick', game: g.info.id, settings: picks(g.info).get() });
}

const LIST = 'M3 5h1m3 0h10M3 10h1m3 0h10M3 15h1m3 0h5';
const thumb = (g: Manifest) => <span class="art" aria-hidden="true" dangerouslySetInnerHTML={{ __html: g.art }} />;
const nameOf = (id: string) => gameOf(id)?.info.name ?? id;

function fit(room: RoomView, g: Manifest) {
  const why = blocked(room, g.info);
  return why || (headcount(room) > g.info.players[1] ? 'Take turns' : range(g.info.players));
}

/** A plan stays local until Save. Another host may be editing in their own browser. */
function Editor({ s, room, queue, done }: In & { queue: GameQueue; done: () => void }) {
  const box = useRef<HTMLDialogElement>(null);
  const [draft, plan] = useState(queue);
  const scroller = useRef<HTMLDivElement>(null);
  const anchor = useRef<{ button: HTMLButtonElement; top: number } | null>(null);
  // Keep the game under a finger as the order above it grows.
  useLayoutEffect(() => {
    if (!anchor.current || !scroller.current) return;
    const { button, top } = anchor.current;
    scroller.current.scrollTop += button.getBoundingClientRect().top - top;
    anchor.current = null;
  }, [draft]);
  const host = mayChange({ s, room });
  const games = host ? draft.games : queue.games;
  const stale = host && queue.revision !== draft.revision;
  const full = games.length === MAX_QUEUE;
  const different = games.length !== queue.games.length || games.some((id, i) => id !== queue.games[i]);
  const edit = (games: string[]) => plan({ ...draft, games });
  const move = (i: number, d: number) => {
    const next = games.slice();
    const [game] = next.splice(i, 1);
    if (d) next.splice(i + d, 0, game);
    edit(next);
  };
  useLayoutEffect(() => {
    const dialog = box.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  const save = () => {
    if (!host || stale || !different) return;
    s.send({ t: 'queue', ...draft });
    box.current?.close();
  };
  return (
    <dialog ref={box} id="queueplan" aria-labelledby="queuehead" onClose={done} onPointerDown={outside}>
      <header>
        <h2 id="queuehead">Game queue</h2>
        <span role="status">
          {games.length} / {MAX_QUEUE}
        </span>
      </header>
      <div class="queue-scroll" ref={scroller}>
        <p>
          {host
            ? 'Pick games in order. Add a game again for a rematch.'
            : 'The host can change the order or play a game off the shelf.'}
        </p>
        {games.length === 0 ? (
          <p class="queue-empty">{host ? 'Choose the first game below.' : 'No games left in the queue.'}</p>
        ) : (
          <ol aria-label="Games in order">
            {games.map((id, i) => {
              const g = gameOf(id);
              const name = nameOf(id);
              return (
                <li key={i}>
                  <span class="queue-num">{i + 1}</span>
                  {g && thumb(g)}
                  <b>{name}</b>
                  {host && (
                    <>
                      <button aria-label={'Move ' + name + ' up'} disabled={!i} onClick={() => move(i, -1)}>
                        <Icon d="M4 13l6-6 6 6" />
                      </button>
                      <button
                        aria-label={'Move ' + name + ' down'}
                        disabled={i === games.length - 1}
                        onClick={() => move(i, 1)}
                      >
                        <Icon d="M4 7l6 6 6-6" />
                      </button>
                      <button aria-label={'Remove ' + name} onClick={() => move(i, 0)}>
                        <Icon d="M5 5l10 10M5 15L15 5" />
                      </button>
                    </>
                  )}
                </li>
              );
            })}
          </ol>
        )}
        {host && (
          <section aria-label="Add games">
            <h3>{full ? 'Queue full' : 'Add a game'}</h3>
            <div>
              {shelfOf(room).map(g => {
                const count = games.filter(id => id === g.info.id).length;
                return (
                  <button
                    key={g.info.id}
                    disabled={full}
                    aria-label={'Add ' + g.info.name}
                    onClick={e => {
                      const button = e.currentTarget;
                      anchor.current = { button, top: button.getBoundingClientRect().top };
                      edit([...games, g.info.id]);
                    }}
                  >
                    {thumb(g)}
                    <span>
                      <b>{g.info.name}</b>
                      <small>{g.author ? 'by ' + g.author : fit(room, g)}</small>
                    </span>
                    {count > 0 ? <i>×{count}</i> : <Icon d="M3 10h14M10 3v14" />}
                  </button>
                );
              })}
            </div>
          </section>
        )}
      </div>
      <footer>
        {stale ? (
          <p role="alert">The queue changed. Load the current order to edit it.</p>
        ) : (
          host &&
          games.length > 0 && (
            <button class="queue-clear" onClick={() => edit([])}>
              Clear
            </button>
          )
        )}
        <button class="queue-close" onClick={() => box.current?.close()}>
          {host ? 'Cancel' : 'Close'}
        </button>
        {host &&
          (stale ? (
            <button class="go" onClick={() => plan(queue)}>
              Load queue
            </button>
          ) : (
            <button class="go" disabled={!different} onClick={save}>
              Save queue
            </button>
          ))}
      </footer>
    </dialog>
  );
}

export function QueueButton({ s, room }: In) {
  const [open, setOpen] = useState(false);
  const q = room.queue;
  const host = mayChange({ s, room });
  if (!q || (!host && !q.games.length)) return null;
  return (
    <>
      <button class="queue-open" aria-haspopup="dialog" onClick={() => setOpen(true)}>
        <Icon d={LIST} />
        {q.games.length ? 'Queue · ' + q.games.length : 'Queue games'}
      </button>
      {open && <Editor s={s} room={room} queue={q} done={() => setOpen(false)} />}
    </>
  );
}

export function NextUp({ s, room }: In) {
  const q = room.queue?.games ?? [];
  const next = gameOf(q[0]);
  if (!next) return null;
  return (
    <div class="queue-next">
      {thumb(next)}
      <div>
        <strong>Up next · {next.info.name}</strong>
        {q.length > 1 && <span>{'Then ' + q.slice(1).map(nameOf).join(' · ')}</span>}
      </div>
      {mayChange({ s, room }) && (
        <button class="go" onClick={() => setUp(s, next)}>
          Set up next
        </button>
      )}
    </div>
  );
}
