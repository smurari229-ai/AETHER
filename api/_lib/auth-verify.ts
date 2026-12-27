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
  const match = header.match(/^Bearer\\s+([^\\s]+)$/i);
  return match?.[1] ?? null;
}
