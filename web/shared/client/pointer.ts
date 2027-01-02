// Changing device can hide the room title, move controls and recenter the
// result. On a phone a click goes to what's under the finger when it lifts.
// Leave those buttons in place until the browser has chosen its click target.
const button = (e: Event) => e.target instanceof Element && e.target.closest('#bar button, #end button');

export function onPointerUse(use: (type: string) => void) {
  addEventListener(
    'pointerdown',
    e => {
      if (!button(e)) use(e.pointerType);
    },
    true,
  );
  addEventListener(
    'click',
    e => {
      // Keyboard activation and a controller's click() have no pointer type.
      if (e.pointerType && button(e)) use(e.pointerType);
    },
    true,
  );
}
