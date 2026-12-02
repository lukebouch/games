/**
 * How every socket is compressed, both ways (permessage-deflate, each socket keeping what it has sent to refer back to).
 * A smaller window and less memory than zlib's own (15 and 8): across the games that sends 3% more bytes, for a fifth less
 * server time (a Paintball match replayed to 24 sockets) and about 100 KB kept for each socket instead of 270.
 */
export const DEFLATE = { level: 6, windowBits: 13, memLevel: 7 } as const;
