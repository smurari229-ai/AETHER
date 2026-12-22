import { Pool } from 'pg';

const runtime = globalThis as typeof globalThis & { __aetherAppPool?: Pool };

export function getAppPool(): Pool {
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is not configured.');
  if (!runtime.__aetherAppPool) {
    runtime.__aetherAppPool = new Pool({
      connectionString: process.env.DATABASE_URL,
      max: 3,
      idleTimeoutMillis: 10_000,
      connectionTimeoutMillis: 4_000,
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
