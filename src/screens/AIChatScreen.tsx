import { MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useNavigation } from '@react-navigation/native';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  Animated,
  Easing,
  Image,
  Keyboard,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { Text } from 'react-native-paper';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ScreenContainer } from '../components/ScreenContainer';
import { ChatInput } from '../components/ChatInput';
import { LoadingIndicator } from '../components/LoadingIndicator';
import { colors, radius, spacing } from '../constants/theme';
import { sendFitBuddyMessage, type FitBuddyChatMessage } from '../services/huggingface';
import type { RootStackParamList } from '../navigation/types';

const logo = require('../../assets/logo.png');

const welcomeMessage =
  "Hi , I’m Vyana AI\nYour Personal AI Trainer & Dietitian.\nAsk me anything about meals, calories, workouts, recovery or wellness.";

const suggestionPrompts = [
  'High protein Indian vegetarian breakfast under 500 calories',
  'Push day workout for 45 minutes with warmup',
  'Indian meal plan for weight loss and hydration',
] as const;

function formatMessageTime(timestamp: number) {
  return new Intl.DateTimeFormat('en', {
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(timestamp));
}

function renderAssistantMessage(text: string) {
  const paragraphs = text.split(/\n{2,}/);

  return paragraphs.map((paragraph, paragraphIndex) => {
    const lines = paragraph.split('\n');
    const isListBlock = lines.every((line) => /^\s*[-*•]\s+/.test(line.trim()) || line.trim() === '');

    if (isListBlock && lines.some((line) => line.trim())) {
      return (
        <View key={`paragraph-${paragraphIndex}`} style={styles.assistantListBlock}>
          {lines
            .filter((line) => line.trim())
            .map((line, lineIndex) => {
              const itemText = line.trim().replace(/^[-*•]\s+/, '');

              return (
                <View key={`item-${paragraphIndex}-${lineIndex}`} style={styles.assistantListItem}>
                  <Text style={styles.assistantBullet}>•</Text>
                  <Text style={styles.messageText}>{renderInlineMessage(itemText)}</Text>
                </View>
              );
            })}
        </View>
      );
    }

    return (
      <Text key={`paragraph-${paragraphIndex}`} style={styles.messageText}>
        {renderInlineMessage(paragraph)}
        {paragraphIndex < paragraphs.length - 1 ? '\n\n' : ''}
      </Text>
    );
  });
}

function renderInlineMessage(text: string) {
  const segments: ReactNode[] = [];
  const regex = /(\*\*[^*]+\*\*|\*[^*]+\*|_[^_]+_)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      segments.push(text.slice(lastIndex, match.index));
    }

    const token = match[0];
    const key = `${match.index}-${token}`;

    if (token.startsWith('**')) {
      segments.push(
        <Text key={key} style={styles.inlineBold}>
          {token.slice(2, -2)}
        </Text>,
      );
    } else {
      segments.push(
        <Text key={key} style={styles.inlineItalic}>
          {token.slice(1, -1)}
        </Text>,
      );
    }

    lastIndex = match.index + token.length;
  }

  if (lastIndex < text.length) {
    segments.push(text.slice(lastIndex));
  }

  return segments;
}

export function AIChatScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const insets = useSafeAreaInsets();
  const scrollRef = useRef<ScrollView>(null);
  const backgroundPulse = useRef(new Animated.Value(0)).current;
  const backgroundDrift = useRef(new Animated.Value(0)).current;
  const [messages, setMessages] = useState<FitBuddyChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [keyboardHeight, setKeyboardHeight] = useState(0);

  const apiKeyConfigured = Boolean(process.env.EXPO_PUBLIC_HF_API_KEY);

  const topGlowStyle = {
    opacity: backgroundPulse.interpolate({ inputRange: [0, 1], outputRange: [0.4, 0.75] }),
    transform: [
      {
        scale: backgroundPulse.interpolate({ inputRange: [0, 1], outputRange: [0.95, 1.08] }),
      },
      {
        translateX: backgroundDrift.interpolate({ inputRange: [0, 1], outputRange: [0, 18] }),
      },
      {
        translateY: backgroundPulse.interpolate({ inputRange: [0, 1], outputRange: [0, -8] }),
      },
    ],
  };

  const bottomGlowStyle = {
    opacity: backgroundPulse.interpolate({ inputRange: [0, 1], outputRange: [0.5, 0.92] }),
    transform: [
      {
        scale: backgroundPulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.12] }),
      },
      {
        translateY: backgroundDrift.interpolate({ inputRange: [0, 1], outputRange: [0, -16] }),
      },
    ],
  };

  const sideGlowStyle = {
    opacity: backgroundPulse.interpolate({ inputRange: [0, 1], outputRange: [0.28, 0.58] }),
    transform: [
      {
        scale: backgroundPulse.interpolate({ inputRange: [0, 1], outputRange: [0.9, 1.05] }),
      },
      {
        translateX: backgroundDrift.interpolate({ inputRange: [0, 1], outputRange: [0, -12] }),
      },
      {
        translateY: backgroundPulse.interpolate({ inputRange: [0, 1], outputRange: [0, 10] }),
      },
    ],
  };

  useEffect(() => {
    scrollRef.current?.scrollToEnd({ animated: true });
  }, [messages, loading, error]);

  useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';

    const onShow = (e: any) => {
      const h = e.endCoordinates?.height ?? 0;
      setKeyboardHeight(h);
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 50);
    };

    const onHide = () => setKeyboardHeight(0);

    const showSub = Keyboard.addListener(showEvent, onShow);
    const hideSub = Keyboard.addListener(hideEvent, onHide);

    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, [insets.bottom]);

  useEffect(() => {
    const pulseAnimation = Animated.loop(
      Animated.sequence([
        Animated.timing(backgroundPulse, {
          toValue: 1,
          duration: 7000,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(backgroundPulse, {
          toValue: 0,
          duration: 7000,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ]),
    );

    const driftAnimation = Animated.loop(
      Animated.sequence([
        Animated.timing(backgroundDrift, {
          toValue: 1,
          duration: 10000,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(backgroundDrift, {
          toValue: 0,
          duration: 10000,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ]),
    );

    pulseAnimation.start();
    driftAnimation.start();

    return () => {
      pulseAnimation.stop();
      driftAnimation.stop();
    };
  }, [backgroundDrift, backgroundPulse]);

  const welcomeCard = useMemo(
    () => (
      <View style={styles.welcomeCard}>
        {/* <View style={styles.welcomeIconWrap}>
          <MaterialCommunityIcons name="robot-happy-outline" size={22} color={colors.text} />
        </View> */}
        {/* <Text style={styles.welcomeTitle}>Vyana AI Chat</Text> */}
        <Text style={styles.welcomeText}>{welcomeMessage}</Text>
      </View>
    ),
    [],
  );

  const handleSend = async () => {
    const trimmed = input.trim();
    if (!trimmed || loading) {
      return;
    }

    const userMessage: FitBuddyChatMessage = {
      role: 'user',
      text: trimmed,
      timestamp: Date.now(),
    };

    const nextMessages = [...messages, userMessage];
    setMessages(nextMessages);
    setInput('');
    setLoading(true);
    setError(null);

    try {
      const reply = await sendFitBuddyMessage(nextMessages);
      setMessages((current) => [
        ...current,
        {
          role: 'assistant',
          text: reply,
          timestamp: Date.now(),
        },
      ]);
    } catch (error) {
      const fallbackText = "Sorry, I’m having trouble responding right now.";
      const errorText = error instanceof Error ? error.message : fallbackText;
      setError(errorText);
      setMessages((current) => [
        ...current,
        {
          role: 'assistant',
          text: errorText,
          timestamp: Date.now(),
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const clearChat = () => {
    setMessages([]);
    setInput('');
    setLoading(false);
    setError(null);
  };

  const handleQuickBack = () => {
    Keyboard.dismiss();
    navigation.reset({
      index: 0,
      routes: [{ name: 'HomeTabs' }],
    });
  };

  return (
    <ScreenContainer scrollable={false}>
      <View style={[styles.container, { paddingTop: insets.top + spacing.sm }]}>
        <View pointerEvents="none" style={styles.backgroundLayer}>
          <LinearGradient
            colors={['#000000', '#010101', '#030408', '#071036']}
            locations={[0, 0.5, 0.78, 1]}
            style={StyleSheet.absoluteFill}
          />
          <LinearGradient
            colors={['rgba(255,255,255,0.03)', 'rgba(255,255,255,0.0)']}
            locations={[0, 1]}
            style={styles.topSheen}
          />
          <Animated.View style={[styles.topGlow, topGlowStyle]}>
            <LinearGradient
              colors={['rgba(99,102,241,0.16)', 'rgba(34,211,238,0.08)', 'rgba(0,0,0,0)']}
              style={styles.glowFill}
            />
          </Animated.View>
          <Animated.View style={[styles.rightGlow, sideGlowStyle]}>
            <LinearGradient
              colors={['rgba(59,130,246,0.14)', 'rgba(99,102,241,0.08)', 'rgba(0,0,0,0)']}
              style={styles.glowFill}
            />
          </Animated.View>
          <Animated.View style={[styles.bottomGlow, bottomGlowStyle]}>
            <LinearGradient
              colors={['rgba(37,99,235,0.42)', 'rgba(29,78,216,0.18)', 'rgba(2,6,23,0)']}
              style={styles.glowFill}
            />
          </Animated.View>
        </View>

        <View style={styles.topBar}>
          <Pressable onPress={handleQuickBack} style={styles.iconButton}>
            <MaterialCommunityIcons name="chevron-left" size={22} color={colors.text} />
          </Pressable>

          <View style={styles.brandWrap}>
            <View style={styles.brandMark}>
              <Image source={logo} style={styles.brandLogo} resizeMode="cover" />
            </View>
            <View style={styles.titleWrap}>
              <Text style={styles.title}>Vyana AI</Text>
              {/* <Text style={styles.subtitle}>nutrition • workouts • wellness</Text> */}
            </View>
          </View>

          <Pressable onPress={clearChat} style={styles.clearButton}>
            <MaterialCommunityIcons name="delete-outline" size={18} color={colors.text} />
            <Text style={styles.clearButtonText}>Clear</Text>
          </Pressable>
        </View>

        {!apiKeyConfigured ? (
          <View style={styles.keyNotice}>
            <MaterialCommunityIcons name="key-variant" size={20} color={colors.warning} />
            <Text style={styles.keyNoticeText}>
              Add EXPO_PUBLIC_HF_API_KEY to your .env file and restart Expo to enable Hugging Face chat.
            </Text>
          </View>
        ) : null}

        <View style={styles.chatPanel}>
          <ScrollView
            ref={scrollRef}
            contentContainerStyle={[
              styles.messagesContainer,
              { paddingBottom: insets.bottom + spacing.md + 120 + keyboardHeight },
              messages.length === 0 && !loading && !error ? styles.messagesContainerEmpty : null,
            ]}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: true })}
          >
            {messages.length === 0 && !loading && !error ? (
              <View style={styles.emptyState}>
                {welcomeCard}

                <View style={styles.suggestionWrap}>
                  {suggestionPrompts.map((prompt) => (
                    <Pressable
                      key={prompt}
                      onPress={() => setInput(prompt)}
                      style={({ pressed }) => [styles.suggestionChip, pressed && styles.suggestionChipPressed]}
                    >
                      <Text style={styles.suggestionText}>{prompt}</Text>
                    </Pressable>
                  ))}
                </View>
              </View>
            ) : (
              <View style={styles.messagesStack}>
                {error ? (
                  <View style={styles.errorCard}>
                    <MaterialCommunityIcons name="alert-circle-outline" size={18} color={colors.danger} />
                    <Text style={styles.errorText}>{error}</Text>
                  </View>
                ) : null}

                {messages.map((message, index) =>
                  message.role === 'user' ? (
                    <View key={`${message.timestamp}-${index}`} style={styles.userRow}>
                      <View style={styles.userBubble}>
                        <Text style={styles.messageText}>{message.text}</Text>
                        <Text style={styles.timestamp}>{formatMessageTime(message.timestamp)}</Text>
                      </View>
                    </View>
                  ) : (
                    <View key={`${message.timestamp}-${index}`} style={styles.assistantRow}>
                      <View style={styles.assistantMark}>
                        <MaterialCommunityIcons name="star-four-points" size={14} color={colors.text} />
                      </View>
                      <View style={styles.assistantTextBlock}>
                        {renderAssistantMessage(message.text)}
                        <Text style={styles.timestamp}>{formatMessageTime(message.timestamp)}</Text>
                      </View>
                    </View>
                  ),
                )}

                {loading ? (
                  <View style={styles.loadingRow}>
                    <Text style={styles.loadingText}>We are finding the best results for your queries ...</Text>
                    <LoadingIndicator />
                  </View>
                ) : null}
              </View>
            )}
          </ScrollView>
        </View>

        <View
          pointerEvents="box-none"
          style={[
            styles.composerWrap,
            {
              bottom: insets.bottom + spacing.sm + keyboardHeight,
            },
          ]}
        >
          <View style={styles.composerCard}>
            <ChatInput value={input} onChangeText={setInput} onSend={handleSend} disabled={loading || !apiKeyConfigured} />
          </View>
        </View>
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    gap: spacing.md,
    paddingHorizontal: 0,
    backgroundColor: 'transparent',
  },
  backgroundLayer: {
    ...StyleSheet.absoluteFill,
    overflow: 'hidden',
  },
  topSheen: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 180,
  },
  glowFill: {
    flex: 1,
  },
  topGlow: {
    position: 'absolute',
    top: 54,
    right: -60,
    width: 200,
    height: 200,
    borderRadius: 999,
    overflow: 'hidden',
  },
  rightGlow: {
    position: 'absolute',
    top: '34%',
    right: -110,
    width: 240,
    height: 240,
    borderRadius: 999,
    overflow: 'hidden',
  },
  bottomGlow: {
    position: 'absolute',
    left: '10%',
    bottom: -132,
    width: 360,
    height: 360,
    borderRadius: 999,
    overflow: 'hidden',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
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
  brandWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minWidth: 0,
  },
  brandMark: {
    width: 38,
    height: 38,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(37,99,235,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(37,99,235,0.28)',
    overflow: 'hidden',
  },
  brandLogo: {
    width: 44,
    height: 44,
  },
  titleWrap: {
    gap: 2,
    minWidth: 0,
  },
  title: {
    color: colors.text,
    fontFamily: 'Poppins_700Bold',
    fontSize: 17,
  },
  subtitle: {
    color: colors.mutedText,
    fontFamily: 'Poppins_400Regular',
    fontSize: 12,
  },
  clearButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: spacing.md,
    height: 42,
    borderRadius: 999,
    backgroundColor: '#161616',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
  },
  clearButtonText: {
    color: colors.text,
    fontFamily: 'Poppins_600SemiBold',
    fontSize: 12,
  },
  keyNotice: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    padding: spacing.md,
    marginHorizontal: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: 'rgba(245,158,11,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(245,158,11,0.18)',
  },
  keyNoticeText: {
    flex: 1,
    color: colors.text,
    fontFamily: 'Poppins_400Regular',
    lineHeight: 20,
  },
  chatPanel: {
    flex: 1,
    borderRadius: radius.xl,
    backgroundColor: 'transparent',
    borderWidth: 0,
    overflow: 'hidden',
  },
  messagesContainer: {
    flexGrow: 1,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.xs,
    paddingBottom: spacing.md,
  },
  messagesContainerEmpty: {
    justifyContent: 'center',
  },
  emptyState: {
    flex: 1,
    justifyContent: 'center',
    gap: spacing.sm,
  },
  welcomeCard: {
    padding: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: 'rgba(255,255,255,0.02)',
    borderWidth: 0,
    gap: spacing.sm,
  },
  welcomeIconWrap: {
    width: 44,
    height: 44,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(37,99,235,0.16)',
    borderWidth: 1,
    borderColor: 'rgba(37,99,235,0.28)',
  },
  welcomeTitle: {
    color: colors.text,
    fontFamily: 'Poppins_700Bold',
    fontSize: 16,
  },
  welcomeText: {
    color: colors.text,
    fontFamily: 'Poppins_400Regular',
    lineHeight: 22,
  },
  suggestionWrap: {
    gap: spacing.xs,
  },
  suggestionChip: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.lg,
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderWidth: 0,
  },
  suggestionChipPressed: {
    opacity: 0.86,
  },
  suggestionText: {
    color: colors.text,
    fontFamily: 'Poppins_400Regular',
    lineHeight: 20,
  },
  messagesStack: {
    gap: spacing.sm,
  },
  userRow: {
    alignItems: 'flex-end',
    marginVertical: 0,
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
    marginVertical: 0,
    paddingRight: 0,
  },
  assistantMark: {
    width: 28,
    height: 28,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderWidth: 0,
    marginTop: 2,
  },
  assistantTextBlock: {
    flexGrow: 0,
    flexShrink: 1,
    maxWidth: '82%',
    paddingTop: 2,
    gap: 2,
  },
  errorCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: 'rgba(239,68,68,0.1)',
    borderWidth: 1,
    borderColor: 'rgba(239,68,68,0.25)',
  },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.xs,
  },
  loadingText: {
    flex: 1,
    color: colors.mutedText,
    fontFamily: 'Poppins_400Regular',
    fontSize: 13,
    lineHeight: 18,
  },
  errorText: {
    flex: 1,
    color: colors.text,
    fontFamily: 'Poppins_400Regular',
    lineHeight: 20,
  },
  composerWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.xs,
    zIndex: 20,
    elevation: 20,
  },
  composerCard: {
    padding: spacing.sm,
    borderRadius: radius.xl + 4,
    backgroundColor: 'rgba(6, 8, 14, 0.82)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    overflow: 'hidden',
  },
  messageText: {
    color: colors.text,
    fontFamily: 'Poppins_400Regular',
    lineHeight: 22,
    fontSize: 14,
  },
  inlineBold: {
    color: colors.text,
    fontFamily: 'Poppins_700Bold',
  },
  inlineItalic: {
    color: colors.text,
    fontFamily: 'Poppins_400Regular',
    fontStyle: 'italic',
  },
  assistantListBlock: {
    gap: 6,
  },
  assistantListItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  assistantBullet: {
    color: colors.primary,
    fontFamily: 'Poppins_700Bold',
    lineHeight: 22,
    fontSize: 14,
    marginTop: -1,
  },
  timestamp: {
    color: colors.mutedText,
    fontFamily: 'Poppins_400Regular',
    fontSize: 10,
    marginTop: 2,
  },
});
