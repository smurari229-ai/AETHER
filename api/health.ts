import { Pool } from 'pg';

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

const runtime = globalThis as typeof globalThis & { __aetherPgPool?: Pool };

function getPool(): Pool | null {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) return null;
  if (!runtime.__aetherPgPool) {
    runtime.__aetherPgPool = new Pool({
      connectionString: normalizedDatabaseUrl(connectionString),
      max: 2,
      idleTimeoutMillis: 10_000,
      connectionTimeoutMillis: 4_000,
      allowExitOnIdle: true,
    });
  }
  return runtime.__aetherPgPool;
}

export default async function handler(_req: any, res: any) {
  res.setHeader('Cache-Control', 'no-store');
  const pool = getPool();
  let databaseConnected = false;

  if (pool) {
    try {
      await pool.query('SELECT 1');
      databaseConnected = true;
    } catch {
      databaseConnected = false;
    }
  }

  res.status(200).json({
    status: databaseConnected ? 'ok' : 'degraded',
    apiConfigured: Boolean(process.env.GEMINI_API_KEY),
    databaseConfigured: Boolean(process.env.DATABASE_URL),
    databaseConnected,
    model: process.env.GEMINI_MODEL || 'gemini-helium',
    runtime: 'vercel-function',
    hardwareControl: false,
    telemetry: 'simulated-in-browser',
    timestamp: new Date().toISOString(),
  });
}
