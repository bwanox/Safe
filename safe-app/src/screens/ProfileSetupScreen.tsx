import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  SafeAreaView,
  StatusBar,
} from 'react-native';
import { COLORS, SIZES } from '../constants/theme';
import { SupportedAppLanguage } from '../services/storage';

interface Props {
  onComplete: (nickname: string, gender: string, age: string, context: string) => void;
  preferredLanguage?: SupportedAppLanguage;
}

const GENDERS = [
  { key: 'female', label: 'Female', labelAr: 'Entha' },
  { key: 'male', label: 'Male', labelAr: 'Howa' },
  { key: 'other', label: 'Prefer not to say', labelAr: 'Makhebbi' },
];

const COPY = {
  english: {
    title: 'Tell me about you',
    subtitle: 'Adults-only beta. SAFE offers support and legal information.',
    nicknameLabel: 'Nickname *',
    nicknamePlaceholder: 'Lina, Karim, etc.',
    genderLabel: 'Gender',
    ageLabel: 'Age',
    ageError: 'SAFE public beta is only for adults 18+.',
    contextLabel: 'What should SAFE know?',
    contextHint: 'Example: "I\'m dealing with harassment from my ex" or "I need help with a legal case"',
    contextPlaceholder: 'Optional context...',
    continueLabel: 'Save and start',
    skipLabel: 'Skip for now',
  },
  darija: {
    title: '3arafni 3lik',
    subtitle: 'Adults-only beta. SAFE kay3awn b support w legal info.',
    nicknameLabel: 'Smitek / Nickname *',
    nicknamePlaceholder: 'Lina, Karim, etc.',
    genderLabel: 'Jnsek / Gender',
    ageLabel: '3mrk / Age',
    ageError: 'SAFE public beta is only for adults 18+.',
    contextLabel: 'Chno khass SAFE y3rf? / What should SAFE know?',
    contextHint: 'Example: "I\'m dealing with harassment from my ex" or "I need help with a legal case"',
    contextPlaceholder: 'Optional context...',
    continueLabel: 'Hfed w Bda',
    skipLabel: 'Skip for now',
  },
} as const;

export default function ProfileSetupScreen({ onComplete, preferredLanguage = 'darija' }: Props) {
  const [nickname, setNickname] = useState('');
  const [gender, setGender] = useState<'female' | 'male' | 'other' | ''>('');
  const [age, setAge] = useState('');
  const [context, setContext] = useState('');
  const isEnglish = preferredLanguage === 'english';
  const copy = isEnglish ? COPY.english : COPY.darija;

  const canProceed = nickname.trim().length > 0;
  const parsedAge = parseInt(age, 10);
  const ageInvalid = age.length > 0 && !Number.isNaN(parsedAge) && parsedAge < 18;

  const handleNext = () => {
    if (!canProceed || ageInvalid) return;
    onComplete(nickname.trim(), gender, age, context.trim());
  };

  const handleSkip = () => {
    onComplete('', '', '', '');
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.background} />
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.keyboardView}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          <Text style={styles.title}>{copy.title}</Text>
          <Text style={styles.subtitle}>{copy.subtitle}</Text>

          {/* Nickname */}
          <View style={styles.field}>
            <Text style={styles.label}>{copy.nicknameLabel}</Text>
            <TextInput
              style={styles.input}
              value={nickname}
              onChangeText={setNickname}
              placeholder={copy.nicknamePlaceholder}
              placeholderTextColor={COLORS.textMuted}
              autoCapitalize="words"
            />
          </View>

          {/* Gender */}
          <View style={styles.field}>
            <Text style={styles.label}>{copy.genderLabel}</Text>
            <View style={styles.genderRow}>
              {GENDERS.map((g) => (
                <TouchableOpacity
                  key={g.key}
                  style={[
                    styles.genderChip,
                    gender === g.key && styles.genderChipActive,
                  ]}
                  onPress={() => setGender(g.key as any)}
                >
                  <Text
                    style={[
                      styles.genderChipText,
                      gender === g.key && styles.genderChipTextActive,
                    ]}
                  >
                    {isEnglish ? g.label : g.labelAr}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          {/* Age */}
          <View style={styles.field}>
            <Text style={styles.label}>{copy.ageLabel}</Text>
            <TextInput
              style={[styles.input, styles.ageInput]}
              value={age}
              onChangeText={(t) => setAge(t.replace(/[^0-9]/g, '').slice(0, 2))}
              placeholder="25"
              placeholderTextColor={COLORS.textMuted}
              keyboardType="number-pad"
              maxLength={2}
            />
            {ageInvalid && (
              <Text style={styles.errorText}>{copy.ageError}</Text>
            )}
          </View>

          {/* Context */}
          <View style={styles.field}>
            <Text style={styles.label}>{copy.contextLabel}</Text>
            <Text style={styles.hint}>{copy.contextHint}</Text>
            <TextInput
              style={[styles.input, styles.contextInput]}
              value={context}
              onChangeText={setContext}
              placeholder={copy.contextPlaceholder}
              placeholderTextColor={COLORS.textMuted}
              multiline
              numberOfLines={3}
              textAlignVertical="top"
            />
          </View>

          <View style={styles.spacer} />
        </ScrollView>

        {/* Bottom button */}
        <View style={styles.bottom}>
          <TouchableOpacity
            style={[styles.nextButton, (!canProceed || ageInvalid) && styles.nextButtonDisabled]}
            onPress={handleNext}
            disabled={!canProceed || ageInvalid}
          >
            <Text style={styles.nextButtonText}>{copy.continueLabel}</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={handleSkip} style={styles.skipLink}>
            <Text style={styles.skipText}>{copy.skipLabel}</Text>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  keyboardView: {
    flex: 1,
  },
  scrollContent: {
    padding: 24,
    paddingTop: 40,
  },
  title: {
    color: COLORS.text,
    fontSize: 28,
    fontWeight: '700',
    textAlign: 'center',
    marginBottom: 6,
  },
  subtitle: {
    color: COLORS.textSecondary,
    fontSize: SIZES.md,
    textAlign: 'center',
    marginBottom: 32,
  },
  field: {
    marginBottom: 20,
  },
  label: {
    color: COLORS.text,
    fontSize: SIZES.sm,
    fontWeight: '600',
    marginBottom: 8,
  },
  hint: {
    color: COLORS.textMuted,
    fontSize: SIZES.xs,
    marginBottom: 8,
    marginTop: -4,
  },
  errorText: {
    color: COLORS.dangerSoft,
    fontSize: SIZES.xs,
    marginTop: 8,
  },
  input: {
    backgroundColor: COLORS.surface,
    borderRadius: SIZES.radiusSm,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: COLORS.text,
    fontSize: SIZES.md,
  },
  ageInput: {
    width: 80,
  },
  contextInput: {
    minHeight: 80,
    paddingTop: 12,
  },
  genderRow: {
    flexDirection: 'row',
    gap: 10,
  },
  genderChip: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 20,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  genderChipActive: {
    backgroundColor: COLORS.accentDim,
    borderColor: COLORS.accent,
  },
  genderChipText: {
    color: COLORS.textMuted,
    fontSize: SIZES.sm,
  },
  genderChipTextActive: {
    color: COLORS.accent,
    fontWeight: '600',
  },
  spacer: {
    height: 40,
  },
  bottom: {
    padding: 24,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  nextButton: {
    backgroundColor: COLORS.accent,
    paddingVertical: 16,
    borderRadius: SIZES.radius,
    alignItems: 'center',
  },
  nextButtonDisabled: {
    opacity: 0.4,
  },
  nextButtonText: {
    color: COLORS.background,
    fontSize: SIZES.lg,
    fontWeight: '700',
  },
  skipLink: {
    marginTop: 12,
    alignItems: 'center',
  },
  skipText: {
    color: COLORS.textMuted,
    fontSize: SIZES.sm,
  },
});
