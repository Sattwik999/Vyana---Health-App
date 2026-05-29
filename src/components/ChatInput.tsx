import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { useState } from 'react';
import { Text } from 'react-native-paper';

import { colors, radius, spacing } from '../constants/theme';

type ChatInputProps = {
  value: string;
  onChangeText: (text: string) => void;
  onSend: () => void;
  disabled?: boolean;
};

export function ChatInput({ value, onChangeText, onSend, disabled = false }: ChatInputProps) {
  const canSend = Boolean(value.trim()) && !disabled;
  const [inputHeight, setInputHeight] = useState(54);

  return (
    // <View style={styles.container}>
    //   <View style={styles.inputWrapper}>
    //     <TextInput
    //       value={value}
    //       onChangeText={onChangeText}
    //       placeholder="Type Here .."
    //       placeholderTextColor={colors.mutedText}
    //       style={[styles.input, { height: inputHeight }]}
    //       multiline
    //       textAlignVertical="top"
    //       editable={!disabled}
    //       keyboardAppearance="dark"
    //       returnKeyType="send"
    //       onSubmitEditing={onSend}
    //       onContentSizeChange={(e) => {
    //         const h = Math.round(e.nativeEvent.contentSize.height);
    //         const clamped = Math.min(Math.max(h, 54), 110);
    //         setInputHeight(clamped);
    //       }}
    //     />
    //   </View>

    //   <Pressable
    //     onPress={onSend}
    //     disabled={!canSend}
    //     style={({ pressed }) => [
    //       styles.sendButton,
    //       !canSend && styles.sendButtonDisabled,
    //       pressed && canSend && styles.sendButtonPressed,
    //     ]}
    //   >
    //     <MaterialCommunityIcons name="send" size={20} color={canSend ? colors.background : colors.mutedText} />
    //   </Pressable>
    // </View>
    <View style={styles.container}>
  <View style={styles.inputWrapper}>
    <TextInput
      value={value}
      onChangeText={onChangeText}
      placeholder="Type Here .."
      placeholderTextColor={colors.mutedText}
      style={[styles.input, { height: inputHeight }]}
      multiline
      textAlignVertical="top"
      editable={!disabled}
      keyboardAppearance="dark"
      returnKeyType="send"
      // 1. Prevents the keyboard from hiding automatically when pressing the return key, keeping the chat flow smooth.
      blurOnSubmit={false}
      // 2. Screen reader support for visually impaired users.
      accessibilityLabel="Chat message input field"
      onSubmitEditing={onSend}
      onContentSizeChange={(e) => {
        const h = Math.round(e.nativeEvent.contentSize.height);
        const clamped = Math.min(Math.max(h, 54), 110);
        // 3. Performance tweak: Only trigger a state update if the height actually changes.
        if (inputHeight !== clamped) {
          setInputHeight(clamped);
        }
      }}
    />
  </View>

  <Pressable
    onPress={onSend}
    disabled={!canSend}
    // 4. Hit slop makes the button easier to tap without increasing its visual size.
    hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
    // 5. Accessibility properties for the button.
    accessibilityRole="button"
    accessibilityLabel="Send message"
    accessibilityState={{ disabled: !canSend }}
    style={({ pressed }) => [
      styles.sendButton,
      !canSend && styles.sendButtonDisabled,
      pressed && canSend && styles.sendButtonPressed,
    ]}
  >
    <MaterialCommunityIcons 
      name="send" 
      size={20} 
      color={canSend ? colors.background : colors.mutedText} 
    />
  </Pressable>
</View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.sm,
    padding: spacing.sm,
    minHeight: 40,
    position: 'relative',
    borderRadius: 28,
    backgroundColor: 'rgba(15, 17, 24, 0)',
    borderWidth: 1,
    borderColor: 'rgba(0, 0, 0, 0)',
    shadowColor: '#00000000',
    shadowOpacity: 1,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 10,
  },
  input: {
    flex: 1,
    minHeight: 54,
    maxHeight: 110,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: 'rgba(14, 14, 14, 0)',
    backgroundColor: 'rgba(22, 24, 33, 0.92)',
    color: colors.text,
    paddingHorizontal: spacing.md,
    paddingVertical: 12,
    fontFamily: 'Poppins_400Regular',
    fontSize: 14,
  },
  inputWrapper: {
    flex: 1,
    paddingRight: 60,
  },
  sendButton: {
    width: 54,
    height: 54,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
    position: 'absolute',
    right: spacing.md,
    bottom: spacing.sm,
  },
  sendButtonPressed: {
    opacity: 1,
  },
  sendButtonDisabled: {
    backgroundColor: '#09090940',
  },
});
