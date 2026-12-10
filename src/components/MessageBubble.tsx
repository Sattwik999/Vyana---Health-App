import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useEffect, useState, type ReactNode } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withDelay,
  Easing,
  FadeInUp,
} from 'react-native-reanimated';

import { colors, spacing, radius } from '../constants/theme';

type MessageBubbleProps = {
  role: 'user' | 'assistant';
  text: string;
  timestamp: number;
  index: number;
  isStreaming?: boolean;
};

function formatMessageTime(timestamp: number) {
  return new Intl.DateTimeFormat('en', {
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(timestamp));
}

// ─── Rich Markdown Renderer ─────────────────────────────────────────────────

function renderAssistantContent(text: string) {
  const lines = text.split('\n');
  const elements: ReactNode[] = [];
  let i = 0;
  let blockKey = 0;

  while (i < lines.length) {
    const line = lines[i];

    // Headers (## or ###)
    if (/^#{1,3}\s+/.test(line)) {
      const headerText = line.replace(/^#{1,3}\s+/, '');
      const level = (line.match(/^(#{1,3})/)?.[0].length ?? 2) as 1 | 2 | 3;
      elements.push(
        <Text
          key={`h-${blockKey++}`}
          style={[
            styles.headerText,
            level === 1 && styles.h1,
            level === 2 && styles.h2,
            level === 3 && styles.h3,
          ]}
        >
          {renderInline(headerText)}
        </Text>,
      );
      i++;
      continue;
    }

    // Code block (```)
    if (line.trim().startsWith('```')) {
      const codeLines: string[] = [];
      const lang = line.trim().replace('```', '').trim();
      i++;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i++;
      }
      i++; // skip closing ```
      elements.push(
        <View key={`code-${blockKey++}`} style={styles.codeBlock}>
          {lang ? <Text style={styles.codeLang}>{lang}</Text> : null}
          <Text style={styles.codeText}>{codeLines.join('\n')}</Text>
        </View>,
      );
      continue;
    }

    // Numbered list (1. or 2. etc.)
    if (/^\d+\.\s+/.test(line)) {
      const listItems: { num: string; text: string }[] = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i])) {
        const match = lines[i].match(/^(\d+)\.\s+(.*)/);
        if (match) listItems.push({ num: match[1], text: match[2] });
        i++;
      }
      elements.push(
        <View key={`ol-${blockKey++}`} style={styles.listBlock}>
          {listItems.map((item, idx) => (
            <View key={idx} style={styles.listItem}>
              <View style={styles.numberedBadge}>
                <Text style={styles.numberedText}>{item.num}</Text>
              </View>
              <Text style={styles.messageText}>{renderInline(item.text)}</Text>
            </View>
          ))}
        </View>,
      );
      continue;
    }

    // Bullet list (- or * or •)
    if (/^\s*[-*•]\s+/.test(line)) {
      const listItems: string[] = [];
      while (i < lines.length && /^\s*[-*•]\s+/.test(lines[i])) {
        listItems.push(lines[i].trim().replace(/^[-*•]\s+/, ''));
        i++;
      }
      elements.push(
        <View key={`ul-${blockKey++}`} style={styles.listBlock}>
          {listItems.map((item, idx) => (
            <View key={idx} style={styles.listItem}>
              <View style={styles.bulletDot} />
              <Text style={styles.messageText}>{renderInline(item)}</Text>
            </View>
          ))}
        </View>,
      );
      continue;
    }

    // Horizontal rule (--- or ***)
    if (/^[-*_]{3,}\s*$/.test(line.trim())) {
      elements.push(<View key={`hr-${blockKey++}`} style={styles.divider} />);
      i++;
      continue;
    }

    // Empty line (spacing)
    if (!line.trim()) {
      elements.push(<View key={`sp-${blockKey++}`} style={styles.paragraphSpacer} />);
      i++;
      continue;
    }

    // Regular paragraph text
    elements.push(
      <Text key={`p-${blockKey++}`} style={styles.messageText}>
        {renderInline(line)}
      </Text>,
    );
    i++;
  }

  return elements;
}

function renderInline(text: string): ReactNode[] {
  const segments: ReactNode[] = [];
  // Match **bold**, *italic*, _italic_, `code`
  const regex = /(\*\*[^*]+\*\*|\*[^*]+\*|_[^_]+_|`[^`]+`)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      segments.push(text.slice(lastIndex, match.index));
    }

    const token = match[0];
    const key = `inline-${match.index}`;

    if (token.startsWith('**')) {
      segments.push(
        <Text key={key} style={styles.inlineBold}>
          {token.slice(2, -2)}
        </Text>,
      );
    } else if (token.startsWith('`')) {
      segments.push(
        <Text key={key} style={styles.inlineCode}>
          {token.slice(1, -1)}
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

// ─── Component ───────────────────────────────────────────────────────────────

export function MessageBubble({ role, text, timestamp, index, isStreaming }: MessageBubbleProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      // Use the built-in React Native clipboard (deprecated but doesn't need native module)
      const { Clipboard: RNClipboard } = require('react-native');
      RNClipboard?.setString?.(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard not available on this platform
    }
  };

  if (role === 'user') {
    return (
      <Animated.View
        entering={FadeInUp.duration(300).delay(50)}
        style={styles.userRow}
      >
        <View style={styles.userBubble}>
          <Text style={styles.userText}>{text}</Text>
          <Text style={styles.timestamp}>{formatMessageTime(timestamp)}</Text>
        </View>
      </Animated.View>
    );
  }

  return (
    <Animated.View
      entering={FadeInUp.duration(350).delay(80)}
      style={styles.assistantRow}
    >
      <View style={styles.assistantAvatar}>
        <MaterialCommunityIcons name="star-four-points" size={14} color={colors.primary} />
      </View>
      <View style={styles.assistantContent}>
        <View style={styles.assistantCard}>
          {renderAssistantContent(text)}
        </View>
        <View style={styles.assistantFooter}>
          <Text style={styles.timestamp}>{formatMessageTime(timestamp)}</Text>
          {!isStreaming && (
            <Pressable onPress={handleCopy} style={styles.copyButton} hitSlop={8}>
              <MaterialCommunityIcons
                name={copied ? 'check' : 'content-copy'}
                size={14}
                color={copied ? colors.success : colors.mutedText}
              />
              <Text style={[styles.copyText, copied && { color: colors.success }]}>
                {copied ? 'Copied' : 'Copy'}
              </Text>
            </Pressable>
          )}
        </View>
      </View>
    </Animated.View>
  );
}

// ─── Styles ──────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  // User message
  userRow: {
    alignItems: 'flex-end',
    marginVertical: 2,
  },
  userBubble: {
    maxWidth: '85%',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderRadius: 22,
    borderBottomRightRadius: 6,
    backgroundColor: 'rgba(37,99,235,0.35)',
    borderWidth: 1,
    borderColor: 'rgba(59,130,246,0.2)',
  },
  userText: {
    color: colors.text,
    fontFamily: 'Poppins_400Regular',
    fontSize: 14,
    lineHeight: 22,
  },

  // Assistant message
  assistantRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    marginVertical: 2,
  },
  assistantAvatar: {
    width: 30,
    height: 30,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(6,182,212,0.1)',
    borderWidth: 1,
    borderColor: 'rgba(6,182,212,0.25)',
    marginTop: 4,
  },
  assistantContent: {
    flex: 1,
    maxWidth: '88%',
    gap: 4,
  },
  assistantCard: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    borderRadius: 18,
    borderTopLeftRadius: 6,
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
    gap: 4,
  },
  assistantFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
  },
  copyButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 8,
    backgroundColor: 'rgba(255,255,255,0.04)',
  },
  copyText: {
    color: colors.mutedText,
    fontFamily: 'Poppins_400Regular',
    fontSize: 11,
  },

  // Text styles
  messageText: {
    color: colors.text,
    fontFamily: 'Poppins_400Regular',
    fontSize: 14,
    lineHeight: 22,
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
  inlineCode: {
    color: colors.primary,
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
    fontSize: 13,
    backgroundColor: 'rgba(6,182,212,0.08)',
    borderRadius: 4,
    paddingHorizontal: 4,
  },

  // Headers
  headerText: {
    color: colors.text,
    fontFamily: 'Poppins_700Bold',
    marginTop: 6,
    marginBottom: 2,
  },
  h1: { fontSize: 18, lineHeight: 26 },
  h2: { fontSize: 16, lineHeight: 24 },
  h3: { fontSize: 15, lineHeight: 22 },

  // Lists
  listBlock: {
    gap: 6,
    marginVertical: 4,
  },
  listItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  bulletDot: {
    width: 6,
    height: 6,
    borderRadius: 999,
    backgroundColor: colors.primary,
    marginTop: 8,
  },
  numberedBadge: {
    width: 20,
    height: 20,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(6,182,212,0.12)',
    marginTop: 2,
  },
  numberedText: {
    color: colors.primary,
    fontFamily: 'Poppins_700Bold',
    fontSize: 11,
  },

  // Code block
  codeBlock: {
    backgroundColor: 'rgba(0,0,0,0.4)',
    borderRadius: radius.sm,
    padding: spacing.md,
    marginVertical: 6,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
  },
  codeLang: {
    color: colors.mutedText,
    fontFamily: 'Poppins_600SemiBold',
    fontSize: 10,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 6,
  },
  codeText: {
    color: '#e2e8f0',
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
    fontSize: 13,
    lineHeight: 20,
  },

  // Divider
  divider: {
    height: 1,
    backgroundColor: 'rgba(255,255,255,0.08)',
    marginVertical: 8,
  },

  // Paragraph spacer
  paragraphSpacer: {
    height: 8,
  },

  // Timestamp
  timestamp: {
    color: colors.mutedText,
    fontFamily: 'Poppins_400Regular',
    fontSize: 10,
    marginTop: 2,
  },
});
