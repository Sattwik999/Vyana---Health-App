import { MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import { useCallback, useEffect, useMemo, useRef, useLayoutEffect, useState } from 'react';
import {
  Animated as RNAnimated,
  Easing as RNEasing,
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
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withSequence,
  withTiming,
  Easing,
  interpolate,
  FadeIn,
  FadeInDown,
} from 'react-native-reanimated';

import { ScreenContainer } from '../components/ScreenContainer';
import { AgentActionList } from '../components/AgentActionList';
import { ChatInput } from '../components/ChatInput';
import { MessageBubble } from '../components/MessageBubble';
import { ThinkingIndicator } from '../components/ThinkingIndicator';
import { colors, radius, spacing } from '../constants/theme';
import { agentAvailable, AgentUnavailableError, runAgent, type AgentAction } from '../services/agent/agent';
import { getAIContextContext } from '../services/aiContext';
import { createSession, addMessage, getLatestSession, getMessagesBySession } from '../services/chatHistoryService';
import { sendFitBuddyMessageStream } from '../services/aiChatStream';
import { sendFitBuddyMessage, type FitBuddyChatMessage } from '../services/aiChat';
import { aiConfigured } from '../services/aiProviders';
import { useVoiceInput } from '../hooks/useVoiceInput';
import type { RootStackParamList } from '../navigation/types';

const logo = require('../../assets/logo.png');

const welcomeMessage =
  "Your Personal AI Trainer & Dietitian.\nAsk me anything, or tell me what to do: I can schedule, remind, log and track for you.";

/** Examples of what the chat can do, shown before the first message. */
const TRY_SAYING = [
  'Remind me to drink water at 4 pm',
  'Every day at 7 am remind me to meditate',
  '250 g rice and a katori of dal for lunch',
  'How did I sleep this week?',
];

/** A chat message, plus the changes the agent made while answering it. */
type ChatEntry = FitBuddyChatMessage & { actions?: AgentAction[] };

const RATE_LIMIT_MESSAGE = "Vyana's AI is busy right now (free-tier limit). Please try again in a minute.";

const suggestionCategories = [] as const;

export function AIChatScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const insets = useSafeAreaInsets();
  const scrollRef = useRef<ScrollView>(null);

  // Background animations (RN Animated for non-layout transforms)
  const backgroundPulse = useRef(new RNAnimated.Value(0)).current;
  const backgroundDrift = useRef(new RNAnimated.Value(0)).current;

  // Reanimated values for loading-intensified glow
  const loadingIntensity = useSharedValue(0);

  const [currentSessionId, setCurrentSessionId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatEntry[]>([]);
  /** Changes made so far while the agent is still answering. */
  const [liveActions, setLiveActions] = useState<AgentAction[]>([]);
  const [input, setInput] = useState('');
  // Opened with a draft (Home's "Log lunch"): start the message with it, once.
  const route = useRoute<RouteProp<RootStackParamList, 'AIChat'>>();
  const draft = route.params?.draft;
  useEffect(() => {
    if (!draft) return;
    setInput(draft);
    navigation.setParams({ draft: undefined });
  }, [draft, navigation]);
  const [loading, setLoading] = useState(false);
  const [streaming, setStreaming] = useState(false);
  const [streamText, setStreamText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [keyboardHeight, setKeyboardHeight] = useState(0);

  const { isListening, isTranscribing, startListening, stopListening } = useVoiceInput();

  useLayoutEffect(() => {
    navigation.setOptions({ headerShown: false });
  }, [navigation]);

  const apiKeyConfigured = aiConfigured;

  // ─── Restore last session on mount ───────────────────────────────────────────
  useEffect(() => {
    (async () => {
      try {
        const lastSession = await getLatestSession();
        if (lastSession) {
          const savedMessages = await getMessagesBySession(lastSession.id);
          if (savedMessages.length > 0) {
            setCurrentSessionId(lastSession.id);
            setMessages(
              savedMessages.map((m) => ({
                role: m.role,
                text: m.text,
                timestamp: new Date(m.timestamp).getTime(),
              })),
            );
          }
        }
      } catch {
        // Could not restore, start fresh
      }
    })();
  }, []);

  // ─── Background Glow Animations ─────────────────────────────────────────────

  useEffect(() => {
    if (loading || streaming) {
      loadingIntensity.value = withRepeat(
        withSequence(
          withTiming(1, { duration: 1200, easing: Easing.inOut(Easing.sin) }),
          withTiming(0.4, { duration: 1200, easing: Easing.inOut(Easing.sin) }),
        ),
        -1,
        false,
      );
    } else {
      loadingIntensity.value = withTiming(0, { duration: 600 });
    }
  }, [loading, streaming, loadingIntensity]);

  const intensifiedGlowStyle = useAnimatedStyle(() => ({
    opacity: interpolate(loadingIntensity.value, [0, 1], [0, 0.5]),
    transform: [{ scale: interpolate(loadingIntensity.value, [0, 1], [1, 1.2]) }],
  }));

  const topGlowStyle = {
    opacity: backgroundPulse.interpolate({ inputRange: [0, 1], outputRange: [0.4, 0.75] }),
    transform: [
      { scale: backgroundPulse.interpolate({ inputRange: [0, 1], outputRange: [0.95, 1.08] }) },
      { translateX: backgroundDrift.interpolate({ inputRange: [0, 1], outputRange: [0, 18] }) },
      { translateY: backgroundPulse.interpolate({ inputRange: [0, 1], outputRange: [0, -8] }) },
    ],
  };

  const bottomGlowStyle = {
    opacity: backgroundPulse.interpolate({ inputRange: [0, 1], outputRange: [0.5, 0.92] }),
    transform: [
      { scale: backgroundPulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.12] }) },
      { translateY: backgroundDrift.interpolate({ inputRange: [0, 1], outputRange: [0, -16] }) },
    ],
  };

  const sideGlowStyle = {
    opacity: backgroundPulse.interpolate({ inputRange: [0, 1], outputRange: [0.28, 0.58] }),
    transform: [
      { scale: backgroundPulse.interpolate({ inputRange: [0, 1], outputRange: [0.9, 1.05] }) },
      { translateX: backgroundDrift.interpolate({ inputRange: [0, 1], outputRange: [0, -12] }) },
      { translateY: backgroundPulse.interpolate({ inputRange: [0, 1], outputRange: [0, 10] }) },
    ],
  };

  useEffect(() => {
    scrollRef.current?.scrollToEnd({ animated: true });
  }, [messages, loading, streaming, streamText, error]);

  useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';

    const onShow = (e: any) => {
      setKeyboardHeight(e.endCoordinates?.height ?? 0);
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 50);
    };
    const onHide = () => setKeyboardHeight(0);

    const showSub = Keyboard.addListener(showEvent, onShow);
    const hideSub = Keyboard.addListener(hideEvent, onHide);
    return () => { showSub.remove(); hideSub.remove(); };
  }, []);

  useEffect(() => {
    const pulseLoop = RNAnimated.loop(
      RNAnimated.sequence([
        RNAnimated.timing(backgroundPulse, { toValue: 1, duration: 7000, easing: RNEasing.inOut(RNEasing.sin), useNativeDriver: true }),
        RNAnimated.timing(backgroundPulse, { toValue: 0, duration: 7000, easing: RNEasing.inOut(RNEasing.sin), useNativeDriver: true }),
      ]),
    );
    const driftLoop = RNAnimated.loop(
      RNAnimated.sequence([
        RNAnimated.timing(backgroundDrift, { toValue: 1, duration: 10000, easing: RNEasing.inOut(RNEasing.sin), useNativeDriver: true }),
        RNAnimated.timing(backgroundDrift, { toValue: 0, duration: 10000, easing: RNEasing.inOut(RNEasing.sin), useNativeDriver: true }),
      ]),
    );
    pulseLoop.start();
    driftLoop.start();
    return () => { pulseLoop.stop(); driftLoop.stop(); };
  }, [backgroundDrift, backgroundPulse]);

  // ─── Send Logic with Streaming ───────────────────────────────────────────────

  const handleSend = useCallback(async () => {
    const trimmed = input.trim();
    if (!trimmed || loading || streaming) return;

    const userMessage: FitBuddyChatMessage = {
      role: 'user',
      text: trimmed,
      timestamp: Date.now(),
    };

    const nextMessages = [...messages, userMessage];
    setMessages(nextMessages);
    setInput('');
    setLoading(true);
    setStreaming(false);
    setStreamText('');
    setError(null);

    // Session persistence
    let sessionId = currentSessionId;
    if (!sessionId) {
      try {
        sessionId = await createSession(trimmed);
        setCurrentSessionId(sessionId);
      } catch { /* Don't block UX */ }
    }
    if (sessionId) {
      try { await addMessage(sessionId, 'user', trimmed); } catch { }
    }

    const onToken = (token: string) => {
      setLoading(false);
      setStreaming(true);
      setStreamText((prev) => prev + token);
    };

    try {
      const contextPrompt = await getAIContextContext().catch(() => '');
      let fullReply = '';
      let actions: AgentAction[] = [];
      let answered = false;

      // The agent can act in the app (schedule, remind, log...). Plain chat is
      // the fallback when there is no Groq key or the agent fails before acting.
      if (agentAvailable()) {
        try {
          const result = await runAgent({
            messages: nextMessages,
            contextPrompt,
            onToken,
            onAction: (action) => setLiveActions((current) => [...current, action]),
          });
          fullReply = result.text || result.actions.map((a) => a.summary).join('\n');
          actions = result.actions;
          answered = true;
        } catch (agentErr) {
          if (!(agentErr instanceof AgentUnavailableError)) {
            console.warn('[Chat] Agent failed, using plain chat:', agentErr);
          }
          setStreaming(false);
          setStreamText('');
        }
      }

      if (!answered) {
        await new Promise<void>((resolve, reject) => {
          sendFitBuddyMessageStream(
            nextMessages,
            {
              onToken,
              onComplete: (text) => {
                fullReply = text;
                resolve();
              },
              onError: reject,
            },
            contextPrompt,
          );
        }).catch(async () => {
          // Fallback to non-streaming
          setStreaming(false);
          setStreamText('');
          fullReply = await sendFitBuddyMessage(nextMessages, contextPrompt);
        });
      }

      // Finalize message
      if (fullReply || actions.length > 0) {
        setMessages((current) => [
          ...current,
          { role: 'assistant', text: fullReply, timestamp: Date.now(), actions },
        ]);
        if (sessionId) {
          // Saved history keeps a plain-text record of what was changed (Undo only lasts for this visit).
          const record = actions.length ? `\n\n${actions.map((a) => `✓ ${a.summary}`).join('\n')}` : '';
          try { await addMessage(sessionId, 'assistant', `${fullReply}${record}`.trim()); } catch { }
        }
      }
    } catch (err) {
      const raw = err instanceof Error ? err.message : '';
      const errorText = /\(429\)|rate limit/i.test(raw)
        ? RATE_LIMIT_MESSAGE
        : raw || "Sorry, I'm having trouble responding right now.";
      setError(errorText);
      setMessages((current) => [
        ...current,
        { role: 'assistant', text: errorText, timestamp: Date.now() },
      ]);
    } finally {
      setLoading(false);
      setStreaming(false);
      setStreamText('');
      setLiveActions([]);
    }
  }, [input, loading, streaming, messages, currentSessionId]);

  // Reverses one change the agent made, then marks it as undone.
  const handleUndo = useCallback(
    async (messageIndex: number, actionId: string) => {
      const action = messages[messageIndex]?.actions?.find((a) => a.id === actionId);
      if (!action || action.undone) return;
      try {
        await action.undo();
        setMessages((current) =>
          current.map((message, index) =>
            index === messageIndex
              ? { ...message, actions: message.actions?.map((a) => (a.id === actionId ? { ...a, undone: true } : a)) }
              : message,
          ),
        );
      } catch {
        setError('Could not undo that change.');
      }
    },
    [messages],
  );

  const clearChat = () => {
    setMessages([]);
    setInput('');
    setLoading(false);
    setStreaming(false);
    setStreamText('');
    setError(null);
    setCurrentSessionId(null);
  };

  const handleVoicePress = useCallback(async () => {
    if (isListening) {
      try {
        const transcription = await stopListening();
        if (transcription) {
          setInput((prev) => (prev ? `${prev} ${transcription}` : transcription));
        }
      } catch {
        // Voice input failed silently
      }
    } else {
      try {
        await startListening();
      } catch {
        // Could not start recording
      }
    }
  }, [isListening, startListening, stopListening]);

  const handleQuickBack = () => {
    Keyboard.dismiss();
    navigation.reset({ index: 0, routes: [{ name: 'HomeTabs' }] });
  };

  // ─── Render ──────────────────────────────────────────────────────────────────

  return (
    <ScreenContainer scrollable={false} edgeToEdge>
      <View style={styles.container}>
        {/* Background Layer - stretches behind status bar */}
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
          <RNAnimated.View style={[styles.topGlow, topGlowStyle]}>
            <LinearGradient
              colors={['rgba(99,102,241,0.16)', 'rgba(34,211,238,0.08)', 'rgba(0,0,0,0)']}
              style={styles.glowFill}
            />
          </RNAnimated.View>
          <RNAnimated.View style={[styles.rightGlow, sideGlowStyle]}>
            <LinearGradient
              colors={['rgba(59,130,246,0.14)', 'rgba(99,102,241,0.08)', 'rgba(0,0,0,0)']}
              style={styles.glowFill}
            />
          </RNAnimated.View>
          <RNAnimated.View style={[styles.bottomGlow, bottomGlowStyle]}>
            <LinearGradient
              colors={['rgba(37,99,235,0.42)', 'rgba(29,78,216,0.18)', 'rgba(2,6,23,0)']}
              style={styles.glowFill}
            />
          </RNAnimated.View>

          {/* Intensified glow during loading/streaming */}
          <Animated.View style={[styles.loadingGlow, intensifiedGlowStyle]}>
            <LinearGradient
              colors={['rgba(6,182,212,0.5)', 'rgba(37,99,235,0.3)', 'rgba(0,0,0,0)']}
              style={styles.glowFill}
            />
          </Animated.View>
        </View>

        {/* Top Bar */}
        <View style={[styles.topBar, { paddingTop: insets.top + spacing.sm }]}>
          <Pressable onPress={handleQuickBack} style={styles.iconButtonPlain}>
            <MaterialCommunityIcons name="chevron-left" size={24} color={colors.text} />
          </Pressable>

          <Text style={styles.topBarTitle}>Vyana AI</Text>

          <View style={styles.topBarSpacer} />

          <Pressable onPress={() => navigation.navigate('ChatHistory')} style={styles.iconButtonPlain}>
            <MaterialCommunityIcons name="clock-outline" size={22} color={colors.text} />
          </Pressable>

          <Pressable onPress={clearChat} style={styles.iconButtonPlain}>
            <MaterialCommunityIcons name="plus" size={22} color={colors.text} />
          </Pressable>
        </View>

        {/* API Key Warning */}
        {!apiKeyConfigured && (
          <View style={styles.keyNotice}>
            <MaterialCommunityIcons name="key-variant" size={20} color={colors.warning} />
            <Text style={styles.keyNoticeText}>
              Add EXPO_PUBLIC_GROQ_API_KEY to your .env file and restart Expo to enable AI chat.
            </Text>
          </View>
        )}

        {/* Chat Area */}
        <View style={styles.chatPanel}>
          <ScrollView
            ref={scrollRef}
            contentContainerStyle={[
              styles.messagesContainer,
              { paddingBottom: insets.bottom + spacing.md + 130 + keyboardHeight },
              messages.length === 0 && !loading && !error ? styles.messagesContainerEmpty : null,
            ]}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: true })}
          >
            {messages.length === 0 && !loading && !error ? (
              <WelcomeState onSelectPrompt={setInput} />
            ) : (
              <View style={styles.messagesStack}>
                {error && (
                  <Animated.View entering={FadeIn.duration(300)} style={styles.errorCard}>
                    <MaterialCommunityIcons name="alert-circle-outline" size={18} color={colors.danger} />
                    <Text style={styles.errorText}>{error}</Text>
                  </Animated.View>
                )}

                {messages.map((message, index) => (
                  <View key={`${message.timestamp}-${index}`} style={styles.messageGroup}>
                    {message.text ? (
                      <MessageBubble
                        role={message.role}
                        text={message.text}
                        timestamp={message.timestamp}
                        index={index}
                      />
                    ) : null}
                    {message.actions?.length ? (
                      <AgentActionList
                        actions={message.actions}
                        onUndo={(actionId) => void handleUndo(index, actionId)}
                      />
                    ) : null}
                  </View>
                ))}

                {/* Streaming in-progress message */}
                {streaming && streamText && (
                  <MessageBubble
                    role="assistant"
                    text={streamText}
                    timestamp={Date.now()}
                    index={messages.length}
                    isStreaming
                  />
                )}

                {/* Changes made so far while the agent is still answering */}
                <AgentActionList actions={liveActions} />

                {/* Thinking animation */}
                {loading && !streaming && <ThinkingIndicator />}
              </View>
            )}
          </ScrollView>
        </View>

        {/* Input with vignette fade */}
        <View
          pointerEvents="box-none"
          style={[styles.composerWrap, { bottom: insets.bottom + spacing.sm + keyboardHeight }]}
        >
          <LinearGradient
            colors={['transparent', 'rgba(0,0,0,0.6)', 'rgba(0,0,0,0.92)', '#000000']}
            locations={[0, 0.3, 0.7, 1]}
            style={styles.composerVignette}
            pointerEvents="none"
          />
          <ChatInput
            value={input}
            onChangeText={setInput}
            onSend={handleSend}
            onVoicePress={handleVoicePress}
            isListening={isListening}
            disabled={loading || streaming || !apiKeyConfigured}
          />
        </View>
      </View>
    </ScreenContainer>
  );
}

// ─── Welcome State Component ─────────────────────────────────────────────────

function WelcomeState({ onSelectPrompt }: { onSelectPrompt: (text: string) => void }) {
  const logoScale = useSharedValue(0.9);

  useEffect(() => {
    logoScale.value = withRepeat(
      withSequence(
        withTiming(1.05, { duration: 3000, easing: Easing.inOut(Easing.sin) }),
        withTiming(0.9, { duration: 3000, easing: Easing.inOut(Easing.sin) }),
      ),
      -1,
      false,
    );
  }, [logoScale]);

  const logoAnimStyle = useAnimatedStyle(() => ({
    transform: [{ scale: logoScale.value }],
  }));

  return (
    <Animated.View entering={FadeInDown.duration(500)} style={styles.emptyState}>
      {/* Hero */}
      <View style={styles.heroSection}>
        <Animated.View style={[styles.heroLogoWrap, logoAnimStyle]}>
          <LinearGradient
            colors={['rgba(6,182,212,0.15)', 'rgba(37,99,235,0.1)', 'transparent']}
            style={styles.heroLogoGlow}
          />
          <Image source={logo} style={styles.heroLogo} resizeMode="cover" />
        </Animated.View>
        <Text style={styles.heroTitle}>What can I help with?</Text>
        <Text style={styles.heroSubtitle}>{welcomeMessage}</Text>
      </View>

      <View style={styles.trySaying}>
        <Text style={styles.trySayingLabel}>Try saying</Text>
        {TRY_SAYING.map((example) => (
          <Pressable
            key={example}
            onPress={() => onSelectPrompt(example)}
            style={styles.trySayingChip}
            accessibilityRole="button"
            accessibilityHint="Puts this in the message box"
          >
            <MaterialCommunityIcons name="lightning-bolt-outline" size={15} color={colors.primary} />
            <Text style={styles.trySayingText}>{example}</Text>
          </Pressable>
        ))}
      </View>
    </Animated.View>
  );
}

// ─── Styles ──────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: {
    flex: 1,
    gap: spacing.md,
    paddingHorizontal: 0,
    backgroundColor: 'transparent',
  },
  backgroundLayer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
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
  loadingGlow: {
    position: 'absolute',
    left: '5%',
    bottom: -80,
    width: 320,
    height: 320,
    borderRadius: 999,
    overflow: 'hidden',
  },

  // Top Bar
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.md,
  },
  iconButtonPlain: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topBarTitle: {
    color: colors.text,
    fontFamily: 'Poppins_700Bold',
    fontSize: 17,
  },
  topBarSpacer: {
    flex: 1,
  },

  // Key Notice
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

  // Chat Panel
  chatPanel: {
    flex: 1,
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
  messagesStack: {
    gap: spacing.sm,
  },

  // Error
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
  errorText: {
    flex: 1,
    color: colors.text,
    fontFamily: 'Poppins_400Regular',
    lineHeight: 20,
  },

  // Composer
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
  composerVignette: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: -spacing.xl,
    height: 120,
    pointerEvents: 'none',
  },

  // ─── Welcome / Empty State ──────────────────────────────────────────────────
  emptyState: {
    flex: 1,
    justifyContent: 'center',
    gap: spacing.xl,
    paddingHorizontal: spacing.sm,
  },
  heroSection: {
    alignItems: 'center',
    gap: spacing.md,
  },
  heroLogoWrap: {
    width: 72,
    height: 72,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    marginBottom: spacing.sm,
  },
  heroLogoGlow: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderRadius: 999,
  },
  heroLogo: {
    width: 72,
    height: 72,
    borderRadius: 999,
  },
  heroTitle: {
    color: colors.text,
    fontFamily: 'Poppins_700Bold',
    fontSize: 22,
    textAlign: 'center',
  },
  heroSubtitle: {
    color: colors.mutedText,
    fontFamily: 'Poppins_400Regular',
    fontSize: 14,
    lineHeight: 22,
    textAlign: 'center',
    maxWidth: 300,
  },
  messageGroup: {
    gap: 6,
  },
  trySaying: {
    marginTop: spacing.xl,
    gap: 8,
    alignSelf: 'stretch',
    paddingHorizontal: spacing.md,
  },
  trySayingLabel: {
    color: colors.mutedText,
    fontFamily: 'Poppins_600SemiBold',
    fontSize: 12,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginBottom: 2,
  },
  trySayingChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(6,182,212,0.22)',
    backgroundColor: 'rgba(6,182,212,0.06)',
  },
  trySayingText: {
    color: colors.text,
    fontFamily: 'Poppins_400Regular',
    fontSize: 13.5,
  },

  // Suggestions
  suggestionsSection: {
    gap: spacing.lg,
  },
  categoryBlock: {
    gap: spacing.xs,
  },
  categoryHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingLeft: 4,
  },
  categoryEmoji: {
    fontSize: 14,
  },
  categoryLabel: {
    color: colors.mutedText,
    fontFamily: 'Poppins_600SemiBold',
    fontSize: 12,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  categoryChips: {
    gap: spacing.xs,
  },
  suggestionChip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
  },
  suggestionChipPressed: {
    backgroundColor: 'rgba(6,182,212,0.08)',
    borderColor: 'rgba(6,182,212,0.15)',
  },
  suggestionText: {
    flex: 1,
    color: colors.text,
    fontFamily: 'Poppins_400Regular',
    fontSize: 13,
    lineHeight: 20,
  },
});
