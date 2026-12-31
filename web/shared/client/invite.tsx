import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { Copy } from './copy.tsx';
import { Icon } from './icon.tsx';
import { inviteLink, watchLink } from './links.ts';
import { outside } from './settings.tsx';
import './invite.css';

const QR = 'M2 2h6v6H2zM12 2h6v6h-6zM2 12h6v6H2zM12 12h2v2h-2zM18 12v3M12 18h3M18 18h.01';

/** Make it on this device, only while it's on screen. No need to send a room link to another site. */
function Code({ link, alt }: { link: string; alt: string }) {
  const [picture, set] = useState<string>();
  useEffect(() => {
    let here = true;
    void import('uqr')
      .then(({ renderSVG }) => {
        if (here) set('data:image/svg+xml,' + encodeURIComponent(renderSVG(link, { border: 4, ecc: 'M' })));
      })
      .catch(() => {
        if (here) set('');
      });
    return () => {
      here = false;
    };
  }, [link]);
  if (picture === '') return <span role="status">Use the room code instead.</span>;
  return picture ? <img class="room-qr" src={picture} alt={alt} /> : <span class="room-qr" aria-busy="true" />;
}

/** On a TV there's no one at the controls to open the invitation. */
export function TVInvite({ code }: { code: string }) {
  return (
    <div id="tv-invite">
      <Code key={code} link={inviteLink(code)} alt={`Scan to join room ${code}`} />
      <span>Scan to join</span>
    </div>
  );
}

function Card({ code, close }: { code: string; close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [watch, setWatch] = useState(false);
  const [failed, setFailed] = useState(false);
  const link = watch ? watchLink(code) : inviteLink(code);
  const action = watch ? 'watch' : 'join';
  const share = async () => {
    try {
      await navigator.share({ title: `Bonus Room · ${code}`, url: link });
    } catch (e) {
      if (!(e instanceof DOMException && e.name === 'AbortError')) setFailed(true);
    }
  };
  useLayoutEffect(() => {
    dialog.current!.showModal();
  }, []);
  return (
    <dialog id="invite-card" ref={dialog} aria-labelledby="invite-title" onPointerDown={outside} onClose={close}>
      <header>
        <h2 id="invite-title">Room {code}</h2>
        <button aria-label="Close invite" onClick={() => dialog.current!.close()}>
          <Icon d="M5 5l10 10M15 5 5 15" />
        </button>
      </header>
      <div class="seats" role="group" aria-label="Invite as">
        {['Player', 'Spectator'].map((name, i) => (
          <button
            key={name}
            aria-pressed={watch === !!i}
            onClick={() => {
              setWatch(!!i);
              setFailed(false);
            }}
          >
            {name}
          </button>
        ))}
      </div>
      <p aria-live="polite">{watch ? 'Scan to watch without taking a seat.' : 'Scan to join the room and play.'}</p>
      <Code key={link} link={link} alt={`QR code to ${action} room ${code}`} />
      <span class="url">{link}</span>
      <div class="actions">
        <Copy key={link} id="copy-card" link={() => link}>
          Copy link
        </Copy>
        {typeof navigator.share === 'function' && (
          <button class="go" onClick={share}>
            Share
          </button>
        )}
      </div>
      {failed && <p role="status">Couldn’t share. Copy the link instead.</p>}
    </dialog>
  );
}

export function Invite({ code }: { code: string }) {
  const [open, set] = useState(false);
  return (
    <>
      <button id="scan" aria-haspopup="dialog" onClick={() => set(true)}>
        <Icon d={QR} />
        QR code
      </button>
      {open && <Card code={code} close={() => set(false)} />}
    </>
  );
}
