import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Keyboard,
  Platform,
  Animated,
  Text,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, SIZES } from '../constants/theme';
import { isRTL } from '../utils/textDirection';
import VoiceButton from './VoiceButton';

interface Props {
  onSend: (message: string) => void;
  disabled?: boolean;
  preferredLanguage?: 'darija' | 'french' | 'english';
}

export default function ChatInput({ onSend, disabled, preferredLanguage = 'darija' }: Props) {
  const [text, setText] = useState('');
  const inputRef = useRef<TextInput>(null);
  const [inputDirection, setInputDirection] = useState<'ltr' | 'rtl'>('ltr');
  const [isFocused, setIsFocused] = useState(false);

  // Animation values
  const sendButtonScale = useRef(new Animated.Value(1)).current;
  const sendButtonOpacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (text.trim()) {
      Animated.spring(sendButtonOpacity, {
        toValue: 1,
        friction: 8,
        tension: 100,
        useNativeDriver: true,
      }).start();
    } else {
      Animated.timing(sendButtonOpacity, {
        toValue: 0,
        duration: 150,
        useNativeDriver: true,
      }).start();
    }
  }, [text]);

  const handleSend = () => {
    const trimmed = text.trim();
    if (!trimmed || disabled) return;

    // Button press animation
    Animated.sequence([
      Animated.timing(sendButtonScale, {
        toValue: 0.85,
        duration: 100,
        useNativeDriver: true,
      }),
      Animated.timing(sendButtonScale, {
        toValue: 1,
        duration: 100,
        useNativeDriver: true,
      }),
    ]).start();

    onSend(trimmed);
    setText('');
    setInputDirection('ltr');
  };

  const handleTextChange = (value: string) => {
    setText(value);
    if (value.length > 0) {
      setInputDirection(isRTL(value) ? 'rtl' : 'ltr');
    } else {
      setInputDirection('ltr');
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.helper}>
        {preferredLanguage === 'french'
          ? 'Écris comme tu veux. SAFE suivra ta langue.'
          : preferredLanguage === 'english'
            ? 'Write however you want. SAFE will follow your language.'
            : 'Ktib kifma bghiti. SAFE ghadi ytb3 loughtek.'}
      </Text>
      <Animated.View
        style={[
          styles.inputContainer,
          isFocused && styles.inputContainerFocused,
        ]}
      >
        {!text.trim() && (
          <VoiceButton
            onTranscription={(transcribed) => {
              setText(transcribed);
              setInputDirection(isRTL(transcribed) ? 'rtl' : 'ltr');
            }}
            disabled={disabled}
          />
        )}
        <TextInput
          ref={inputRef}
          style={[
            styles.input,
            {
              textAlign: inputDirection === 'rtl' ? 'right' : 'left',
              writingDirection: inputDirection,
            } as any,
          ]}
          value={text}
          onChangeText={handleTextChange}
          placeholder={
            preferredLanguage === 'french'
              ? 'Écris-moi...'
              : preferredLanguage === 'english'
                ? 'Talk to me...'
                : 'Hdr m3aya...'
          }
          placeholderTextColor={COLORS.textMuted}
          multiline
          maxLength={2000}
          editable={!disabled}
          returnKeyType="default"
          blurOnSubmit={false}
          onFocus={() => setIsFocused(true)}
          onBlur={() => setIsFocused(false)}
        />
        <Animated.View style={{ opacity: sendButtonOpacity, transform: [{ scale: sendButtonScale }] }}>
          <TouchableOpacity
            style={styles.sendButton}
            onPress={handleSend}
            disabled={disabled || !text.trim()}
          >
            <Ionicons name="arrow-up" size={18} color={COLORS.background} />
          </TouchableOpacity>
        </Animated.View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: SIZES.padding,
    paddingTop: 8,
    paddingBottom: 12,
    backgroundColor: 'transparent',
  },
  helper: {
    color: COLORS.textMuted,
    fontSize: 11,
    marginBottom: 10,
    marginLeft: 4,
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    backgroundColor: COLORS.inputBg,
    borderRadius: 28,
    paddingLeft: 6,
    paddingRight: 8,
    paddingVertical: Platform.OS === 'ios' ? 8 : 6,
    minHeight: 56,
    maxHeight: 132,
    borderWidth: 1,
    borderColor: COLORS.border,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.18,
    shadowRadius: 22,
    elevation: 10,
  },
  inputContainerFocused: {
    borderColor: COLORS.accent,
    backgroundColor: COLORS.surfaceGlass,
  },
  input: {
    flex: 1,
    fontSize: SIZES.md,
    color: COLORS.text,
    paddingVertical: Platform.OS === 'ios' ? 9 : 10,
    paddingHorizontal: 12,
    lineHeight: 24,
  },
  sendButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: COLORS.accent,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 1,
    shadowColor: COLORS.accent,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.25,
    shadowRadius: 16,
  },
});
