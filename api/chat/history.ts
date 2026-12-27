import { randomUUID } from 'node:crypto';
import { requireUser } from '../_lib/auth.js';
import { getAppPool, getAppUserId } from '../_lib/db.js';
import { enforceBodySize, enforceRateLimit } from '../_lib/rate-limit.js';

function sendError(res: any, status: number, error: string, code: string) {
  return res.status(status).json({ error, code });
}

function parseBody(req: any): Record<string, any> {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string') {
    try { return JSON.parse(req.body); } catch { return {}; }
  }
  return {};
}

export default async function handler(req: any, res: any) {
  res.setHeader('Cache-Control', 'no-store');
  const user = await requireUser(req, res);
  if (!user) return;
  if (!enforceBodySize(req, res, 256 * 1024)) return;
  if (!(await enforceRateLimit(req, res, 'chat-history', user.id, { userPerMinute: 30, ipPerMinute: 90 }))) return;

  let pool;
  try {
    pool = getAppPool();
  } catch {
    return sendError(res, 503, 'Database is not configured.', 'DATABASE_NOT_CONFIGURED');
  }

  try {
    const userId = await getAppUserId(pool, user.id);

    if (req.method === 'GET') {
      const result = await pool.query(
        `SELECT c.id AS "conversationId", c.title,
                m.role, m.content, m.created_at AS "createdAt"
         FROM aether_conversations c
         LEFT JOIN LATERAL (
           SELECT role, content, created_at
           FROM aether_messages
           WHERE conversation_id = c.id AND user_id = c.user_id
           ORDER BY created_at DESC
           LIMIT 20
         ) m ON true
         WHERE c.user_id = $1
         ORDER BY c.updated_at DESC
         LIMIT 1`,
        [userId],
      );
      const rows = result.rows;
      const conversationId = rows[0]?.conversationId ?? null;
      const messages = rows.filter((row: any) => row.role).reverse().map((row: any) => {
        let parsed: any = null;
        try { parsed = JSON.parse(row.content); } catch { parsed = null; }
        return {
          role: row.role,
          text: typeof parsed?.text === 'string' ? parsed.text : row.content,
          timestamp: typeof parsed?.timestamp === 'string' ? parsed.timestamp : new Date(row.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        };
      });
      return res.status(200).json({ conversationId, messages });
    }

    if (req.method === 'PUT') {
      const body = parseBody(req);
      const conversationId = typeof body.conversationId === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(body.conversationId)
        ? body.conversationId
        : null;
      if (!conversationId) return sendError(res, 400, 'A valid conversation ID is required.', 'INVALID_CONVERSATION_ID');
      const messages = Array.isArray(body.messages) ? body.messages.slice(-20) : [];
      if (messages.length > 20) return sendError(res, 413, 'Too many messages.', 'TOO_MANY_MESSAGES');
      const safeMessages = [];
      for (const message of messages) {
        if (!message || !['user', 'assistant'].includes(message.role) || typeof message.text !== 'string') continue;
        if (message.text.length > 12_000) return sendError(res, 413, 'A message is too large.', 'MESSAGE_TOO_LARGE');
        safeMessages.push({
          role: message.role,
          content: JSON.stringify({
            text: message.text,
            timestamp: typeof message.timestamp === 'string' ? message.timestamp.slice(0, 64) : new Date().toISOString(),
          }),
        });
      }

      const firstUserMessage = safeMessages.find((message) => message.role === 'user');
      let conversationTitle = 'New conversation';
      if (firstUserMessage) {
        try {
          const parsed = JSON.parse(firstUserMessage.content);
          if (typeof parsed.text === 'string') conversationTitle = parsed.text.slice(0, 120);
        } catch { /* keep the default title */ }
      }

      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const exists = await client.query('SELECT id FROM aether_conversations WHERE id = $1 AND user_id = $2 FOR UPDATE', [conversationId, userId]);
        if (exists.rowCount === 0) {
          await client.query(
            'INSERT INTO aether_conversations (id, user_id, title) VALUES ($1, $2, $3)',
            [conversationId, userId, conversationTitle],
          );
        } else {
          await client.query(
            'UPDATE aether_conversations SET title = $3, updated_at = now() WHERE id = $1 AND user_id = $2',
            [conversationId, userId, conversationTitle],
          );
          await client.query('DELETE FROM aether_messages WHERE conversation_id = $1 AND user_id = $2', [conversationId, userId]);
        }
        for (const message of safeMessages) {
          await client.query(
            'INSERT INTO aether_messages (id, conversation_id, user_id, role, content) VALUES ($1, $2, $3, $4, $5)',
            [randomUUID(), conversationId, userId, message.role, message.content],
          );
        }
        await client.query('COMMIT');
        return res.status(200).json({ ok: true, conversationId, savedMessages: safeMessages.length });
      } catch (error) {
        await client.query('ROLLBACK');
        throw error;
      } finally {
        client.release();
      }
    }

    res.setHeader('Allow', 'GET, PUT');
    return sendError(res, 405, 'Method not allowed.', 'METHOD_NOT_ALLOWED');
  } catch (error) {
    console.error('[chat-history] persistence failed', error);
    return sendError(res, 503, 'Chat history could not be saved. Your browser copy is still available.', 'PERSISTENCE_FAILED');
  }
}
