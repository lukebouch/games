// A phone held sideways has no room for the bar, so this brings it out (style.css).
import { mount } from '../../../kit/ui/mount.ts';
import { Button, h } from '../../../kit/ui/parts.ts';

export function menuButton(into: HTMLElement, signal: AbortSignal) {
  let open = false;
  const button = mount<{ open: boolean }>(into, signal, shown =>
    h(Button, {
      cls: 'hd-more',
      label: 'Menu',
      pressed: shown.open,
      act: () => show(!open),
      children: h('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' }, h('path', { d: 'M4 7h16M4 12h16M4 17h16' })),
    }),
  );
  const show = (on: boolean) => {
    open = on;
    button.show({ open });
  };
  show(false);
  const within = (e: Event, what: string) => e.target instanceof Element && !!e.target.closest(what);
  // It goes again when anything else is touched, and when it has led to the settings or the whole screen.
  addEventListener(
    'pointerdown',
    e => {
      if (open && e.target instanceof Element && !within(e, '#bar,.hd-more,dialog')) show(false);
      // With a controller the bar is always there, until a finger is put down, which might be on one of its buttons.
      // It stays for that.
      if (!open && e.pointerType === 'touch' && within(e, '#bar button:not(#mic)')) show(true);
    },
    { signal, capture: true },
  );
  addEventListener(
    'click',
    e => {
      if (open && within(e, '#openoptions,#full')) show(false);
    },
    { signal },
  );
}
