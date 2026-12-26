/**
 * Runs one piece of the page, again and again, so that its errors stop nothing else. They are still reported, but no
 * more than one a second. Gives back how many times in a row it has failed.
 */
export function contain() {
  let fails = 0;
  let said = -Infinity;
  return (run: () => void) => {
    try {
      run();
      fails = 0;
    } catch (e) {
      fails++;
      if (performance.now() - said >= 1000) {
        said = performance.now();
        reportError(e);
      }
    }
    return fails;
  };
}
