import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Switch,
  Alert,
  SafeAreaView,
  ScrollView,
  StatusBar,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, SIZES } from '../constants/theme';
import {
  getSettings,
  saveSettings,
  deleteAllData,
  getUserCode,
  saveUserCode,
  generateUserCode,
  AppSettings,
  SupportedAppLanguage,
} from '../services/storage';
import { getCostStatus, CostStatus } from '../services/api';
import MoodCalendar from '../components/MoodCalendar';
import TrustedCircleManager from '../components/TrustedCircleManager';
import { useAppLanguage } from '../context/AppLanguageContext';

interface Props {
  onBack: () => void;
  openTrustedCircleComposer?: boolean;
  onTrustedCircleComposerHandled?: () => void;
}

export default function SettingsScreen({
  onBack,
  openTrustedCircleComposer = false,
  onTrustedCircleComposerHandled,
}: Props) {
  const { preferredLanguage, setPreferredLanguage: setAppLanguage } = useAppLanguage();
  const [settings, setSettings] = useState<AppSettings>({
    notificationsEnabled: true,
    userCode: null,
    preferredLanguage: 'darija',
  });
  const [userCode, setUserCode] = useState<string | null>(null);
  const [costStatus, setCostStatus] = useState<CostStatus | null>(null);
  const [costError, setCostError] = useState(false);
  const scrollViewRef = useRef<ScrollView>(null);
  const trustedCircleYRef = useRef(0);
  const copy = preferredLanguage === 'french'
    ? {
        header: 'Parametres',
        notifications: 'Notifications',
        morningCheckins: 'Messages du matin',
        morningSubtitle: 'Recois un message doux a 9h apres une nuit difficile',
        language: 'Langue',
        languageSubtitle: 'Choisis la langue utilisee par SAFE en premier dans le chat. Tu peux toujours ecrire dans la langue que tu veux.',
        account: 'Compte anonyme',
        yourCode: 'Ton code',
        codeHint: 'Utilise ce code pour retrouver tes conversations. Pas de nom, pas d email.',
        createCode: 'Creer un code anonyme',
        moodHistory: 'Historique humeur',
        trustedCircle: 'Personnes de confiance',
        privacy: 'Confidentialite',
        privacyText: "L historique reste sur cet appareil. Quand tu demandes de l aide IA, la requete passe par le backend de SAFE et les fournisseurs d IA.",
        dangerZone: 'Zone sensible',
        deleteData: 'Supprimer toutes les donnees',
        aiUsage: 'Usage IA',
        statusUnavailable: 'Statut indisponible',
        normalChat: 'Chat normal',
        crisisLegal: 'Crise et juridique',
        loading: 'Chargement...',
        footerSubtext: 'Ne remplace pas une aide professionnelle.\nSi tu es en danger, appelle le 141 ou le 190.',
        deleteTitle: 'Supprimer toutes les donnees',
        deleteBody: 'Cela supprimera definitivement tes conversations, tes parametres et ton code anonyme.',
        cancel: 'Annuler',
        deleteEverything: 'Tout supprimer',
        done: 'Termine',
        deleted: 'Toutes les donnees ont ete supprimees.',
        codeTitle: 'Ton code anonyme',
        codeBody: (code: string) => `${code}\n\nGarde ce code pour retrouver tes conversations sur un autre appareil.`,
        gotIt: 'Compris',
      }
    : preferredLanguage === 'english'
      ? {
          header: 'Settings',
          notifications: 'Notifications',
          morningCheckins: 'Morning check-ins',
          morningSubtitle: 'Get a gentle message at 9am after a hard night',
          language: 'Language',
          languageSubtitle: 'Choose the language SAFE uses first in chat. You can still write in any language.',
          account: 'Anonymous Account',
          yourCode: 'Your Code',
          codeHint: 'Use this code to restore conversations. No name, no email just this code.',
          createCode: 'Create anonymous code',
          moodHistory: 'Mood History',
          trustedCircle: 'Trusted Circle',
          privacy: 'Privacy',
          privacyText: "Chat history is stored on this device. When you ask SAFE for AI help, the request is sent through SAFE's backend and AI providers.",
          dangerZone: 'Danger Zone',
          deleteData: 'Delete all data',
          aiUsage: 'AI Usage',
          statusUnavailable: 'Status unavailable',
          normalChat: 'Normal chat',
          crisisLegal: 'Crisis and Legal',
          loading: 'Loading...',
          footerSubtext: 'Not a replacement for professional help.\nIf you are in danger, call 141 or 190.',
          deleteTitle: 'Delete All Data',
          deleteBody: 'This will permanently delete all your conversations, settings, and anonymous code.',
          cancel: 'Cancel',
          deleteEverything: 'Delete Everything',
          done: 'Done',
          deleted: 'All data has been deleted.',
          codeTitle: 'Your Anonymous Code',
          codeBody: (code: string) => `${code}\n\nSave this code to access your conversations on another device.`,
          gotIt: 'Got it',
        }
      : {
          header: 'Settings',
          notifications: 'Notifications',
          morningCheckins: 'Morning check-ins',
          morningSubtitle: 'Get a gentle message at 9am after a hard night',
          language: 'Language',
          languageSubtitle: 'Choose the language SAFE uses first in chat. You can still write in any language.',
          account: 'Anonymous Account',
          yourCode: 'Your Code',
          codeHint: 'Use this code to restore conversations. No name, no email just this code.',
          createCode: 'Create anonymous code',
          moodHistory: 'Mood History',
          trustedCircle: 'Trusted Circle',
          privacy: 'Privacy',
          privacyText: "Chat history is stored on this device. When you ask SAFE for AI help, the request is sent through SAFE's backend and AI providers.",
          dangerZone: 'Danger Zone',
          deleteData: 'Delete all data',
          aiUsage: 'AI Usage',
          statusUnavailable: 'Status unavailable',
          normalChat: 'Normal chat',
          crisisLegal: 'Crisis and Legal',
          loading: 'Loading...',
          footerSubtext: 'Not a replacement for professional help.\nIf you are in danger, call 141 or 190.',
          deleteTitle: 'Delete All Data',
          deleteBody: 'This will permanently delete all your conversations, settings, and anonymous code.',
          cancel: 'Cancel',
          deleteEverything: 'Delete Everything',
          done: 'Done',
          deleted: 'All data has been deleted.',
          codeTitle: 'Your Anonymous Code',
          codeBody: (code: string) => `${code}\n\nSave this code to access your conversations on another device.`,
          gotIt: 'Got it',
        };

  useEffect(() => {
    loadSettings();
    loadCostStatus();
  }, []);

  useEffect(() => {
    setSettings((prev) => ({ ...prev, preferredLanguage }));
  }, [preferredLanguage]);

  useEffect(() => {
    if (!openTrustedCircleComposer) return;

    const timer = setTimeout(() => {
      scrollViewRef.current?.scrollTo({
        y: Math.max(trustedCircleYRef.current - 20, 0),
        animated: true,
      });
      onTrustedCircleComposerHandled?.();
    }, 150);

    return () => clearTimeout(timer);
  }, [openTrustedCircleComposer, onTrustedCircleComposerHandled]);

  const loadSettings = async () => {
    const s = await getSettings();
    setSettings(s);
    const code = await getUserCode();
    setUserCode(code);
  };

  const loadCostStatus = async () => {
    try {
      const status = await getCostStatus();
      setCostStatus(status);
      setCostError(false);
    } catch {
      setCostError(true);
    }
  };

  const toggleNotifications = async (value: boolean) => {
    setSettings((prev) => ({ ...prev, notificationsEnabled: value }));
    await saveSettings({ notificationsEnabled: value });
  };

  const setPreferredLanguage = async (value: SupportedAppLanguage) => {
    setSettings((prev) => ({ ...prev, preferredLanguage: value }));
    await setAppLanguage(value);
  };

  const handleCreateCode = async () => {
    const code = generateUserCode();
    await saveUserCode(code);
    setUserCode(code);
    Alert.alert(
      copy.codeTitle,
      copy.codeBody(code),
      [{ text: copy.gotIt }]
    );
  };

  const handleDeleteAll = () => {
    Alert.alert(
      copy.deleteTitle,
      copy.deleteBody,
      [
        { text: copy.cancel, style: 'cancel' },
        {
          text: copy.deleteEverything,
          style: 'destructive',
          onPress: async () => {
            await deleteAllData();
            setUserCode(null);
            setSettings({ notificationsEnabled: true, userCode: null, preferredLanguage: 'darija' });
            Alert.alert(copy.done, copy.deleted, [{ text: 'OK' }]);
          },
        },
      ]
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.background} />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={onBack} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color={COLORS.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{copy.header}</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView ref={scrollViewRef} contentContainerStyle={styles.content}>
        {/* Notifications */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{copy.notifications}</Text>
          <View style={styles.row}>
            <View style={styles.rowLeft}>
              <Ionicons name="notifications-outline" size={22} color={COLORS.textSecondary} />
              <View>
                <Text style={styles.rowTitle}>{copy.morningCheckins}</Text>
                <Text style={styles.rowSubtitle}>{copy.morningSubtitle}</Text>
              </View>
            </View>
            <Switch
              value={settings.notificationsEnabled}
              onValueChange={toggleNotifications}
              trackColor={{ false: COLORS.surfaceLight, true: COLORS.primaryDark }}
              thumbColor={settings.notificationsEnabled ? COLORS.primary : COLORS.textMuted}
            />
          </View>
        </View>

        {/* Language */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{copy.language}</Text>
          <Text style={styles.sectionSubtitle}>{copy.languageSubtitle}</Text>
          <View style={styles.languageRow}>
            <LanguageChip
              label="Darija"
              subtitle="الدارجة"
              active={settings.preferredLanguage === 'darija'}
              onPress={() => setPreferredLanguage('darija')}
            />
            <LanguageChip
              label="Français"
              subtitle="French"
              active={settings.preferredLanguage === 'french'}
              onPress={() => setPreferredLanguage('french')}
            />
            <LanguageChip
              label="English"
              subtitle="English"
              active={settings.preferredLanguage === 'english'}
              onPress={() => setPreferredLanguage('english')}
            />
          </View>
        </View>

        {/* Anonymous Account */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{copy.account}</Text>
          {userCode ? (
            <View style={styles.codeCard}>
              <Text style={styles.codeLabel}>{copy.yourCode}</Text>
              <Text style={styles.codeValue}>{userCode}</Text>
              <Text style={styles.codeHint}>
                {copy.codeHint}
              </Text>
            </View>
          ) : (
            <TouchableOpacity style={styles.createButton} onPress={handleCreateCode}>
              <Ionicons name="key-outline" size={20} color={COLORS.primary} />
              <Text style={styles.createButtonText}>{copy.createCode}</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Mood History */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{copy.moodHistory}</Text>
          <MoodCalendar />
        </View>

        {/* Trusted Circle */}
        <View
          style={styles.section}
          onLayout={(event) => {
            trustedCircleYRef.current = event.nativeEvent.layout.y;
          }}
        >
          <Text style={styles.sectionTitle}>{copy.trustedCircle}</Text>
          <TrustedCircleManager initialAdding={openTrustedCircleComposer} />
        </View>

        {/* Privacy */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{copy.privacy}</Text>
          <View style={styles.privacyCard}>
            <Ionicons name="shield-checkmark" size={24} color={COLORS.success} />
            <Text style={styles.privacyText}>
              {copy.privacyText}
            </Text>
          </View>
        </View>

        {/* Danger zone */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: COLORS.danger }]}>{copy.dangerZone}</Text>
          <TouchableOpacity style={styles.deleteButton} onPress={handleDeleteAll}>
            <Ionicons name="trash-outline" size={20} color={COLORS.danger} />
            <Text style={styles.deleteText}>{copy.deleteData}</Text>
          </TouchableOpacity>
        </View>

        {/* AI Cost Tracking */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { fontSize: 10 }]}>{copy.aiUsage}</Text>
          {costError ? (
            <Text style={styles.costMuted}>{copy.statusUnavailable}</Text>
          ) : costStatus ? (
            <View style={styles.costCard}>
              <View style={styles.costRow}>
                <View style={styles.costItem}>
                  <Ionicons name="chatbubble-outline" size={14} color={COLORS.success} />
                  <Text style={styles.costMuted}>{copy.normalChat}</Text>
                  <Text style={styles.costValue}>Free (Groq)</Text>
                </View>
                <View style={styles.costDivider} />
                <View style={styles.costItem}>
                  <Ionicons name="flash-outline" size={14} color={COLORS.accent} />
                  <Text style={styles.costMuted}>{copy.crisisLegal}</Text>
                  <Text style={styles.costValue}>{costStatus.spent} of {costStatus.budget}</Text>
                </View>
              </View>
            </View>
          ) : (
            <Text style={styles.costMuted}>{copy.loading}</Text>
          )}
        </View>

        {/* Footer */}
        <View style={styles.footer}>
          <Text style={styles.footerText}>SAFE — سايف</Text>
          <Text style={styles.footerSubtext}>{copy.footerSubtext}</Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function LanguageChip({
  label,
  subtitle,
  active,
  onPress,
}: {
  label: string;
  subtitle: string;
  active: boolean;
  onPress: () => void;
}) {
  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.9}
      style={[styles.languageChip, active && styles.languageChipActive]}
    >
      <Text style={[styles.languageChipLabel, active && styles.languageChipLabelActive]}>{label}</Text>
      <Text style={[styles.languageChipSubtitle, active && styles.languageChipSubtitleActive]}>{subtitle}</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SIZES.padding,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  backButton: {
    padding: 8,
  },
  headerTitle: {
    color: COLORS.text,
    fontSize: SIZES.xl,
    fontWeight: '700',
  },
  content: {
    padding: SIZES.padding,
    paddingBottom: 40,
  },
  section: {
    marginBottom: 32,
  },
  sectionTitle: {
    color: COLORS.textSecondary,
    fontSize: SIZES.sm,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginBottom: 12,
  },
  sectionSubtitle: {
    color: COLORS.textMuted,
    fontSize: SIZES.sm,
    lineHeight: 20,
    marginTop: -2,
    marginBottom: 14,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.surface,
    padding: 16,
    borderRadius: SIZES.radiusSm,
  },
  rowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
    marginRight: 12,
  },
  rowTitle: {
    color: COLORS.text,
    fontSize: SIZES.md,
    fontWeight: '500',
  },
  rowSubtitle: {
    color: COLORS.textMuted,
    fontSize: SIZES.sm,
    marginTop: 2,
  },
  languageRow: {
    flexDirection: 'row',
    gap: 10,
  },
  languageChip: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderRadius: SIZES.radiusSm,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 14,
    paddingVertical: 16,
    minHeight: 88,
    justifyContent: 'center',
  },
  languageChipActive: {
    backgroundColor: 'rgba(191, 153, 110, 0.14)',
    borderColor: COLORS.primary,
    shadowColor: COLORS.primary,
    shadowOpacity: 0.18,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 10 },
    elevation: 4,
  },
  languageChipLabel: {
    color: COLORS.text,
    fontSize: SIZES.md,
    fontWeight: '700',
    marginBottom: 4,
  },
  languageChipLabelActive: {
    color: COLORS.primary,
  },
  languageChipSubtitle: {
    color: COLORS.textMuted,
    fontSize: SIZES.sm,
  },
  languageChipSubtitleActive: {
    color: COLORS.textSecondary,
  },
  codeCard: {
    backgroundColor: COLORS.surface,
    padding: 20,
    borderRadius: SIZES.radiusSm,
    alignItems: 'center',
  },
  codeLabel: {
    color: COLORS.textMuted,
    fontSize: SIZES.sm,
    marginBottom: 8,
  },
  codeValue: {
    color: COLORS.accentSoft,
    fontSize: SIZES.xxxl,
    fontWeight: '700',
    letterSpacing: 4,
    marginBottom: 12,
  },
  codeHint: {
    color: COLORS.textMuted,
    fontSize: SIZES.sm,
    textAlign: 'center',
    lineHeight: 18,
  },
  createButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    backgroundColor: COLORS.surface,
    padding: 16,
    borderRadius: SIZES.radiusSm,
    borderWidth: 1,
    borderColor: COLORS.primaryDark,
    borderStyle: 'dashed',
  },
  createButtonText: {
    color: COLORS.primary,
    fontSize: SIZES.md,
    fontWeight: '500',
  },
  privacyCard: {
    flexDirection: 'row',
    gap: 12,
    backgroundColor: COLORS.surface,
    padding: 16,
    borderRadius: SIZES.radiusSm,
    alignItems: 'flex-start',
  },
  privacyText: {
    color: COLORS.textSecondary,
    fontSize: SIZES.md,
    lineHeight: 22,
    flex: 1,
  },
  deleteButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    backgroundColor: 'rgba(239, 68, 68, 0.1)',
    padding: 16,
    borderRadius: SIZES.radiusSm,
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.3)',
  },
  deleteText: {
    color: COLORS.danger,
    fontSize: SIZES.md,
    fontWeight: '600',
  },
  footer: {
    alignItems: 'center',
    paddingVertical: 20,
  },
  footerText: {
    color: COLORS.textMuted,
    fontSize: SIZES.lg,
    fontWeight: '600',
    marginBottom: 8,
  },
  footerSubtext: {
    color: COLORS.textMuted,
    fontSize: SIZES.sm,
    textAlign: 'center',
    lineHeight: 18,
  },
  costCard: {
    backgroundColor: COLORS.surface,
    borderRadius: SIZES.radiusSm,
    padding: 12,
  },
  costRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
  },
  costItem: {
    alignItems: 'center',
    gap: 4,
    flex: 1,
  },
  costDivider: {
    width: 1,
    height: 30,
    backgroundColor: COLORS.border,
  },
  costMuted: {
    color: COLORS.textMuted,
    fontSize: SIZES.xs,
  },
  costValue: {
    color: COLORS.textSecondary,
    fontSize: SIZES.sm,
    fontWeight: '500',
  },
});
