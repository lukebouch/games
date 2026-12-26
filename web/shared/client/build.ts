// Which build this page is, put in the page itself by the build (vite.config.ts), so that no script changes only
// because the build did. Nothing in development.
const said = (name: string) =>
  globalThis.document?.querySelector?.<HTMLMetaElement>(`meta[name="${name}"]`)?.content ?? '';
export const BUILD = said('build');
/** When it was built, which is when the page was last updated. 0 in development. */
export const BUILT = Number(said('built'));
