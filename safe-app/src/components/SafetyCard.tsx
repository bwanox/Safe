import React, { useEffect, useRef, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Animated, Linking, Alert } from 'react-native';
import { COLORS, SIZES, SHADOWS } from '../constants/theme';
import { Ionicons } from '@expo/vector-icons';
import { haptic } from '../utils/haptics';
import { getTrustedContacts, getUserCode, SupportedAppLanguage, TrustedContact } from '../services/storage';

interface Props {
  onDismiss: () => void;
  onOpenSettings?: () => void;
  onOpenTrustedCircle?: () => void;
  preferredLanguage?: SupportedAppLanguage;
}

const COPY = {
  english: {
    title: 'Are you safe right now?',
    subtitle: 'Take one step at a time.',
    okay: "Yes, I'm okay",
    notOkay: 'Not sure',
    addTrustedTitle: 'Add a trusted person',
    addTrustedBody: 'Add someone you trust so SAFE can help you reach them quickly.',
    cancel: 'Cancel',
    continue: 'Continue',
    callTrusted: (name: string) => `Call ${name}`,
    addTrusted: 'Add trusted person',
    call141: 'Call 141 (medical emergency)',
    call190: 'Emergency 190',
    microTitle: 'Try one small thing right now:',
    microActions: ['Drink some water', 'Turn on a light', 'Move a little', 'Play some music', 'Breathe with me'],
    moreHelp: 'I need something else ->',
    fullHelpTitle: 'What can I help you do?',
    textTrusted: (name: string) => `Text ${name}`,
    addTrustedForHelp: 'Add a trusted person',
    call190Full: 'Emergency 190 (Police)',
    back: '<- Back',
    alertMessage: (name: string, code: string) =>
      `Hi ${name}, ${code} needs someone with them right now. Please call or check on them if you can.`,
    sendTitle: (name: string) => `Send this message to ${name}?`,
    sendConfirm: 'Send',
  },
  french: {
    title: 'Est-ce que tu es en securite maintenant ?',
    subtitle: 'Une etape a la fois.',
    okay: 'Oui, ca va',
    notOkay: 'Je ne sais pas',
    addTrustedTitle: 'Ajoute une personne de confiance',
    addTrustedBody: "Ajoute quelqu'un de confiance pour que SAFE puisse t'aider a la joindre vite.",
    cancel: 'Annuler',
    continue: 'Continuer',
    callTrusted: (name: string) => `Appeler ${name}`,
    addTrusted: 'Ajouter une personne de confiance',
    call141: 'Appeler le 141 (urgence medicale)',
    call190: 'Urgence 190',
    microTitle: 'Essaie une petite chose maintenant :',
    microActions: ["Bois un peu d'eau", 'Allume une lumiere', 'Bouge un peu', 'Mets de la musique', 'Respire avec moi'],
    moreHelp: "J'ai besoin d'autre chose ->",
    fullHelpTitle: "Qu'est-ce que je peux t'aider a faire ?",
    textTrusted: (name: string) => `Envoyer un message a ${name}`,
    addTrustedForHelp: 'Ajouter une personne de confiance',
    call190Full: 'Urgence 190 (Police)',
    back: '<- Retour',
    alertMessage: (name: string, code: string) =>
      `Salut ${name}, ${code} a besoin que quelqu'un soit avec lui ou elle maintenant. Merci d'appeler ou de verifier si tu peux.`,
    sendTitle: (name: string) => `Envoyer ce message a ${name} ?`,
    sendConfirm: 'Envoyer',
  },
  darija: {
    title: 'واش نتا/نتي بخير دابا؟',
    subtitle: 'Are you safe right now?',
    okay: 'Ah, ana bkhir — Yes, I\'m okay',
    notOkay: 'Ma3raft / Not sure',
    addTrustedTitle: 'Zed sa7bek',
    addTrustedBody: 'Zed wa7ed t9a fih bash SAFE y9der y3awnek',
    cancel: 'La',
    continue: 'Yallah',
    callTrusted: (name: string) => `3yet l ${name}`,
    addTrusted: 'Zed sa7bek',
    call141: '3yet l 141 (medical emergency)',
    call190: 'Tawari2 190',
    microTitle: 'Chi 7wayej s7ran yemken dirhom daba:',
    microActions: ['Sreb chi may', '7ell chi nur', '7rk chi wahd', 'Sme3 chi musiqa', 'Nfees m3aya'],
    moreHelp: 'Bghit chi 7wayej akhor ->',
    fullHelpTitle: 'Wash 9der ndir lik?',
    textTrusted: (name: string) => `Sifet msg l ${name}`,
    addTrustedForHelp: 'Zed sa7bek lih',
    call190Full: 'Tawari2 190 (Darak)',
    back: '<- Rje3 l lwel',
    alertMessage: (name: string, code: string) =>
      `Salam ${name}, sa7bek/sa7btek ${code} mhtaj/mhtaja lwahed hna daba. 3yet 3lih/3liha ila imken lik.`,
    sendTitle: (name: string) => `Ghadi nsifet had lmessage l ${name}.`,
    sendConfirm: 'Sifet',
  },
} as const;

export default function SafetyCard({
  onDismiss,
  onOpenSettings,
  onOpenTrustedCircle,
  preferredLanguage = 'darija',
}: Props) {
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(40)).current;
  const borderPulse = useRef(new Animated.Value(0.4)).current;
  const [trustedContact, setTrustedContact] = useState<TrustedContact | null>(null);
  const [userCode, setUserCode] = useState<string>('SAFE');

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 400,
        useNativeDriver: true,
      }),
      Animated.spring(slideAnim, {
        toValue: 0,
        tension: 50,
        friction: 9,
        useNativeDriver: true,
      }),
    ]).start();

    haptic.medium();

    // Load trusted contact
    (async () => {
      const contacts = await getTrustedContacts();
      if (contacts.length > 0) setTrustedContact(contacts[0]);
      const code = await getUserCode();
      if (code) setUserCode(code);
    })();

    Animated.loop(
      Animated.sequence([
        Animated.timing(borderPulse, { toValue: 1, duration: 1200, useNativeDriver: true }),
        Animated.timing(borderPulse, { toValue: 0.4, duration: 1200, useNativeDriver: true }),
      ])
    ).start();
  }, []);

  const handleCall141 = () => {
    Linking.openURL('tel:141');
  };

  const handleCallEmergency = () => {
    Linking.openURL('tel:190');
  };

  const [showMicroActions, setShowMicroActions] = useState(false);
  const [showFullHelp, setShowFullHelp] = useState(false);
  const copy = COPY[preferredLanguage] ?? COPY.darija;

  const handleImOkay = () => {
    Animated.timing(fadeAnim, {
      toValue: 0,
      duration: 250,
      useNativeDriver: true,
    }).start(() => onDismiss());
  };

  const handleNotOkay = () => {
    setShowMicroActions(true);
    haptic.medium();
  };

  const handleMicroActionComplete = () => {
    setShowMicroActions(false);
    setShowFullHelp(true);
  };

  const microActions = [
    { icon: 'water', text: copy.microActions[0], action: () => {} },
    { icon: 'sunny', text: copy.microActions[1], action: () => {} },
    { icon: 'walk', text: copy.microActions[2], action: () => {} },
    { icon: 'ear', text: copy.microActions[3], action: () => {} },
    { icon: 'breathe', text: copy.microActions[4], action: () => {} },
  ];

  const openTrustedCircleComposer = () => {
    onDismiss();
    if (onOpenTrustedCircle) {
      onOpenTrustedCircle();
      return;
    }
    onOpenSettings?.();
  };

  const handleTrustedContactCall = () => {
    if (!trustedContact) {
      openTrustedCircleComposer();
      return;
    }

    const phone = trustedContact.phone.replace(/[^0-9+]/g, '');
    Linking.openURL(`tel:${phone}`).catch(() => {
      Alert.alert(copy.callTrusted(trustedContact.name), trustedContact.phone);
    });
  };

  const handleTrustedContactText = () => {
    if (!trustedContact) {
      openTrustedCircleComposer();
      return;
    }

    const message = copy.alertMessage(trustedContact.name, userCode);
    const encoded = encodeURIComponent(message);
    const phone = trustedContact.phone.replace(/[^0-9+]/g, '');

    Linking.openURL(`sms:${phone}?body=${encoded}`).catch(() => {
      Linking.openURL(`https://wa.me/${phone}?text=${encoded}`).catch(() => {
        Alert.alert(copy.sendTitle(trustedContact.name), message);
      });
    });
  };

  return (
    <Animated.View
      style={[
        styles.container,
        {
          opacity: fadeAnim,
          transform: [{ translateY: slideAnim }],
        },
      ]}
    >
      <Animated.View style={[styles.card, { borderColor: borderPulse.interpolate({
        inputRange: [0.4, 1],
        outputRange: ['rgba(232,168,124,0.3)', 'rgba(232,168,124,0.8)'],
      }) }]}>
        <View style={styles.glowA} />
        <View style={styles.glowB} />
        <View style={styles.header}>
          <Text style={styles.eyebrow}>SAFE RED MODE</Text>
          <Text style={styles.title}>{copy.title}</Text>
        </View>
        <Text style={styles.subtitle}>{copy.subtitle}</Text>

        {!showMicroActions && !showFullHelp && (
          <View style={styles.buttons}>
            <TouchableOpacity style={styles.okayButton} onPress={handleImOkay}>
              <Ionicons name="checkmark-circle" size={18} color={COLORS.success} />
              <Text style={styles.okayText}>{copy.okay}</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.notOkayButton} onPress={handleNotOkay}>
              <Ionicons name="help-circle" size={18} color={COLORS.accent} />
              <Text style={styles.notOkayText}>{copy.notOkay}</Text>
            </TouchableOpacity>

            <View style={styles.divider} />

            <TouchableOpacity style={styles.trustedButton} onPress={handleTrustedContactCall}>
              <Ionicons name="person" size={18} color={COLORS.primary} />
              <Text style={styles.trustedText}>
                {trustedContact ? copy.callTrusted(trustedContact.name) : copy.addTrusted}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.helpButton} onPress={handleCall141}>
              <Ionicons name="call" size={18} color={COLORS.text} />
              <Text style={styles.helpText}>{copy.call141}</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.emergencyButton} onPress={handleCallEmergency}>
              <Ionicons name="alert-circle" size={18} color={COLORS.danger} />
              <Text style={styles.emergencyText}>{copy.call190}</Text>
            </TouchableOpacity>
          </View>
        )}

        {showMicroActions && (
          <View style={styles.microActionsContainer}>
            <Text style={styles.microActionsTitle}>{copy.microTitle}</Text>
            <View style={styles.microActionsGrid}>
              {microActions.map((action, i) => (
                <TouchableOpacity
                  key={i}
                  style={styles.microActionButton}
                  onPress={() => {
                    haptic.light();
                    if (i === microActions.length - 1) handleMicroActionComplete();
                  }}
                >
                  <Ionicons name={action.icon as any} size={20} color={COLORS.accent} />
                  <Text style={styles.microActionText}>{action.text}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <TouchableOpacity style={styles.skipMicroActions} onPress={handleMicroActionComplete}>
              <Text style={styles.skipText}>{copy.moreHelp}</Text>
            </TouchableOpacity>
          </View>
        )}

        {showFullHelp && (
          <View style={styles.buttons}>
            <Text style={styles.fullHelpTitle}>{copy.fullHelpTitle}</Text>
            
            <TouchableOpacity style={styles.trustedButton} onPress={handleTrustedContactText}>
              <Ionicons name="person" size={18} color={COLORS.primary} />
              <Text style={styles.trustedText}>
                {trustedContact ? copy.textTrusted(trustedContact.name) : copy.addTrustedForHelp}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.helpButton} onPress={handleCall141}>
              <Ionicons name="call" size={18} color={COLORS.text} />
              <Text style={styles.helpText}>{copy.call141}</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.emergencyButton} onPress={handleCallEmergency}>
              <Ionicons name="alert-circle" size={18} color={COLORS.danger} />
              <Text style={styles.emergencyText}>{copy.call190Full}</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.backButton} onPress={() => { setShowFullHelp(false); setShowMicroActions(false); }}>
              <Text style={styles.backText}>{copy.back}</Text>
            </TouchableOpacity>
          </View>
        )}
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: SIZES.padding,
    paddingVertical: 8,
  },
  card: {
    backgroundColor: COLORS.cardBg,
    borderRadius: 28,
    padding: 20,
    borderWidth: 2,
    ...SHADOWS.card,
    overflow: 'hidden',
  },
  glowA: {
    position: 'absolute',
    width: 150,
    height: 150,
    borderRadius: 75,
    top: -30,
    right: -20,
    backgroundColor: 'rgba(241,183,143,0.12)',
  },
  glowB: {
    position: 'absolute',
    width: 180,
    height: 180,
    borderRadius: 90,
    bottom: -70,
    left: -50,
    backgroundColor: 'rgba(123,211,200,0.08)',
  },
  header: {
    marginBottom: 4,
  },
  eyebrow: {
    color: COLORS.dangerSoft,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.2,
    marginBottom: 8,
  },
  title: {
    color: COLORS.text,
    fontSize: SIZES.xxl,
    fontWeight: '700',
    writingDirection: 'rtl',
  },
  subtitle: {
    color: COLORS.textSecondary,
    fontSize: SIZES.sm,
    marginBottom: 18,
  },
  buttons: {
    gap: 10,
  },
  okayButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.successDim,
    borderRadius: SIZES.radiusSm,
    paddingVertical: 14,
    borderWidth: 1,
    borderColor: 'rgba(82,183,136,0.3)',
  },
  okayText: {
    color: COLORS.success,
    fontSize: SIZES.md,
    fontWeight: '600',
  },
  trustedButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: 'rgba(107,143,212,0.12)',
    borderRadius: SIZES.radiusSm,
    paddingVertical: 13,
    borderWidth: 1,
    borderColor: 'rgba(107,143,212,0.3)',
  },
  trustedText: {
    color: COLORS.primary,
    fontSize: SIZES.md,
    fontWeight: '600',
  },
  helpButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.accentDim,
    borderRadius: SIZES.radiusSm,
    paddingVertical: 13,
    borderWidth: 1,
    borderColor: 'rgba(232,168,124,0.3)',
  },
  helpText: {
    color: COLORS.accent,
    fontSize: SIZES.md,
    fontWeight: '600',
  },
  emergencyButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: 'rgba(232,88,88,0.12)',
    borderRadius: SIZES.radiusSm,
    paddingVertical: 13,
    borderWidth: 1,
    borderColor: 'rgba(232,88,88,0.25)',
  },
  emergencyText: {
    color: COLORS.dangerSoft,
    fontSize: SIZES.md,
    fontWeight: '600',
  },
  notOkayButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: 'rgba(232,168,124,0.1)',
    borderRadius: SIZES.radiusSm,
    paddingVertical: 14,
    borderWidth: 1,
    borderColor: 'rgba(232,168,124,0.4)',
  },
  notOkayText: {
    color: COLORS.accent,
    fontSize: SIZES.md,
    fontWeight: '600',
  },
  divider: {
    height: 1,
    backgroundColor: COLORS.border,
    marginVertical: 8,
  },
  microActionsContainer: {
    gap: 12,
  },
  microActionsTitle: {
    color: COLORS.text,
    fontSize: SIZES.md,
    fontWeight: '600',
    textAlign: 'center',
    marginBottom: 8,
  },
  microActionsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    justifyContent: 'center',
  },
  microActionButton: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.surface,
    borderRadius: SIZES.radiusSm,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    minWidth: 100,
  },
  microActionText: {
    color: COLORS.text,
    fontSize: SIZES.sm,
    marginTop: 4,
    textAlign: 'center',
  },
  skipMicroActions: {
    alignSelf: 'center',
    paddingVertical: 8,
  },
  skipText: {
    color: COLORS.textMuted,
    fontSize: SIZES.sm,
  },
  fullHelpTitle: {
    color: COLORS.text,
    fontSize: SIZES.lg,
    fontWeight: '700',
    textAlign: 'center',
    marginBottom: 12,
  },
  backButton: {
    alignSelf: 'center',
    paddingVertical: 8,
  },
  backText: {
    color: COLORS.textMuted,
    fontSize: SIZES.sm,
  },
});
