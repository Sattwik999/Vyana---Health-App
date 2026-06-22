# Design Document: Chat History Persistence

## Architecture Overview

This feature adds a persistence layer for AI Chat conversations and two new screens for browsing history. It follows the existing patterns in the codebase: a service module for database access, screen components for UI, and integration with the stack navigator.

### Component Diagram

```
┌─────────────────────────────────────────────────────────────┐
│                      Stack Navigator                         │
│  ┌──────────────┐  ┌────────────────────┐  ┌────────────┐  │
│  │ AIChatScreen │→ │ChatHistoryListScreen│→ │ChatHistory  │  │
│  │  (modified)  │  │      (new)         │  │DetailScreen │  │
│  └──────┬───────┘  └────────┬───────────┘  └──────┬─────┘  │
└─────────┼───────────────────┼──────────────────────┼────────┘
          │                   │                      │
          ▼                   ▼                      ▼
┌─────────────────────────────────────────────────────────────┐
│              chatHistoryService.ts (new)                      │
│  createSession() │ addMessage() │ getAllSessions()            │
│  getMessagesBySession() │ initChatTables()                   │
└──────────────────────────────┬──────────────────────────────┘
                               │
                               ▼
┌─────────────────────────────────────────────────────────────┐
│           expo-sqlite  (vyana-health-v2.db, WAL mode)        │
│  ┌──────────────┐  ┌───────────────┐                        │
│  │ chat_sessions│  │ chat_messages │                        │
│  └──────────────┘  └───────────────┘                        │
└─────────────────────────────────────────────────────────────┘
```

## Data Models

### Database Schema

```sql
CREATE TABLE IF NOT EXISTS chat_sessions (
  id TEXT PRIMARY KEY,
  created_at INTEGER NOT NULL,
  title TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS chat_messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  session_id TEXT NOT NULL REFERENCES chat_sessions(id),
  role TEXT NOT NULL CHECK(role IN ('user', 'assistant')),
  text TEXT NOT NULL,
  timestamp INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_chat_messages_session_id
  ON chat_messages(session_id);
```

### TypeScript Types

```typescript
export type ChatSessionRow = {
  id: string;
  created_at: number;
  title: string;
};

export type ChatMessageRow = {
  id: number;
  session_id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: number;
};
```

## Components

### 1. chatHistoryService.ts (`src/services/chatHistoryService.ts`)

A new service module that provides the data access layer for chat persistence. It reuses the existing database connection pattern from `offlineDatabase.ts`.

```typescript
import * as SQLite from 'expo-sqlite';
import 'react-native-get-random-values';
import { v4 as uuidv4 } from 'uuid';

const DATABASE_NAME = 'vyana-health-v2.db';

let databasePromise: Promise<SQLite.SQLiteDatabase> | null = null;

async function getDatabase(): Promise<SQLite.SQLiteDatabase> {
  if (!databasePromise) {
    databasePromise = SQLite.openDatabaseAsync(DATABASE_NAME);
  }
  return databasePromise;
}

export async function initChatTables(): Promise<void> {
  const db = await getDatabase();
  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS chat_sessions (
      id TEXT PRIMARY KEY,
      created_at INTEGER NOT NULL,
      title TEXT NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS chat_messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      session_id TEXT NOT NULL REFERENCES chat_sessions(id),
      role TEXT NOT NULL CHECK(role IN ('user', 'assistant')),
      text TEXT NOT NULL,
      timestamp INTEGER NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_chat_messages_session_id
      ON chat_messages(session_id);
  `);
}

export async function createSession(firstMessageText: string): Promise<string> {
  const db = await getDatabase();
  const id = uuidv4();
  const createdAt = Date.now();
  const title = firstMessageText.length > 50
    ? firstMessageText.slice(0, 47) + '...'
    : firstMessageText;

  await db.runAsync(
    'INSERT INTO chat_sessions (id, created_at, title) VALUES (?, ?, ?)',
    [id, createdAt, title]
  );
  return id;
}

export async function addMessage(
  sessionId: string,
  role: 'user' | 'assistant',
  text: string
): Promise<void> {
  const db = await getDatabase();
  const timestamp = Date.now();
  await db.runAsync(
    'INSERT INTO chat_messages (session_id, role, text, timestamp) VALUES (?, ?, ?, ?)',
    [sessionId, role, text, timestamp]
  );
}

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
```

**Key decisions:**
- Uses UUID v4 for session IDs to guarantee uniqueness without coordination.
- Title derived from the first user message, truncated to 50 characters (with `...` suffix if truncated).
- Reuses the same database name and connection pattern as `offlineDatabase.ts`.
- `initChatTables()` is called during app startup alongside existing `initializeDatabase()`.

### 2. AIChatScreen Modifications

The existing `AIChatScreen` gains:
- A `currentSessionId` state variable (null when no active session).
- A History button in the top bar between back and clear buttons.
- Calls to `createSession()` on first message send.
- Calls to `addMessage()` for each user and assistant message.
- Clearing resets `currentSessionId` to null.

```typescript
// New state in AIChatScreen
const [currentSessionId, setCurrentSessionId] = useState<string | null>(null);

// In handleSend, before setting messages:
let sessionId = currentSessionId;
if (!sessionId) {
  sessionId = await createSession(trimmed);
  setCurrentSessionId(sessionId);
}
await addMessage(sessionId, 'user', trimmed);

// After receiving assistant reply:
await addMessage(sessionId, 'assistant', reply);

// In clearChat:
setCurrentSessionId(null);

// History button in topBar (between back button and brandWrap):
<Pressable onPress={() => navigation.navigate('ChatHistory')} style={styles.iconButton}>
  <MaterialCommunityIcons name="clock-outline" size={20} color={colors.text} />
</Pressable>
```

### 3. ChatHistoryListScreen (`src/screens/ChatHistoryListScreen.tsx`)

Displays all past sessions in a FlatList, newest first.

```typescript
import { useEffect, useState } from 'react';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { getAllSessions, type ChatSessionRow } from '../services/chatHistoryService';
import { colors, spacing, radius } from '../constants/theme';
import type { RootStackParamList } from '../navigation/types';

function formatSessionDate(timestamp: number): string {
  return new Intl.DateTimeFormat('en', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(timestamp));
}

export function ChatHistoryListScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const insets = useSafeAreaInsets();
  const [sessions, setSessions] = useState<ChatSessionRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getAllSessions().then((rows) => {
      setSessions(rows);
      setLoading(false);
    });
  }, []);

  const renderItem = ({ item }: { item: ChatSessionRow }) => (
    <Pressable
      onPress={() => navigation.navigate('ChatHistoryDetail', { sessionId: item.id })}
      style={styles.sessionItem}
    >
      <Text style={styles.sessionTitle} numberOfLines={1}>{item.title}</Text>
      <Text style={styles.sessionDate}>{formatSessionDate(item.created_at)}</Text>
    </Pressable>
  );

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* Header */}
      <View style={styles.header}>
        <Pressable onPress={() => navigation.goBack()} style={styles.backButton}>
          <MaterialCommunityIcons name="chevron-left" size={22} color={colors.text} />
        </Pressable>
        <Text style={styles.headerTitle}>Chat History</Text>
      </View>

      {!loading && sessions.length === 0 ? (
        <View style={styles.emptyState}>
          <MaterialCommunityIcons name="chat-outline" size={48} color={colors.mutedText} />
          <Text style={styles.emptyText}>No chat history available</Text>
        </View>
      ) : (
        <FlatList
          data={sessions}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          contentContainerStyle={styles.listContent}
        />
      )}
    </View>
  );
}
```

### 4. ChatHistoryDetailScreen (`src/screens/ChatHistoryDetailScreen.tsx`)

Displays all messages for a given session in a read-only scrollable view, reusing the same visual pattern as AIChatScreen.

```typescript
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Pressable } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { getMessagesBySession, type ChatMessageRow } from '../services/chatHistoryService';
import { colors, spacing, radius } from '../constants/theme';
import type { RootStackParamList } from '../navigation/types';

export function ChatHistoryDetailScreen() {
  const route = useRoute<RouteProp<RootStackParamList, 'ChatHistoryDetail'>>();
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const { sessionId } = route.params;
  const [messages, setMessages] = useState<ChatMessageRow[]>([]);

  useEffect(() => {
    getMessagesBySession(sessionId).then(setMessages);
  }, [sessionId]);

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Pressable onPress={() => navigation.goBack()} style={styles.backButton}>
          <MaterialCommunityIcons name="chevron-left" size={22} color={colors.text} />
        </Pressable>
        <Text style={styles.headerTitle} numberOfLines={1}>Conversation</Text>
      </View>

      <ScrollView contentContainerStyle={styles.messagesContainer}>
        {messages.map((msg) =>
          msg.role === 'user' ? (
            <View key={msg.id} style={styles.userRow}>
              <View style={styles.userBubble}>
                <Text style={styles.messageText}>{msg.text}</Text>
              </View>
            </View>
          ) : (
            <View key={msg.id} style={styles.assistantRow}>
              <View style={styles.assistantMark}>
                <MaterialCommunityIcons name="star-four-points" size={14} color={colors.text} />
              </View>
              <View style={styles.assistantTextBlock}>
                <Text style={styles.messageText}>{msg.text}</Text>
              </View>
            </View>
          )
        )}
      </ScrollView>
    </View>
  );
}
```

### 5. Navigation Integration

Update `src/navigation/types.ts`:

```typescript
export type RootStackParamList = {
  HomeTabs: NavigatorScreenParams<BottomTabParamList>;
  AIChat: undefined;
  ChatHistory: undefined;
  ChatHistoryDetail: { sessionId: string };
};
```

Register new screens in the Stack Navigator with `headerShown: false` to use custom headers consistent with the existing design.

## Interfaces

### chatHistoryService Public API

| Function | Parameters | Returns | Description |
|----------|-----------|---------|-------------|
| `initChatTables()` | none | `Promise<void>` | Creates chat tables if they don't exist |
| `createSession(firstMessageText)` | `string` | `Promise<string>` | Creates a session, returns its UUID |
| `addMessage(sessionId, role, text)` | `string, 'user'\|'assistant', string` | `Promise<void>` | Inserts a message into the session |
| `getAllSessions()` | none | `Promise<ChatSessionRow[]>` | Returns all sessions, newest first |
| `getMessagesBySession(sessionId)` | `string` | `Promise<ChatMessageRow[]>` | Returns messages for a session, oldest first |

## Error Handling

| Scenario | Handling |
|----------|----------|
| Database not initialized | `initChatTables()` is called at app startup; all service functions assume tables exist |
| Message save fails | `addMessage` is awaited but failures are caught in AIChatScreen to avoid blocking the chat UX; messages still appear in the UI |
| Session creation fails | If `createSession` throws, the message is still displayed in chat but not persisted; error logged to console |
| Invalid sessionId in detail screen | `getMessagesBySession` returns empty array; screen shows no messages |
| Database corrupted/inaccessible | expo-sqlite surfaces the error; app-level error boundary handles it |

## Performance Considerations

- **Index on session_id**: Ensures message retrieval by session is O(log n) via B-tree lookup.
- **WAL mode**: Already enabled on the database; allows concurrent reads while writes are in progress.
- **FlatList for session list**: Virtualizes rendering so large numbers of sessions don't cause memory pressure.
- **No pagination needed for MVP**: Sessions list is expected to be manageable (<1000 entries); can add LIMIT/OFFSET later if needed.

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Message persistence round-trip

*For any* valid message (with role "user" or "assistant" and non-empty text), saving it to a session via `addMessage` and then retrieving all messages for that session via `getMessagesBySession` SHALL return a message with the same role, text, and session_id.

**Validates: Requirements 1.2, 1.3**

### Property 2: Session creation uniqueness

*For any* two calls to `createSession` (regardless of whether the input text is identical), the returned session IDs SHALL be distinct.

**Validates: Requirements 1.1**

### Property 3: Initialization idempotency

*For any* database state containing existing chat sessions and messages, calling `initChatTables()` again SHALL not delete or modify any existing rows in either table.

**Validates: Requirements 2.3**

### Property 4: Sessions ordered newest-first

*For any* set of chat sessions in the database, `getAllSessions()` SHALL return them in strictly descending order of `created_at` timestamp.

**Validates: Requirements 4.1**

### Property 5: Title truncation invariant

*For any* input string passed to `createSession`, the resulting session's `title` field SHALL have a length of at most 50 characters, and if the original string was 50 characters or fewer, the title SHALL equal the original string.

**Validates: Requirements 4.2**

### Property 6: Messages ordered oldest-first within a session

*For any* session containing multiple messages, `getMessagesBySession(sessionId)` SHALL return them in strictly ascending order of `timestamp`.

**Validates: Requirements 5.1**
