import { createRemoteJWKSet } from 'jose';
import { extractBearerToken, verifyNeonToken } from './auth-verify.js';

const jwksUrl = process.env.NEON_AUTH_JWKS_URL;
const authBaseUrl = process.env.NEON_AUTH_BASE_URL;

const jwks = jwksUrl ? createRemoteJWKSet(new URL(jwksUrl)) : null;
// Neon Managed Auth sets both iss and aud to the origin of its Auth URL.
const issuer = authBaseUrl ? new URL(authBaseUrl).origin : null;

export type AuthenticatedUser = { id: string };

export async function requireUser(req: any, res: any): Promise<AuthenticatedUser | null> {
  const token = extractBearerToken(req.headers?.authorization);
  if (!token || !jwks || !issuer) {
    res.status(401).json({ error: 'Sign in is required to use this AETHER service.', code: 'UNAUTHORIZED' });
    return null;
  }
  try {
    return await verifyNeonToken(token, jwks, issuer);
  } catch {
    res.status(401).json({ error: 'Your secure session is invalid or expired. Please sign in again.', code: 'INVALID_SESSION' });
    return null;
  }
}
