// Whether a wheel event is a wheel or a trackpad, for the game and the editor's views alike. No page here, so it can be tested.
type Wheel = { deltaX: number; deltaY: number; deltaMode: number; timeStamp: number; wheelDeltaY?: number };
/** Tells a mouse's wheel from a trackpad. What a gesture began as it stays, so a fast flick on a trackpad isn't taken for a wheel partway. */
export class WheelKind {
  private last = -Infinity; private was = false;
  mouse(e: Wheel): boolean {
    if (e.timeStamp - this.last > 200) {
      // Trackpads report three to the pixel; wheels in notches of 120.
      const n = e.wheelDeltaY;
      this.was = e.deltaMode === 1 || !e.deltaX && (n === undefined ? Math.abs(e.deltaY) >= 50 && Number.isInteger(e.deltaY) : n !== 0 && n % 120 === 0 && Math.abs(n + 3 * e.deltaY) > 0.5);
    }
    this.last = e.timeStamp;
    return this.was;
  }
}
