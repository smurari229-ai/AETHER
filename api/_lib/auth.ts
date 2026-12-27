import { createRemoteJWKSet, jwtVerify } from 'jose';

const jwksUrl = process.env.NEON_AUTH_JWKS_URL;
const authBaseUrl = process.env.NEON_AUTH_BASE_URL;

const jwks = jwksUrl ? createRemoteJWKSet(new URL(jwksUrl)) : null;
// Neon Auth's issuer is the configured auth base URL, including its path;\n// reducing it to the origin accepts the wrong issuer and rejects valid tokens.\nconst issuer = authBaseUrl ? authBaseUrl.replace(/\\/+$/, '') : null;

export type AuthenticatedUser = { id: string };

export async function requireUser(req: any, res: any): Promise<AuthenticatedUser | null> {
  const header = typeof req.headers?.authorization === 'string' ? req.headers.authorization : '';
  const match = header.match(/^Bearer\s+(.+)$/i);
  if (!match || !jwks || !issuer) {
    res.status(401).json({ error: 'Sign in is required to use this AETHER service.', code: 'UNAUTHORIZED' });
    return null;
  }
  try {
    const { payload } = await jwtVerify(match[1], jwks, {
      issuer,
      algorithms: ['EdDSA'],
      requiredClaims: ['sub', 'exp', 'iat'],
    });
    if (typeof payload.sub !== 'string' || payload.sub.length < 1 || payload.sub.length > 200) {
      throw new Error('Invalid subject');
    }
    return { id: payload.sub };
  } catch {
    res.status(401).json({ error: 'Your secure session is invalid or expired. Please sign in again.', code: 'INVALID_SESSION' });
    return null;
  }
}
