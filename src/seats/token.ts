import { createHash, randomBytes } from 'node:crypto';

/** The cancel link's secret: 32 random bytes. Only its hash is stored (I3). */
export function newToken(): { token: string; hash: string } {
  const token = randomBytes(32).toString('base64url');
  return { token, hash: hashToken(token) };
}

export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}
