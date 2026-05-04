import React, { useMemo, useState } from 'react';
import {
  SafeAreaView,
  ScrollView,
  StatusBar,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { COLORS, SIZES } from '../constants/theme';
import { BetaAccessRecord, SupportedAppLanguage } from '../services/storage';
import Atmosphere from '../components/Atmosphere';

interface Props {
  onAccept: (record: BetaAccessRecord) => void;
}

export default function BetaAccessScreen({ onAccept }: Props) {
  const [preferredLanguage, setPreferredLanguage] = useState<SupportedAppLanguage>('darija');
  const [isAdult, setIsAdult] = useState(false);
  const [cloudProcessingConsent, setCloudProcessingConsent] = useState(false);
  const [localStorageConsent, setLocalStorageConsent] = useState(false);
  const [telemetryConsent, setTelemetryConsent] = useState(false);
  const [legalInfoConsent, setLegalInfoConsent] = useState(false);

  const canContinue = useMemo(
    () =>
      isAdult &&
      cloudProcessingConsent &&
      localStorageConsent &&
      legalInfoConsent,
    [cloudProcessingConsent, isAdult, legalInfoConsent, localStorageConsent]
  );

  const handleContinue = () => {
    if (!canContinue) return;

    onAccept({
      isAdult: true,
      region: 'morocco',
      preferredLanguage,
      cloudProcessingConsent,
      localStorageConsent,
      telemetryConsent,
      legalInfoConsent,
      acceptedAt: Date.now(),
    });
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.background} />
      <Atmosphere intensity="soft" />
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.eyebrow}>SAFE Public Beta</Text>
        <Text style={styles.title}>Adults only. Morocco only.</Text>
        <Text style={styles.body}>
          SAFE is a supportive self-help and legal information tool. It is not a therapist, lawyer,
          hotline, or emergency responder.
        </Text>

        <View style={styles.languageWrap}>
          <Text style={styles.languageLabel}>Choose how SAFE should start with you</Text>
          <View style={styles.languageRow}>
            <LanguageChip label="Darija" active={preferredLanguage === 'darija'} onPress={() => setPreferredLanguage('darija')} />
            <LanguageChip label="Français" active={preferredLanguage === 'french'} onPress={() => setPreferredLanguage('french')} />
            <LanguageChip label="English" active={preferredLanguage === 'english'} onPress={() => setPreferredLanguage('english')} />
          </View>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Before you continue</Text>
          <Text style={styles.cardText}>You must confirm all required points for this beta.</Text>

          <ConsentRow
            title="I am 18 or older"
            detail="This beta does not support under-18 users."
            value={isAdult}
            onValueChange={setIsAdult}
          />
          <ConsentRow
            title="I agree to cloud AI processing"
            detail="Messages sent for AI help may be processed by SAFE's backend and AI providers."
            value={cloudProcessingConsent}
            onValueChange={setCloudProcessingConsent}
          />
          <ConsentRow
            title="I agree to local storage on this device"
            detail="Chat history and case material are stored locally unless you delete them."
            value={localStorageConsent}
            onValueChange={setLocalStorageConsent}
          />
          <ConsentRow
            title="I understand legal answers are general information"
            detail="SAFE gives Morocco-focused legal information, not legal advice or case guarantees."
            value={legalInfoConsent}
            onValueChange={setLegalInfoConsent}
          />
          <ConsentRow
            title="Allow redacted safety telemetry"
            detail="Optional operational analytics help improve crisis reliability. No full chat transcripts are stored."
            value={telemetryConsent}
            onValueChange={setTelemetryConsent}
          />
        </View>

        <View style={styles.notice}>
          <Text style={styles.noticeTitle}>In a crisis</Text>
          <Text style={styles.noticeBody}>
            SAFE can guide you toward grounding and support options, but it cannot contact services
            for you. If you are in immediate danger, call local emergency services.
          </Text>
        </View>
      </ScrollView>

      <View style={styles.footer}>
        <TouchableOpacity
          style={[styles.button, !canContinue && styles.buttonDisabled]}
          disabled={!canContinue}
          onPress={handleContinue}
        >
          <Text style={styles.buttonText}>Continue to SAFE</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

function LanguageChip({
  label,
  active,
  onPress,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
}) {
  return (
    <TouchableOpacity onPress={onPress} style={[styles.languageChip, active && styles.languageChipActive]}>
      <Text style={[styles.languageChipText, active && styles.languageChipTextActive]}>{label}</Text>
    </TouchableOpacity>
  );
}

function ConsentRow({
  title,
  detail,
  value,
  onValueChange,
}: {
  title: string;
  detail: string;
  value: boolean;
  onValueChange: (value: boolean) => void;
}) {
  return (
    <View style={styles.row}>
      <View style={styles.rowText}>
        <Text style={styles.rowTitle}>{title}</Text>
        <Text style={styles.rowDetail}>{detail}</Text>
      </View>
      <Switch
        value={value}
        onValueChange={onValueChange}
        thumbColor={value ? COLORS.accent : COLORS.textMuted}
        trackColor={{ false: COLORS.border, true: COLORS.accentDim }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  content: {
    padding: 24,
    paddingBottom: 120,
  },
  eyebrow: {
    color: COLORS.accent,
    fontSize: SIZES.sm,
    fontWeight: '700',
    marginBottom: 10,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  title: {
    color: COLORS.text,
    fontSize: 30,
    fontWeight: '700',
    marginBottom: 12,
  },
  body: {
    color: COLORS.textSecondary,
    fontSize: SIZES.md,
    lineHeight: 24,
    marginBottom: 24,
  },
  languageWrap: {
    marginBottom: 20,
  },
  languageLabel: {
    color: COLORS.textSecondary,
    fontSize: SIZES.sm,
    marginBottom: 12,
  },
  languageRow: {
    flexDirection: 'row',
    gap: 10,
    flexWrap: 'wrap',
  },
  languageChip: {
    paddingHorizontal: 16,
    paddingVertical: 11,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surfaceGlass,
  },
  languageChipActive: {
    borderColor: COLORS.accent,
    backgroundColor: COLORS.accentDim,
  },
  languageChipText: {
    color: COLORS.textSecondary,
    fontSize: SIZES.sm,
    fontWeight: '600',
  },
  languageChipTextActive: {
    color: COLORS.accentSoft,
  },
  card: {
    backgroundColor: COLORS.surfaceGlass,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: 28,
    padding: 20,
    gap: 16,
  },
  cardTitle: {
    color: COLORS.text,
    fontSize: SIZES.xl,
    fontWeight: '700',
  },
  cardText: {
    color: COLORS.textMuted,
    fontSize: SIZES.sm,
  },
  row: {
    flexDirection: 'row',
    gap: 16,
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  rowText: {
    flex: 1,
    gap: 6,
  },
  rowTitle: {
    color: COLORS.text,
    fontSize: SIZES.md,
    fontWeight: '600',
  },
  rowDetail: {
    color: COLORS.textSecondary,
    fontSize: SIZES.sm,
    lineHeight: 20,
  },
  notice: {
    marginTop: 20,
    borderRadius: SIZES.radiusSm,
    padding: 16,
    backgroundColor: COLORS.accentDim,
    borderWidth: 1,
    borderColor: COLORS.warning,
  },
  noticeTitle: {
    color: COLORS.text,
    fontSize: SIZES.md,
    fontWeight: '700',
    marginBottom: 8,
  },
  noticeBody: {
    color: COLORS.textSecondary,
    fontSize: SIZES.sm,
    lineHeight: 20,
  },
  footer: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    padding: 24,
    backgroundColor: 'rgba(7, 17, 31, 0.86)',
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  button: {
    backgroundColor: COLORS.accent,
    borderRadius: 22,
    paddingVertical: 16,
    alignItems: 'center',
  },
  buttonDisabled: {
    opacity: 0.4,
  },
  buttonText: {
    color: COLORS.background,
    fontSize: SIZES.lg,
    fontWeight: '700',
  },
});
