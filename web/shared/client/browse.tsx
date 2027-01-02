// A look at the house games before starting a room. Their covers and descriptions come with the page.
import { render } from 'preact';
import { useState } from 'preact/hooks';
import { LOCKED } from '../../games/shelf.ts';
import { range } from './facts.ts';
import type { Manifest } from './game.ts';
import { games } from './games.ts';
import { Icon } from './icon.tsx';
import { picks } from './memory.ts';
import { $ } from './page.ts';
import type { FirstGame } from './session.ts';
import { outside } from './settings.tsx';
import './browse.css';

const shelf = games.filter(g => !g.author && !LOCKED.includes(g.info.id));
const box = $<HTMLDialogElement>('library');
// Inline copies of the same art can lose their gradients when one of them is hidden.
const picture = (g: Manifest) => 'data:image/svg+xml,' + encodeURIComponent(g.art);

function Library({ first, name, create }: { first: Manifest; name: HTMLInputElement; create: (g: Manifest) => void }) {
  const [game, choose] = useState(first);
  const { info } = game;
  return (
    <>
      <div class="library-head">
        <h2 id="libraryhead">Browse games</h2>
        <button aria-label="Close game browser" onClick={() => box.close()}>
          <Icon d="M5 5l10 10M15 5 5 15" />
        </button>
      </div>
      <div class="library-body">
        <div class="catalog" role="group" aria-label="Games">
          {shelf.map(g => (
            <button
              key={g.info.id}
              aria-pressed={game === g}
              onClick={() => choose(g)}
              onKeyDown={e => {
                const by =
                  e.key === 'ArrowDown' || e.key === 'ArrowRight'
                    ? 1
                    : e.key === 'ArrowUp' || e.key === 'ArrowLeft'
                      ? -1
                      : 0;
                if (!by) return;
                e.preventDefault();
                const i = (shelf.indexOf(g) + by + shelf.length) % shelf.length;
                (e.currentTarget.parentElement!.children[i] as HTMLButtonElement).focus();
                choose(shelf[i]);
              }}
            >
              <img src={picture(g)} alt="" />
              <span>
                {g.info.name}
                <small>{range(g.info.players)}</small>
              </span>
            </button>
          ))}
        </div>
        <div class="preview">
          <div aria-live="polite" aria-atomic="true">
            <img src={picture(game)} alt="" />
            <h3>{info.name}</h3>
            <b>{range(info.players)}</b>
            <p>{game.preview || info.about}</p>
          </div>
          <form
            onSubmit={e => {
              e.preventDefault();
              name.value = $<HTMLInputElement>('hostname').value;
              box.close();
              create(game);
            }}
          >
            <label for="hostname">Your name</label>
            <input
              id="hostname"
              required
              maxLength={name.maxLength}
              pattern=".*\S.*"
              autoComplete="off"
              defaultValue={name.value}
            />
            <button class="go">Create room</button>
            <p>
              By playing, you agree to the <a href="./privacy">Privacy and terms</a>.
            </p>
          </form>
        </div>
      </div>
    </>
  );
}

export function browse(name: HTMLInputElement, start: (first: FirstGame) => void) {
  const create = ({ info }: Manifest) => start({ t: 'pick', game: info.id, settings: picks(info).get() });
  if (!shelf.length) return;
  const open = (first: Manifest) => {
    render(<Library first={first} name={name} create={create} />, box);
    box.showModal();
    box.querySelector<HTMLButtonElement>('[aria-pressed=true]')?.focus();
  };
  box.onpointerdown = outside;
  box.onclose = () => {
    if (!box.open) render(null, box);
  };
  $('browse').hidden = false;
  $('browse').onclick = () => open(shelf[0]);
  render(
    <>
      {shelf.slice(0, 3).map(g => (
        <button key={g.info.id} aria-label={`Preview ${g.info.name}`} aria-haspopup="dialog" onClick={() => open(g)}>
          <img alt="" src={picture(g)} />
        </button>
      ))}
    </>,
    $('covers'),
  );
}
