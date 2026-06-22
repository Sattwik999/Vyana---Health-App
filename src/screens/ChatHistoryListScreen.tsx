import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { useEffect, useState } from 'react';
import { Alert, FlatList, Pressable, StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, spacing, radius } from '../constants/theme';
import { getAllSessions, deleteSession, type ChatSessionRow } from '../services/chatHistoryService';
import type { RootStackParamList } from '../navigation/types';

export function ChatHistoryListScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const insets = useSafeAreaInsets();
  const [sessions, setSessions] = useState<ChatSessionRow[]>([]);

  useEffect(() => {
    getAllSessions().then(setSessions).catch(() => setSessions([]));
  }, []);

  const handleBack = () => {
    navigation.goBack();
  };

  const handleSessionPress = (session: ChatSessionRow) => {
    navigation.navigate('ChatHistoryDetail', { sessionId: session.id });
  };

  const handleDelete = (session: ChatSessionRow) => {
    Alert.alert(
      'Delete Chat',
      'Are you sure you want to delete this conversation?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteSession(session.id);
              setSessions((prev) => prev.filter((s) => s.id !== session.id));
            } catch {
              // Failed to delete
            }
          },
        },
      ],
    );
  };

  const renderSessionItem = ({ item }: { item: ChatSessionRow }) => {
    const date = new Date(item.created_at).toLocaleDateString();
    const truncatedTitle =
      item.title.length > 40 ? `${item.title.slice(0, 40)}…` : item.title;

    return (
      <Pressable
        onPress={() => handleSessionPress(item)}
        style={({ pressed }) => [styles.sessionItem, pressed && styles.sessionItemPressed]}
      >
        <View style={styles.sessionContent}>
          <Text style={styles.sessionTitle} numberOfLines={1}>
            {truncatedTitle}
          </Text>
          <Text style={styles.sessionDate}>{date}</Text>
        </View>

        <Pressable
          onPress={() => handleDelete(item)}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          style={styles.deleteButton}
        >
          <MaterialCommunityIcons name="trash-can-outline" size={18} color={colors.danger} />
        </Pressable>
      </Pressable>
    );
  };

  const renderEmpty = () => (
    <View style={styles.emptyState}>
      <MaterialCommunityIcons
        name="message-text-clock-outline"
        size={48}
        color={colors.mutedText}
      />
      <Text style={styles.emptyText}>No chat history yet</Text>
    </View>
  );

  return (
    <View style={[styles.container, { paddingTop: insets.top + spacing.sm }]}>
      <View style={styles.topBar}>
        <Pressable onPress={handleBack} style={styles.iconButton}>
          <MaterialCommunityIcons name="chevron-left" size={22} color={colors.text} />
        </Pressable>
        <Text style={styles.headerTitle}>Chat History</Text>
        <View style={styles.iconButtonPlaceholder} />
      </View>

      <FlatList
        data={sessions}
        keyExtractor={(item) => item.id}
        renderItem={renderSessionItem}
        ListEmptyComponent={renderEmpty}
        contentContainerStyle={[
          styles.listContent,
          sessions.length === 0 && styles.listContentEmpty,
        ]}
        showsVerticalScrollIndicator={false}
      />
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
  listContent: {
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.xl,
  },
  listContentEmpty: {
    flex: 1,
    justifyContent: 'center',
  },
  sessionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.lg,
    borderRadius: radius.sm,
    backgroundColor: colors.card,
    marginBottom: spacing.sm,
  },
  sessionItemPressed: {
    opacity: 0.7,
  },
  sessionContent: {
    flex: 1,
    gap: 4,
  },
  sessionTitle: {
    color: colors.text,
    fontFamily: 'Poppins_600SemiBold',
    fontSize: 14,
  },
  sessionDate: {
    color: colors.mutedText,
    fontFamily: 'Poppins_400Regular',
    fontSize: 12,
  },
  deleteButton: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
    backgroundColor: 'rgba(239,68,68,0.08)',
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
  },
  emptyText: {
    color: colors.mutedText,
    fontFamily: 'Poppins_400Regular',
    fontSize: 15,
  },
});
