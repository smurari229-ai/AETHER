import assert from 'node:assert/strict';
import test from 'node:test';
import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT } from 'jose';
import { extractBearerToken, verifyNeonToken } from '../api/_lib/auth-verify.js';

const issuer = 'https://auth.example.neon.tech';
const { publicKey, privateKey } = await generateKeyPair('EdDSA');
const publicJwk = await exportJWK(publicKey);
publicJwk.kid = 'aether-test-key';
publicJwk.alg = 'EdDSA';
publicJwk.use = 'sig';
const jwks = createLocalJWKSet({ keys: [publicJwk] });

async function signedToken(options: { iss?: string; aud?: string; sub?: string; exp?: number; key?: any } = {}) {
  const now = Math.floor(Date.now() / 1000);
  return new SignJWT({})
    .setProtectedHeader({ alg: 'EdDSA', kid: 'aether-test-key' })
    .setIssuer(options.iss ?? issuer)
    .setAudience(options.aud ?? issuer)
    .setSubject(options.sub ?? 'test-user-1')
    .setIssuedAt(now)
    .setExpirationTime(options.exp ?? now + 120)
    .sign(options.key ?? privateKey);
}

test('accepts a valid EdDSA Neon-style token and returns only the subject', async () => {
  const token = await signedToken();
  assert.deepEqual(await verifyNeonToken(token, jwks, issuer), { id: 'test-user-1' });
});

test('rejects a token signed by an untrusted key', async () => {
  const other = await generateKeyPair('EdDSA');
  const token = await signedToken({ key: other.privateKey });
  await assert.rejects(() => verifyNeonToken(token, jwks, issuer));
});

test('rejects a wrong issuer', async () => {
  const token = await signedToken({ iss: 'https://attacker.example' });
  await assert.rejects(() => verifyNeonToken(token, jwks, issuer));
});

test('rejects a wrong audience', async () => {
  const token = await signedToken({ aud: 'different-audience' });
  await assert.rejects(() => verifyNeonToken(token, jwks, issuer));
});

test('rejects an expired token', async () => {
  const now = Math.floor(Date.now() / 1000);
  const token = await signedToken({ exp: now - 30 });
  await assert.rejects(() => verifyNeonToken(token, jwks, issuer));
});

test('rejects a token with an overlong subject', async () => {
  const token = await signedToken({ sub: 'u'.repeat(201) });
  await assert.rejects(() => verifyNeonToken(token, jwks, issuer));
});

test('extracts a non-empty Bearer token', () => {
  assert.equal(extractBearerToken('Bearer abc.def.ghi'), 'abc.def.ghi');
  assert.equal(extractBearerToken('bearer token-value'), 'token-value');
});

test('rejects missing or malformed authorization headers', () => {
  assert.equal(extractBearerToken(undefined), null);
  assert.equal(extractBearerToken(''), null);
  assert.equal(extractBearerToken('Basic abc'), null);
  assert.equal(extractBearerToken('Bearer token with-spaces'), null);
});
