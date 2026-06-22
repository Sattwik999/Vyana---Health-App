import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, spacing, radius } from '../constants/theme';
import {
  getAllSessions,
  getMessagesBySession,
  type ChatMessageRow,
} from '../services/chatHistoryService';
import type { RootStackParamList } from '../navigation/types';

function formatMessageTime(timestamp: string) {
  return new Intl.DateTimeFormat('en', {
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(timestamp));
}

export function ChatHistoryDetailScreen() {
  const route = useRoute<RouteProp<RootStackParamList, 'ChatHistoryDetail'>>();
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const { sessionId } = route.params;

  const [messages, setMessages] = useState<ChatMessageRow[]>([]);
  const [sessionTitle, setSessionTitle] = useState('Conversation');

  useEffect(() => {
    getMessagesBySession(sessionId).then(setMessages).catch(() => setMessages([]));

    getAllSessions()
      .then((sessions) => {
        const session = sessions.find((s) => s.id === sessionId);
        if (session) {
          setSessionTitle(session.title);
        }
      })
      .catch(() => {});
  }, [sessionId]);

  const handleBack = () => {
    navigation.goBack();
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top + spacing.sm }]}>
      {/* Header */}
      <View style={styles.topBar}>
        <Pressable onPress={handleBack} style={styles.iconButton}>
          <MaterialCommunityIcons name="chevron-left" size={22} color={colors.text} />
        </Pressable>
        <Text style={styles.headerTitle} numberOfLines={1}>
          {sessionTitle}
        </Text>
        <View style={styles.iconButtonPlaceholder} />
      </View>

      {/* Messages (read-only) */}
      <ScrollView
        contentContainerStyle={[
          styles.messagesContainer,
          { paddingBottom: insets.bottom + spacing.xl },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {messages.map((msg) =>
          msg.role === 'user' ? (
            <View key={msg.id} style={styles.userRow}>
              <View style={styles.userBubble}>
                <Text style={styles.messageText}>{msg.text}</Text>
                <Text style={styles.timestamp}>{formatMessageTime(msg.timestamp)}</Text>
              </View>
            </View>
          ) : (
            <View key={msg.id} style={styles.assistantRow}>
              <View style={styles.assistantMark}>
                <MaterialCommunityIcons name="star-four-points" size={14} color={colors.text} />
              </View>
              <View style={styles.assistantTextBlock}>
                <Text style={styles.messageText}>{msg.text}</Text>
                <Text style={styles.timestamp}>{formatMessageTime(msg.timestamp)}</Text>
              </View>
            </View>
          ),
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.md,
  },
  iconButton: {
    width: 42,
    height: 42,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#161616',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
  },
  iconButtonPlaceholder: {
    width: 42,
    height: 42,
  },
  headerTitle: {
    flex: 1,
    textAlign: 'center',
    color: colors.text,
    fontFamily: 'Poppins_700Bold',
    fontSize: 17,
  },
  messagesContainer: {
    paddingHorizontal: spacing.md,
    paddingTop: spacing.xs,
    gap: spacing.sm,
  },
  userRow: {
    alignItems: 'flex-end',
  },
  userBubble: {
    maxWidth: '92%',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: 22,
    borderTopRightRadius: 8,
    backgroundColor: 'rgba(37,99,235,0.38)',
  },
  assistantRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    paddingRight: 0,
  },
  assistantMark: {
    width: 28,
    height: 28,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.03)',
    marginTop: 2,
  },
  assistantTextBlock: {
    flexGrow: 0,
    flexShrink: 1,
    maxWidth: '82%',
    paddingTop: 2,
    gap: 2,
  },
  messageText: {
    color: colors.text,
    fontFamily: 'Poppins_400Regular',
    lineHeight: 22,
    fontSize: 14,
  },
  timestamp: {
    color: colors.mutedText,
    fontFamily: 'Poppins_400Regular',
    fontSize: 10,
    marginTop: 2,
  },
});
