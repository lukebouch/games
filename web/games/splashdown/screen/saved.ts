// What is remembered on this device, by the names it goes by. Splashdown once shared these with Paintball, so whoever
// has none of their own yet starts from the ones they chose there.
try {
  for (const k of ['prefs', 'lighting', 'learned', 'sorted']) {
    const was = localStorage.getItem(`paintball:${k}`);
    if (was !== null && localStorage.getItem(`splashdown:${k}`) === null) localStorage.setItem(`splashdown:${k}`, was);
  }
} catch {
  /* nothing can be stored */
}

export const PREFS = 'splashdown:prefs';
export const LIGHT = 'splashdown:lighting';
export const LEARNED = 'splashdown:learned';
export const SORTED = 'splashdown:sorted';
