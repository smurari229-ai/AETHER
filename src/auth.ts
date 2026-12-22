import { createAuthClient } from '@neon/neon-js/auth';

const authUrl = import.meta.env.VITE_NEON_AUTH_URL;

if (!authUrl) {
  console.error('AETHER authentication is not configured: VITE_NEON_AUTH_URL is missing.');
}

export const authClient = createAuthClient(authUrl || '');
