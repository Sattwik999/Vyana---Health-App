import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withSequence,
  withTiming,
  Easing,
  interpolate,
  interpolateColor,
} from 'react-native-reanimated';

import { colors, radius, spacing } from '../constants/theme';

type ChatInputProps = {
  value: string;
  onChangeText: (text: string) => void;
  onSend: () => void;
  onVoicePress?: () => void;
  isListening?: boolean;
  disabled?: boolean;
};

export function ChatInput({
  value,
  onChangeText,
  onSend,
  onVoicePress,
  isListening = false,
  disabled = false,
}: ChatInputProps) {
  const canSend = Boolean(value.trim()) && !disabled;
  const [inputHeight, setInputHeight] = useState(48);
  const [isFocused, setIsFocused] = useState(false);

  const glowAnim = useSharedValue(0);
  const sendScale = useSharedValue(1);
  const micPulse = useSharedValue(0);

  useEffect(() => {
    if (isFocused) {
      glowAnim.value = withRepeat(
        withSequence(
          withTiming(1, { duration: 2000, easing: Easing.inOut(Easing.sin) }),
          withTiming(0, { duration: 2000, easing: Easing.inOut(Easing.sin) }),
        ),
        -1,
        false,
      );
    } else {
      glowAnim.value = withTiming(0, { duration: 400 });
    }
  }, [isFocused, glowAnim]);

  useEffect(() => {
    if (isListening) {
      micPulse.value = withRepeat(
        withSequence(
          withTiming(1, { duration: 800, easing: Easing.inOut(Easing.sin) }),
          withTiming(0, { duration: 800, easing: Easing.inOut(Easing.sin) }),
        ),
        -1,
        false,
      );
    } else {
      micPulse.value = withTiming(0, { duration: 300 });
    }
  }, [isListening, micPulse]);

  const borderAnimStyle = useAnimatedStyle(() => ({
    borderColor: interpolateColor(
      glowAnim.value,
      [0, 1],
      ['rgba(255,255,255,0.08)', 'rgba(6,182,212,0.4)'],
    ),
  }));

  const glowAnimStyle = useAnimatedStyle(() => ({
    opacity: interpolate(glowAnim.value, [0, 1], [0, 0.15]),
  }));

  const micAnimStyle = useAnimatedStyle(() => ({
    transform: [{ scale: interpolate(micPulse.value, [0, 1], [1, 1.15]) }],
    opacity: interpolate(micPulse.value, [0, 1], [1, 0.7]),
  }));

  const handleSend = () => {
    if (!canSend) return;
    sendScale.value = withSequence(
      withTiming(0.85, { duration: 80 }),
      withTiming(1, { duration: 150, easing: Easing.out(Easing.back(2)) }),
    );
    onSend();
  };

  const sendAnimStyle = useAnimatedStyle(() => ({
    transform: [{ scale: sendScale.value }],
  }));

  // Show send button when there's text, otherwise show mic button
  const showSend = Boolean(value.trim());

  return (
    <Animated.View style={[styles.container, borderAnimStyle]}>
      {/* Glow background */}
      <Animated.View style={[styles.glowBackground, glowAnimStyle]} />

      <View style={styles.inputRow}>
        <TextInput
          value={value}
          onChangeText={onChangeText}
          placeholder={isListening ? 'Listening...' : 'Ask Vyana AI anything...'}
          placeholderTextColor={isListening ? colors.primary : 'rgba(148,163,184,0.6)'}
          style={[styles.input, { height: Math.max(48, inputHeight) }]}
          multiline
          textAlignVertical="center"
          editable={!disabled}
          keyboardAppearance="dark"
          blurOnSubmit={false}
          onFocus={() => setIsFocused(true)}
          onBlur={() => setIsFocused(false)}
          accessibilityLabel="Chat message input field"
          onSubmitEditing={handleSend}
          onContentSizeChange={(e) => {
            const h = Math.round(e.nativeEvent.contentSize.height);
            const clamped = Math.min(Math.max(h, 48), 120);
            if (inputHeight !== clamped) setInputHeight(clamped);
          }}
        />

        {showSend ? (
          <Animated.View style={sendAnimStyle}>
            <Pressable
              onPress={handleSend}
              disabled={!canSend}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              accessibilityRole="button"
              accessibilityLabel="Send message"
              accessibilityState={{ disabled: !canSend }}
              style={[styles.actionButton, canSend && styles.sendButtonActive]}
            >
              <MaterialCommunityIcons
                name="arrow-up"
                size={20}
                color={canSend ? '#FFFFFF' : colors.mutedText}
              />
            </Pressable>
          </Animated.View>
        ) : (
          <Animated.View style={micAnimStyle}>
            <Pressable
              onPress={onVoicePress}
              disabled={disabled}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              accessibilityRole="button"
              accessibilityLabel={isListening ? 'Stop listening' : 'Voice input'}
              style={[styles.actionButton, isListening && styles.micButtonActive]}
            >
              <MaterialCommunityIcons
                name={isListening ? 'microphone' : 'microphone-outline'}
                size={20}
                color={isListening ? '#FFFFFF' : colors.mutedText}
              />
            </Pressable>
          </Animated.View>
        )}
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderRadius: 26,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    backgroundColor: 'rgba(15,17,24,0.9)',
    overflow: 'hidden',
    position: 'relative',
  },
  glowBackground: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: colors.primary,
    borderRadius: 26,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    gap: spacing.sm,
  },
  input: {
    flex: 1,
    minHeight: 48,
    maxHeight: 120,
    color: colors.text,
    paddingHorizontal: spacing.sm,
    paddingVertical: 12,
    fontFamily: 'Poppins_400Regular',
    fontSize: 14,
    lineHeight: 20,
  },
  actionButton: {
    width: 40,
    height: 40,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.06)',
    marginBottom: 4,
  },
  sendButtonActive: {
    backgroundColor: colors.primary,
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 8,
    elevation: 6,
  },
  micButtonActive: {
    backgroundColor: colors.danger,
    shadowColor: colors.danger,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 8,
    elevation: 6,
  },
});
