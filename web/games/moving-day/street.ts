import type { Context, Screen } from '../../kit/game.ts';
import { actions, button, stick } from '../../kit/input/actions.ts';
import { forDevice, onDevice } from '../../kit/input/device.ts';
import type { Input, Own, Settings, View } from './rules.ts';
import type { World } from './physics.ts';
import { Scene } from './scene.ts';
import { predict } from './predict.ts';
import { hud } from './hud.ts';
import { hear, steps } from './sounds.ts';
import { oneOf, preference } from '../../kit/input/store.ts';
import { LIGHTING, type Lighting } from '../../kit/three/quality.ts';
import { saving } from '../../kit/canvas/battery.ts';

const graphics = preference<Lighting>('moving-day-graphics', 'Auto', oneOf(...LIGHTING));

const hints = {
  keys: 'WASD or arrows walk · Space grabs · Shift heaves · Q/R turn · I lists cargo',
  pad: 'Left stick walks · A grabs · X heaves · LB/RB turn · Y lists cargo',
  touch: 'Drag on the left to walk · Tap the count for the list',
};

export function street(ctx: Context<Settings, Input>): Screen<View, Own> {
  const { myId, signal, spectating } = ctx;
  const canvas = document.createElement('canvas');
  canvas.className = 'md-street'; canvas.ariaLabel = 'Moving Day';
  const scene = new Scene(canvas, !ctx.broadcast), ahead = predict(myId), project = scene.toScreen.bind(scene);
  scene.graphics = graphics.get();
  ctx.options([{
    kind: 'choice', label: 'Graphics', choices: LIGHTING,
    locked: () => saving() && 'Battery saver uses low graphics',
    get: () => saving() ? 'Low' : scene.graphics,
    set: value => { scene.graphics = value as Lighting; graphics.set(scene.graphics); },
  }]);
  ctx.stage.append(canvas);
  const input = actions(ctx, {
    list: button({ keys: ['KeyI'], pad: ['Y'] }),
    way: stick({ touch: { label: 'Walk' } }),
    left: button({ keys: ['KeyQ'], pad: ['LB'] }),
    right: button({ keys: ['KeyR'], pad: ['RB'], touch: { label: 'Turn', text: 'Turn' } }),
    grab: button({ keys: ['Space', 'KeyE'], mouse: 0, pad: ['A'], touch: { label: 'Grab', text: 'Grab' } }),
    heave: button({ keys: ['ShiftLeft', 'ShiftRight', 'KeyF'], mouse: 2, pad: ['X', 'RT'], touch: { label: 'Heave', text: 'Heave' } }),
  }, { surface: canvas });
  const turnButton = input.zone('right');
  input.show(false);
  let snap: View | undefined, drawn: World | undefined, wheel = 0, tip = '';
  function hint() {
    if (!spectating) ctx.hint(snap?.phase === 'over' ? '' : tip || forDevice(hints));
  }
  const page = hud({ ...ctx, hint(s) { tip = s; hint(); } });
  onDevice(hint, signal);
  canvas.addEventListener('wheel', e => {
    if (spectating || e.ctrlKey || !e.deltaY) return;
    e.preventDefault(); wheel = Math.sign(e.deltaY);
  }, { signal, passive: false });

  function head(id: number) {
    const m = drawn?.movers.find(p => p.id === id);
    return m ? { x: m.x, y: m.z + (m.flat ? .12 : 1.25), z: m.y, team: -1, yaw: 0 } : null;
  }
  if (!spectating) ctx.hearing({ ear: () => snap?.phase === 'over' ? null : head(myId), mouth: head });
  signal.addEventListener('abort', () => { scene.dispose(); canvas.remove(); });
  return {
    view(v, own) {
      const change = snap?.phase !== v.phase;
      snap = v; ahead.snap(v, own); page.view(v, own); scene.events(v);
      if (change) { input.show(v.phase === 'play' || v.phase === 'away'); hint(); }
      for (const e of v.events) hear(e, v, myId);
    },
    tick() {
      const { way, grab, heave, left, right, list } = input.read();
      if (list.hit) page.openList();
      const turn = Number(right.hit) - Number(left.hit) || wheel;
      wheel = 0;
      if (spectating || (snap?.phase !== 'play' && snap?.phase !== 'away')) return;
      const idle = scene.lost || page.reading;
      const axis = (v: number) => idle ? 0 : Math.round(v * 16) / 16;
      ctx.send(ahead.send({ dx: axis(way.x), dy: axis(way.y), grab: !idle && grab.on, heave: !idle && heave.on, turn: idle ? 0 : turn }));
    },
    frame(now, dt) {
      if (!snap || scene.lost) return;
      const world = drawn = ahead.frame(dt);
      if (turnButton) {
        const hold = world.movers.find(m => m.id === myId)?.hold;
        turnButton.hidden = snap.phase === 'over' || !hold || world.movers.some(m => m.id !== myId && m.hold === hold);
      }
      if (!spectating && snap.phase === 'play') steps(world, myId, dt);
      const top = ctx.covered(canvas).top;
      scene.frame(world, snap, dt, myId, top); page.frame(world, project, dt, top);
    },
    rejoined: ahead.restart,
  };
}
