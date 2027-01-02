import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { mmss } from '../../kit/format.ts';
import type { RoomResult } from '../protocol.ts';
import { gameOf } from './games.ts';
import { Icon } from './icon.tsx';
import { outside } from './settings.tsx';
import './results.css';

function History({ results, close }: { results: RoomResult[]; close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    dialog.current!.showModal();
  }, []);
  return (
    <dialog id="results" ref={dialog} aria-labelledby="results-title" onPointerDown={outside} onClose={close}>
      <header>
        <h2 id="results-title">Recent results</h2>
        <button aria-label="Close results" onClick={() => dialog.current!.close()}>
          <Icon d="M5 5l10 10M15 5 5 15" />
        </button>
      </header>
      <ol tabIndex={0} aria-label="Finished matches, newest first">
        {results.map(({ game, match, result, seconds }) => {
          const g = gameOf(game);
          return (
            <li key={match}>
              {g && <img src={'data:image/svg+xml,' + encodeURIComponent(g.art)} alt="" />}
              <div>
                <small>
                  #{match} · {g?.info.name ?? game}
                </small>
                <b>{result}</b>
              </div>
              <time dateTime={'PT' + seconds + 'S'}>{mmss(seconds)}</time>
            </li>
          );
        })}
      </ol>
    </dialog>
  );
}

export function Results({ results }: { results: RoomResult[] }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button id="past" aria-haspopup="dialog" onClick={() => setOpen(true)}>
        Results · {results.length}
      </button>
      {open && <History results={results} close={() => setOpen(false)} />}
    </>
  );
}
