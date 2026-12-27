import test from 'node:test';
import assert from 'node:assert/strict';
import { exceedsRequestLimit, getClientIp, getRequestSizeBytes, opaqueBucket } from '../api/_lib/request-guards.ts';

test('prefers the trusted runtime IP header and falls back to forwarded IP', () => {
  assert.equal(getClientIp({ headers: { 'x-real-ip': '203.0.113.9', 'x-forwarded-for': '203.0.113.7, 10.0.0.1' } }), '203.0.113.9');
  assert.equal(getClientIp({ headers: { 'x-forwarded-for': '203.0.113.7, 10.0.0.1' } }), '203.0.113.7');
});

test('falls back safely when no proxy IP is present', () => {
  assert.equal(getClientIp({ headers: {} }), 'unknown');
});

test('measures JSON request body in UTF-8 bytes', () => {
  const req = { headers: {}, body: { text: 'hello' } };
  assert.equal(getRequestSizeBytes(req), 16);
  assert.equal(exceedsRequestLimit(req, 15), true);
  assert.equal(exceedsRequestLimit(req, 16), false);
});

test('prefers declared content length and handles string bodies', () => {
  assert.equal(getRequestSizeBytes({ headers: { 'content-length': '42' } }), 42);
  assert.equal(getRequestSizeBytes({ headers: {}, body: 'é' }), 2);
});

test('opaque bucket keys are deterministic and do not expose input', () => {
  const first = opaqueBucket('private-user-id');
  assert.equal(first, opaqueBucket('private-user-id'));
  assert.notEqual(first, 'private-user-id');
  assert.equal(first.length, 64);
});
