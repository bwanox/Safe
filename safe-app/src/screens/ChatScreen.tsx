import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  View,
  ScrollView,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  Text,
  TouchableOpacity,
  SafeAreaView,
  StatusBar,
  PanResponder,
  Dimensions,
  Animated,
  Easing,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, SIZES } from '../constants/theme';
import {
  Message,
  sendMessage,
  checkServerHealth,
  buildAnonymousSessionEnvelope,
  buildConsentFlags,
  handleOfflineCrisis,
} from '../services/api';
import { detectCrisisLevel, detectAnxiety, detectHarmfulDecision, CrisisLevel, HarmfulDecisionResult } from '../utils/crisisDetector';
import { findRelevantLegalEntries } from '../constants/legalKnowledge';
import MessageBubble from '../components/MessageBubble';
import ChatInput from '../components/ChatInput';
import TypingIndicator from '../components/TypingIndicator';
import SafetyCard from '../components/SafetyCard';
import Sidebar from '../components/Sidebar';
import Atmosphere from '../components/Atmosphere';
import {
  saveSession,
  getActiveSession,
  saveLastCrisis,
  Session,
  getTrustedContacts,
  getDynamicGreeting,
  saveLastOpenDate,
  saveLastSessionLevel,
  getUserCode,
  getBetaAccess,
  getSettings,
  UserProfile,
} from '../services/storage';
import { scheduleMorningCheckIn } from '../services/notifications';
import { triggerTrustedCircleAlert } from '../components/TrustedCircleManager';
import { haptic } from '../utils/haptics';
import { useAppLanguage } from '../context/AppLanguageContext';

function generateId(): string {
  return Date.now().toString(36) + Math.random().toString(36).substring(2);
}

function makeWelcomeMessage(content: string): Message {
  return {
    id: 'welcome',
    role: 'assistant',
    content,
    timestamp: Date.now(),
  };
}

interface Props {
  onOpenSettings: () => void;
  onOpenTrustedCircle: () => void;
  onOpenBreathing: () => void;
  onOpenMood: () => void;
  onOpenLegalCase: () => void;
  onOpenScale: (category?: HarmfulDecisionResult['category']) => void;
  onOpenMemory: () => void;
  preMessage?: string;
  onPreMessageConsumed?: () => void;
  userProfile: UserProfile | null;
}

export default function ChatScreen({
  onOpenSettings,
  onOpenTrustedCircle,
  onOpenBreathing,
  onOpenMood,
  onOpenLegalCase,
  onOpenScale,
  onOpenMemory,
  preMessage,
  onPreMessageConsumed,
  userProfile,
}: Props) {
  const { preferredLanguage } = useAppLanguage();
  const sessionIdRef = useRef<string>(generateId());
  const [messages, setMessages] = useState<Message[]>([]);
  const [isTyping, setIsTyping] = useState(false);
  const [isStreaming, setIsStreaming] = useState(false);
  const [streamingMessageId, setStreamingMessageId] = useState<string | null>(null);
  const [showSafetyCard, setShowSafetyCard] = useState(false);
  const [currentCrisisLevel, setCurrentCrisisLevel] = useState<CrisisLevel>('GREEN');
  const [serverConnected, setServerConnected] = useState<boolean | null>(null);
  const [apiUrl, setApiUrl] = useState<string | undefined>(undefined);
  const [showBreathingSuggestion, setShowBreathingSuggestion] = useState(false);
  const [showLegalCaseSuggestion, setShowLegalCaseSuggestion] = useState(false);
  const [showScaleSuggestion, setShowScaleSuggestion] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [userCode, setUserCode] = useState('');
  const [scaleCategory, setScaleCategory] = useState<HarmfulDecisionResult['category']>(null);
  const redCrisisStartRef = useRef<number | null>(null);
  const scrollViewRef = useRef<ScrollView>(null);

  const headerSubtitle =
    currentCrisisLevel === 'RED'
      ? 'stay with this moment'
      : currentCrisisLevel === 'YELLOW'
        ? 'slow, steady, present'
        : preferredLanguage === 'english'
          ? 'english-first support'
          : preferredLanguage === 'french'
            ? 'support en francais'
            : 'darija-first support';

  // Animation values
  const headerAnim = useRef(new Animated.Value(0)).current;
  const inputAnim = useRef(new Animated.Value(1)).current;
  const suggestionAnims = useRef({
    breathing: new Animated.Value(0),
    scale: new Animated.Value(0),
    legal: new Animated.Value(0),
  }).current;

  useEffect(() => {
    checkConnection();
    loadPreviousSession();
    saveLastOpenDate();
    getUserCode().then((code) => code && setUserCode(code));

    // Header entrance animation
    Animated.timing(headerAnim, {
      toValue: 1,
      duration: 400,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();

  }, []);

  // Edge swipe to open sidebar
  const edgePanResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: (evt) => evt.nativeEvent.pageX < 20,
      onMoveShouldSetPanResponder: (evt, gesture) =>
        evt.nativeEvent.pageX < 30 && gesture.dx > 10 && Math.abs(gesture.dy) < Math.abs(gesture.dx),
      onPanResponderRelease: (_, gesture) => {
        if (gesture.dx > 50 || gesture.vx > 0.5) {
          setSidebarOpen(true);
        }
      },
    })
  ).current;

  // Handle pre-messages from other screens
  useEffect(() => {
    if (preMessage === '__breathing_done__') {
      const breathMsg: Message = {
        id: generateId(),
        role: 'assistant',
        content: 'Hssen shwiya? 🤍\n\nحسن شوية؟',
        timestamp: Date.now(),
      };
      setMessages((prev) => [...prev, breathMsg]);
      onPreMessageConsumed?.();
    } else if (preMessage) {
      onPreMessageConsumed?.();
    }
  }, [preMessage]);

  // Trusted circle trigger — 5min RED crisis without resolution
  useEffect(() => {
    if (currentCrisisLevel === 'RED') {
      if (!redCrisisStartRef.current) {
        redCrisisStartRef.current = Date.now();
      }
      const timer = setTimeout(async () => {
        const contacts = await getTrustedContacts();
        if (contacts.length > 0 && currentCrisisLevel === 'RED') {
          triggerTrustedCircleAlert();
        }
      }, 5 * 60 * 1000);
      return () => clearTimeout(timer);
    } else {
      redCrisisStartRef.current = null;
    }
  }, [currentCrisisLevel]);

  // Auto-save session on message changes
  useEffect(() => {
    if (messages.length > 1) {
      const session: Session = {
        id: sessionIdRef.current,
        messages,
        crisisLevel: currentCrisisLevel,
        createdAt: messages[0]?.timestamp || Date.now(),
        updatedAt: Date.now(),
      };
      saveSession(session);
      saveLastSessionLevel(currentCrisisLevel);
    }
  }, [messages, currentCrisisLevel]);

  const loadPreviousSession = async () => {
    const prev = await getActiveSession();
    if (prev && prev.messages.length > 1) {
      setMessages(prev.messages);
      sessionIdRef.current = prev.id;
    } else {
      const settings = await getSettings();
      const greeting = await getDynamicGreeting(settings.preferredLanguage || 'darija');
      setMessages([makeWelcomeMessage(greeting)]);
    }
  };

  const handleNewChat = async () => {
    sessionIdRef.current = generateId();
    await saveLastSessionLevel(currentCrisisLevel);
    const settings = await getSettings();
    const greeting = await getDynamicGreeting(settings.preferredLanguage || 'darija');
    setMessages([makeWelcomeMessage(greeting)]);
    setCurrentCrisisLevel('GREEN');
    setShowSafetyCard(false);
  };

  const checkConnection = async () => {
    const connected = await checkServerHealth(apiUrl);
    setServerConnected(connected);
  };

  const scrollToBottom = useCallback(() => {
    setTimeout(() => {
      scrollViewRef.current?.scrollToEnd({ animated: true });
    }, 100);
  }, []);

  const handleSend = async (text: string) => {
    haptic.light();
    const crisisResult = detectCrisisLevel(text);
    setCurrentCrisisLevel(crisisResult.level);

    // Check for anxiety keywords → suggest breathing
    if (detectAnxiety(text)) {
      setShowBreathingSuggestion(true);
      Animated.spring(suggestionAnims.breathing, {
        toValue: 1,
        friction: 8,
        tension: 100,
        useNativeDriver: true,
      }).start();
    }

    // Check for legal context → suggest case builder
    const legalResult = findRelevantLegalEntries(text);
    if (legalResult.detected) {
      setShowLegalCaseSuggestion(true);
      Animated.spring(suggestionAnims.legal, {
        toValue: 1,
        friction: 8,
        tension: 100,
        useNativeDriver: true,
      }).start();
    }

    // Check for harmful decision patterns → suggest الميزان
    const harmfulResult = detectHarmfulDecision(text);
    if (harmfulResult.detected) {
      setScaleCategory(harmfulResult.category);
      setShowScaleSuggestion(true);
      Animated.spring(suggestionAnims.scale, {
        toValue: 1,
        friction: 8,
        tension: 100,
        useNativeDriver: true,
      }).start();
    }

    const userMessage: Message = {
      id: generateId(),
      role: 'user',
      content: text,
      timestamp: Date.now(),
      crisisLevel: crisisResult.level,
    };

    setMessages((prev) => [...prev, userMessage]);
    scrollToBottom();
    setIsTyping(true);

    const conversationHistory = messages
      .filter((m) => m.id !== 'welcome')
      .map((m) => ({ role: m.role, content: m.content }));
    conversationHistory.push({ role: 'user', content: text });

    let legalContext: string | undefined;
    if (legalResult.detected) {
      legalContext = `Legal keywords detected: ${legalResult.keywords.join(', ')}. Use RAG database for actual law articles.`;
    }

    const assistantMessageId = generateId();
    const assistantMessage: Message = {
      id: assistantMessageId,
      role: 'assistant',
      content: '',
      timestamp: Date.now(),
    };

    setMessages((prev) => [...prev, assistantMessage]);
    setStreamingMessageId(assistantMessageId);
    setIsTyping(false);
    setIsStreaming(true);

    try {
      await sendMessage(
        {
          message: text,
          conversationHistory,
          crisisLevel: crisisResult.level,
          legalContext,
          userProfile: userProfile
            ? {
                nickname: userProfile.nickname,
                gender: userProfile.gender,
                age: userProfile.age,
                context: userProfile.context,
                isMinor: userProfile.isMinor,
              }
            : null,
          session: buildAnonymousSessionEnvelope(userCode || sessionIdRef.current, preferredLanguage),
          consents: buildConsentFlags(await getBetaAccess()),
        },
        // onChunk
        (chunk: string) => {
          setMessages((prev) => {
            return prev.map((m) =>
              m.id === assistantMessageId
                ? { ...m, content: m.content + chunk }
                : m
            );
          });
          scrollToBottom();
        },
        // onDone
        () => {
          setIsStreaming(false);
          setStreamingMessageId(null);
          if (crisisResult.level === 'RED') {
            setTimeout(() => setShowSafetyCard(true), 1000);
            saveLastCrisis('RED', Date.now());
            scheduleMorningCheckIn('RED');
          } else if (crisisResult.level === 'YELLOW') {
            saveLastCrisis('YELLOW', Date.now());
            scheduleMorningCheckIn('YELLOW');
          }
        },
        // onError
        async (error: string) => {
          const offlineContent = await handleOfflineCrisis(crisisResult.level, preferredLanguage);
          const fallbackText = offlineContent
            ? `${offlineContent.message}\n\n${offlineContent.grounding.slice(0, 2).map((step, index) => `${index + 1}. ${step}`).join('\n')}`
            : 'Connection is unstable right now. SAFE can still offer offline grounding, but it cannot replace urgent human help.\n\nIla knti f khatar daba, 3ayet l emergency service lli qrib lik.';

          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantMessageId
                ? {
                    ...m,
                    content: fallbackText,
                  }
                : m
            )
          );
          setIsStreaming(false);
          setStreamingMessageId(null);
          console.error('Chat error:', error);
        },
        apiUrl
      );
    } catch (error: any) {
      setIsStreaming(false);
      setStreamingMessageId(null);
      setIsTyping(false);
      console.error('handleSend failed:', error);
    }
  };

  const isEmptyChat = messages.length <= 1 && messages[0]?.id === 'welcome' && !messages[0]?.content;

  const renderMessage = ({ item, index }: { item: Message; index: number }) => {
    const prevMessage = index > 0 ? messages[index - 1] : null;
    const showTimestamp = !prevMessage || 
      (item.timestamp - prevMessage.timestamp > 5 * 60 * 1000);

    return (
      <MessageBubble
        message={item}
        isStreaming={isStreaming && item.id === streamingMessageId}
        showTimestamp={showTimestamp}
      />
    );
  };

  return (
    <SafeAreaView style={styles.safeArea} {...edgePanResponder.panHandlers}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.background} />
      <Atmosphere intensity={currentCrisisLevel === 'RED' ? 'deep' : 'medium'} />
      <KeyboardAvoidingView
        style={styles.container}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 0}
      >
        {/* Header — hamburger left, quick actions right */}
        <Animated.View
          style={[
            styles.header,
            {
              opacity: headerAnim,
              transform: [{ translateY: headerAnim.interpolate({ inputRange: [0, 1], outputRange: [-20, 0] }) }],
            },
          ]}
        >
          <TouchableOpacity onPress={() => setSidebarOpen(true)} style={styles.hamburgerButton}>
            <Ionicons name="menu" size={24} color={COLORS.accent} />
          </TouchableOpacity>
          <View style={styles.headerCenter}>
            <Text style={styles.headerTitle}>SAFE</Text>
            <Text style={styles.headerSubtitle}>{headerSubtitle}</Text>
          </View>
          <View style={styles.headerRight}>
            <TouchableOpacity onPress={handleNewChat} style={styles.headerButton}>
              <Ionicons name="add" size={22} color={COLORS.textMuted} />
            </TouchableOpacity>
            <TouchableOpacity onPress={onOpenSettings} style={styles.headerButton}>
              <Ionicons name="settings-outline" size={20} color={COLORS.textMuted} />
            </TouchableOpacity>
          </View>
        </Animated.View>

        {/* Messages */}
        {!isEmptyChat && (
          <ScrollView
            ref={scrollViewRef}
            contentContainerStyle={styles.messageList}
            showsVerticalScrollIndicator={false}
            onContentSizeChange={scrollToBottom}
          >
            {messages.map((item, index) => (
              <View key={item.id}>
                {renderMessage({ item, index })}
              </View>
            ))}
          </ScrollView>
        )}

        {/* Typing indicator */}
        {isTyping && <TypingIndicator />}

        {/* Safety card */}
        {showSafetyCard && (
          <SafetyCard
            onDismiss={() => setShowSafetyCard(false)}
            onOpenSettings={onOpenSettings}
            onOpenTrustedCircle={onOpenTrustedCircle}
            preferredLanguage={preferredLanguage}
          />
        )}

        {/* Suggestion bars */}
        {showBreathingSuggestion && (
          <Animated.View
            style={[
              styles.suggestionBar,
              {
                opacity: suggestionAnims.breathing,
                transform: [{ translateY: suggestionAnims.breathing.interpolate({ inputRange: [0, 1], outputRange: [20, 0] }) }],
              },
            ]}
          >
            <TouchableOpacity
              style={styles.suggestionButton}
              onPress={() => {
                setShowBreathingSuggestion(false);
                onOpenBreathing();
              }}
            >
              <Ionicons name="leaf" size={16} color={COLORS.success} />
              <Text style={styles.suggestionText}>
                {preferredLanguage === 'english'
                  ? 'Take a breath'
                  : preferredLanguage === 'french'
                    ? 'Respire un peu'
                    : 'Rta7 shwiya — Breathing'}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => {
              Animated.timing(suggestionAnims.breathing, {
                toValue: 0,
                duration: 200,
                useNativeDriver: true,
              }).start(() => setShowBreathingSuggestion(false));
            }}>
              <Ionicons name="close" size={18} color={COLORS.textMuted} />
            </TouchableOpacity>
          </Animated.View>
        )}

        {showScaleSuggestion && !showBreathingSuggestion && (
          <Animated.View
            style={[
              styles.suggestionBar,
              {
                opacity: suggestionAnims.scale,
                transform: [{ translateY: suggestionAnims.scale.interpolate({ inputRange: [0, 1], outputRange: [20, 0] }) }],
              },
            ]}
          >
            <TouchableOpacity
              style={styles.suggestionButton}
              onPress={() => {
                setShowScaleSuggestion(false);
                onOpenScale(scaleCategory);
              }}
            >
              <Text style={{ fontSize: 14 }}>⚖️</Text>
              <Text style={styles.suggestionText}>
                {preferredLanguage === 'english'
                  ? 'Analyze this situation'
                  : preferredLanguage === 'french'
                    ? 'Analyser la situation'
                    : '7llel wad3iytek — Analyze'}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => {
              Animated.timing(suggestionAnims.scale, {
                toValue: 0,
                duration: 200,
                useNativeDriver: true,
              }).start(() => setShowScaleSuggestion(false));
            }}>
              <Ionicons name="close" size={18} color={COLORS.textMuted} />
            </TouchableOpacity>
          </Animated.View>
        )}

        {showLegalCaseSuggestion && !showBreathingSuggestion && !showScaleSuggestion && (
          <Animated.View
            style={[
              styles.suggestionBar,
              {
                opacity: suggestionAnims.legal,
                transform: [{ translateY: suggestionAnims.legal.interpolate({ inputRange: [0, 1], outputRange: [20, 0] }) }],
              },
            ]}
          >
            <TouchableOpacity
              style={styles.suggestionButton}
              onPress={() => {
                setShowLegalCaseSuggestion(false);
                onOpenLegalCase();
              }}
            >
              <Ionicons name="document-text" size={16} color={COLORS.primary} />
              <Text style={styles.suggestionText}>
                {preferredLanguage === 'english'
                  ? 'Document this situation'
                  : preferredLanguage === 'french'
                    ? 'Documenter cette situation'
                    : '9ayed had lmawqif'}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => {
              Animated.timing(suggestionAnims.legal, {
                toValue: 0,
                duration: 200,
                useNativeDriver: true,
              }).start(() => setShowLegalCaseSuggestion(false));
            }}>
              <Ionicons name="close" size={18} color={COLORS.textMuted} />
            </TouchableOpacity>
          </Animated.View>
        )}

        {/* Input */}
        <ChatInput onSend={handleSend} disabled={isStreaming || isTyping} preferredLanguage={preferredLanguage} />
      </KeyboardAvoidingView>

      {/* Sidebar */}
      <Sidebar
        visible={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        userCode={userCode}
        crisisLevel={currentCrisisLevel}
        onOpenMemory={onOpenMemory}
        onOpenScale={() => onOpenScale()}
        onOpenLegalCase={onOpenLegalCase}
        onOpenBreathing={onOpenBreathing}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  container: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SIZES.padding,
    paddingTop: 12,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    backgroundColor: 'rgba(7, 17, 31, 0.58)',
  },
  hamburgerButton: {
    padding: 4,
    width: 32,
  },
  headerCenter: {
    alignItems: 'center',
    flex: 1,
  },
  headerTitle: {
    color: COLORS.text,
    fontSize: 18,
    fontWeight: '700',
    letterSpacing: 1.3,
  },
  headerSubtitle: {
    color: COLORS.textMuted,
    fontSize: 11,
    textTransform: 'uppercase',
    letterSpacing: 0.9,
    marginTop: 2,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    width: 88,
    justifyContent: 'flex-end',
  },
  headerButton: {
    padding: 4,
  },
  messageList: {
    paddingVertical: 16,
    flexGrow: 1,
    paddingBottom: 18,
  },
  suggestionBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SIZES.padding,
    paddingVertical: 12,
    marginHorizontal: SIZES.padding,
    marginBottom: 8,
    backgroundColor: COLORS.surfaceGlass,
    borderTopWidth: 1,
    borderTopColor: COLORS.borderStrong,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 20,
  },
  suggestionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  suggestionText: {
    color: COLORS.textSecondary,
    fontSize: SIZES.sm,
  },
});
