import React, { useEffect, useRef } from 'react';
import { View, Text, StyleSheet, Animated } from 'react-native';
import { COLORS, SHADOWS, SIZES } from '../constants/theme';
import { Message } from '../services/api';
import { getTextAlign, getWritingDirection } from '../utils/textDirection';

interface Props {
  message: Message;
  isStreaming?: boolean;
  showTimestamp?: boolean;
}

function renderInlineMarkdown(
  text: string,
  baseStyle: any,
  keyPrefix: string,
  cursor?: React.ReactNode
) {
  const parts = text.split(/(\*\*.*?\*\*)/g);

  return (
    <Text style={baseStyle}>
      {parts.map((part, index) => {
        const isBold = part.startsWith('**') && part.endsWith('**') && part.length >= 4;
        if (isBold) {
          return (
            <Text key={`${keyPrefix}-bold-${index}`} style={styles.boldText}>
              {part.slice(2, -2)}
            </Text>
          );
        }
        return <React.Fragment key={`${keyPrefix}-text-${index}`}>{part}</React.Fragment>;
      })}
      {cursor}
    </Text>
  );
}

export default function MessageBubble({ message, isStreaming, showTimestamp = false }: Props) {
  const isUser = message.role === 'user';
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(isUser ? 20 : -20)).current;
  const scaleAnim = useRef(new Animated.Value(0.95)).current;
  const glowAnim = useRef(new Animated.Value(isUser ? 0.88 : 0.95)).current;
  const cursorBlink = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 300,
        useNativeDriver: true,
      }),
      Animated.spring(slideAnim, {
        toValue: 0,
        friction: 8,
        tension: 100,
        useNativeDriver: true,
      }),
      Animated.spring(scaleAnim, {
        toValue: 1,
        friction: 8,
        tension: 100,
        useNativeDriver: true,
      }),
      Animated.timing(glowAnim, {
        toValue: 1,
        duration: 500,
        useNativeDriver: true,
      }),
    ]).start();
  }, []);

  // Blinking cursor animation
  useEffect(() => {
    if (!isStreaming) return;
    const blink = Animated.loop(
      Animated.sequence([
        Animated.timing(cursorBlink, {
          toValue: 0,
          duration: 400,
          useNativeDriver: true,
        }),
        Animated.timing(cursorBlink, {
          toValue: 1,
          duration: 400,
          useNativeDriver: true,
        }),
      ])
    );
    blink.start();
    return () => blink.stop();
  }, [isStreaming]);

  const textAlign = getTextAlign(message.content);
  const writingDirection = getWritingDirection(message.content);
  const baseTextStyle = [
    styles.text,
    isUser ? styles.userText : styles.aiText,
    { textAlign, writingDirection } as any,
  ];
  const lines = message.content.split('\n');

  const renderStructuredContent = () => {
    return lines.map((line, index) => {
      const isLastLine = index === lines.length - 1;
      const cursor = isStreaming && isLastLine ? (
        <Animated.Text style={[styles.cursor, { opacity: cursorBlink }]}>
          ▊
        </Animated.Text>
      ) : null;
      const trimmed = line.trim();

      if (!trimmed) {
        return <View key={`spacer-${index}`} style={styles.lineSpacer} />;
      }

      if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
        return (
          <View key={`bullet-${index}`} style={styles.bulletRow}>
            <Text style={styles.bulletMarker}>•</Text>
            <View style={styles.bulletContent}>
              {renderInlineMarkdown(trimmed.slice(2), baseTextStyle, `bullet-${index}`, cursor)}
            </View>
          </View>
        );
      }

      const numberedMatch = trimmed.match(/^(\d+)\.\s+(.*)$/);
      if (numberedMatch) {
        return (
          <View key={`number-${index}`} style={styles.bulletRow}>
            <Text style={styles.numberMarker}>{numberedMatch[1]}.</Text>
            <View style={styles.bulletContent}>
              {renderInlineMarkdown(numberedMatch[2], baseTextStyle, `number-${index}`, cursor)}
            </View>
          </View>
        );
      }

      return (
        <View key={`line-${index}`} style={styles.paragraphRow}>
          {renderInlineMarkdown(trimmed, baseTextStyle, `line-${index}`, cursor)}
        </View>
      );
    });
  };

  return (
    <>
      {showTimestamp && (
        <Text style={styles.timestampCenter}>
          {new Date(message.timestamp).toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
          })}
        </Text>
      )}
      <Animated.View
        style={[
          styles.container,
          isUser ? styles.userContainer : styles.aiContainer,
          {
            opacity: fadeAnim,
            transform: [
              { translateX: slideAnim },
              { scale: scaleAnim },
            ],
          },
        ]}
      >
        {!isUser && (
          <Animated.View style={[styles.avatarHalo, { opacity: glowAnim }]}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>S</Text>
            </View>
          </Animated.View>
        )}
        <Animated.View
          style={[
            styles.bubble,
            isUser ? styles.userBubble : styles.aiBubble,
            isUser ? SHADOWS.glow : null,
          ]}
        >
          {!isUser && <Text style={styles.bubbleLabel}>SAFE</Text>}
          <View style={styles.contentContainer}>{renderStructuredContent()}</View>
        </Animated.View>
      </Animated.View>
    </>
  );
}

const styles = StyleSheet.create({
  timestampCenter: {
    textAlign: 'center',
    color: COLORS.textMuted,
    fontSize: SIZES.xs,
    marginVertical: 14,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
  container: {
    marginVertical: 5,
    marginHorizontal: SIZES.padding,
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 10,
  },
  userContainer: {
    alignSelf: 'flex-end',
    maxWidth: '80%',
  },
  aiContainer: {
    alignSelf: 'flex-start',
    maxWidth: '85%',
  },
  avatarHalo: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(241, 183, 143, 0.14)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 4,
  },
  avatar: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: COLORS.accent,
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarText: {
    color: COLORS.background,
    fontSize: 14,
    fontWeight: '700',
  },
  bubble: {
    paddingHorizontal: 16,
    paddingVertical: 13,
    flex: 1,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  userBubble: {
    backgroundColor: COLORS.userBubble,
    borderRadius: 24,
    borderBottomRightRadius: 8,
  },
  aiBubble: {
    backgroundColor: COLORS.aiBubble,
    borderRadius: 24,
    borderBottomLeftRadius: 8,
  },
  bubbleLabel: {
    color: COLORS.accentSoft,
    fontSize: 10,
    fontWeight: '700',
    marginBottom: 7,
    letterSpacing: 1.2,
  },
  text: {
    fontSize: SIZES.md,
    lineHeight: 27,
  },
  contentContainer: {
    gap: 2,
  },
  paragraphRow: {
    marginVertical: 1,
  },
  lineSpacer: {
    height: 8,
  },
  bulletRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginVertical: 1,
  },
  bulletMarker: {
    color: COLORS.textMuted,
    fontSize: SIZES.md,
    lineHeight: 27,
    marginRight: 8,
    width: 12,
    textAlign: 'center',
  },
  numberMarker: {
    color: COLORS.textMuted,
    fontSize: SIZES.sm,
    lineHeight: 27,
    marginRight: 8,
    minWidth: 22,
    textAlign: 'right',
  },
  bulletContent: {
    flex: 1,
  },
  userText: {
    color: COLORS.text,
  },
  aiText: {
    color: COLORS.text,
  },
  boldText: {
    fontWeight: '700',
    color: COLORS.text,
  },
  cursor: {
    color: COLORS.accent,
    fontSize: SIZES.md,
  },
});
