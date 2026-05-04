import { CrisisLevel } from '../utils/crisisDetector';
import { BetaAccessRecord, ParsedMessage, SupportedAppLanguage } from './storage';
import { Platform } from 'react-native';
import * as FileSystem from 'expo-file-system';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { OFFLINE_CRISIS_MESSAGE, OFFLINE_GROUNDING, OFFLINE_GROUNDING_DARIJA, SupportedLanguage } from '../constants/offlineContent';
import { getApiBaseUrl, getAppEnvironment, getClientVersion } from './config';

export interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: number;
  crisisLevel?: CrisisLevel;
}

export interface ChatRequest {
  message: string;
  conversationHistory: { role: 'user' | 'assistant'; content: string }[];
  crisisLevel: CrisisLevel;
  legalContext?: string;
  userProfile?: {
    nickname: string;
    gender: string;
    age: string;
    context: string;
    isMinor?: boolean;
  } | null;
  isMinor?: boolean;
  redSessionStartTime?: number;
  userAskedForHumanHelp?: boolean;
  lastRedSessionTimestamp?: number;
  draftingContactMessage?: boolean;
  session?: AnonymousSessionEnvelope;
  consents?: ChatConsentFlags;
}

export interface ChatConsentFlags {
  cloudProcessing: boolean;
  localStorage: boolean;
  telemetry: boolean;
  legalInformation: boolean;
}

export interface AnonymousSessionEnvelope {
  anonymousSessionId: string;
  platform: string;
  locale: string;
  clientVersion: string;
  environment: string;
  preferredLanguage?: SupportedAppLanguage;
}

interface StreamEvent {
  type?: 'chunk' | 'policy_notice' | 'safety_action' | 'meta' | 'error' | 'done';
  text?: string;
  message?: string;
  error?: string;
}

function resolveBaseUrl(apiUrl?: string): string {
  return apiUrl || getApiBaseUrl();
}

const CHAT_STREAM_TIMEOUTS = {
  firstEventMs: 15000,
  idleMs: 15000,
  totalMs: 45000,
};

function handleStreamEvent(
  parsed: StreamEvent,
  onChunk: (text: string) => void,
  onDone: () => void,
  onError: (error: string) => void
): boolean {
  if (parsed.type === 'done') {
    onDone();
    return true;
  }

  if (parsed.type === 'error' || parsed.error) {
    onError(parsed.error || parsed.message || 'Unknown error');
    return true;
  }

  if (parsed.type === 'policy_notice' || parsed.type === 'safety_action') {
    if (parsed.text) onChunk(`${parsed.text}\n`);
    return false;
  }

  if (parsed.text) {
    onChunk(parsed.text);
  }

  return false;
}

export function buildAnonymousSessionEnvelope(
  anonymousSessionId: string,
  preferredLanguage?: SupportedAppLanguage
): AnonymousSessionEnvelope {
  return {
    anonymousSessionId,
    platform: Platform.OS,
    locale: Platform.OS === 'web' ? navigator.language || 'en-MA' : 'unknown',
    clientVersion: getClientVersion(),
    environment: getAppEnvironment(),
    preferredLanguage,
  };
}

export function buildConsentFlags(record: BetaAccessRecord | null): ChatConsentFlags {
  return {
    cloudProcessing: !!record?.cloudProcessingConsent,
    localStorage: !!record?.localStorageConsent,
    telemetry: !!record?.telemetryConsent,
    legalInformation: !!record?.legalInfoConsent,
  };
}

export async function sendMessage(
  request: ChatRequest,
  onChunk: (text: string) => void,
  onDone: () => void,
  onError: (error: string) => void,
  apiUrl?: string
): Promise<void> {
  const baseUrl = resolveBaseUrl(apiUrl);
  const controller = new AbortController();
  let settled = false;
  let sawStreamEvent = false;
  let firstEventTimer: ReturnType<typeof setTimeout> | null = null;
  let idleTimer: ReturnType<typeof setTimeout> | null = null;
  let totalTimer: ReturnType<typeof setTimeout> | null = null;

  const clearTimers = () => {
    if (firstEventTimer) clearTimeout(firstEventTimer);
    if (idleTimer) clearTimeout(idleTimer);
    if (totalTimer) clearTimeout(totalTimer);
  };

  const fail = (message: string) => {
    if (settled) return;
    settled = true;
    clearTimers();
    controller.abort();
    onError(message);
  };

  const markActivity = () => {
    if (settled) return;
    sawStreamEvent = true;
    if (firstEventTimer) {
      clearTimeout(firstEventTimer);
      firstEventTimer = null;
    }
    if (idleTimer) clearTimeout(idleTimer);
    idleTimer = setTimeout(() => {
      fail('Stream stalled before SAFE finished replying.');
    }, CHAT_STREAM_TIMEOUTS.idleMs);
  };
  
  try {
    firstEventTimer = setTimeout(() => {
      fail('Timed out waiting for SAFE to start replying.');
    }, CHAT_STREAM_TIMEOUTS.firstEventMs);

    totalTimer = setTimeout(() => {
      fail('SAFE took too long to reply.');
    }, CHAT_STREAM_TIMEOUTS.totalMs);

    const response = await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(request),
      signal: controller.signal,
    });

    if (!response.ok) {
      clearTimers();
      const errorData = await response.text();
      settled = true;
      onError(`Server error: ${response.status} - ${errorData}`);
      return;
    }

    const reader = response.body?.getReader();
    if (!reader) {
      clearTimers();
      settled = true;
      onError('Streaming not supported');
      return;
    }

    const decoder = new TextDecoder();
    let buffer = '';

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      markActivity();

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() || '';

      for (const line of lines) {
        if (line.startsWith('data: ')) {
          const data = line.slice(6);
          if (data === '[DONE]') {
            if (!settled) {
              settled = true;
              clearTimers();
            }
            onDone();
            return;
          }
          try {
            const parsed = JSON.parse(data);
            markActivity();
            const shouldStop = handleStreamEvent(parsed, onChunk, onDone, onError);
            if (shouldStop) {
              settled = true;
              clearTimers();
              return;
            }
          } catch {
            // Not JSON, treat as plain text
            markActivity();
            onChunk(data);
          }
        }
      }
    }
    if (!settled) {
      settled = true;
      clearTimers();
      if (!sawStreamEvent) {
        onError('SAFE did not send any reply.');
        return;
      }
      onDone();
    }
  } catch (error: any) {
    if (settled) return;
    settled = true;
    clearTimers();
    if (error?.name === 'AbortError') {
      onError('The response timed out. SAFE switched to fallback handling.');
      return;
    }
    onError(error.message || 'Connection failed. Make sure the server is running.');
  }
}

export interface Attachment {
  type: 'image' | 'audio' | 'document';
  name: string;
  uri: string;
  description?: string;
  transcription?: string;
  textContent?: string;
}

export interface AnalyzeRequest {
  situation: string;
  category?: string | null;
  attachments?: Attachment[];
  conversationContext?: { role: 'user' | 'assistant'; content: string }[];
}

export async function analyzeSituation(
  request: AnalyzeRequest,
  onChunk: (text: string) => void,
  onDone: () => void,
  onError: (error: string) => void,
  apiUrl?: string
): Promise<void> {
  const baseUrl = resolveBaseUrl(apiUrl);
  try {
    const response = await fetch(`${baseUrl}/api/analyze`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(request),
    });

    if (!response.ok) {
      const errorData = await response.text();
      onError(`Server error: ${response.status} - ${errorData}`);
      return;
    }

    const reader = response.body?.getReader();
    if (!reader) {
      onError('Streaming not supported');
      return;
    }

    const decoder = new TextDecoder();
    let buffer = '';

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() || '';

      for (const line of lines) {
        if (line.startsWith('data: ')) {
          const data = line.slice(6);
          if (data === '[DONE]') {
            onDone();
            return;
          }
          try {
            const parsed = JSON.parse(data);
            if (parsed.text) onChunk(parsed.text);
            if (parsed.error) { onError(parsed.error); return; }
          } catch {
            onChunk(data);
          }
        }
      }
    }
    onDone();
  } catch (error: any) {
    onError(error.message || 'Connection failed.');
  }
}

export interface GenerateMemoryRequest {
  conversationHistory: { role: string; content: string }[];
  moodHistory: { date: string; mood: string }[];
  crisisHistory: { level: string; timestamp: number }[];
  scaleResults: string[];
}

export interface GenerateMemoryResponse {
  story: string;
  patterns: { text: string }[];
  strengths: { text: string }[];
  triggers: { text: string }[];
  progressSummary: string;
}

export async function generateMemoryProfile(
  request: GenerateMemoryRequest,
  apiUrl?: string
): Promise<GenerateMemoryResponse> {
  const baseUrl = resolveBaseUrl(apiUrl);
  const response = await fetch(`${baseUrl}/api/generate-memory`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(request),
  });

  if (!response.ok) {
    throw new Error(`Server error: ${response.status}`);
  }

  return response.json();
}

export async function checkServerHealth(apiUrl?: string): Promise<boolean> {
  const baseUrl = resolveBaseUrl(apiUrl);
  try {
    const response = await fetch(`${baseUrl}/api/ready`, { method: 'GET' });
    return response.ok;
  } catch {
    return false;
  }
}

// ─── Legal Intelligence ───

export interface LegalAnalysisRequest {
  situation: string;
  location?: string;
  evidenceDescriptions?: string[];
  userCode?: string;
  session?: AnonymousSessionEnvelope;
  consents?: ChatConsentFlags;
}

export interface LegalAnalysisMeta {
  ragCount: number;
  webSearchDone: boolean;
  remaining: number;
}

export async function requestLegalAnalysis(
  request: LegalAnalysisRequest,
  onMeta: (meta: LegalAnalysisMeta) => void,
  onChunk: (text: string) => void,
  onDone: () => void,
  onError: (error: string) => void,
  apiUrl?: string
): Promise<void> {
  const baseUrl = resolveBaseUrl(apiUrl);
  try {
    const response = await fetch(`${baseUrl}/api/legal/analyze`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(request),
    });

    if (response.status === 429) {
      const data = await response.json();
      onError(data.message || 'Ma bqatsh 3ndek t7liylat lyoum.');
      return;
    }

    if (!response.ok) {
      const errorData = await response.text();
      onError(`Server error: ${response.status} - ${errorData}`);
      return;
    }

    const reader = response.body?.getReader();
    if (!reader) { onError('Streaming not supported'); return; }

    const decoder = new TextDecoder();
    let buffer = '';

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() || '';

      for (const line of lines) {
        if (line.startsWith('data: ')) {
          const data = line.slice(6);
          if (data === '[DONE]') { onDone(); return; }
          try {
            const parsed = JSON.parse(data);
            if (parsed.type === 'meta') { onMeta(parsed as LegalAnalysisMeta); continue; }
            const shouldStop = handleStreamEvent(parsed, onChunk, onDone, onError);
            if (shouldStop) return;
          } catch {
            onChunk(data);
          }
        }
      }
    }
    onDone();
  } catch (error: any) {
    onError(error.message || 'Connection failed.');
  }
}

export interface LegalKBStatus {
  configured: boolean;
  totalChunks: number;
  sources: string[];
  lastUpdated: string | null;
  error?: string;
}

export async function getLegalKBStatus(apiUrl?: string): Promise<LegalKBStatus> {
  const baseUrl = resolveBaseUrl(apiUrl);
  const response = await fetch(`${baseUrl}/api/legal/status`);
  if (!response.ok) throw new Error(`Status error: ${response.status}`);
  return response.json();
}

export async function uploadLawPDF(
  fileUri: string,
  fileName: string,
  sourceName: string,
  language: string = 'fr',
  apiUrl?: string
): Promise<{ success: boolean; embedded: number; total: number; message: string }> {
  const baseUrl = resolveBaseUrl(apiUrl);
  const formData = new FormData();
  formData.append('file', {
    uri: fileUri,
    name: fileName,
    type: 'application/pdf',
  } as any);
  formData.append('sourceName', sourceName);
  formData.append('language', language);

  const response = await fetch(`${baseUrl}/api/legal/upload-law`, {
    method: 'POST',
    body: formData,
  });

  if (!response.ok) {
    const err = await response.json();
    throw new Error(err.error || 'Upload failed');
  }
  return response.json();
}

// ─── Evidence Analysis ───

export type { ParsedMessage };

export interface TimelineEntryFromAnalysis {
  id: string;
  date: number;
  description: string;
  category: string;
  source: string;
  linkedEvidenceIds: string[];
  createdAt: number;
  rawTimestamp?: string | null;
}

export interface EvidenceAnalysisResult {
  success: boolean;
  isConversation: boolean;
  parsedMessages: ParsedMessage[];
  suggestedTag: string;
  suggestedRelevance: 'HIGH' | 'MEDIUM' | 'LOW';
  safeAssessment: string;
  timelineEntries: TimelineEntryFromAnalysis[];
  analysis: {
    type: string;
    platform?: string;
    summary?: string;
    threatLevel: 'HIGH' | 'MEDIUM' | 'LOW' | 'NONE';
    keyPatterns: string[];
  };
  error?: string;
}

// Read a file URI into content string — must be called while the URI is still valid (at pick time)
export async function readFileContent(
  fileUri: string,
  mimeType: string
): Promise<{ fileContent: string; contentType: 'text' | 'base64' }> {
  if (mimeType === 'text/plain' || mimeType?.startsWith('text/')) {
    let fileContent: string;
    if (Platform.OS === 'web') {
      const res = await fetch(fileUri);
      if (!res.ok) throw new Error('Could not fetch file');
      fileContent = await res.text();
    } else {
      fileContent = await FileSystem.readAsStringAsync(fileUri, { encoding: 'utf8' as any });
    }
    return { fileContent, contentType: 'text' };
  } else {
    let fileContent: string;
    if (Platform.OS === 'web') {
      const res = await fetch(fileUri);
      if (!res.ok) throw new Error('Could not fetch file');
      const buf = await res.arrayBuffer();
      const bytes = new Uint8Array(buf);
      let binary = '';
      for (let i = 0; i < bytes.byteLength; i++) binary += String.fromCharCode(bytes[i]);
      fileContent = btoa(binary);
    } else {
      fileContent = await FileSystem.readAsStringAsync(fileUri, { encoding: 'base64' as any });
    }
    return { fileContent, contentType: 'base64' };
  }
}

export async function analyzeEvidenceFile(
  fileUri: string,
  fileName: string,
  mimeType: string,
  evidenceId: string,
  apiUrl?: string,
  prefetchedContent?: { fileContent: string; contentType: 'text' | 'base64' }
): Promise<EvidenceAnalysisResult> {
  const baseUrl = resolveBaseUrl(apiUrl);

  let fileContent: string;
  let contentType: 'text' | 'base64';

  if (prefetchedContent) {
    // Content already read at pick time — use directly
    ({ fileContent, contentType } = prefetchedContent);
  } else {
    // Read now (works on mobile where URI stays valid)
    try {
      ({ fileContent, contentType } = await readFileContent(fileUri, mimeType));
    } catch (readErr: any) {
      throw new Error(`Could not read file: ${readErr.message}`);
    }
  }

  const response = await fetch(`${baseUrl}/api/evidence/analyze`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ evidenceId, fileName, mimeType, fileContent, contentType }),
  });

  if (!response.ok) {
    const err = await response.json().catch(() => ({ error: 'Analysis failed' }));
    throw new Error(err.error || 'Evidence analysis failed');
  }

  return response.json();
}

// ─────────────────────────────────────────────────────────────────────────────
// Cost Status
// ─────────────────────────────────────────────────────────────────────────────

export interface CostStatus {
  spent: string;
  remaining: string;
  budget: string;
  sessions: {
    red_crisis: number;
    legal: number;
    scale: number;
    yellow: number;
    memory: number;
  };
  estimatedSessionsLeft: {
    red_crisis: number;
    legal: number;
    scale: number;
    normal_chat: string;
  };
  lastReset: string;
}

export async function getCostStatus(apiUrl?: string): Promise<CostStatus> {
  const baseUrl = resolveBaseUrl(apiUrl);
  const response = await fetch(`${baseUrl}/api/cost/status`);

  if (!response.ok) {
    throw new Error('Failed to fetch cost status');
  }

  return response.json();
}

// ─── Offline Crisis Handling (Prompt 4.2) ───

const OFFLINE_CRISIS_KEY_PREFIX = 'safe_offline_crisis_';

/**
 * Save an AI-generated personalised offline grounding message for today.
 * Called at the end of every RED-level session while online.
 */
export async function saveOfflineCrisisMessage(
  message: string,
  language: SupportedLanguage = 'darija'
): Promise<void> {
  try {
    const today = new Date().toISOString().slice(0, 10);
    await AsyncStorage.setItem(
      `${OFFLINE_CRISIS_KEY_PREFIX}${today}`,
      JSON.stringify({ message, language, savedAt: Date.now() })
    );
  } catch {
    // Non-critical — silent failure
  }
}

/**
 * Retrieve today's personalised offline crisis message if one was saved.
 */
export async function getOfflineCrisisMessage(): Promise<{
  message: string;
  language: SupportedLanguage;
} | null> {
  try {
    const today = new Date().toISOString().slice(0, 10);
    const raw = await AsyncStorage.getItem(`${OFFLINE_CRISIS_KEY_PREFIX}${today}`);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export interface OfflineCrisisContent {
  message: string;
  grounding: string[];
  language: SupportedLanguage;
  isPersonalised: boolean;
}

/**
 * Resolve the best available offline crisis content.
 * Returns personalised AI message if available today, falls back to static strings.
 * Only triggers for YELLOW or RED crisis levels — GREEN is a no-op.
 *
 * Usage: call this inside any catch block that handles a network failure during chat,
 * then pass the result to your UI layer (showOfflineCrisisUI).
 */
export async function handleOfflineCrisis(
  crisisLevel: CrisisLevel,
  userLanguage: SupportedLanguage = 'darija'
): Promise<OfflineCrisisContent | null> {
  if (crisisLevel === 'GREEN') return null;

  const personal = await getOfflineCrisisMessage();

  const language: SupportedLanguage =
    personal?.language ?? userLanguage;

  const message: string =
    personal?.message ?? OFFLINE_CRISIS_MESSAGE[language];

  const grounding: string[] =
    language === 'darija' ? OFFLINE_GROUNDING_DARIJA : OFFLINE_GROUNDING;

  return {
    message,
    grounding,
    language,
    isPersonalised: !!personal,
  };
}
