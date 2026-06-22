import * as SQLite from 'expo-sqlite';
import * as Crypto from 'expo-crypto';

// ─── Types ───────────────────────────────────────────────────────────────────

export type ChatSessionRow = {
  id: string;
  title: string;
  created_at: string;
};

export type ChatMessageRow = {
  id: number;
  session_id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: string;
};

// ─── Database Connection ─────────────────────────────────────────────────────

const DATABASE_NAME = 'vyana-health-v2.db';

let databasePromise: Promise<SQLite.SQLiteDatabase> | null = null;

export async function getDatabase(): Promise<SQLite.SQLiteDatabase> {
  if (!databasePromise) {
    databasePromise = SQLite.openDatabaseAsync(DATABASE_NAME);
  }
  return databasePromise;
}

// ─── Table Initialization ────────────────────────────────────────────────────

export async function initChatTables(): Promise<void> {
  const db = await getDatabase();
  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS chat_sessions (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS chat_messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      session_id TEXT NOT NULL,
      role TEXT NOT NULL,
      text TEXT NOT NULL,
      timestamp TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_chat_messages_session_id
      ON chat_messages(session_id);
  `);
}

// ─── Query Functions ─────────────────────────────────────────────────────────

export async function getAllSessions(): Promise<ChatSessionRow[]> {
  const db = await getDatabase();
  return db.getAllAsync<ChatSessionRow>(
    'SELECT * FROM chat_sessions ORDER BY created_at DESC'
  );
}

export async function getMessagesBySession(sessionId: string): Promise<ChatMessageRow[]> {
  const db = await getDatabase();
  return db.getAllAsync<ChatMessageRow>(
    'SELECT * FROM chat_messages WHERE session_id = ? ORDER BY timestamp ASC',
    [sessionId]
  );
}

// ─── Session & Message Operations ────────────────────────────────────────────

export async function createSession(firstMessageText: string): Promise<string> {
  const db = await getDatabase();
  const id = Crypto.randomUUID();
  const title = firstMessageText.slice(0, 50);
  const createdAt = new Date().toISOString();

  await db.runAsync(
    'INSERT INTO chat_sessions (id, title, created_at) VALUES (?, ?, ?)',
    [id, title, createdAt]
  );

  return id;
}

export async function addMessage(
  sessionId: string,
  role: 'user' | 'assistant',
  text: string
): Promise<void> {
  const db = await getDatabase();
  const timestamp = new Date().toISOString();

  await db.runAsync(
    'INSERT INTO chat_messages (session_id, role, text, timestamp) VALUES (?, ?, ?, ?)',
    [sessionId, role, text, timestamp]
  );
}

// ─── Delete Operations ───────────────────────────────────────────────────────

export async function deleteSession(sessionId: string): Promise<void> {
  const db = await getDatabase();
  await db.runAsync('DELETE FROM chat_messages WHERE session_id = ?', [sessionId]);
  await db.runAsync('DELETE FROM chat_sessions WHERE id = ?', [sessionId]);
}

// ─── Latest Session ──────────────────────────────────────────────────────────

export async function getLatestSession(): Promise<ChatSessionRow | null> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<ChatSessionRow>(
    'SELECT * FROM chat_sessions ORDER BY created_at DESC LIMIT 1'
  );
  return row ?? null;
}
