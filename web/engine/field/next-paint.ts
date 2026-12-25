/** Yields long enough for the browser to paint, without stalling in a background tab. */
export const nextPaint = () =>
  new Promise<void>(resolve => {
    let done = false;
    const finish = () => {
      if (!done) {
        done = true;
        resolve();
      }
    };
    if (typeof requestAnimationFrame === 'function') requestAnimationFrame(finish);
    setTimeout(finish, 32);
  });
