import React, { useRef, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Animated,
  SafeAreaView,
  StatusBar,
} from 'react-native';
import { COLORS, SIZES } from '../constants/theme';
import {
  saveMoodEntry,
  getRecentMoodStreak,
  MoodLevel,
  SupportedAppLanguage,
} from '../services/storage';
import { scheduleMoodStreakMessage } from '../services/notifications';
import { useAppLanguage } from '../context/AppLanguageContext';

interface Props {
  onDismiss: () => void;
  onOpenChat: (preMessage?: string) => void;
}

const COPY: Record<SupportedAppLanguage, any> = {
  english: {
    greeting: 'How are you today?',
    options: [
      { mood: 'good' as MoodLevel, emoji: '😊', label: 'Good' },
      { mood: 'heavy' as MoodLevel, emoji: '😔', label: 'Heavy' },
      { mood: 'not_okay' as MoodLevel, emoji: '🆘', label: 'Not okay' },
    ],
    skip: 'Not now',
    responses: {
      good: "I'm glad. I'm here if you need me. 🤍",
      heavy: 'I hear you. Talk to me a little. 🤍',
      not_okay: '',
    },
  },
  french: {
    greeting: "Comment tu te sens aujourd'hui ?",
    options: [
      { mood: 'good' as MoodLevel, emoji: '😊', label: 'Bien' },
      { mood: 'heavy' as MoodLevel, emoji: '😔', label: 'Lourd' },
      { mood: 'not_okay' as MoodLevel, emoji: '🆘', label: 'Pas bien' },
    ],
    skip: 'Pas maintenant',
    responses: {
      good: 'Je suis contente. Je suis la si tu as besoin. 🤍',
      heavy: 'Je sais. Parle-moi un peu. 🤍',
      not_okay: '',
    },
  },
  darija: {
    greeting: 'Kifach nta/nti lyoum?',
    options: [
      { mood: 'good' as MoodLevel, emoji: '😊', label: 'Mzyan' },
      { mood: 'heavy' as MoodLevel, emoji: '😔', label: 'Thqila' },
      { mood: 'not_okay' as MoodLevel, emoji: '🆘', label: 'Machi Mzyan' },
    ],
    skip: 'Not now',
    responses: {
      good: 'Hssen. Ana hna ila htajt. 🤍\n\nحسن. أنا هنا إلا حتاجتي.',
      heavy: '3aref. Hdr m3aya shwiya. 🤍\n\nعارف. هضر معايا شوية.',
      not_okay: '',
    },
  },
};

export default function MoodCheckInScreen({ onDismiss, onOpenChat }: Props) {
  const { preferredLanguage } = useAppLanguage();
  const [selected, setSelected] = useState<MoodLevel | null>(null);
  const [showResponse, setShowResponse] = useState(false);
  const fadeAnim = useRef(new Animated.Value(1)).current;
  const responseAnim = useRef(new Animated.Value(0)).current;

  const copy = COPY[preferredLanguage] ?? COPY.darija;

  const handleSelect = async (mood: MoodLevel) => {
    setSelected(mood);

    const today = new Date().toISOString().split('T')[0];
    await saveMoodEntry({ date: today, mood, timestamp: Date.now() });

    // Check for streak
    const streak = await getRecentMoodStreak();
    if (streak && streak.count >= 3) {
      scheduleMoodStreakMessage();
    }

    if (mood === 'not_okay') {
      // Immediately open chat
      setTimeout(() => onOpenChat(), 500);
      return;
    }

    setShowResponse(true);
    Animated.timing(responseAnim, {
      toValue: 1,
      duration: 600,
      useNativeDriver: true,
    }).start();

    // Auto-dismiss after 3 seconds
    setTimeout(() => {
      Animated.timing(fadeAnim, {
        toValue: 0,
        duration: 400,
        useNativeDriver: true,
      }).start(() => onDismiss());
    }, 3000);
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.background} />
      <Animated.View style={[styles.content, { opacity: fadeAnim }]}>
        {!showResponse ? (
          <>
            <Text style={styles.greeting}>{copy.greeting}</Text>

            <View style={styles.options}>
              {copy.options.map((opt: { mood: MoodLevel; emoji: string; label: string }) => (
                <TouchableOpacity
                  key={opt.mood}
                  style={styles.moodButton}
                  onPress={() => handleSelect(opt.mood)}
                  activeOpacity={0.7}
                >
                  <Text style={styles.emoji}>{opt.emoji}</Text>
                  <Text style={styles.moodLabel}>{opt.label}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <TouchableOpacity style={styles.skipButton} onPress={onDismiss}>
              <Text style={styles.skipText}>{copy.skip}</Text>
            </TouchableOpacity>
          </>
        ) : (
          <Animated.View style={[styles.responseContainer, { opacity: responseAnim }]}>
            <Text style={styles.responseEmoji}>
              {selected === 'good' ? '😊' : '😔'}
            </Text>
            <Text style={styles.responseText}>
              {selected ? copy.responses[selected] : ''}
            </Text>
          </Animated.View>
        )}
      </Animated.View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  content: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 32,
  },
  greeting: {
    color: COLORS.text,
    fontSize: SIZES.xxxl,
    fontWeight: '700',
    textAlign: 'center',
    marginBottom: 8,
  },
  options: {
    flexDirection: 'row',
    gap: 20,
    marginBottom: 48,
  },
  moodButton: {
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    paddingVertical: 24,
    paddingHorizontal: 20,
    minWidth: 100,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  emoji: {
    fontSize: 48,
    marginBottom: 12,
  },
  moodLabel: {
    color: COLORS.text,
    fontSize: SIZES.md,
    fontWeight: '600',
    marginBottom: 2,
  },
  skipButton: {
    paddingVertical: 12,
    paddingHorizontal: 24,
  },
  skipText: {
    color: COLORS.textMuted,
    fontSize: SIZES.md,
  },
  responseContainer: {
    alignItems: 'center',
  },
  responseEmoji: {
    fontSize: 64,
    marginBottom: 24,
  },
  responseText: {
    color: COLORS.text,
    fontSize: SIZES.xl,
    textAlign: 'center',
    lineHeight: 28,
  },
});
