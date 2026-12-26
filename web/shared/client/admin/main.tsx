import { render } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { Icon } from '../icon.tsx';
import { Archive, Match } from './Archive.tsx';
import { useArchive, useLive, type Status } from './data.ts';
import { Issue, Issues } from './Issues.tsx';
import { Games, Overview, Server } from './Overview.tsx';
import { Room } from './Room.tsx';
import { BUILD } from '../build.ts';
import { roomName, useRoute } from './routes.ts';
import { Empty, gameName, icons, timeOf } from './ui.tsx';
import './style.css';

const sections = { rooms: 'Rooms', games: 'Games', matches: 'Match logs', issues: 'Issues', server: 'Server' };
type Tab = keyof typeof sections;
function Header({ tab, status, at, refresh }: { tab: Tab; status: Status; at?: number; refresh: () => void }) {
  const menu = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const outside = (e: Event) => {
      if (menu.current && !menu.current.contains(e.target as Node)) menu.current.open = false;
    };
    const escape = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && menu.current?.open) {
        menu.current.open = false;
        menu.current.querySelector('summary')?.focus();
      }
    };
    document.addEventListener('click', outside);
    document.addEventListener('focusin', outside);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('click', outside);
      document.removeEventListener('focusin', outside);
      document.removeEventListener('keydown', escape);
    };
  }, []);
  return (
    <header class="mast">
      <div class="bar">
        <a class="brand" href="/admin">
          Bonus Room <span>Admin</span>
        </a>
        <nav aria-label="Admin sections">
          {(Object.keys(sections) as Tab[]).map(key => (
            <a
              key={key}
              aria-current={tab === key ? 'page' : undefined}
              href={key === 'rooms' ? '/admin' : '/admin/' + key}
            >
              <Icon d={icons[key]} />
              {sections[key]}
            </a>
          ))}
        </nav>
        <div class="tools">
          <span class="connection" data-live={status === 'Live' || undefined}>
            <span role="status">{status}</span>
            {at && <time title="Last update">{timeOf(at)}</time>}
          </span>
          <button aria-label="Refresh data" title="Refresh data" onClick={refresh}>
            <Icon d={icons.refresh} />
          </button>
          <details ref={menu}>
            <summary aria-label="Admin menu">
              <Icon d={icons.more} />
            </summary>
            <div class="account">
              <a href="/">Open Bonus Room</a>
              <button onClick={() => location.reload()}>Reload app</button>
              <form method="post" action="/admin/logout" onSubmit={() => dispatchEvent(new Event('admin-signout'))}>
                <button>Sign out</button>
              </form>
            </div>
          </details>
        </div>
      </div>
    </header>
  );
}

function Panel() {
  const url = useRoute();
  const [, , part, id] = url.pathname.split('/');
  const tab: Tab = Object.hasOwn(sections, part) ? (part as Tab) : 'rooms';
  const [refresh, bump] = useState(0);
  const related = tab === 'issues' ? url.searchParams.get('room') : null;
  const room = related && /^(?:[A-Z0-9]{3}|quick-[0-9a-f-]{36})$/.test(related) ? related : '';
  const { data, status } = useLive(tab === 'rooms' ? (id ?? '') : room, refresh);
  const archive = tab !== 'rooms' || !!id;
  const { files, failed } = useArchive(archive && data ? [data.boot, data.saved, refresh].join('-') : undefined);
  const props = { url, files: files ?? [], refresh };
  useEffect(() => {
    const name = id && tab === 'rooms' ? roomName(id) : id && tab === 'games' ? gameName(id) : sections[tab];
    document.title = name + ' · Bonus Room Admin';
  }, [id, tab]);
  useEffect(() => {
    if (!url.hash || ((tab === 'matches' || url.searchParams.has('inspect')) && url.hash.startsWith('#line-'))) return;
    const go = () => {
      const el = document.getElementById(url.hash.slice(1));
      if (!el) return false;
      if (el instanceof HTMLDetailsElement) el.open = true;
      el.scrollIntoView({ block: 'start' });
      return true;
    };
    if (go()) return;
    const observer = new MutationObserver(() => {
      if (go()) observer.disconnect();
    });
    observer.observe(document.body, { subtree: true, childList: true });
    const t = setTimeout(() => observer.disconnect(), 5000);
    return () => {
      observer.disconnect();
      clearTimeout(t);
    };
  }, [url.href]);
  const page = () => {
    if (!data)
      return (
        <Empty>
          {status === 'Connecting' ? 'Opening Bonus Room…' : 'Waiting for the server…'}
          <button onClick={() => bump(n => n + 1)}>Try again</button>
        </Empty>
      );
    if (tab === 'rooms') return id ? <Room {...props} data={data} code={id} /> : <Overview {...props} data={data} />;
    if (tab === 'server') return <Server data={data} files={files} />;
    if (tab === 'issues')
      return id ? (
        <Issue {...props} data={data} id={id} pending={!files && !failed} />
      ) : (
        <Issues {...props} data={data} />
      );
    if (tab === 'matches' && id) return <Match {...props} data={data} id={id} />;
    if (tab === 'games' && !id) return <Games {...props} data={data} />;
    return files ? (
      <Archive {...props} data={data} game={tab === 'games' ? id : undefined} />
    ) : (
      !failed && <Empty>Opening match list…</Empty>
    );
  };
  return (
    <>
      <Header tab={tab} status={status} at={data?.server.at} refresh={() => bump(n => n + 1)} />
      <main tabIndex={-1}>
        {data && status !== 'Live' && status !== 'Connecting' && (
          <p class="banner" role="status">
            Updates interrupted. Last seen at {timeOf(data.server.at)}. Trying to reconnect…
          </p>
        )}
        {data && data.build && data.build !== BUILD && (
          <p class="banner">
            A new version is available. <button onClick={() => location.reload()}>Reload app</button>
          </p>
        )}
        {archive && failed && (
          <p class="banner" role="alert">
            Couldn’t update the match list. <button onClick={() => bump(n => n + 1)}>Retry</button>
          </p>
        )}
        <div key={url.pathname}>{page()}</div>
      </main>
    </>
  );
}

// Fragments never go to the server. Carry a link to a specific line through sign-in.
const redirect = document.querySelector<HTMLInputElement>('.signin input[name="next"]');
if (redirect && location.hash && !redirect.value.includes('#')) redirect.value += location.hash;
const root = document.getElementById('panel');
if (root && document.getElementById('games')) {
  root.replaceChildren();
  render(<Panel />, root);
}
