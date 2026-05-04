import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  TouchableWithoutFeedback,
  StyleSheet,
  SafeAreaView,
  StatusBar,
  ScrollView,
  Alert,
  Animated,
  ActivityIndicator,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, SIZES, SHADOWS } from '../constants/theme';
import {
  getMemoryProfile,
  saveMemoryProfile,
  deleteMemoryProfile,
  MemoryProfile,
  MemoryPattern,
  MemoryStrength,
  MemoryTrigger,
  getAllSessions,
  getMoodEntries,
  MoodEntry,
} from '../services/storage';
import { generateMemoryProfile } from '../services/api';
import { haptic } from '../utils/haptics';
import { useAppLanguage } from '../context/AppLanguageContext';

interface Props {
  onClose: () => void;
}

function genId(): string {
  return Date.now().toString(36) + Math.random().toString(36).substring(2, 8);
}

const MOOD_COLORS: Record<string, string> = {
  good: COLORS.success,
  heavy: COLORS.accent,
  not_okay: COLORS.danger,
};

export default function MemoryScreen({ onClose }: Props) {
  const { preferredLanguage } = useAppLanguage();
  const [profile, setProfile] = useState<MemoryProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [editingStory, setEditingStory] = useState(false);
  const [storyDraft, setStoryDraft] = useState('');
  const [showTriggers, setShowTriggers] = useState(false);
  const [addingPattern, setAddingPattern] = useState(false);
  const [addingTrigger, setAddingTrigger] = useState(false);
  const [newItemText, setNewItemText] = useState('');
  const [moodEntries, setMoodEntries] = useState<MoodEntry[]>([]);
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const copy = preferredLanguage === 'french'
    ? {
        header: 'Qui je suis',
        emptyTitle: 'Je ne te connais pas encore...',
        emptySubtitle: 'SAFE ne te connait pas encore bien. Parle un peu, et je commencerai a te comprendre.',
        generate: 'Laisser SAFE me decouvrir',
        generating: 'Je te decouvre...',
        generatingSub: 'Je relis ton histoire...',
        story: 'Mon histoire',
        patterns: 'Mes habitudes',
        strengths: 'Mes forces',
        triggers: 'Mes declencheurs',
        progress: 'Mon parcours',
        storyPlaceholder: 'Ecris ton histoire...',
        cancel: 'Annuler',
        save: 'Enregistrer',
        edit: 'Modifier',
        refresh: 'Refaire',
        noPatterns: 'Rien pour le moment.',
        addPattern: 'Ajouter une habitude...',
        add: 'Ajouter',
        noStrengths: 'Pas encore, mais SAFE observe.',
        triggerLock: 'Touchez pour voir',
        noTriggers: 'Rien ici.',
        addTrigger: 'Ajouter un declencheur...',
        hide: 'Masquer',
        good: 'Mieux',
        heavy: 'Lourd',
        notOkay: 'Pas bien',
        privacy: 'Tout reste sur ton appareil. Pas de tracking.',
        regenerate: 'Laisser SAFE me redecouvrir',
        deleteAll: 'Supprimer ma memoire',
        errorTitle: 'Probleme',
        errorBody: 'Petit probleme. Reessaie.',
      }
    : preferredLanguage === 'english'
      ? {
          header: 'Who I Am',
          emptyTitle: "I don't know you yet...",
          emptySubtitle: "SAFE doesn't know much about you yet. Talk with me a little and I'll start learning you.",
          generate: 'Let SAFE discover me',
          generating: 'Learning you...',
          generatingSub: 'Reading your story...',
          story: 'My Story',
          patterns: 'My Patterns',
          strengths: 'My Strengths',
          triggers: 'My Triggers',
          progress: 'My Progress',
          storyPlaceholder: 'Write your story...',
          cancel: 'Cancel',
          save: 'Save',
          edit: 'Edit',
          refresh: 'Refresh',
          noPatterns: 'No patterns yet.',
          addPattern: 'Add a pattern...',
          add: 'Add',
          noStrengths: 'Not yet, but SAFE is listening.',
          triggerLock: 'Tap to view',
          noTriggers: 'Nothing here.',
          addTrigger: 'Add a trigger...',
          hide: 'Hide',
          good: 'Good',
          heavy: 'Heavy',
          notOkay: 'Not okay',
          privacy: 'Everything stays on your device. No tracking.',
          regenerate: 'Let SAFE rediscover me',
          deleteAll: 'Delete my memory',
          errorTitle: 'Problem',
          errorBody: 'Something small went wrong. Please try again.',
        }
      : {
          header: 'من أنا',
          emptyTitle: 'Ma3refteksh mazal...',
          emptySubtitle: 'SAFE mazal ma3rfeksh bzzaf. Hdr m3aya shwiya, o ghadi nbda nktashfek.',
          generate: 'Khlli SAFE yktashfni',
          generating: 'Kanktashfek...',
          generatingSub: 'Kanqra l7kayat dyalek...',
          story: 'My Story',
          patterns: 'My Patterns',
          strengths: 'My Strengths',
          triggers: 'My Triggers',
          progress: 'My Progress',
          storyPlaceholder: 'Kteb 9isstek...',
          cancel: 'Lga',
          save: 'Hfed',
          edit: 'Bddel',
          refresh: '3awd',
          noPatterns: 'Mazal ma lqa7na shi nmat.',
          addPattern: 'Zid nmat...',
          add: 'Zid',
          noStrengths: 'Mazal... walakin SAFE kaytsna.',
          triggerLock: 'Click bash tchufu — 7sas',
          noTriggers: 'Ma kayn walu hna.',
          addTrigger: 'Zid trigger...',
          hide: 'Khbbi',
          good: 'Bkhir',
          heavy: 'T9il',
          notOkay: 'Mashi bkhir',
          privacy: 'Kulshi mhfoud gha f telephonek. Ma kayb3t walu. Ma kayn ta tracking.',
          regenerate: 'Khlli SAFE y3awd yktashfni',
          deleteAll: 'Msa7 dakira dyali',
          errorTitle: 'Mushkil',
          errorBody: 'Shi mushkil s9ir. 3awd men fadlak.',
        };

  // Story reveal animation state
  const [storyRevealPhase, setStoryRevealPhase] = useState<'pending' | 'animating' | 'done'>('pending');
  const storyCardOpacity = useRef(new Animated.Value(0)).current;
  const storyCardSlide = useRef(new Animated.Value(15)).current;
  const storyBorderOpacity = useRef(new Animated.Value(0.3)).current;
  const storyFirstSentenceOpacity = useRef(new Animated.Value(0)).current;
  const storyRestOpacity = useRef(new Animated.Value(0)).current;
  const storyButtonsOpacity = useRef(new Animated.Value(0)).current;
  const storyRevealRef = useRef<boolean>(false);
  const storySkippedRef = useRef<boolean>(false);

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    if (!loading) {
      Animated.timing(fadeAnim, { toValue: 1, duration: 400, useNativeDriver: true }).start(() => {
        if (storyRevealRef.current) {
          runStoryReveal();
        }
      });
    }
  }, [loading]);

  const loadData = async () => {
    const [p, moods] = await Promise.all([getMemoryProfile(), getMoodEntries()]);
    setProfile(p);
    setMoodEntries(moods);
    setLoading(false);

    // Check if story reveal should animate
    if (p.story) {
      const seen = await AsyncStorage.getItem('safe_has_seen_story');
      if (!seen) {
        storyRevealRef.current = true;
      } else {
        skipStoryReveal();
      }
    } else {
      skipStoryReveal();
    }
  };

  const skipStoryReveal = () => {
    storySkippedRef.current = true;
    storyCardOpacity.setValue(1);
    storyCardSlide.setValue(0);
    storyFirstSentenceOpacity.setValue(1);
    storyRestOpacity.setValue(1);
    storyButtonsOpacity.setValue(1);
    storyBorderOpacity.setValue(1);
    setStoryRevealPhase('done');
  };

  // This is the moment someone reads their own story
  // written back to them for the first time.
  // It should feel like a letter being opened,
  // not a page loading.
  const runStoryReveal = () => {
    if (!storyRevealRef.current) return;
    storyRevealRef.current = false;
    storySkippedRef.current = false;
    setStoryRevealPhase('animating');

    // Phase 1 — Card appears (500ms)
    Animated.parallel([
      Animated.timing(storyCardOpacity, { toValue: 1, duration: 500, useNativeDriver: true }),
      Animated.timing(storyCardSlide, { toValue: 0, duration: 500, useNativeDriver: true }),
    ]).start(() => {
      if (storySkippedRef.current) return;
      // Phase 2 — Pause + border pulse (800ms)
      Animated.sequence([
        Animated.timing(storyBorderOpacity, { toValue: 1, duration: 400, useNativeDriver: true }),
        Animated.timing(storyBorderOpacity, { toValue: 0.6, duration: 400, useNativeDriver: true }),
      ]).start(() => {
        if (storySkippedRef.current) return;
        // Phase 3 — First sentence (400ms)
        Animated.timing(storyFirstSentenceOpacity, { toValue: 1, duration: 400, useNativeDriver: true }).start(() => {
          if (storySkippedRef.current) return;
          // Phase 4 — Pause (600ms)
          setTimeout(() => {
            if (storySkippedRef.current) return;
            // Phase 5 — Rest of story (600ms)
            Animated.timing(storyRestOpacity, { toValue: 1, duration: 600, useNativeDriver: true }).start(() => {
              if (storySkippedRef.current) return;
              // Phase 6 — Buttons (300ms)
              Animated.timing(storyButtonsOpacity, { toValue: 1, duration: 300, useNativeDriver: true }).start(() => {
                setStoryRevealPhase('done');
                AsyncStorage.setItem('safe_has_seen_story', 'true');
              });
            });
          }, 600);
        });
      });
    });
  };

  const handleTapStoryReveal = () => {
    if (storyRevealPhase === 'animating') {
      skipStoryReveal();
      AsyncStorage.setItem('safe_has_seen_story', 'true');
    }
  };

  const handleGenerate = async () => {
    setGenerating(true);
    haptic.light();

    try {
      const sessions = await getAllSessions();
      const moods = await getMoodEntries();

      const conversationHistory: { role: string; content: string }[] = [];
      const crisisHistory: { level: string; timestamp: number }[] = [];

      for (const session of sessions.slice(-10)) {
        for (const msg of session.messages.slice(-20)) {
          conversationHistory.push({ role: msg.role, content: msg.content });
        }
        if (session.crisisLevel !== 'GREEN') {
          crisisHistory.push({ level: session.crisisLevel, timestamp: session.updatedAt });
        }
      }

      const result = await generateMemoryProfile({
        conversationHistory,
        moodHistory: moods.map((m) => ({ date: m.date, mood: m.mood })),
        crisisHistory,
        scaleResults: [],
      });

      const now = Date.now();
      const updated: MemoryProfile = {
        story: result.story || profile?.story || '',
        storyEditedByUser: false,
        patterns: [
          ...(profile?.patterns || []),
          ...result.patterns.map((p) => ({
            id: genId(),
            text: p.text,
            addedBy: 'safe' as const,
            occurrences: 2,
            createdAt: now,
          })),
        ],
        strengths: [
          ...(profile?.strengths || []),
          ...result.strengths.map((s) => ({
            id: genId(),
            text: s.text,
            earnedAt: now,
          })),
        ],
        triggers: [
          ...(profile?.triggers || []),
          ...result.triggers.map((t) => ({
            id: genId(),
            text: t.text,
            addedBy: 'safe' as const,
            createdAt: now,
          })),
        ],
        updatedAt: now,
        createdAt: profile?.createdAt || now,
      };

      await saveMemoryProfile(updated);
      setProfile(updated);
      haptic.success();
      // Trigger story reveal for regenerated content
      storyRevealRef.current = true;
      storyCardOpacity.setValue(0);
      storyCardSlide.setValue(15);
      storyBorderOpacity.setValue(0.3);
      storyFirstSentenceOpacity.setValue(0);
      storyRestOpacity.setValue(0);
      storyButtonsOpacity.setValue(0);
      setStoryRevealPhase('pending');
      await AsyncStorage.removeItem('safe_has_seen_story');
      setTimeout(() => runStoryReveal(), 200);
    } catch (e) {
      console.error('Memory generation error:', e);
      Alert.alert(copy.errorTitle, copy.errorBody);
      haptic.warning();
    } finally {
      setGenerating(false);
    }
  };

  const handleSaveStory = async () => {
    if (!profile) return;
    const updated = { ...profile, story: storyDraft, storyEditedByUser: true, updatedAt: Date.now() };
    await saveMemoryProfile(updated);
    setProfile(updated);
    setEditingStory(false);
    haptic.light();
  };

  const handleDeletePattern = async (id: string) => {
    if (!profile) return;
    const updated = { ...profile, patterns: profile.patterns.filter((p) => p.id !== id), updatedAt: Date.now() };
    await saveMemoryProfile(updated);
    setProfile(updated);
  };

  const handleAddPattern = async () => {
    if (!profile || !newItemText.trim()) return;
    const newPattern: MemoryPattern = {
      id: genId(),
      text: newItemText.trim(),
      addedBy: 'user',
      occurrences: 1,
      createdAt: Date.now(),
    };
    const updated = { ...profile, patterns: [...profile.patterns, newPattern], updatedAt: Date.now() };
    await saveMemoryProfile(updated);
    setProfile(updated);
    setNewItemText('');
    setAddingPattern(false);
    haptic.light();
  };

  const handleDeleteStrength = async (id: string) => {
    Alert.alert(
      'Mte2ked/a?',
      'Hadshi 7a9i9i. Wash bsa7 bghiti t7ydo?',
      [
        { text: 'La', style: 'cancel' },
        {
          text: 'Ah, 7ydo',
          style: 'destructive',
          onPress: async () => {
            if (!profile) return;
            const updated = { ...profile, strengths: profile.strengths.filter((s) => s.id !== id), updatedAt: Date.now() };
            await saveMemoryProfile(updated);
            setProfile(updated);
          },
        },
      ]
    );
  };

  const handleDeleteTrigger = async (id: string) => {
    if (!profile) return;
    const updated = { ...profile, triggers: profile.triggers.filter((t) => t.id !== id), updatedAt: Date.now() };
    await saveMemoryProfile(updated);
    setProfile(updated);
  };

  const handleAddTrigger = async () => {
    if (!profile || !newItemText.trim()) return;
    const newTrigger: MemoryTrigger = {
      id: genId(),
      text: newItemText.trim(),
      addedBy: 'user',
      createdAt: Date.now(),
    };
    const updated = { ...profile, triggers: [...profile.triggers, newTrigger], updatedAt: Date.now() };
    await saveMemoryProfile(updated);
    setProfile(updated);
    setNewItemText('');
    setAddingTrigger(false);
    haptic.light();
  };

  const handleDeleteAll = () => {
    Alert.alert(
      'Msa7 dakira dyali',
      'Ghadi ytmsa7 kulshi. Wash mte2ked/a?',
      [
        { text: 'La', style: 'cancel' },
        {
          text: 'Ah, msa7 kulshi',
          style: 'destructive',
          onPress: async () => {
            await deleteMemoryProfile();
            setProfile({
              story: '',
              storyEditedByUser: false,
              patterns: [],
              strengths: [],
              triggers: [],
              updatedAt: Date.now(),
              createdAt: Date.now(),
            });
            haptic.light();
          },
        },
      ]
    );
  };

  const handleViewTriggers = () => {
    Alert.alert(
      'L-Mwa9if S3ab',
      'Had l-qism fih ma3loumat 7sasa. Bghiti tchufu?',
      [
        { text: 'La', style: 'cancel' },
        { text: 'Ah', onPress: () => setShowTriggers(true) },
      ]
    );
  };

  const isEmpty = !profile?.story && profile?.patterns.length === 0 && profile?.strengths.length === 0;

  // Build mood calendar (last 30 days)
  const today = new Date();
  const last30Days: { date: string; mood?: string }[] = [];
  for (let i = 29; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    const dateStr = d.toISOString().split('T')[0];
    const entry = moodEntries.find((m) => m.date === dateStr);
    last30Days.push({ date: dateStr, mood: entry?.mood });
  }

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle="light-content" backgroundColor={COLORS.background} />
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={COLORS.accent} />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.background} />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={onClose} style={styles.backButton}>
          <Ionicons name="chevron-down" size={26} color={COLORS.textSecondary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{copy.header}</Text>
        <View style={{ width: 40 }} />
      </View>

      <Animated.ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        style={{ opacity: fadeAnim }}
      >
        {/* Empty state */}
        {isEmpty && !generating && (
          <View style={styles.emptyContainer}>
            <View style={styles.emptyIcon}>
              <Text style={{ fontSize: 36 }}>🪞</Text>
            </View>
            <Text style={styles.emptyTitle}>{copy.emptyTitle}</Text>
            <Text style={styles.emptySubtitle}>{copy.emptySubtitle}</Text>
            <TouchableOpacity style={styles.generateButton} onPress={handleGenerate}>
              <Text style={styles.generateText}>{copy.generate}</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Generating state */}
        {generating && (
          <View style={styles.generatingContainer}>
            <ActivityIndicator size="large" color={COLORS.accent} />
            <Text style={styles.generatingText}>{copy.generating}</Text>
            <Text style={styles.generatingSubtext}>{copy.generatingSub}</Text>
          </View>
        )}

        {/* === SECTIONS === */}
        {!isEmpty && !generating && (
          <>
            {/* 1. MY STORY */}
            <View style={styles.section}>
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>{copy.story}</Text>
                <Text style={styles.sectionSubtitle}>{preferredLanguage === 'darija' ? 'قصتي' : ''}</Text>
              </View>

              {editingStory ? (
                <View style={styles.storyEditContainer}>
                  <TextInput
                    style={styles.storyInput}
                    value={storyDraft}
                    onChangeText={setStoryDraft}
                    multiline
                    placeholder={copy.storyPlaceholder}
                    placeholderTextColor={COLORS.textMuted}
                  />
                  <View style={styles.storyEditActions}>
                    <TouchableOpacity
                      style={styles.storyCancel}
                      onPress={() => setEditingStory(false)}
                    >
                      <Text style={styles.storyCancelText}>{copy.cancel}</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={styles.storySave} onPress={handleSaveStory}>
                      <Text style={styles.storySaveText}>{copy.save}</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ) : (
                <TouchableWithoutFeedback onPress={handleTapStoryReveal}>
                  <Animated.View style={[
                    styles.storyCard,
                    { opacity: storyCardOpacity, transform: [{ translateY: storyCardSlide }] },
                  ]}>
                    <Animated.View style={[styles.storyBorderAccent, { opacity: storyBorderOpacity }]} />
                    {(() => {
                      const story = profile?.story || 'SAFE mazal ma3rfeksh bzzaf...';
                      const firstDot = story.indexOf('.');
                      const firstSentence = firstDot > 0 ? story.substring(0, firstDot + 1) : story;
                      const rest = firstDot > 0 ? story.substring(firstDot + 1) : '';
                      return (
                        <>
                          <Animated.Text style={[styles.storyText, { opacity: storyFirstSentenceOpacity }]}>
                            {firstSentence}
                          </Animated.Text>
                          {rest ? (
                            <Animated.Text style={[styles.storyText, { opacity: storyRestOpacity }]}>
                              {rest}
                            </Animated.Text>
                          ) : null}
                        </>
                      );
                    })()}
                    <Animated.View style={[styles.storyActions, { opacity: storyButtonsOpacity }]}>
                      <TouchableOpacity
                        style={styles.storyActionBtn}
                        onPress={() => {
                          setStoryDraft(profile?.story || '');
                          setEditingStory(true);
                        }}
                      >
                        <Ionicons name="pencil" size={14} color={COLORS.textSecondary} />
                        <Text style={styles.storyActionText}>{copy.edit}</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={styles.storyActionBtn}
                        onPress={handleGenerate}
                      >
                        <Ionicons name="refresh" size={14} color={COLORS.textSecondary} />
                        <Text style={styles.storyActionText}>{copy.refresh}</Text>
                      </TouchableOpacity>
                    </Animated.View>
                  </Animated.View>
                </TouchableWithoutFeedback>
              )}
            </View>

            {/* 2. MY PATTERNS */}
            <View style={styles.section}>
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>{copy.patterns}</Text>
                <Text style={styles.sectionSubtitle}>{preferredLanguage === 'darija' ? 'أنماطي' : ''}</Text>
              </View>

              {(profile?.patterns || []).length === 0 && (
                <Text style={styles.emptySection}>{copy.noPatterns}</Text>
              )}

              {(profile?.patterns || []).map((pattern) => (
                <View key={pattern.id} style={styles.listItem}>
                  <View style={styles.listItemContent}>
                    <View style={[styles.listDot, { backgroundColor: COLORS.accent }]} />
                    <Text style={styles.listItemText}>{pattern.text}</Text>
                  </View>
                  <TouchableOpacity onPress={() => handleDeletePattern(pattern.id)} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
                    <Ionicons name="close" size={16} color={COLORS.textMuted} />
                  </TouchableOpacity>
                </View>
              ))}

              {addingPattern ? (
                <View style={styles.addItemRow}>
                  <TextInput
                    style={styles.addItemInput}
                    value={newItemText}
                    onChangeText={setNewItemText}
                    placeholder={copy.addPattern}
                    placeholderTextColor={COLORS.textMuted}
                    autoFocus
                  />
                  <TouchableOpacity onPress={handleAddPattern} style={styles.addItemConfirm}>
                    <Ionicons name="checkmark" size={18} color={COLORS.accent} />
                  </TouchableOpacity>
                  <TouchableOpacity onPress={() => { setAddingPattern(false); setNewItemText(''); }}>
                    <Ionicons name="close" size={18} color={COLORS.textMuted} />
                  </TouchableOpacity>
                </View>
              ) : (
                <TouchableOpacity style={styles.addButton} onPress={() => setAddingPattern(true)}>
                  <Ionicons name="add" size={16} color={COLORS.textSecondary} />
                  <Text style={styles.addButtonText}>{copy.add}</Text>
                </TouchableOpacity>
              )}
            </View>

            {/* 3. MY STRENGTHS */}
            <View style={styles.section}>
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>{copy.strengths}</Text>
                <Text style={styles.sectionSubtitle}>{preferredLanguage === 'darija' ? 'نقاط قوتي' : ''}</Text>
              </View>

              {(profile?.strengths || []).length === 0 && (
                <Text style={styles.emptySection}>{copy.noStrengths}</Text>
              )}

              {(profile?.strengths || []).map((strength) => (
                <View key={strength.id} style={styles.listItem}>
                  <View style={styles.listItemContent}>
                    <View style={[styles.listDot, { backgroundColor: COLORS.success }]} />
                    <Text style={styles.listItemText}>{strength.text}</Text>
                  </View>
                  <TouchableOpacity onPress={() => handleDeleteStrength(strength.id)} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
                    <Ionicons name="close" size={16} color={COLORS.textMuted} />
                  </TouchableOpacity>
                </View>
              ))}
            </View>

            {/* 4. MY TRIGGERS */}
            <View style={styles.section}>
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>{copy.triggers}</Text>
                <Text style={styles.sectionSubtitle}>{preferredLanguage === 'darija' ? 'اللي كيأثر فيا' : ''}</Text>
              </View>

              {!showTriggers ? (
                <TouchableOpacity style={styles.triggerLock} onPress={handleViewTriggers}>
                  <Ionicons name="lock-closed" size={18} color={COLORS.textMuted} />
                  <Text style={styles.triggerLockText}>{copy.triggerLock}</Text>
                </TouchableOpacity>
              ) : (
                <>
                  {(profile?.triggers || []).length === 0 && (
                    <Text style={styles.emptySection}>{copy.noTriggers}</Text>
                  )}

                  {(profile?.triggers || []).map((trigger) => (
                    <View key={trigger.id} style={styles.listItem}>
                      <View style={styles.listItemContent}>
                        <View style={[styles.listDot, { backgroundColor: COLORS.danger }]} />
                        <Text style={styles.listItemText}>{trigger.text}</Text>
                      </View>
                      <TouchableOpacity onPress={() => handleDeleteTrigger(trigger.id)} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
                        <Ionicons name="close" size={16} color={COLORS.textMuted} />
                      </TouchableOpacity>
                    </View>
                  ))}

                  {addingTrigger ? (
                    <View style={styles.addItemRow}>
                      <TextInput
                        style={styles.addItemInput}
                        value={newItemText}
                        onChangeText={setNewItemText}
                        placeholder={copy.addTrigger}
                        placeholderTextColor={COLORS.textMuted}
                        autoFocus
                      />
                      <TouchableOpacity onPress={handleAddTrigger} style={styles.addItemConfirm}>
                        <Ionicons name="checkmark" size={18} color={COLORS.accent} />
                      </TouchableOpacity>
                      <TouchableOpacity onPress={() => { setAddingTrigger(false); setNewItemText(''); }}>
                        <Ionicons name="close" size={18} color={COLORS.textMuted} />
                      </TouchableOpacity>
                    </View>
                  ) : (
                    <TouchableOpacity style={styles.addButton} onPress={() => setAddingTrigger(true)}>
                      <Ionicons name="add" size={16} color={COLORS.textSecondary} />
                      <Text style={styles.addButtonText}>{copy.add}</Text>
                    </TouchableOpacity>
                  )}

                  <TouchableOpacity style={styles.hideTriggers} onPress={() => setShowTriggers(false)}>
                    <Ionicons name="eye-off" size={14} color={COLORS.textMuted} />
                    <Text style={styles.hideTriggersText}>{copy.hide}</Text>
                  </TouchableOpacity>
                </>
              )}
            </View>

            {/* 5. MY PROGRESS */}
            <View style={styles.section}>
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>{copy.progress}</Text>
                <Text style={styles.sectionSubtitle}>{preferredLanguage === 'darija' ? 'مساري' : ''}</Text>
              </View>

              {/* Mood calendar — 30 dots */}
              <View style={styles.moodCalendar}>
                {last30Days.map((day, i) => (
                  <View
                    key={i}
                    style={[
                      styles.moodDot,
                      day.mood
                        ? { backgroundColor: MOOD_COLORS[day.mood] || COLORS.textMuted }
                        : { backgroundColor: 'rgba(240,244,255,0.08)' },
                    ]}
                  />
                ))}
              </View>
              <View style={styles.moodLegend}>
                <View style={styles.legendItem}>
                  <View style={[styles.legendDot, { backgroundColor: COLORS.success }]} />
                  <Text style={styles.legendText}>{copy.good}</Text>
                </View>
                <View style={styles.legendItem}>
                  <View style={[styles.legendDot, { backgroundColor: COLORS.accent }]} />
                  <Text style={styles.legendText}>{copy.heavy}</Text>
                </View>
                <View style={styles.legendItem}>
                  <View style={[styles.legendDot, { backgroundColor: COLORS.danger }]} />
                  <Text style={styles.legendText}>{copy.notOkay}</Text>
                </View>
              </View>
            </View>

            {/* Privacy section */}
            <View style={styles.privacySection}>
              <Ionicons name="shield-checkmark" size={16} color={COLORS.textMuted} />
              <Text style={styles.privacyText}>
                {copy.privacy}
              </Text>
            </View>

            {/* Regenerate */}
            <TouchableOpacity style={styles.regenerateButton} onPress={handleGenerate}>
              <Ionicons name="refresh" size={16} color={COLORS.accent} />
              <Text style={styles.regenerateText}>{copy.regenerate}</Text>
            </TouchableOpacity>

            {/* Delete all */}
            <TouchableOpacity style={styles.deleteAllButton} onPress={handleDeleteAll}>
              <Ionicons name="trash-outline" size={16} color={COLORS.danger} />
              <Text style={styles.deleteAllText}>{copy.deleteAll}</Text>
            </TouchableOpacity>

            <View style={{ height: 40 }} />
          </>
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
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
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
  headerTitle: {
    color: COLORS.text,
    fontSize: SIZES.xxl,
    fontWeight: '700',
    writingDirection: 'rtl',
  },
  content: {
    padding: SIZES.padding,
    paddingBottom: 40,
  },

  // --- Empty State ---
  emptyContainer: {
    alignItems: 'center',
    marginTop: 60,
    gap: 12,
  },
  emptyIcon: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: COLORS.accentDim,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  emptyTitle: {
    color: COLORS.text,
    fontSize: SIZES.xxl,
    fontWeight: '700',
  },
  emptySubtitle: {
    color: COLORS.textSecondary,
    fontSize: SIZES.md,
    textAlign: 'center',
    lineHeight: 24,
    maxWidth: 280,
    marginBottom: 20,
  },
  generateButton: {
    backgroundColor: COLORS.accent,
    paddingHorizontal: 32,
    paddingVertical: 16,
    borderRadius: SIZES.radius,
  },
  generateText: {
    color: COLORS.background,
    fontSize: SIZES.lg,
    fontWeight: '700',
  },

  // --- Generating ---
  generatingContainer: {
    alignItems: 'center',
    marginTop: 80,
    gap: 16,
  },
  generatingText: {
    color: COLORS.text,
    fontSize: SIZES.xl,
    fontWeight: '300',
  },
  generatingSubtext: {
    color: COLORS.textMuted,
    fontSize: SIZES.sm,
  },

  // --- Sections ---
  section: {
    marginBottom: 28,
  },
  sectionHeader: {
    marginBottom: 12,
  },
  sectionTitle: {
    color: COLORS.text,
    fontSize: 22,
    fontWeight: '700',
    writingDirection: 'rtl',
    textAlign: 'right',
  },
  sectionSubtitle: {
    color: COLORS.textMuted,
    fontSize: SIZES.xs,
    textAlign: 'right',
  },
  emptySection: {
    color: COLORS.textMuted,
    fontSize: SIZES.sm,
    textAlign: 'right',
    fontStyle: 'italic',
    paddingVertical: 8,
  },

  // --- Story ---
  storyCard: {
    backgroundColor: COLORS.surface,
    borderRadius: SIZES.radius,
    padding: 20,
    overflow: 'hidden',
  },
  storyBorderAccent: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: 3,
    backgroundColor: COLORS.accent,
  },
  storyText: {
    color: COLORS.text,
    fontSize: SIZES.md,
    lineHeight: 28,
  },
  storyActions: {
    flexDirection: 'row',
    gap: 16,
    marginTop: 14,
    justifyContent: 'flex-end',
  },
  storyActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    padding: 6,
  },
  storyActionText: {
    color: COLORS.textSecondary,
    fontSize: SIZES.xs,
  },
  storyEditContainer: {
    gap: 10,
  },
  storyInput: {
    backgroundColor: COLORS.inputBg,
    borderRadius: SIZES.radiusSm,
    padding: 16,
    color: COLORS.text,
    fontSize: SIZES.md,
    lineHeight: 26,
    minHeight: 120,
    textAlignVertical: 'top',
  },
  storyEditActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
  },
  storyCancel: {
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: SIZES.radiusSm,
    backgroundColor: COLORS.surface,
  },
  storyCancelText: {
    color: COLORS.textSecondary,
    fontSize: SIZES.sm,
    fontWeight: '600',
  },
  storySave: {
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: SIZES.radiusSm,
    backgroundColor: COLORS.accent,
  },
  storySaveText: {
    color: COLORS.background,
    fontSize: SIZES.sm,
    fontWeight: '700',
  },

  // --- List Items ---
  listItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    paddingHorizontal: 4,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(30,45,69,0.5)',
  },
  listItemContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
    paddingRight: 12,
  },
  listDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  listItemText: {
    color: COLORS.text,
    fontSize: SIZES.md,
    lineHeight: 22,
    flex: 1,
  },

  // --- Add Item ---
  addButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 10,
    alignSelf: 'flex-end',
  },
  addButtonText: {
    color: COLORS.textSecondary,
    fontSize: SIZES.xs,
  },
  addItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 8,
  },
  addItemInput: {
    flex: 1,
    backgroundColor: COLORS.inputBg,
    borderRadius: SIZES.radiusSm,
    paddingVertical: 10,
    paddingHorizontal: 14,
    color: COLORS.text,
    fontSize: SIZES.sm,
  },
  addItemConfirm: {
    padding: 6,
  },

  // --- Triggers ---
  triggerLock: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.surface,
    borderRadius: SIZES.radiusSm,
    paddingVertical: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  triggerLockText: {
    color: COLORS.textMuted,
    fontSize: SIZES.sm,
  },
  hideTriggers: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 4,
    paddingVertical: 8,
  },
  hideTriggersText: {
    color: COLORS.textMuted,
    fontSize: SIZES.xs,
  },

  // --- Mood Calendar ---
  moodCalendar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 5,
    marginBottom: 10,
  },
  moodDot: {
    width: 14,
    height: 14,
    borderRadius: 3,
  },
  moodLegend: {
    flexDirection: 'row',
    gap: 16,
    justifyContent: 'flex-end',
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  legendDot: {
    width: 8,
    height: 8,
    borderRadius: 2,
  },
  legendText: {
    color: COLORS.textMuted,
    fontSize: 11,
  },

  // --- Privacy ---
  privacySection: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.surface,
    borderRadius: SIZES.radiusSm,
    padding: 14,
    marginBottom: 16,
  },
  privacyText: {
    color: COLORS.textMuted,
    fontSize: SIZES.xs,
    flex: 1,
    lineHeight: 18,
  },

  // --- Bottom Actions ---
  regenerateButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.accentDim,
    borderRadius: SIZES.radius,
    paddingVertical: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: 'rgba(232,168,124,0.2)',
  },
  regenerateText: {
    color: COLORS.accent,
    fontSize: SIZES.sm,
    fontWeight: '600',
  },
  deleteAllButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 14,
  },
  deleteAllText: {
    color: COLORS.danger,
    fontSize: SIZES.xs,
  },
});
