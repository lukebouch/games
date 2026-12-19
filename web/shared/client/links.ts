/** The front page, from this one or a TV's. */
const top = () => `${location.origin}${location.pathname.replace(/tv\/?$/, '')}`;
export const inviteLink = (code: string) => `${top()}#${code}`;
export const watchLink = (code: string) => `${top()}?watch#${code}`;
/** The room code in the address, if any. */
export const linked = () => location.hash.slice(1, 4);
