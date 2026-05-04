import AsyncStorage from '@react-native-async-storage/async-storage';
import { Message } from './api';

const KEYS = {
  SESSIONS: 'safe_sessions',
  ACTIVE_SESSION: 'safe_active_session',
  USER_CODE: 'safe_user_code',
  USER_PROFILE: 'safe_user_profile',
  BETA_ACCESS: 'safe_beta_access',
  SETTINGS: 'safe_settings',
  ONBOARDING_DONE: 'safe_onboarding_done',
  LAST_CRISIS: 'safe_last_crisis',
  MOOD_ENTRIES: 'safe_mood_entries',
  TRUSTED_CONTACTS: 'safe_trusted_contacts',
  LEGAL_CASES: 'safe_legal_cases',
  CASE_EVIDENCE: 'safe_case_evidence',
  CASE_TIMELINE: 'safe_case_timeline',
  CASE_PIN_HASH: 'safe_case_pin_hash',
  VOICE_NOTICE_SHOWN: 'safe_voice_notice_shown',
  MEMORY_PROFILE: 'safe_memory_profile',
  LAST_OPEN_DATE: 'safe_last_open_date',
  LAST_SESSION_LEVEL: 'safe_last_session_level',
  USER_LOCATION: 'safe_user_location',
  LEGAL_ANALYSIS_REMAINING: 'safe_legal_analysis_remaining',
  LEGAL_ANALYSIS_RESET: 'safe_legal_analysis_reset',
  CRISIS_MEMORY: 'safe_crisis_memory',
  LAST_RED_SESSION: 'safe_last_red_session',
  FOLLOW_UP_SENT: 'safe_follow_up_sent',
};

export interface Session {
  id: string;
  messages: Message[];
  crisisLevel: 'GREEN' | 'YELLOW' | 'RED';
  createdAt: number;
  updatedAt: number;
}

export interface AppSettings {
  notificationsEnabled: boolean;
  userCode: string | null;
  preferredLanguage: SupportedAppLanguage;
}

export type SupportedAppLanguage = 'darija' | 'french' | 'english';

export interface BetaAccessRecord {
  isAdult: boolean;
  region: 'morocco';
  preferredLanguage: SupportedAppLanguage;
  cloudProcessingConsent: boolean;
  localStorageConsent: boolean;
  telemetryConsent: boolean;
  legalInfoConsent: boolean;
  acceptedAt: number;
}

export interface UserProfile {
  nickname: string;
  gender: 'male' | 'female' | 'other' | '';
  age: string; // stored as string for empty state
  context: string; // what SAFE should know about their situation
  isMinor: boolean; // true when age < 18, set during onboarding
  createdAt: number;
}

const DEFAULT_SETTINGS: AppSettings = {
  notificationsEnabled: true,
  userCode: null,
  preferredLanguage: 'darija',
};

// --- Sessions ---

export async function saveSession(session: Session): Promise<void> {
  try {
    const sessions = await getAllSessions();
    const idx = sessions.findIndex((s) => s.id === session.id);
    if (idx >= 0) {
      sessions[idx] = session;
    } else {
      sessions.push(session);
    }
    await AsyncStorage.setItem(KEYS.SESSIONS, JSON.stringify(sessions));
    await AsyncStorage.setItem(KEYS.ACTIVE_SESSION, session.id);
  } catch (e) {
    console.error('Failed to save session:', e);
  }
}

export async function getAllSessions(): Promise<Session[]> {
  try {
    const raw = await AsyncStorage.getItem(KEYS.SESSIONS);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export async function getActiveSession(): Promise<Session | null> {
  try {
    const activeId = await AsyncStorage.getItem(KEYS.ACTIVE_SESSION);
    if (!activeId) return null;
    const sessions = await getAllSessions();
    return sessions.find((s) => s.id === activeId) || null;
  } catch {
    return null;
  }
}

export async function deleteAllData(): Promise<void> {
  try {
    await AsyncStorage.multiRemove([
      KEYS.SESSIONS,
      KEYS.ACTIVE_SESSION,
      KEYS.USER_CODE,
      KEYS.USER_PROFILE,
      KEYS.BETA_ACCESS,
      KEYS.SETTINGS,
      KEYS.ONBOARDING_DONE,
      KEYS.LAST_CRISIS,
      KEYS.MOOD_ENTRIES,
      KEYS.TRUSTED_CONTACTS,
      KEYS.LEGAL_CASES,
      KEYS.CASE_EVIDENCE,
      KEYS.CASE_TIMELINE,
      KEYS.CASE_PIN_HASH,
      KEYS.VOICE_NOTICE_SHOWN,
      KEYS.MEMORY_PROFILE,
      KEYS.LAST_OPEN_DATE,
      KEYS.LAST_SESSION_LEVEL,
      KEYS.USER_LOCATION,
      KEYS.LEGAL_ANALYSIS_REMAINING,
      KEYS.LEGAL_ANALYSIS_RESET,
      KEYS.CRISIS_MEMORY,
      KEYS.LAST_RED_SESSION,
      KEYS.FOLLOW_UP_SENT,
    ]);
  } catch (e) {
    console.error('Failed to delete data:', e);
  }
}

// --- Last crisis tracking for follow-up ---

export async function saveLastCrisis(level: 'YELLOW' | 'RED', timestamp: number): Promise<void> {
  try {
    await AsyncStorage.setItem(KEYS.LAST_CRISIS, JSON.stringify({ level, timestamp }));
  } catch (e) {
    console.error('Failed to save crisis:', e);
  }
}

export async function getLastCrisis(): Promise<{ level: string; timestamp: number } | null> {
  try {
    const raw = await AsyncStorage.getItem(KEYS.LAST_CRISIS);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export async function clearLastCrisis(): Promise<void> {
  try {
    await AsyncStorage.removeItem(KEYS.LAST_CRISIS);
  } catch (e) {
    console.error('Failed to clear crisis:', e);
  }
}

// --- Settings ---

export async function getSettings(): Promise<AppSettings> {
  try {
    const raw = await AsyncStorage.getItem(KEYS.SETTINGS);
    return raw ? { ...DEFAULT_SETTINGS, ...JSON.parse(raw) } : DEFAULT_SETTINGS;
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export async function saveSettings(settings: Partial<AppSettings>): Promise<void> {
  try {
    const current = await getSettings();
    await AsyncStorage.setItem(KEYS.SETTINGS, JSON.stringify({ ...current, ...settings }));
  } catch (e) {
    console.error('Failed to save settings:', e);
  }
}

// --- User Profile ---

export async function saveUserProfile(profile: Omit<UserProfile, 'createdAt'>): Promise<void> {
  try {
    const toSave: UserProfile = { ...profile, createdAt: Date.now() };
    await AsyncStorage.setItem(KEYS.USER_PROFILE, JSON.stringify(toSave));
  } catch (e) {
    console.error('Failed to save user profile:', e);
  }
}

// --- Beta access / consent gate ---

export async function saveBetaAccess(record: BetaAccessRecord): Promise<void> {
  try {
    await AsyncStorage.setItem(KEYS.BETA_ACCESS, JSON.stringify(record));
    await saveSettings({ preferredLanguage: record.preferredLanguage });
  } catch (e) {
    console.error('Failed to save beta access:', e);
  }
}

export async function getBetaAccess(): Promise<BetaAccessRecord | null> {
  try {
    const raw = await AsyncStorage.getItem(KEYS.BETA_ACCESS);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export async function clearBetaAccess(): Promise<void> {
  try {
    await AsyncStorage.removeItem(KEYS.BETA_ACCESS);
  } catch (e) {
    console.error('Failed to clear beta access:', e);
  }
}

export async function getUserProfile(): Promise<UserProfile | null> {
  try {
    const val = await AsyncStorage.getItem(KEYS.USER_PROFILE);
    return val ? JSON.parse(val) : null;
  } catch {
    return null;
  }
}

export async function hasUserProfile(): Promise<boolean> {
  const p = await getUserProfile();
  return !!(p && p.nickname.trim());
}

// --- Onboarding ---

export async function isOnboardingDone(): Promise<boolean> {
  try {
    const val = await AsyncStorage.getItem(KEYS.ONBOARDING_DONE);
    return val === 'true';
  } catch {
    return false;
  }
}

export async function setOnboardingDone(): Promise<void> {
  try {
    await AsyncStorage.setItem(KEYS.ONBOARDING_DONE, 'true');
  } catch (e) {
    console.error('Failed to save onboarding:', e);
  }
}

// --- Anonymous user code ---

export async function getUserCode(): Promise<string | null> {
  try {
    return await AsyncStorage.getItem(KEYS.USER_CODE);
  } catch {
    return null;
  }
}

export async function saveUserCode(code: string): Promise<void> {
  try {
    await AsyncStorage.setItem(KEYS.USER_CODE, code);
  } catch (e) {
    console.error('Failed to save user code:', e);
  }
}

export function generateUserCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 8; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

// --- Mood Entries ---

export type MoodLevel = 'good' | 'heavy' | 'not_okay';

export interface MoodEntry {
  date: string; // YYYY-MM-DD
  mood: MoodLevel;
  timestamp: number;
}

export async function saveMoodEntry(entry: MoodEntry): Promise<void> {
  try {
    const entries = await getMoodEntries();
    const idx = entries.findIndex((e) => e.date === entry.date);
    if (idx >= 0) {
      entries[idx] = entry;
    } else {
      entries.push(entry);
    }
    // Keep last 90 days
    const cutoff = Date.now() - 90 * 24 * 60 * 60 * 1000;
    const filtered = entries.filter((e) => e.timestamp > cutoff);
    await AsyncStorage.setItem(KEYS.MOOD_ENTRIES, JSON.stringify(filtered));
  } catch (e) {
    console.error('Failed to save mood:', e);
  }
}

export async function getMoodEntries(): Promise<MoodEntry[]> {
  try {
    const raw = await AsyncStorage.getItem(KEYS.MOOD_ENTRIES);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export async function getRecentMoodStreak(): Promise<{ count: number; mood: MoodLevel } | null> {
  try {
    const entries = await getMoodEntries();
    if (entries.length < 2) return null;
    const sorted = entries.sort((a, b) => b.timestamp - a.timestamp);
    const latest = sorted[0];
    if (latest.mood === 'good') return null;
    let count = 1;
    for (let i = 1; i < sorted.length && i < 7; i++) {
      if (sorted[i].mood === 'heavy' || sorted[i].mood === 'not_okay') {
        count++;
      } else {
        break;
      }
    }
    return count >= 3 ? { count, mood: latest.mood } : null;
  } catch {
    return null;
  }
}

// --- Trusted Contacts ---

export interface TrustedContact {
  id: string;
  name: string;
  phone: string;
}

export async function getTrustedContacts(): Promise<TrustedContact[]> {
  try {
    const raw = await AsyncStorage.getItem(KEYS.TRUSTED_CONTACTS);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export async function saveTrustedContacts(contacts: TrustedContact[]): Promise<void> {
  try {
    await AsyncStorage.setItem(KEYS.TRUSTED_CONTACTS, JSON.stringify(contacts.slice(0, 2)));
  } catch (e) {
    console.error('Failed to save contacts:', e);
  }
}

// --- Legal Cases ---

export interface LegalCase {
  id: string;
  createdAt: number;
  description: string;
  date: string;
  involvedParties: string;
  hasEvidence: boolean;
  contactedSince: boolean;
  feelingSafe: boolean;
  htmlContent: string;
  // Enhanced fields
  witnesses?: string;
  priorThreats?: string;
  evidenceAgainst?: string;
}

export async function saveLegalCase(legalCase: LegalCase): Promise<void> {
  try {
    const cases = await getLegalCases();
    const idx = cases.findIndex((c) => c.id === legalCase.id);
    if (idx >= 0) {
      cases[idx] = legalCase;
    } else {
      cases.push(legalCase);
    }
    await AsyncStorage.setItem(KEYS.LEGAL_CASES, JSON.stringify(cases));
  } catch (e) {
    console.error('Failed to save legal case:', e);
  }
}

export async function getLegalCases(): Promise<LegalCase[]> {
  try {
    const raw = await AsyncStorage.getItem(KEYS.LEGAL_CASES);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

// --- Evidence ---

export type EvidenceTag = 'threat' | 'harassment' | 'contact' | 'manipulation' | 'context' | 'protective';
export type EvidenceRelevance = 'HIGH' | 'MEDIUM' | 'LOW';
export type EvidenceType = 'image' | 'audio' | 'document' | 'video' | 'chat';

export interface ParsedMessage {
  sender: 'them' | 'user' | 'unknown';
  content: string;
  timestamp: string | null;
  isVoiceNote: boolean;
  tags?: string[];
}

export interface EvidenceItem {
  id: string;
  type: EvidenceType;
  uri: string;
  fileName: string;
  mimeType?: string;
  description: string;
  tag: EvidenceTag;
  relevance: EvidenceRelevance;
  safeAssessment: string;
  createdAt: number;
  linkedQuestionKey?: string;
  linkedTimelineId?: string;
  isConversation?: boolean;
  parsedMessages?: ParsedMessage[];
  conversationPlatform?: string;
  analysisComplete?: boolean;
  analysisSummary?: string;
  threatLevel?: 'HIGH' | 'MEDIUM' | 'LOW' | 'NONE';
}

export const EVIDENCE_TAG_META: Record<EvidenceTag, { emoji: string; label: string; color: string }> = {
  threat: { emoji: '\ud83d\udd34', label: 'Ta7did', color: '#E85858' },
  harassment: { emoji: '\ud83d\udfe0', label: 'Tad9iy9', color: '#E8A87C' },
  contact: { emoji: '\ud83d\udd35', label: 'Dalil', color: '#6B8FD4' },
  manipulation: { emoji: '\ud83d\udfe1', label: 'Tla3ob', color: '#E8C84A' },
  context: { emoji: '\u26aa', label: 'Si9', color: '#8899BB' },
  protective: { emoji: '\ud83d\udfe2', label: '7imaya', color: '#52B788' },
};

export async function getEvidence(): Promise<EvidenceItem[]> {
  try {
    const raw = await AsyncStorage.getItem(KEYS.CASE_EVIDENCE);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export async function saveEvidence(items: EvidenceItem[]): Promise<void> {
  try {
    await AsyncStorage.setItem(KEYS.CASE_EVIDENCE, JSON.stringify(items));
  } catch (e) {
    console.error('Failed to save evidence:', e);
  }
}

export async function addEvidenceItem(item: EvidenceItem): Promise<void> {
  const items = await getEvidence();
  items.push(item);
  await saveEvidence(items);
}

export async function updateEvidenceItem(id: string, updates: Partial<EvidenceItem>): Promise<void> {
  const items = await getEvidence();
  const idx = items.findIndex((i) => i.id === id);
  if (idx >= 0) {
    items[idx] = { ...items[idx], ...updates };
    await saveEvidence(items);
  }
}

export async function deleteEvidenceItem(id: string): Promise<void> {
  const items = await getEvidence();
  await saveEvidence(items.filter((i) => i.id !== id));
}

// --- Timeline ---

export interface TimelineEntry {
  id: string;
  date: number;
  description: string;
  category: 'incident' | 'evidence' | 'legal' | 'contact' | 'analysis' | 'manual';
  source: 'auto' | 'manual' | 'chat' | 'scale';
  linkedEvidenceIds: string[];
  createdAt: number;
}

export async function getTimeline(): Promise<TimelineEntry[]> {
  try {
    const raw = await AsyncStorage.getItem(KEYS.CASE_TIMELINE);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export async function saveTimeline(entries: TimelineEntry[]): Promise<void> {
  try {
    await AsyncStorage.setItem(KEYS.CASE_TIMELINE, JSON.stringify(entries));
  } catch (e) {
    console.error('Failed to save timeline:', e);
  }
}

export async function addTimelineEntry(entry: TimelineEntry): Promise<void> {
  const entries = await getTimeline();
  if (entries.some((e) => e.id === entry.id)) return;
  entries.push(entry);
  await saveTimeline(entries);
}

export async function deleteTimelineEntriesForEvidence(evidenceId: string): Promise<void> {
  const entries = await getTimeline();
  await saveTimeline(entries.filter((e) => !e.linkedEvidenceIds?.includes(evidenceId)));
}

export async function deleteTimelineEntry(id: string): Promise<void> {
  const entries = await getTimeline();
  await saveTimeline(entries.filter((e) => e.id !== id));
}

// --- Case PIN ---

export async function getCasePinHash(): Promise<string | null> {
  try {
    return await AsyncStorage.getItem(KEYS.CASE_PIN_HASH);
  } catch {
    return null;
  }
}

export async function saveCasePinHash(hash: string): Promise<void> {
  try {
    await AsyncStorage.setItem(KEYS.CASE_PIN_HASH, hash);
  } catch (e) {
    console.error('Failed to save PIN hash:', e);
  }
}

export async function deleteAllCaseData(): Promise<void> {
  try {
    await AsyncStorage.multiRemove([
      KEYS.LEGAL_CASES,
      KEYS.CASE_EVIDENCE,
      KEYS.CASE_TIMELINE,
      KEYS.CASE_PIN_HASH,
    ]);
  } catch (e) {
    console.error('Failed to delete case data:', e);
  }
}

// --- Voice Notice ---

export async function isVoiceNoticeShown(): Promise<boolean> {
  try {
    return (await AsyncStorage.getItem(KEYS.VOICE_NOTICE_SHOWN)) === 'true';
  } catch {
    return false;
  }
}

export async function setVoiceNoticeShown(): Promise<void> {
  try {
    await AsyncStorage.setItem(KEYS.VOICE_NOTICE_SHOWN, 'true');
  } catch (e) {
    console.error('Failed to save voice notice:', e);
  }
}

// --- Dynamic Greeting ---

export async function getLastOpenDate(): Promise<number | null> {
  try {
    const raw = await AsyncStorage.getItem(KEYS.LAST_OPEN_DATE);
    return raw ? parseInt(raw, 10) : null;
  } catch {
    return null;
  }
}

export async function saveLastOpenDate(): Promise<void> {
  try {
    await AsyncStorage.setItem(KEYS.LAST_OPEN_DATE, Date.now().toString());
  } catch (e) {
    console.error('Failed to save last open date:', e);
  }
}

export async function getLastSessionLevel(): Promise<string | null> {
  try {
    return await AsyncStorage.getItem(KEYS.LAST_SESSION_LEVEL);
  } catch {
    return null;
  }
}

export async function saveLastSessionLevel(level: string): Promise<void> {
  try {
    await AsyncStorage.setItem(KEYS.LAST_SESSION_LEVEL, level);
  } catch (e) {
    console.error('Failed to save last session level:', e);
  }
}

export async function getDynamicGreeting(preferredLanguage: SupportedAppLanguage = 'darija'): Promise<string> {
  try {
    const [lastOpenDate, lastLevel, moods, sessions] = await Promise.all([
      getLastOpenDate(),
      getLastSessionLevel(),
      getMoodEntries(),
      getAllSessions(),
    ]);

    const isFirstTime = sessions.length === 0 && !lastOpenDate;
    if (isFirstTime) {
      if (preferredLanguage === 'french') {
        return "Salut. Je suis là avec toi.\nTu n'as pas besoin de tout expliquer d'un coup.";
      }
      if (preferredLanguage === 'english') {
        return "Hi. I'm here with you.\nYou don't need to explain everything at once.";
      }
      return 'Mrhba. Ana hna m3ak.\nMa3ndeksh bash tfhemni klshi — gha hdr.';
    }

    // Check last session crisis level
    if (lastLevel === 'RED') {
      if (preferredLanguage === 'french') return 'Comment ça va maintenant ? Hier avait l’air lourd.';
      if (preferredLanguage === 'english') return 'How are you now? Yesterday seemed heavy.';
      return 'Kifach nta daba? Lbara7 kan s3ib.';
    }
    if (lastLevel === 'YELLOW') {
      if (preferredLanguage === 'french') return "Est-ce que c'est un peu mieux qu'hier ?";
      if (preferredLanguage === 'english') return 'Does it feel a little better than yesterday?';
      return 'Wash hssen shwiya mn lbara7?';
    }

    // Check 3+ consecutive GREEN mood check-ins
    if (moods.length >= 3) {
      const sorted = [...moods].sort((a, b) => b.timestamp - a.timestamp);
      const last3 = sorted.slice(0, 3);
      if (last3.every((m) => m.mood === 'good')) {
        if (preferredLanguage === 'french') return 'Trois bons jours. Continue comme ça.';
        if (preferredLanguage === 'english') return 'Three lighter days. Keep going.';
        return '3 nhar mzyanin. Kmlhom.';
      }
    }

    // Check 7+ days absence
    if (lastOpenDate) {
      const daysSince = (Date.now() - lastOpenDate) / (1000 * 60 * 60 * 24);
      if (daysSince >= 7) {
        if (preferredLanguage === 'french') return 'Ça fait un moment. Tu vas comment ?';
        if (preferredLanguage === 'english') return `It's been a while. How are you doing?`;
        return 'Twal 3lik. Wash bkhir?';
      }
    }

    // Time of day greeting
    const hour = new Date().getHours();
    if (hour >= 23 || hour < 4) {
      if (preferredLanguage === 'french') return 'Il se fait tard. Je suis là avec toi.';
      if (preferredLanguage === 'english') return `It's late. I'm here with you.`;
      return 'Lil kbir o nta hna. Ana m3ak.';
    }
    if (hour < 8) {
      if (preferredLanguage === 'french') return 'C’est tôt. Comment tu te sens ?';
      if (preferredLanguage === 'english') return `It's early. How are you feeling?`;
      return 'Bkri bzzaf. Wash bkhir?';
    }
    if (hour < 12) {
      if (preferredLanguage === 'french') return 'Bonjour. Comment tu te sens aujourd’hui ?';
      if (preferredLanguage === 'english') return 'Good morning. How are you feeling today?';
      return 'Sbah lkhir. Kifach nta/nti lyoum?';
    }
    if (hour < 17) {
      if (preferredLanguage === 'french') return "Ta journée va comment ? Je suis là si tu veux parler.";
      if (preferredLanguage === 'english') return `How is your day going? I'm here if you want to talk.`;
      return 'Nhar mzyan? Ana hna ila htajt.';
    }
    if (preferredLanguage === 'french') return 'Bonsoir. Comment s’est passée ta journée ?';
    if (preferredLanguage === 'english') return 'Good evening. How did your day go?';
    return 'Msa lkhir. Kifach darti lyoum?';
  } catch {
    if (preferredLanguage === 'french') return 'Je suis là avec toi.';
    if (preferredLanguage === 'english') return `I'm here with you.`;
    return 'Ana hna m3ak.';
  }
}

// --- Memory Profile (من أنا) ---

export interface MemoryPattern {
  id: string;
  text: string;
  addedBy: 'safe' | 'user';
  occurrences: number;
  createdAt: number;
}

export interface MemoryStrength {
  id: string;
  text: string;
  earnedAt: number;
  context?: string;
}

export interface MemoryTrigger {
  id: string;
  text: string;
  addedBy: 'safe' | 'user';
  createdAt: number;
}

export interface MemoryProfile {
  story: string;
  storyEditedByUser: boolean;
  patterns: MemoryPattern[];
  strengths: MemoryStrength[];
  triggers: MemoryTrigger[];
  updatedAt: number;
  createdAt: number;
}

const DEFAULT_MEMORY: MemoryProfile = {
  story: '',
  storyEditedByUser: false,
  patterns: [],
  strengths: [],
  triggers: [],
  updatedAt: Date.now(),
  createdAt: Date.now(),
};

export async function getMemoryProfile(): Promise<MemoryProfile> {
  try {
    const raw = await AsyncStorage.getItem(KEYS.MEMORY_PROFILE);
    return raw ? { ...DEFAULT_MEMORY, ...JSON.parse(raw) } : DEFAULT_MEMORY;
  } catch {
    return DEFAULT_MEMORY;
  }
}

export async function saveMemoryProfile(profile: MemoryProfile): Promise<void> {
  try {
    await AsyncStorage.setItem(KEYS.MEMORY_PROFILE, JSON.stringify(profile));
  } catch (e) {
    console.error('Failed to save memory profile:', e);
  }
}

export async function deleteMemoryProfile(): Promise<void> {
  try {
    await AsyncStorage.removeItem(KEYS.MEMORY_PROFILE);
  } catch (e) {
    console.error('Failed to delete memory profile:', e);
  }
}

// --- Location (for legal analysis) ---

export async function getUserLocation(): Promise<string | null> {
  try {
    return await AsyncStorage.getItem(KEYS.USER_LOCATION);
  } catch {
    return null;
  }
}

export async function saveUserLocation(location: string): Promise<void> {
  try {
    await AsyncStorage.setItem(KEYS.USER_LOCATION, location.trim());
  } catch (e) {
    console.error('Failed to save location:', e);
  }
}

// --- Legal Analysis Rate Limiting ---

export interface LegalAnalysisQuota {
  remaining: number;
  resetTime: number;
}

export async function getLegalAnalysisQuota(): Promise<LegalAnalysisQuota> {
  try {
    const remainingRaw = await AsyncStorage.getItem(KEYS.LEGAL_ANALYSIS_REMAINING);
    const resetRaw = await AsyncStorage.getItem(KEYS.LEGAL_ANALYSIS_RESET);
    const now = Date.now();

    const resetTime = resetRaw ? parseInt(resetRaw, 10) : 0;
    const remaining = remainingRaw ? parseInt(remainingRaw, 10) : 5;

    // If expired, reset to 5
    if (now > resetTime) {
      const newReset = now + 24 * 60 * 60 * 1000;
      await AsyncStorage.multiSet([
        [KEYS.LEGAL_ANALYSIS_REMAINING, '5'],
        [KEYS.LEGAL_ANALYSIS_RESET, newReset.toString()],
      ]);
      return { remaining: 5, resetTime: newReset };
    }

    return { remaining, resetTime };
  } catch {
    return { remaining: 5, resetTime: Date.now() + 24 * 60 * 60 * 1000 };
  }
}

export async function setLegalAnalysisQuota(remaining: number, resetTime: number): Promise<void> {
  try {
    await AsyncStorage.multiSet([
      [KEYS.LEGAL_ANALYSIS_REMAINING, remaining.toString()],
      [KEYS.LEGAL_ANALYSIS_RESET, resetTime.toString()],
    ]);
  } catch (e) {
    console.error('Failed to save legal quota:', e);
  }
}

// --- Crisis Memory (post-RED, device-local only) ---

export interface CrisisMemory {
  sessionId: string;
  triggers: string[];
  whatHelped: string[];
  avoidNextTime: string[];
  protectiveFactors: string[];
  savedAt: number;
}

export async function saveCrisisMemory(memory: CrisisMemory): Promise<void> {
  try {
    const existing = await getCrisisMemories();
    existing.push(memory);
    // Keep last 10 crisis memories
    const trimmed = existing.slice(-10);
    await AsyncStorage.setItem(KEYS.CRISIS_MEMORY, JSON.stringify(trimmed));
  } catch (e) {
    console.error('Failed to save crisis memory:', e);
  }
}

export async function getCrisisMemories(): Promise<CrisisMemory[]> {
  try {
    const raw = await AsyncStorage.getItem(KEYS.CRISIS_MEMORY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export async function deleteCrisisMemories(): Promise<void> {
  try {
    await AsyncStorage.removeItem(KEYS.CRISIS_MEMORY);
  } catch (e) {
    console.error('Failed to delete crisis memories:', e);
  }
}

// --- Last RED session timestamp (for follow-up scheduling) ---

export async function saveLastRedSession(timestamp: number): Promise<void> {
  try {
    await AsyncStorage.setItem(KEYS.LAST_RED_SESSION, timestamp.toString());
  } catch (e) {
    console.error('Failed to save last RED session:', e);
  }
}

export async function getLastRedSession(): Promise<number | null> {
  try {
    const raw = await AsyncStorage.getItem(KEYS.LAST_RED_SESSION);
    return raw ? parseInt(raw, 10) : null;
  } catch {
    return null;
  }
}

// --- Follow-up sent tracking (prevent duplicate check-ins) ---

export type FollowUpWindow = '8h' | '24h' | '72h';

export async function markFollowUpSent(window: FollowUpWindow): Promise<void> {
  try {
    const raw = await AsyncStorage.getItem(KEYS.FOLLOW_UP_SENT);
    const sent: FollowUpWindow[] = raw ? JSON.parse(raw) : [];
    if (!sent.includes(window)) {
      sent.push(window);
      await AsyncStorage.setItem(KEYS.FOLLOW_UP_SENT, JSON.stringify(sent));
    }
  } catch (e) {
    console.error('Failed to mark follow-up sent:', e);
  }
}

export async function getFollowUpsSent(): Promise<FollowUpWindow[]> {
  try {
    const raw = await AsyncStorage.getItem(KEYS.FOLLOW_UP_SENT);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export async function clearFollowUpsSent(): Promise<void> {
  try {
    await AsyncStorage.removeItem(KEYS.FOLLOW_UP_SENT);
  } catch (e) {
    console.error('Failed to clear follow-ups sent:', e);
  }
}
