import { Pool } from 'pg';

const runtime = globalThis as typeof globalThis & { __aetherAppPool?: Pool };

function normalizedDatabaseUrl(connectionString: string): string {
  try {
    const url = new URL(connectionString);
    const mode = url.searchParams.get('sslmode');
    if (mode && ['prefer', 'require', 'verify-ca'].includes(mode)) {
      // Preserve pg-connection-string's current verify-full behavior without its deprecation warning.
      url.searchParams.set('sslmode', 'verify-full');
    }
    return url.toString();
  } catch {
    return connectionString;
  }
}

export function getAppPool(): Pool {
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is not configured.');
  if (!runtime.__aetherAppPool) {
    runtime.__aetherAppPool = new Pool({
      connectionString: normalizedDatabaseUrl(process.env.DATABASE_URL),
      max: 3,
      idleTimeoutMillis: 10_000,
      connectionTimeoutMillis: 4_000,\n      statement_timeout: 10_000,\n      query_timeout: 12_000,
      allowExitOnIdle: true,
    });
  }
  return runtime.__aetherAppPool;
}

export async function getAppUserId(pool: Pool, authSubject: string): Promise<string> {
  const result = await pool.query(
    `INSERT INTO aether_users (auth_provider, auth_subject)
     VALUES ('neon_managed_auth', $1)
     ON CONFLICT (auth_provider, auth_subject)
     DO UPDATE SET updated_at = now()
     RETURNING id`,
    [authSubject],
  );
  return result.rows[0].id as string;
}
