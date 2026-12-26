// What a deploy of Bonus Room is doing, as it happens, in a strip across the top of every screen but a game's.
// The server streams it from GET /deploy (shared/server/deploy.ts), to anyone, joined to a room or not.
import { render } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import type { Deploy, DeployNews } from '../protocol.ts';
import { BUILD } from './fresh.ts';
import { $ } from './page.ts';

const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;
const clock = (ms: number) => {
  const s = Math.max(0, Math.round(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};
/** `RUN npm run build` reads better as `npm run build`. */
const tidy = (step: string) => step.replace(/^(RUN|COPY|FROM)\s+/, '').replace(/@sha256:\w+/, '');

/** The words for it. `stale` is that this page is older than the server's. */
export function words(d: Deploy, stale: boolean): { head: string; more: string } {
  const what = d.subject ? `“${d.subject}”` : d.commit;
  switch (d.phase) {
    case 'building':
      return {
        head: `Updating Bonus Room: ${what}`,
        more: d.step ? `Building · ${d.of ? `step ${d.done} of ${d.of} · ` : ''}${tidy(d.step)}` : 'Getting ready',
      };
    case 'waiting':
      return {
        head: `Update ready: ${what}`,
        more: `Goes live once nobody is playing. ${plural(d.rooms ?? 0, 'room')} still open.`,
      };
    case 'swapping':
      return { head: `Restarting Bonus Room with ${what}`, more: 'Back in a few seconds.' };
    case 'live':
      return { head: `Bonus Room is updated: ${what}`, more: stale ? 'Reload to get it.' : '' };
    case 'failed':
      return {
        head: `Update didn’t go live: ${what}`,
        more: d.error
          ? `${d.error[0].toUpperCase()}${d.error.slice(1)} Still on the previous version.`
          : 'Still on the previous version.',
      };
  }
}

function Apply({ id }: { id: string }) {
  const [allowed, setAllowed] = useState(false);
  const [pending, setPending] = useState(false);
  useEffect(() => {
    fetch('/admin/deploy')
      .then(r => r.ok && r.json())
      .then(data => setAllowed(!!data.allowed))
      .catch(() => {});
  }, []);
  if (!allowed) return null;
  async function apply() {
    if (
      !confirm(
        'Apply this update now? Bonus Room will restart: matches in progress end, and everyone comes back into their ' +
          'room by themselves once it’s back.',
      )
    )
      return;
    setPending(true);
    const response = await fetch('/admin/deploy', { method: 'POST', headers: { 'X-Apply-Deploy': id } }).catch(
      () => null,
    );
    if (response?.status === 202) return;
    setPending(false);
    alert(
      response?.status === 403
        ? 'Sign in again at /admin.'
        : 'Couldn’t apply this update. Refresh to check its status.',
    );
  }
  return (
    <button disabled={pending} onClick={apply}>
      {pending ? 'Restart requested' : 'Apply now'}
    </button>
  );
}

function Strip({ news, now }: { news: DeployNews; now: number }) {
  const d = news.deploy;
  if (!d) return null;
  const stale = !!BUILD && !!news.build && news.build !== BUILD;
  const { head, more } = words(d, stale);
  const going = d.phase === 'building' || d.phase === 'swapping';
  return (
    <div class={`deploy-${d.phase}`}>
      <p role="status">
        <b>{head}</b>
        {more && <span>{more}</span>}
      </p>
      {(going || d.phase === 'waiting') && <time aria-hidden="true">{clock(now - d.started)}</time>}
      {d.phase === 'waiting' && <Apply key={d.started} id={`${d.commit}-${d.started}`} />}
      {/* Manual fallback if the automatic reload did not get the new build. */}
      {d.phase === 'live' && stale && document.body.dataset.screen === 'join' && (
        <button onClick={() => location.reload()}>Reload</button>
      )}
      {going && (
        <i
          aria-hidden="true"
          style={d.of ? ({ '--done': (d.done ?? 0) / d.of } as Record<string, number>) : undefined}
          class={d.of && d.phase === 'building' ? 'part' : ''}
        />
      )}
    </div>
  );
}

let news: DeployNews = { deploy: null, build: '' };
/** An update is going live now, so the server is about to restart, or is. */
export const swapping = () => news.deploy?.phase === 'swapping';
/** Also whenever the page draws, as whether it is in a room changes what it shows. */
export const drawDeploy = () => render(<Strip news={news} now={Date.now()} />, $('deploy'));

/**
 * Listens for as long as the page is open. The server goes away while it is swapped, and some proxies answer with an
 * error meanwhile, which a browser doesn't try again after.
 */
export function followDeploys(check: (build: string) => void) {
  let tries = 0;
  const open = () => {
    const es = new EventSource('/deploy');
    es.onmessage = e => {
      tries = 0;
      try {
        news = JSON.parse(e.data);
      } catch {
        return;
      }
      check(news.build);
      drawDeploy();
    };
    es.onerror = () => {
      if (es.readyState === EventSource.CLOSED) setTimeout(open, Math.min(30, 2 ** tries++) * 1000);
    };
  };
  open();
  // The clock ticks while there is one.
  setInterval(() => {
    if (news.deploy && news.deploy.phase !== 'live' && news.deploy.phase !== 'failed') drawDeploy();
  }, 1000);
}
