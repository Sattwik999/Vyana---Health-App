# Implementation Plan: Chat History Persistence

## Overview

Add local persistence for AI Chat conversations using SQLite, with two new screens (ChatHistoryListScreen, ChatHistoryDetailScreen) for browsing and viewing past sessions. The implementation builds on the existing `offlineDatabase.ts` patterns, modifies `AIChatScreen` to persist messages, and integrates new routes into the stack navigator.

## Tasks

- [x] 1. Create the chat history service and database schema
  - [x] 1.1 Create `src/services/chatHistoryService.ts` with types and table initialization
    - Define `ChatSessionRow` and `ChatMessageRow` TypeScript types
    - Implement `getDatabase()` helper reusing the `vyana-health-v2.db` database name
    - Implement `initChatTables()` that creates `chat_sessions` and `chat_messages` tables with `CREATE TABLE IF NOT EXISTS`
    - Create index on `chat_messages.session_id`
    - _Requirements: 2.1, 2.2, 2.3, 2.4_

  - [x] 1.2 Implement `createSession()` and `addMessage()` functions in `chatHistoryService.ts`
    - `createSession(firstMessageText)` generates a UUID, truncates title to 50 chars, inserts session row, returns ID
    - `addMessage(sessionId, role, text)` inserts a message with current timestamp
    - _Requirements: 1.1, 1.2, 1.3_

  - [x] 1.3 Implement `getAllSessions()` and `getMessagesBySession()` query functions
    - `getAllSessions()` returns all sessions ordered by `created_at DESC`
    - `getMessagesBySession(sessionId)` returns messages ordered by `timestamp ASC`
    - _Requirements: 4.1, 5.1_

  - [x] 1.4 Call `initChatTables()` during app startup in `AppNavigator.tsx` alongside existing `initializeDatabase()`
    - Import `initChatTables` from `chatHistoryService`
    - Call it after `initializeDatabase()` in the bootstrap effect
    - _Requirements: 2.3_

  - [ ]* 1.5 Write property tests for chatHistoryService
    - **Property 1: Message persistence round-trip** — saving and retrieving a message preserves role, text, and session_id
    - **Property 2: Session creation uniqueness** — two calls to createSession always produce distinct IDs
    - **Property 4: Sessions ordered newest-first** — getAllSessions returns descending created_at order
    - **Property 5: Title truncation invariant** — title length ≤ 50, and strings ≤ 50 chars are preserved exactly
    - **Property 6: Messages ordered oldest-first** — getMessagesBySession returns ascending timestamp order
    - **Validates: Requirements 1.1, 1.2, 1.3, 4.1, 4.2, 5.1**

- [x] 2. Update navigation types and stack navigator
  - [x] 2.1 Add new route types to `src/navigation/types.ts`
    - Add `ChatHistory: undefined` to `RootStackParamList`
    - Add `ChatHistoryDetail: { sessionId: string }` to `RootStackParamList`
    - _Requirements: 6.1, 6.2_

  - [x] 2.2 Register new screens in `src/navigation/AppNavigator.tsx`
    - Import `ChatHistoryListScreen` and `ChatHistoryDetailScreen`
    - Add `Stack.Screen` entries for `ChatHistory` and `ChatHistoryDetail` with `headerShown: false`
    - _Requirements: 6.3_

- [x] 3. Checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

- [x] 4. Create the Chat History List screen
  - [x] 4.1 Create `src/screens/ChatHistoryListScreen.tsx`
    - Implement custom header with back button and "Chat History" title
    - Use `getAllSessions()` to load sessions on mount
    - Display each session with truncated title and formatted date in a FlatList
    - Show empty state with icon and message when no sessions exist
    - Navigate to `ChatHistoryDetail` with `sessionId` on tap
    - Use dark theme colors (#0B0F14 background, #FFFFFF text) consistent with existing screens
    - _Requirements: 4.1, 4.2, 4.3, 4.4, 4.5_

  - [ ]* 4.2 Write unit tests for ChatHistoryListScreen
    - Test empty state rendering when no sessions exist
    - Test session list items display title and formatted date
    - _Requirements: 4.2, 4.3_

- [x] 5. Create the Chat History Detail screen
  - [x] 5.1 Create `src/screens/ChatHistoryDetailScreen.tsx`
    - Implement custom header with back button and session title
    - Use `getMessagesBySession(sessionId)` to load messages on mount
    - Render user messages right-aligned with blue bubble, assistant messages left-aligned with star icon
    - Display as read-only (no input field or send button)
    - Navigate back to ChatHistoryListScreen on back press
    - _Requirements: 5.1, 5.2, 5.3, 5.4, 5.5_

  - [ ]* 5.2 Write unit tests for ChatHistoryDetailScreen
    - Test messages render in correct order with correct styling per role
    - Test read-only mode (no input field rendered)
    - _Requirements: 5.2, 5.3_

- [x] 6. Integrate persistence into AIChatScreen
  - [x] 6.1 Add session state and history button to `src/screens/AIChatScreen.tsx`
    - Add `currentSessionId` state (string | null, initially null)
    - Add History button (clock-outline icon) in the top bar between back button and brandWrap
    - Wire History button to navigate to `ChatHistory` screen
    - _Requirements: 3.1, 3.2, 3.3_

  - [x] 6.2 Persist messages in `handleSend` and assistant reply flow
    - On first message send: call `createSession(trimmed)` and store returned ID in state
    - After each user message: call `addMessage(sessionId, 'user', trimmed)`
    - After each assistant reply: call `addMessage(sessionId, 'assistant', reply)`
    - On `clearChat`: reset `currentSessionId` to null
    - Wrap persistence calls in try/catch so failures don't block the chat UX
    - _Requirements: 1.1, 1.2, 1.3, 1.4_

- [x] 7. Final checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

## Notes

- Tasks marked with `*` are optional and can be skipped for faster MVP
- Each task references specific requirements for traceability
- Checkpoints ensure incremental validation
- Property tests validate universal correctness properties from the design document
- The project uses TypeScript with React Native (Expo), expo-sqlite, and React Navigation
- The existing `offlineDatabase.ts` pattern (database name, connection helper) is reused in the new service
- `uuid` package with `react-native-get-random-values` polyfill is needed for session ID generation

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1", "2.1"] },
    { "id": 1, "tasks": ["1.2", "1.3", "2.2"] },
    { "id": 2, "tasks": ["1.4", "1.5", "4.1", "5.1"] },
    { "id": 3, "tasks": ["4.2", "5.2", "6.1"] },
    { "id": 4, "tasks": ["6.2"] }
  ]
}
```
