import { createAuthClient } from '@neon/neon-js/auth';

const authUrl = (import.meta as ImportMeta & { env: Record<string, string | undefined> }).env.VITE_NEON_AUTH_URL;

if (!authUrl) {
  console.error('AETHER authentication is not configured: VITE_NEON_AUTH_URL is missing.');
}

export const authClient = createAuthClient(authUrl || '');

export async function getAuthToken(): Promise<string> {
  const result = await authClient.token();
  const token = result.data?.token;
  if (result.error || !token) {
    throw new Error(result.error?.message || 'Your secure session could not be refreshed. Please sign in again.');
  }
  return token;
}
