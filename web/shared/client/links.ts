import { CODE } from '../protocol.ts';

/** The front page, from this one or a TV's. */
const top = () => `${location.origin}${location.pathname.replace(/tv\/?$/, '')}`;
export const inviteLink = (code: string) => `${top()}#${code}`;
export const watchLink = (code: string) => `${top()}?watch#${code}`;
/** Never turn part of a longer word into a new room. */
export function roomCode(s: string) {
  const code = s.trim().replace(/^#/, '').replace(/[\s-]/g, '').toUpperCase();
  return CODE.test(code) ? code : '';
}

/** Read a paste before the three-character field cuts it short. A bare code keeps the current choice of seat. */
export function pastedInvite(text: string, page: string): { code: string; watching?: boolean } | null {
  const code = roomCode(text);
  if (code) return { code };
  const home = new URL('.', page);
  let url: URL;
  try {
    url = new URL(text.trim(), home);
  } catch {
    return null;
  }
  const linked = roomCode(url.hash);
  if (!linked || url.origin !== home.origin || ![home.pathname, home.pathname + 'index.html'].includes(url.pathname))
    return null;
  return { code: linked, watching: url.searchParams.has('watch') };
}
