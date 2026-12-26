// Who is signed in to the admin page. There is one password, ADMIN_PASSWORD, and no accounts. Signing in leaves a
// cookie that the browser keeps for as long as it may and sends back for good. It is worked out from the password, so
// changing the password signs everyone out, and nothing about it is kept on the server. It goes with every request to
// the site, so that a game's connection knows an admin is playing (signedInAs).
import { createHmac, timingSafeEqual } from 'node:crypto';
import type { IncomingMessage } from 'node:http';
import type { FastifyReply, FastifyRequest } from 'fastify';

const COOKIE = 'admin';
/** The login cookie lasts up to 400 days. Only a successful login can set it. */
const KEEP_S = 400 * 24 * 3600;

const tokenOf = (password: string) => createHmac('sha256', password).update('bonus-room admin').digest('base64url');
const same = (a: string, b: string) => {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
};
const cookieOf = (req: { headers: IncomingMessage['headers'] }) => {
  for (const part of String(req.headers.cookie ?? '').split(';')) {
    const [name, ...value] = part.trim().split('=');
    if (name === COOKIE) return value.join('=');
  }
  return '';
};
/** Only over https may the cookie be Secure, and the tunnel and Caddy both say when it was. */
const secure = (req: FastifyRequest) => (req.headers['x-forwarded-proto'] === 'https' ? '; Secure' : '');
const setCookie = (req: FastifyRequest, res: FastifyReply, value: string, age: number) =>
  res.header('set-cookie', [
    `${COOKIE}=${value}; Path=/; Max-Age=${age}; HttpOnly; SameSite=Lax${secure(req)}`,
    // One from before it went with every request, which would otherwise outlast signing out.
    ...(age ? [] : [`${COOKIE}=; Path=/admin; Max-Age=0; HttpOnly; SameSite=Lax${secure(req)}`]),
  ]);

/**
 * Whether a request, such as the one a game's connection opened with, comes from someone signed in to the admin page
 * with `password`.
 */
export const signedInAs = (password: string | undefined, req: IncomingMessage) =>
  !!password && same(cookieOf(req), tokenOf(password));

export class Login {
  private token: string;
  constructor(password: string) {
    this.token = tokenOf(password);
  }
  /** Never renew on reads. A delayed response from another tab mustn't undo a logout. */
  has(req: FastifyRequest) {
    return same(cookieOf(req), this.token);
  }
  opensWith(password: string) {
    return same(tokenOf(password), this.token);
  }
  signIn(req: FastifyRequest, res: FastifyReply) {
    setCookie(req, res, this.token, KEEP_S);
  }
  signOut(req: FastifyRequest, res: FastifyReply) {
    setCookie(req, res, '', 0);
  }
}
