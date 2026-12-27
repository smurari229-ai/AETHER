import { jwtVerify } from 'jose';

export type VerifiedNeonUser = { id: string };

/** Verify a Neon Managed Auth access token without exposing token contents to logs. */
export async function verifyNeonToken(token: string, jwks: any, issuer: string): Promise<VerifiedNeonUser> {
  const { payload } = await jwtVerify(token, jwks, {
    issuer,
    audience: issuer,
    algorithms: ['EdDSA'],
    requiredClaims: ['sub', 'exp', 'iat'],
  });
  if (typeof payload.sub !== 'string' || payload.sub.length < 1 || payload.sub.length > 200) {
    throw new Error('Invalid subject');
  }
  return { id: payload.sub };
}

export function extractBearerToken(header: unknown): string | null {
  if (typeof header !== 'string') return null;
  const value = header.trim();
  if (value.length < 8 || value.slice(0, 7).toLowerCase() !== 'bearer ') return null;
  const token = value.slice(7).trim();
  if (!token || [...token].some((character) => character.charCodeAt(0) <= 32 || character.charCodeAt(0) === 127)) return null;
  return token;
}
