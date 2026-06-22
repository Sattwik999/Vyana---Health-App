# Requirements Document

## Introduction

This feature adds local persistence for AI Chat conversations in the Vyana Health app. Chat messages are saved to the existing SQLite database grouped into conversation sessions. Users can browse past sessions and view full conversations in a read-only history screen accessible from the AI Chat top bar. The MVP scope excludes delete, search, and edit capabilities.

## Glossary

- **Chat_Persistence_Service**: The data access layer responsible for creating, storing, and retrieving conversation sessions and messages in the local SQLite database.
- **Conversation_Session**: A grouping of chat messages that begins when the user opens the AI Chat screen and sends a first message. Each session has a unique identifier and a creation timestamp.
- **Chat_Message**: A single message within a conversation session containing a role (user or assistant), text content, and a timestamp.
- **AIChatScreen**: The existing screen where users interact with the Vyana AI assistant.
- **ChatHistoryListScreen**: A new screen that displays a chronological list of past conversation sessions.
- **ChatHistoryDetailScreen**: A new screen that displays the full read-only conversation for a selected session.
- **History_Button**: A pressable UI element in the AIChatScreen top bar that navigates to the ChatHistoryListScreen.
- **SQLite_Database**: The local expo-sqlite database (vyana-health-v2.db) using WAL journal mode.

## Requirements

### Requirement 1: Session Creation

**User Story:** As a user, I want each chat conversation automatically saved as a separate session, so that my conversations are organized and retrievable later.

#### Acceptance Criteria

1. WHEN the user sends the first message in the AIChatScreen, THE Chat_Persistence_Service SHALL create a new Conversation_Session with a unique identifier and the current timestamp.
2. WHEN the user sends a message within an active Conversation_Session, THE Chat_Persistence_Service SHALL store the Chat_Message with the role set to "user", the message text, the current timestamp, and the associated session identifier.
3. WHEN the AIChatScreen receives an assistant reply, THE Chat_Persistence_Service SHALL store the Chat_Message with the role set to "assistant", the reply text, the current timestamp, and the associated session identifier.
4. WHEN the user clears the chat using the Clear button, THE AIChatScreen SHALL end the current Conversation_Session and reset state so that the next sent message creates a new session.

### Requirement 2: Database Schema

**User Story:** As a developer, I want the chat data stored in well-structured SQLite tables within the existing database, so that data integrity is maintained and queries are efficient.

#### Acceptance Criteria

1. THE Chat_Persistence_Service SHALL create a "chat_sessions" table with columns for session identifier (TEXT PRIMARY KEY), created_at (INTEGER storing Unix timestamp in milliseconds), and a title (TEXT) derived from the first user message.
2. THE Chat_Persistence_Service SHALL create a "chat_messages" table with columns for message identifier (INTEGER PRIMARY KEY AUTOINCREMENT), session_id (TEXT referencing chat_sessions), role (TEXT constrained to "user" or "assistant"), text (TEXT), and timestamp (INTEGER storing Unix timestamp in milliseconds).
3. THE Chat_Persistence_Service SHALL create the tables during database initialization using CREATE TABLE IF NOT EXISTS to avoid overwriting existing data.
4. THE Chat_Persistence_Service SHALL create an index on the chat_messages.session_id column to support efficient message retrieval by session.

### Requirement 3: History Navigation

**User Story:** As a user, I want to access my chat history from the AI Chat screen, so that I can review past conversations without leaving the chat context.

#### Acceptance Criteria

1. THE AIChatScreen SHALL display a History_Button in the top bar positioned between the back button and the Clear button.
2. WHEN the user presses the History_Button, THE AIChatScreen SHALL navigate to the ChatHistoryListScreen.
3. THE History_Button SHALL display a clock-outline icon from MaterialCommunityIcons with style consistent with the existing top bar elements.

### Requirement 4: History List Display

**User Story:** As a user, I want to see a list of my past conversation sessions with timestamps, so that I can find and select a specific conversation.

#### Acceptance Criteria

1. WHEN the ChatHistoryListScreen loads, THE ChatHistoryListScreen SHALL retrieve all Conversation_Sessions from the SQLite_Database ordered by created_at descending (newest first).
2. THE ChatHistoryListScreen SHALL display each session as a list item showing the session title (first user message text, truncated to 50 characters) and the formatted creation date and time.
3. IF no Conversation_Sessions exist, THEN THE ChatHistoryListScreen SHALL display an empty state message indicating no chat history is available.
4. WHEN the user taps a session list item, THE ChatHistoryListScreen SHALL navigate to the ChatHistoryDetailScreen with the selected session identifier.
5. THE ChatHistoryListScreen SHALL use the app dark theme with background color #0B0F14 and text color #FFFFFF consistent with existing screens.

### Requirement 5: History Detail Display

**User Story:** As a user, I want to view the full conversation of a past session in a read-only format, so that I can review what was discussed.

#### Acceptance Criteria

1. WHEN the ChatHistoryDetailScreen loads with a session identifier, THE ChatHistoryDetailScreen SHALL retrieve all Chat_Messages for that session ordered by timestamp ascending.
2. THE ChatHistoryDetailScreen SHALL display each message using the same visual style as AIChatScreen (user messages right-aligned with blue bubble, assistant messages left-aligned with star icon).
3. THE ChatHistoryDetailScreen SHALL display all messages as read-only with no input field or send button.
4. THE ChatHistoryDetailScreen SHALL display the session title in the navigation header.
5. WHEN the user presses the back button, THE ChatHistoryDetailScreen SHALL navigate back to the ChatHistoryListScreen.

### Requirement 6: Stack Navigation Integration

**User Story:** As a developer, I want the new history screens integrated into the existing stack navigator, so that navigation flows smoothly without breaking existing routes.

#### Acceptance Criteria

1. THE RootStackParamList SHALL include a "ChatHistory" route with no parameters.
2. THE RootStackParamList SHALL include a "ChatHistoryDetail" route with a required sessionId string parameter.
3. THE Stack Navigator SHALL register the ChatHistoryListScreen for the "ChatHistory" route and the ChatHistoryDetailScreen for the "ChatHistoryDetail" route.
