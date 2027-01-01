// The page that teaches a game (tutorial.ts).
import { render } from 'preact';
import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { Settings } from '../protocol.ts';
import { still } from '../../kit/canvas/motion.ts';
import { device, onDevice } from '../../kit/input/device.ts';
import { fit, sizeOf } from './draw.ts';
import type { ClientGame } from './game.ts';
import { showLoading, type Part } from './load.ts';
import { kit, type Kit, type Picture, type Lessons, type Step, type Tutorial } from './tutorial.ts';

/** `stood` is what it was last drawn for (`standing`), if it stands still. */
type Shown = { g: CanvasRenderingContext2D; picture: Picture; kit: Kit; stood?: string };
const showing = new Map<Element, Shown>();
const all = new Map<Element, Picture>();
let shown = () => {};
/** Runs when a picture comes on screen. */
export const onPictures = (run: () => void) => {
  shown = run;
};
/** Whether any picture is on screen. */
export const picturing = () => showing.size > 0;
const watch = new IntersectionObserver(list => {
  for (const { target, isIntersecting } of list) {
    const picture = all.get(target);
    if (!picture || !isIntersecting) {
      showing.delete(target);
      continue;
    }
    const g = (target as HTMLCanvasElement).getContext('2d')!;
    showing.set(target, { g, picture, kit: kit(g, picture.view) });
  }
  if (picturing()) shown();
});
/** Goes up when what was drawn may be wrong or gone: a font arrived, the canvas was lost, or the tab was away. */
let stale = 0;
const spoil = () => void stale++;
document.fonts.addEventListener('loadingdone', spoil);
document.addEventListener('contextrestored', spoil, true); // it doesn't bubble
document.addEventListener('visibilitychange', spoil);
/** Everything that changes how a picture that stands still looks. Some name keys of the device in use. */
function standing({ canvas }: CanvasRenderingContext2D) {
  const { w, h } = sizeOf(canvas);
  return [w, h, device(), stale].join();
}
/** Draws the pictures that are on screen. Call once a frame: one that stands still is only drawn when it has to be. */
export function drawPictures(now: number) {
  for (const [cv, shown] of showing) {
    const { g, picture, kit } = shown;
    if (!cv.isConnected) {
      showing.delete(cv);
      continue;
    }
    const stands = still() ? standing(g) : undefined;
    if (stands && stands === shown.stood) continue;
    shown.stood = stands;
    const { w } = fit(g);
    const [x, y, wide] = picture.view;
    const k = w / wide;
    g.setTransform(k, 0, 0, k, -x * k, -y * k);
    g.save();
    // A picture that can't be drawn must not stop the game's own drawing.
    try {
      picture.draw(kit, still() ? picture.still : now % picture.loop);
    } catch (e) {
      showing.delete(cv);
      all.delete(cv);
      console.error(e);
    }
    g.restore();
  }
}

const Rich = ({ text }: { text: string }) => (
  <>
    {text
      .split(/(\[[^\]]+\]|\*\*[^*]+\*\*)/)
      .filter(Boolean)
      .map(x => (x[0] === '[' ? <kbd>{x.slice(1, -1)}</kbd> : x.startsWith('**') ? <b>{x.slice(2, -2)}</b> : x))}
  </>
);
/** Hidden from screen readers, since the words beside it say the same. */
function Moving({ picture }: { picture: Picture }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const cv = ref.current!;
    all.set(cv, picture);
    watch.observe(cv);
    return () => {
      watch.unobserve(cv);
      all.delete(cv);
      showing.delete(cv);
    };
  }, []);
  return <canvas aria-hidden="true" ref={ref} />;
}
// A canvas is only ever used for one picture, which may leave it in any state.
const Lesson = ({ step }: { step: Step }) => (
  <li>
    <Moving key={step.picture} picture={step.picture} />
    <h4>{step.title}</h4>
    <p key={step.text}>
      <Rich text={step.text} />
    </p>
  </li>
);
// Words are keyed by what they say, so a change of settings or device makes them again rather than turning one row into
// another.
const Keys = ({ controls }: Pick<Lessons, 'controls'>) => (
  <dl class="keys">
    {controls.map(([what, how]) => (
      <div key={what}>
        <dt>{what}</dt>
        <dd key={how}>
          <Rich text={how} />
        </dd>
      </div>
    ))}
  </dl>
);
const Chapters = ({ chapters, tips }: Pick<Lessons, 'chapters' | 'tips'>) => (
  <>
    {chapters
      .filter(c => c.steps.length)
      .map(c => (
        <section>
          <h3>{c.title}</h3>
          <ol>
            {c.steps.map(step => (
              <Lesson step={step} />
            ))}
          </ol>
        </section>
      ))}
    {tips.length > 0 && (
      <section>
        <h3>Good to know</h3>
        <ul class="tips">
          {tips.map(t => (
            <li key={t}>
              <Rich text={t} />
            </li>
          ))}
        </ul>
      </section>
    )}
  </>
);
/** `open` is kept here so that it outlasts a change of settings, even to ones with nothing more to say. */
function Page({ name, t: { goal, controls, chapters, tips, more } }: { name: string; t: Tutorial }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <header>
        <h2>{`How to play ${name}`}</h2>
        <p class="goal">
          <Rich text={goal} />
        </p>
        <Keys controls={controls} />
      </header>
      <Chapters chapters={chapters} tips={tips} />
      {more && (
        <details open={open} onToggle={e => setOpen(e.currentTarget.open)}>
          <summary>
            <b>More</b> <span>{more.about}</span>
          </summary>
          <section>
            <h3>More controls</h3>
            <Keys controls={more.controls} />
          </section>
          <Chapters chapters={more.chapters} tips={more.tips} />
        </details>
      )}
    </>
  );
}

/** Fills `box` with how to play, once the game has loaded. Gives back what calls that off. */
export function teach(box: HTMLElement, name: string, game: Part<ClientGame>, settings: () => Settings) {
  const off = new AbortController();
  const show = (g: ClientGame) => {
    box.querySelector(':scope > .loading')?.remove();
    let t: Tutorial | null = null;
    onDevice(() => {
      if (!t || t.more) render(<Page name={name} t={(t = g.tutorial(settings()))} />, box);
    }, off.signal);
  };
  if (game.now) show(game.now);
  else showLoading(box, name, game, () => !off.signal.aborted, show);
  return () => off.abort();
}
export const clear = (box: HTMLElement) => render(null, box);
