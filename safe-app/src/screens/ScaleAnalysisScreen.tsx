import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
  StatusBar,
  ScrollView,
  Alert,
  Animated,
  Image,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import { COLORS, SIZES, SHADOWS } from '../constants/theme';
import { analyzeSituation, Attachment } from '../services/api';
import { isRTL } from '../utils/textDirection';
import { HarmfulDecisionResult } from '../utils/crisisDetector';
import { haptic } from '../utils/haptics';
import { useAppLanguage } from '../context/AppLanguageContext';

interface Props {
  onClose: () => void;
  autoCategory?: HarmfulDecisionResult['category'];
  conversationContext?: { role: 'user' | 'assistant'; content: string }[];
}

type Phase = 'intro' | 'input' | 'analyzing' | 'result';

const CATEGORY_PROMPTS: Record<string, { title: string; titleAr: string; hint: string }> = {
  contact_ex: {
    title: 'Thinking of reaching out?',
    titleAr: 'كتفكر ترجع تهضر معاه/معاها؟',
    hint: 'Goliya chnou waq3. Chnou kayn f rasek daba?',
  },
  self_blame: {
    title: "Mashi nta li ghelt",
    titleAr: 'ماشي أنت اللي غلطت',
    hint: 'Goliya chnou kat7es bih. Nshufuha m3a b3diyatna.',
  },
  idealizing: {
    title: 'Khllini n3awnek tshuf',
    titleAr: 'خليني نعاونك تشوف مزيان',
    hint: 'Goliya 3la had sh-shkhss. 3lash katfker fih/fiha?',
  },
  legal_withdraw: {
    title: '9bel ma t9rrer',
    titleAr: 'قبل ما تقرر',
    hint: 'Kat9rrer tshed lplainte. Goliya chnou tbddel.',
  },
  confrontation: {
    title: 'Nwzen m3ak',
    titleAr: 'خليني نوزن معاك',
    hint: 'Goliya chnou bghiti dir. Bghit n3awnek tbqa safe.',
  },
};

const ANALYZING_TEXTS = ['Kanqra...', 'Kanhawel...', 'Kanshuf...', '9rib...'];

export default function ScaleAnalysisScreen({
  onClose,
  autoCategory,
  conversationContext,
}: Props) {
  const { preferredLanguage } = useAppLanguage();
  const [phase, setPhase] = useState<Phase>(autoCategory ? 'input' : 'intro');
  const [situation, setSituation] = useState('');
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [analysisText, setAnalysisText] = useState('');
  const [inputDirection, setInputDirection] = useState<'ltr' | 'rtl'>('ltr');
  const [analyzingTextIdx, setAnalyzingTextIdx] = useState(0);
  const scrollRef = useRef<ScrollView>(null);
  const scaleAnim = useRef(new Animated.Value(0)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const slideUp = useRef(new Animated.Value(40)).current;
  const fadeIn = useRef(new Animated.Value(0)).current;
  const [visibleCards, setVisibleCards] = useState(0);
  const cardFade = useRef([new Animated.Value(0), new Animated.Value(0), new Animated.Value(0)]).current;
  const cardSlide = useRef([new Animated.Value(20), new Animated.Value(20), new Animated.Value(20)]).current;
  const copy = preferredLanguage === 'french'
    ? {
        header: 'Analyse',
        introTitle: 'Analyse',
        introSubtitle: 'Regardons ca ensemble',
        start: 'Commencer',
        inputPlaceholder: 'Ecris ce que tu as en tete...',
        analyze: 'Analyser avec moi',
        privacy: "Les fichiers peuvent etre envoyes au backend de SAFE pour l analyse.",
        back: 'Retour au chat',
        retry: 'Reanalyser',
        permissionTitle: 'Permission requise',
        photosPermission: 'Nous avons besoin de tes photos pour joindre des captures.',
        cameraPermission: 'L acces camera est necessaire.',
        analyzing: ['Je lis...', 'Je regarde...', 'Je reflechis...', 'Presque...'],
        resultSafe: 'Ce qui est vrai',
        resultRisk: 'Ce que tu ne vois peut-etre pas',
        resultView: 'Point de vue SAFE',
        error: 'Petit probleme. Reessaie.',
      }
    : preferredLanguage === 'english'
      ? {
          header: 'Scale Analysis',
          introTitle: 'Scale Analysis',
          introSubtitle: 'Let’s look at this together',
          start: 'Start',
          inputPlaceholder: "Write what's on your mind...",
          analyze: 'Analyze with me',
          privacy: "Files may be sent to SAFE's backend for analysis.",
          back: 'Back to chat',
          retry: 'Analyze again',
          permissionTitle: 'Permission needed',
          photosPermission: 'We need access to your photos to attach screenshots.',
          cameraPermission: 'Camera access is required.',
          analyzing: ['Reading...', 'Looking...', 'Thinking...', 'Almost there...'],
          resultSafe: 'What is real here',
          resultRisk: 'What you may be missing',
          resultView: 'SAFE perspective',
          error: 'Something small went wrong. Please try again.',
        }
      : {
          header: 'الميزان',
          introTitle: 'الميزان',
          introSubtitle: 'Nshuf m3ak wash kayn',
          start: 'Yallah',
          inputPlaceholder: 'Wehhed li kayn f rasek...',
          analyze: 'Hawel m3aya',
          privacy: "Files may be sent to SAFE's backend for analysis. Keep sensitive documents only if you want AI help on them.",
          back: 'Rja3 llhdra',
          retry: '3awd t7lil',
          permissionTitle: 'Permission needed',
          photosPermission: 'We need access to your photos to attach screenshots.',
          cameraPermission: 'Camera access is required.',
          analyzing: ANALYZING_TEXTS,
          resultSafe: 'Li kayen m3ak',
          resultRisk: 'Li momkin ma tshofish',
          resultView: 'Ra2i SAFE',
          error: 'Shi mushkil s9ir. 3awd men fadlak.',
        };

  useEffect(() => {
    Animated.parallel([
      Animated.timing(slideUp, { toValue: 0, duration: 400, useNativeDriver: true }),
      Animated.timing(fadeIn, { toValue: 1, duration: 400, useNativeDriver: true }),
    ]).start();
  }, []);

  useEffect(() => {
    if (phase === 'intro') {
      Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, { toValue: 1.08, duration: 1800, useNativeDriver: true }),
          Animated.timing(pulseAnim, { toValue: 1, duration: 1800, useNativeDriver: true }),
        ])
      ).start();
    }
  }, [phase]);

  useEffect(() => {
    if (phase === 'result') {
      // Stagger card reveals
      const revealCard = (index: number) => {
        setVisibleCards(index + 1);
        Animated.parallel([
          Animated.timing(cardFade[index], { toValue: 1, duration: 350, useNativeDriver: true }),
          Animated.timing(cardSlide[index], { toValue: 0, duration: 350, useNativeDriver: true }),
        ]).start(() => {
          if (index < 2) {
            setTimeout(() => revealCard(index + 1), 400);
          } else {
            haptic.success();
          }
        });
      };
      // Reset animations
      cardFade.forEach((a) => a.setValue(0));
      cardSlide.forEach((a) => a.setValue(20));
      setVisibleCards(0);
      setTimeout(() => revealCard(0), 200);
    }
  }, [phase]);

  useEffect(() => {
    if (phase === 'analyzing') {
      Animated.loop(
        Animated.sequence([
          Animated.timing(scaleAnim, { toValue: 1, duration: 900, useNativeDriver: true }),
          Animated.timing(scaleAnim, { toValue: -1, duration: 900, useNativeDriver: true }),
          Animated.timing(scaleAnim, { toValue: 0, duration: 900, useNativeDriver: true }),
        ])
      ).start();

      const interval = setInterval(() => {
        setAnalyzingTextIdx((prev) => (prev + 1) % ANALYZING_TEXTS.length);
      }, 2000);
      return () => clearInterval(interval);
    }
  }, [phase]);

  const handleTextChange = (text: string) => {
    setSituation(text);
    if (text.length > 0) {
      setInputDirection(isRTL(text) ? 'rtl' : 'ltr');
    }
  };

  const handlePickImage = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert(copy.permissionTitle, copy.photosPermission);
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.7,
      allowsMultipleSelection: true,
      selectionLimit: 5,
    });

    if (!result.canceled) {
      const newAttachments: Attachment[] = result.assets.map((asset, idx) => ({
        type: 'image' as const,
        name: asset.fileName || `screenshot_${idx + 1}.jpg`,
        uri: asset.uri,
        description: `Screenshot ${attachments.length + idx + 1}`,
      }));
      setAttachments((prev) => [...prev, ...newAttachments].slice(0, 10));
    }
  };

  const handlePickDocument = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['application/pdf', 'text/*', 'audio/*'],
        multiple: true,
      });

      if (!result.canceled) {
        const newAttachments: Attachment[] = result.assets.map((asset) => {
          const isAudio = asset.mimeType?.startsWith('audio/');
          return {
            type: isAudio ? 'audio' as const : 'document' as const,
            name: asset.name,
            uri: asset.uri,
            transcription: isAudio ? 'Voice memo attached — content will be described by user' : undefined,
            textContent: !isAudio ? 'Document attached — content will be described by user' : undefined,
          };
        });
        setAttachments((prev) => [...prev, ...newAttachments].slice(0, 10));
      }
    } catch (e) {
      console.error('Document picker error:', e);
    }
  };

  const handleTakePhoto = async () => {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      Alert.alert(copy.permissionTitle, copy.cameraPermission);
      return;
    }
    const result = await ImagePicker.launchCameraAsync({
      quality: 0.7,
    });
    if (!result.canceled) {
      const asset = result.assets[0];
      setAttachments((prev) => [...prev, {
        type: 'image' as const,
        name: asset.fileName || 'photo.jpg',
        uri: asset.uri,
        description: 'Photo taken by user',
      }].slice(0, 10));
    }
  };

  const removeAttachment = (idx: number) => {
    setAttachments((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleAnalyze = async () => {
    if (!situation.trim() && attachments.length === 0) return;

    setPhase('analyzing');
    setAnalysisText('');

    await analyzeSituation(
      {
        situation: situation.trim(),
        category: autoCategory,
        attachments: attachments.map((a) => ({
          type: a.type,
          name: a.name,
          uri: a.uri,
          description: a.description,
          transcription: a.transcription,
          textContent: a.textContent,
        })),
        conversationContext,
      },
      (chunk) => {
        setAnalysisText((prev) => prev + chunk);
        setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 50);
      },
      () => {
        setPhase('result');
      },
      (error) => {
        setAnalysisText(
          copy.error
        );
        setPhase('result');
        haptic.warning();
        console.error('Analysis error:', error);
      }
    );
  };

  const categoryInfo = autoCategory ? CATEGORY_PROMPTS[autoCategory] : null;

  const parseResultCards = (text: string) => {
    const sections: { color: string; title: string; content: string }[] = [];
    const greenMatch = text.match(/🟢([^🔴💡]*)/s);
    const redMatch = text.match(/🔴([^💡]*)/s);
    const blueMatch = text.match(/💡([\s\S]*)/s);

    if (greenMatch) sections.push({ color: COLORS.success, title: copy.resultSafe, content: greenMatch[1].trim() });
    if (redMatch) sections.push({ color: COLORS.accent, title: copy.resultRisk, content: redMatch[1].trim() });
    if (blueMatch) sections.push({ color: COLORS.primary, title: copy.resultView, content: blueMatch[1].trim() });

    return sections.length > 0 ? sections : null;
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.background} />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={onClose} style={styles.backButton}>
          <Ionicons name="chevron-down" size={26} color={COLORS.textSecondary} />
        </TouchableOpacity>
        <View style={styles.headerCenter}>
          <Text style={styles.headerTitle}>{copy.header}</Text>
        </View>
        <View style={{ width: 40 }} />
      </View>

      <Animated.ScrollView
        ref={scrollRef}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        style={{ opacity: fadeIn, transform: [{ translateY: slideUp }] }}
      >
        {/* Intro Phase */}
        {phase === 'intro' && (
          <View style={styles.introContainer}>
            <Animated.View style={[styles.scaleGlow, { transform: [{ scale: pulseAnim }] }]}>
              <Text style={styles.scaleIcon}>⚖️</Text>
            </Animated.View>
            <Text style={styles.introTitle}>{copy.introTitle}</Text>
            <Text style={styles.introSubtitle}>{copy.introSubtitle}</Text>
            <TouchableOpacity
              style={styles.startButton}
              onPress={() => setPhase('input')}
            >
              <Text style={styles.startText}>{copy.start}</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Input Phase */}
        {phase === 'input' && (
          <View style={styles.inputContainer}>
            {categoryInfo && (
              <View style={styles.categoryBanner}>
                <Text style={styles.categoryTitle}>{categoryInfo.title}</Text>
                <Text style={styles.categoryTitleAr}>{categoryInfo.titleAr}</Text>
                <Text style={styles.categoryHint}>{categoryInfo.hint}</Text>
              </View>
            )}

            <TextInput
              style={[
                styles.situationInput,
                {
                  textAlign: inputDirection === 'rtl' ? 'right' : 'left',
                  writingDirection: inputDirection,
                } as any,
              ]}
              value={situation}
              onChangeText={handleTextChange}
              placeholder={copy.inputPlaceholder}
              placeholderTextColor={COLORS.textMuted}
              multiline
              textAlignVertical="top"
            />

            {/* Attachments */}
            {attachments.length > 0 && (
              <View style={styles.attachmentList}>
                {attachments.map((att, idx) => (
                  <View key={idx} style={styles.attachmentChip}>
                    {att.type === 'image' ? (
                      <Image
                        source={{ uri: att.uri }}
                        style={styles.attachmentThumb}
                      />
                    ) : (
                      <Ionicons
                        name={att.type === 'audio' ? 'mic' : 'document'}
                        size={16}
                        color={COLORS.textSecondary}
                      />
                    )}
                    <Text style={styles.attachmentName} numberOfLines={1}>
                      {att.name}
                    </Text>
                    <TouchableOpacity onPress={() => removeAttachment(idx)}>
                      <Ionicons name="close-circle" size={18} color={COLORS.textMuted} />
                    </TouchableOpacity>
                  </View>
                ))}
              </View>
            )}

            {/* Attachment buttons — subtle row */}
            <View style={styles.attachRow}>
              <TouchableOpacity style={styles.attachButton} onPress={handleTakePhoto}>
                <Ionicons name="camera-outline" size={18} color={COLORS.textMuted} />
              </TouchableOpacity>
              <TouchableOpacity style={styles.attachButton} onPress={handlePickImage}>
                <Ionicons name="images-outline" size={18} color={COLORS.textMuted} />
              </TouchableOpacity>
              <TouchableOpacity style={styles.attachButton} onPress={handlePickDocument}>
                <Ionicons name="attach" size={18} color={COLORS.textMuted} />
              </TouchableOpacity>
            </View>

            {/* Analyze button */}
            <TouchableOpacity
              style={[
                styles.analyzeButton,
                (!situation.trim() && attachments.length === 0) && styles.analyzeButtonDisabled,
              ]}
              onPress={handleAnalyze}
              disabled={!situation.trim() && attachments.length === 0}
            >
              <Text style={styles.analyzeText}>{copy.analyze}</Text>
            </TouchableOpacity>

            <Text style={styles.privacyNote}>
              {copy.privacy}
            </Text>
          </View>
        )}

        {/* Analyzing Phase */}
        {phase === 'analyzing' && (
          <View style={styles.analyzingContainer}>
            <Animated.View
              style={{
                transform: [{
                  rotate: scaleAnim.interpolate({
                    inputRange: [-1, 0, 1],
                    outputRange: ['-12deg', '0deg', '12deg'],
                  }),
                }],
              }}
            >
              <Text style={styles.analyzingIcon}>⚖️</Text>
            </Animated.View>
            <Text style={styles.analyzingTitle}>{copy.analyzing[analyzingTextIdx]}</Text>

            {analysisText.length > 0 && (
              <View style={styles.streamCard}>
                <Text style={styles.streamText}>{analysisText}</Text>
              </View>
            )}
          </View>
        )}

        {/* Result Phase */}
        {phase === 'result' && (
          <View style={styles.resultContainer}>
            {(() => {
              const cards = parseResultCards(analysisText);
              if (cards) {
                return cards.map((card, idx) => (
                  idx < visibleCards ? (
                    <Animated.View
                      key={idx}
                      style={[
                        styles.resultCard,
                        { borderLeftColor: card.color },
                        { opacity: cardFade[idx], transform: [{ translateY: cardSlide[idx] }] },
                      ]}
                    >
                      <Text style={[styles.cardTitle, { color: card.color }]}>{card.title}</Text>
                      <Text style={styles.cardContent}>{card.content}</Text>
                    </Animated.View>
                  ) : null
                ));
              }
              return (
                <View style={[styles.resultCard, { borderLeftColor: COLORS.accent }]}>
                  <Text style={styles.cardContent}>{analysisText}</Text>
                </View>
              );
            })()}

            <TouchableOpacity style={styles.backButton2} onPress={onClose}>
              <Text style={styles.backButton2Text}>{copy.back}</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.reanalyzeButton}
              onPress={() => {
                setSituation('');
                setAttachments([]);
                setAnalysisText('');
                setPhase('input');
              }}
            >
              <Ionicons name="refresh" size={16} color={COLORS.textSecondary} />
              <Text style={styles.reanalyzeText}>{copy.retry}</Text>
            </TouchableOpacity>
          </View>
        )}
      </Animated.ScrollView>
    </SafeAreaView>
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
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  backButton: { padding: 8 },
  headerCenter: { alignItems: 'center' },
  headerTitle: {
    color: COLORS.accent,
    fontSize: SIZES.xxl,
    fontWeight: '700',
    writingDirection: 'rtl',
  },
  content: {
    padding: SIZES.padding,
    paddingBottom: 60,
  },

  // --- Intro ---
  introContainer: {
    alignItems: 'center',
    marginTop: 60,
  },
  scaleGlow: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: COLORS.accentDim,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 28,
  },
  scaleIcon: {
    fontSize: 48,
  },
  introTitle: {
    color: COLORS.text,
    fontSize: 32,
    fontWeight: '700',
    marginBottom: 8,
    writingDirection: 'rtl',
  },
  introSubtitle: {
    color: COLORS.textSecondary,
    fontSize: SIZES.md,
    marginBottom: 40,
  },
  startButton: {
    backgroundColor: COLORS.accent,
    paddingHorizontal: 48,
    paddingVertical: 16,
    borderRadius: SIZES.radius,
  },
  startText: {
    color: COLORS.background,
    fontSize: SIZES.lg,
    fontWeight: '700',
  },

  // --- Input ---
  inputContainer: {
    gap: 16,
  },
  categoryBanner: {
    backgroundColor: COLORS.accentDim,
    borderLeftWidth: 3,
    borderLeftColor: COLORS.accent,
    borderRadius: SIZES.radiusSm,
    padding: 16,
  },
  categoryTitle: {
    color: COLORS.text,
    fontSize: SIZES.lg,
    fontWeight: '700',
    marginBottom: 2,
  },
  categoryTitleAr: {
    color: COLORS.accentSoft,
    fontSize: SIZES.sm,
    writingDirection: 'rtl',
    marginBottom: 8,
  },
  categoryHint: {
    color: COLORS.textSecondary,
    fontSize: SIZES.md,
    lineHeight: 22,
  },
  situationInput: {
    backgroundColor: COLORS.inputBg,
    borderRadius: SIZES.radiusSm,
    padding: 16,
    color: COLORS.text,
    fontSize: SIZES.md,
    minHeight: 180,
    lineHeight: 26,
  },
  attachmentList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  attachmentChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  attachmentThumb: {
    width: 24,
    height: 24,
    borderRadius: 4,
  },
  attachmentName: {
    color: COLORS.textSecondary,
    fontSize: SIZES.xs,
    maxWidth: 100,
  },
  attachRow: {
    flexDirection: 'row',
    gap: 12,
    justifyContent: 'center',
  },
  attachButton: {
    padding: 10,
  },
  analyzeButton: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.accent,
    borderRadius: SIZES.radius,
    paddingVertical: 16,
  },
  analyzeButtonDisabled: {
    opacity: 0.35,
  },
  analyzeText: {
    color: COLORS.background,
    fontSize: SIZES.lg,
    fontWeight: '700',
  },
  privacyNote: {
    color: COLORS.textMuted,
    fontSize: SIZES.xs,
    textAlign: 'center',
  },

  // --- Analyzing ---
  analyzingContainer: {
    alignItems: 'center',
    marginTop: 50,
    gap: 16,
  },
  analyzingIcon: {
    fontSize: 56,
    marginBottom: 8,
  },
  analyzingTitle: {
    color: COLORS.textSecondary,
    fontSize: SIZES.xl,
    fontWeight: '300',
    marginBottom: 20,
  },
  streamCard: {
    backgroundColor: COLORS.surface,
    borderRadius: SIZES.radius,
    padding: 20,
    width: '100%',
  },
  streamText: {
    color: COLORS.text,
    fontSize: SIZES.md,
    lineHeight: 26,
  },

  // --- Result ---
  resultContainer: {
    gap: 16,
  },
  resultCard: {
    backgroundColor: COLORS.surface,
    borderRadius: SIZES.radius,
    padding: 20,
    borderLeftWidth: 3,
    ...SHADOWS.card,
  },
  cardTitle: {
    fontSize: SIZES.md,
    fontWeight: '700',
    marginBottom: 8,
  },
  cardContent: {
    color: COLORS.text,
    fontSize: SIZES.md,
    lineHeight: 26,
  },
  backButton2: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.accent,
    borderRadius: SIZES.radius,
    paddingVertical: 16,
    marginTop: 8,
  },
  backButton2Text: {
    color: COLORS.background,
    fontSize: SIZES.lg,
    fontWeight: '700',
  },
  reanalyzeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
  },
  reanalyzeText: {
    color: COLORS.textSecondary,
    fontSize: SIZES.sm,
  },
});
