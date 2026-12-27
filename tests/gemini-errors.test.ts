import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeGeminiError } from '../api/_lib/gemini-errors.ts';

test('normalizes quota and rate limit errors without exposing provider messages', () => {
  const result = normalizeGeminiError({ status: 429, message: 'private provider response' });
  assert.equal(result.status, 429);
  assert.equal(result.code, 'GEMINI_RATE_LIMITED');
  assert.equal(result.message.includes('private provider response'), false);
});

test('normalizes auth and timeout failures', () => {
  assert.equal(normalizeGeminiError({ status: 403 }).code, 'GEMINI_AUTH_FAILED');
  assert.equal(normalizeGeminiError({ message: 'request timed out' }).status, 504);
});

test('uses a safe generic response for unknown failures', () => {
  const result = normalizeGeminiError({ message: 'secret key leaked in SDK error' });
  assert.equal(result.status, 502);
  assert.equal(result.message.includes('secret key'), false);
});
