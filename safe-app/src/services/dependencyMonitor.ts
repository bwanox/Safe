/**
 * Anti-Dependency Monitor
 * 
 * Ensures users do not become emotionally dependent on the AI.
 * Tracks usage patterns and gently nudges toward human connection.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';

// ============================================================================
// TYPES
// ============================================================================

interface UsageSession {
  startTime: number;
  endTime?: number;
  messageCount: number;
  crisisLevel: 'GREEN' | 'YELLOW' | 'RED';
}

interface DailyUsage {
  date: string; // YYYY-MM-DD
  sessionCount: number;
  totalMessageCount: number;
  totalDurationMinutes: number;
  lastSessionTime: number;
}

interface DependencyNudge {
  id: string;
  type: NudgeType;
  timestamp: number;
  shown: boolean;
  context?: string;
}

type NudgeType = 
  | 'session_length'
  | 'daily_frequency'
  | 'consecutive_days'
  | 'dependency_phrase'
  | 'human_connection_reminder';

interface DependencyCheckResult {
  shouldNudge: boolean;
  nudgeType?: NudgeType;
  nudgeMessage?: string;
  nudgeMessageDarija?: string;
  urgency: 'gentle' | 'moderate' | 'strong';
}

// ============================================================================
// CONSTANTS
// ============================================================================

const DEPENDENCY_CONSTRAINTS = {
  // Session length threshold (30 minutes)
  sessionLength: {
    thresholdMinutes: 30,
    message: "We've been talking a while. Maybe take a break, get some fresh air?",
    messageDarija: "Dekhna m3ak bzzaf lyoum. Momkin tkhejej chwiya, tjeb chi hawa?",
    urgency: 'gentle' as const,
  },
  
  // Daily frequency threshold (5+ times per day)
  dailyFrequency: {
    threshold: 5,
    windowHours: 24,
    message: "I see you've been here a lot today. How are you doing out there in the world?",
    messageDarija: "Kantelاحظ blik dakhalt bzzaf lyoum. Kifach nta lbarra f l7a9i9a?",
    urgency: 'gentle' as const,
  },
  
  // Consecutive days threshold (3+ days in a row)
  consecutiveDays: {
    threshold: 3,
    message: "3 days in a row. That's dedication. Have you connected with anyone in person lately?",
    messageDarija: "3 nhar w nta hna. Hadi m3anat. Wash derti chi haja m3a chi wa7ed lbarra?",
    urgency: 'moderate' as const,
  },
  
  // Dependency phrase detection
  dependencyPhrases: {
    patterns: [
      /\byou'?re the only one\b/i,
      /\bonly you understand\b/i,
      /\bcan'?t live without (this|you|the app)\b/i,
      /\byou'?re my only (friend|support)\b/i,
      /\bwahdak lli fahmni\b/i, // Only you understand me (Darija)
      /\bma 3ndi 7ta wa7ed ghirak\b/i, // I have no one but you
      /\bnta lwa7id lli\b/i, // You're the only one who
    ],
    message: "That means a lot. But you know people in your life who might understand too?",
    messageDarija: "Hadchi 3ziz 3liya. Walakin 3aref chi nas f 7ayatek momkin yfhmouk?",
    urgency: 'moderate' as const,
  },
  
  // Success event reframes (when user reports improvement)
  successReframes: {
    patterns: [
      { 
        trigger: 'contacted_human',
        message: "Zwin! Derti l9eleb 3la chi wa7ed. That's taking care of yourself.",
      },
      { 
        trigger: 'used_safety_plan',
        message: "Your plan worked. You did that.",
        messageDarija: "Plan dyalek t7arrek. Nta derti hadchi.",
      },
      { 
        trigger: 'went_offline',
        message: "Taking care of yourself outside the app — that's real strength.",
        messageDarija: "L ihtimam b rasek bara l app — hadchi l9owa l7a9i9ia.",
      },
    ],
  },
};

// Wording rules — phrases the AI should NEVER use
const PROHIBITED_PHRASES = [
  { pattern: /\bi'?m always here\b/i, reason: 'Implies permanent availability' },
  { pattern: /\btalk to me anytime\b/i, reason: 'Encourages dependency' },
  { pattern: /\byou can count on me\b/i, reason: 'Positions AI as primary support' },
  { pattern: /\bi'?m your friend\b/i, reason: 'Misrepresents AI relationship' },
  { pattern: /\bwe'?re friends\b/i, reason: 'False intimacy' },
  { pattern: /\bi'?ll be waiting\b/i, reason: 'Implies dependency is expected' },
  { pattern: /\bcome back soon\b/i, reason: 'Encourages frequent use' },
];

// Approved alternative phrases
const APPROVED_PHRASES = {
  availability: [
    "I'm here now",
    "I'll be here when you return",
    "Reach out when you need to",
    "Ana hna daba",
    "N3awnek ila me7tajtini",
  ],
  relationship: [
    "I'm here to help",
    "I'm listening",
    "I'm with you in this moment",
    "Ana hna bech nsem3ek",
    "7adertek m3aya",
  ],
  success: [
    "You did that",
    "That's your strength",
    "You took care of yourself",
    "Nta/nti derti hadchi",
    "Hadi men 3ndek",
  ],
  closure: [
    "Take care of yourself",
    "Be gentle with yourself",
    "You matter",
    "7afed 3la rasek",
    "R3ay 3la rasek",
  ],
};

// ============================================================================
// DEPENDENCY MONITOR CLASS
// ============================================================================

class DependencyMonitor {
  private currentSession: UsageSession | null = null;
  private nudgesGiven: DependencyNudge[] = [];

  // ============================================================================
  // SESSION TRACKING
  // ============================================================================

  startSession(): void {
    this.currentSession = {
      startTime: Date.now(),
      messageCount: 0,
      crisisLevel: 'GREEN',
    };
    this.recordAppOpen();
  }

  recordMessage(crisisLevel: 'GREEN' | 'YELLOW' | 'RED'): void {
    if (this.currentSession) {
      this.currentSession.messageCount++;
      if (crisisLevel === 'RED' || this.currentSession.crisisLevel === 'RED') {
        this.currentSession.crisisLevel = 'RED';
      } else if (crisisLevel === 'YELLOW') {
        this.currentSession.crisisLevel = 'YELLOW';
      }
    }
  }

  endSession(): void {
    if (this.currentSession) {
      this.currentSession.endTime = Date.now();
      this.saveSession(this.currentSession);
      this.currentSession = null;
    }
  }

  // ============================================================================
  // DEPENDENCY CHECKS
  // ============================================================================

  async checkForDependencyRisk(): Promise<DependencyCheckResult> {
    // Check 1: Session length
    if (this.currentSession) {
      const sessionDuration = Date.now() - this.currentSession.startTime;
      const durationMinutes = sessionDuration / (1000 * 60);
      
      if (durationMinutes >= DEPENDENCY_CONSTRAINTS.sessionLength.thresholdMinutes) {
        if (!await this.hasNudgeBeenGivenRecently('session_length')) {
          return {
            shouldNudge: true,
            nudgeType: 'session_length',
            nudgeMessage: DEPENDENCY_CONSTRAINTS.sessionLength.message,
            nudgeMessageDarija: DEPENDENCY_CONSTRAINTS.sessionLength.messageDarija,
            urgency: DEPENDENCY_CONSTRAINTS.sessionLength.urgency,
          };
        }
      }
    }

    // Check 2: Daily frequency
    const dailyUsage = await this.getTodayUsage();
    if (dailyUsage.sessionCount >= DEPENDENCY_CONSTRAINTS.dailyFrequency.threshold) {
      if (!await this.hasNudgeBeenGivenRecently('daily_frequency')) {
        return {
          shouldNudge: true,
          nudgeType: 'daily_frequency',
          nudgeMessage: DEPENDENCY_CONSTRAINTS.dailyFrequency.message,
          nudgeMessageDarija: DEPENDENCY_CONSTRAINTS.dailyFrequency.messageDarija,
          urgency: DEPENDENCY_CONSTRAINTS.dailyFrequency.urgency,
        };
      }
    }

    // Check 3: Consecutive days
    const consecutiveDays = await this.getConsecutiveDays();
    if (consecutiveDays >= DEPENDENCY_CONSTRAINTS.consecutiveDays.threshold) {
      if (!await this.hasNudgeBeenGivenRecently('consecutive_days')) {
        return {
          shouldNudge: true,
          nudgeType: 'consecutive_days',
          nudgeMessage: DEPENDENCY_CONSTRAINTS.consecutiveDays.message,
          nudgeMessageDarija: DEPENDENCY_CONSTRAINTS.consecutiveDays.messageDarija,
          urgency: DEPENDENCY_CONSTRAINTS.consecutiveDays.urgency,
        };
      }
    }

    return { shouldNudge: false, urgency: 'gentle' };
  }

  checkMessageForDependencyPhrases(message: string): DependencyCheckResult {
    const lowerMessage = message.toLowerCase();
    
    for (const pattern of DEPENDENCY_CONSTRAINTS.dependencyPhrases.patterns) {
      if (pattern.test(lowerMessage)) {
        return {
          shouldNudge: true,
          nudgeType: 'dependency_phrase',
          nudgeMessage: DEPENDENCY_CONSTRAINTS.dependencyPhrases.message,
          nudgeMessageDarija: DEPENDENCY_CONSTRAINTS.dependencyPhrases.messageDarija,
          urgency: DEPENDENCY_CONSTRAINTS.dependencyPhrases.urgency,
        };
      }
    }

    return { shouldNudge: false, urgency: 'gentle' };
  }

  // ============================================================================
  // PHRASE VALIDATION
  // ============================================================================

  validateResponsePhrases(responseText: string): { isValid: boolean; violations: string[] } {
    const violations: string[] = [];
    const lowerResponse = responseText.toLowerCase();

    for (const prohibited of PROHIBITED_PHRASES) {
      if (prohibited.pattern.test(lowerResponse)) {
        violations.push(`Prohibited phrase detected: "${prohibited.pattern.source}" - ${prohibited.reason}`);
      }
    }

    return {
      isValid: violations.length === 0,
      violations,
    };
  }

  getApprovedPhrase(category: keyof typeof APPROVED_PHRASES): string {
    const phrases = APPROVED_PHRASES[category];
    return phrases[Math.floor(Math.random() * phrases.length)];
  }

  // ============================================================================
  // SUCCESS REFRAMING
  // ============================================================================

  getSuccessReframe(eventType: string): { message: string; messageDarija?: string } | null {
    const reframe = DEPENDENCY_CONSTRAINTS.successReframes.patterns.find(
      p => p.trigger === eventType
    );
    
    if (reframe) {
      return {
        message: reframe.message,
        messageDarija: reframe.messageDarija,
      };
    }
    
    return null;
  }

  // ============================================================================
  // PERSISTENCE
  // ============================================================================

  private async recordAppOpen(): Promise<void> {
    const today = new Date().toISOString().split('T')[0];
    const key = `safe_usage_${today}`;
    
    try {
      const existing = await AsyncStorage.getItem(key);
      const usage: DailyUsage = existing 
        ? JSON.parse(existing)
        : {
            date: today,
            sessionCount: 0,
            totalMessageCount: 0,
            totalDurationMinutes: 0,
            lastSessionTime: Date.now(),
          };
      
      usage.sessionCount++;
      usage.lastSessionTime = Date.now();
      
      await AsyncStorage.setItem(key, JSON.stringify(usage));
    } catch (e) {
      console.error('Failed to record app open:', e);
    }
  }

  private async saveSession(session: UsageSession): Promise<void> {
    const today = new Date().toISOString().split('T')[0];
    const key = `safe_usage_${today}`;
    
    try {
      const existing = await AsyncStorage.getItem(key);
      const usage: DailyUsage = existing 
        ? JSON.parse(existing)
        : {
            date: today,
            sessionCount: 1,
            totalMessageCount: 0,
            totalDurationMinutes: 0,
            lastSessionTime: Date.now(),
          };
      
      if (session.endTime && session.startTime) {
        const durationMinutes = (session.endTime - session.startTime) / (1000 * 60);
        usage.totalDurationMinutes += durationMinutes;
      }
      usage.totalMessageCount += session.messageCount;
      
      await AsyncStorage.setItem(key, JSON.stringify(usage));
    } catch (e) {
      console.error('Failed to save session:', e);
    }
  }

  private async getTodayUsage(): Promise<DailyUsage> {
    const today = new Date().toISOString().split('T')[0];
    const key = `safe_usage_${today}`;
    
    try {
      const existing = await AsyncStorage.getItem(key);
      if (existing) {
        return JSON.parse(existing);
      }
    } catch (e) {
      console.error('Failed to get today usage:', e);
    }
    
    return {
      date: today,
      sessionCount: 0,
      totalMessageCount: 0,
      totalDurationMinutes: 0,
      lastSessionTime: Date.now(),
    };
  }

  private async getConsecutiveDays(): Promise<number> {
    let consecutiveDays = 0;
    const today = new Date();
    
    for (let i = 0; i < 30; i++) {
      const checkDate = new Date(today);
      checkDate.setDate(checkDate.getDate() - i);
      const dateStr = checkDate.toISOString().split('T')[0];
      
      try {
        const key = `safe_usage_${dateStr}`;
        const usage = await AsyncStorage.getItem(key);
        
        if (usage && JSON.parse(usage).sessionCount > 0) {
          consecutiveDays++;
        } else if (i > 0) {
          // If no usage and not today, break the streak
          break;
        }
      } catch {
        break;
      }
    }
    
    return consecutiveDays;
  }

  private async hasNudgeBeenGivenRecently(type: NudgeType): Promise<boolean> {
    const twentyFourHoursAgo = Date.now() - (24 * 60 * 60 * 1000);
    
    try {
      const nudges = await AsyncStorage.getItem('safe_dependency_nudges');
      if (nudges) {
        const parsed: DependencyNudge[] = JSON.parse(nudges);
        return parsed.some(
          n => n.type === type && n.timestamp > twentyFourHoursAgo
        );
      }
    } catch (e) {
      console.error('Failed to check recent nudges:', e);
    }
    
    return false;
  }

  async recordNudge(nudge: DependencyNudge): Promise<void> {
    try {
      const existing = await AsyncStorage.getItem('safe_dependency_nudges');
      const nudges: DependencyNudge[] = existing ? JSON.parse(existing) : [];
      
      nudges.push(nudge);
      
      // Keep only last 100 nudges
      if (nudges.length > 100) {
        nudges.splice(0, nudges.length - 100);
      }
      
      await AsyncStorage.setItem('safe_dependency_nudges', JSON.stringify(nudges));
    } catch (e) {
      console.error('Failed to record nudge:', e);
    }
  }

  // ============================================================================
  // CLEANUP
  // ============================================================================

  async cleanupOldData(): Promise<void> {
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    
    try {
      const keys = await AsyncStorage.getAllKeys();
      const usageKeys = keys.filter(k => k.startsWith('safe_usage_'));
      const oldKeys = usageKeys.filter(k => {
        const dateStr = k.replace('safe_usage_', '');
        return new Date(dateStr) < thirtyDaysAgo;
      });
      
      if (oldKeys.length > 0) {
        await AsyncStorage.multiRemove(oldKeys);
      }
    } catch (e) {
      console.error('Failed to cleanup old data:', e);
    }
  }
}

// ============================================================================
// SINGLETON INSTANCE
// ============================================================================

export const dependencyMonitor = new DependencyMonitor();
export default dependencyMonitor;

// ============================================================================
// HOOK FOR REACT COMPONENTS
// ============================================================================

import { useEffect, useState, useCallback } from 'react';

export function useDependencyMonitor() {
  const [nudge, setNudge] = useState<DependencyCheckResult | null>(null);

  useEffect(() => {
    // Start session tracking
    dependencyMonitor.startSession();

    // Check for dependency risk every 5 minutes
    const interval = setInterval(async () => {
      const result = await dependencyMonitor.checkForDependencyRisk();
      if (result.shouldNudge) {
        setNudge(result);
        
        // Record that we gave this nudge
        if (result.nudgeType) {
          dependencyMonitor.recordNudge({
            id: Date.now().toString(),
            type: result.nudgeType,
            timestamp: Date.now(),
            shown: true,
          });
        }
      }
    }, 5 * 60 * 1000); // 5 minutes

    // Cleanup
    return () => {
      clearInterval(interval);
      dependencyMonitor.endSession();
    };
  }, []);

  const dismissNudge = useCallback(() => {
    setNudge(null);
  }, []);

  const recordMessage = useCallback((crisisLevel: 'GREEN' | 'YELLOW' | 'RED') => {
    dependencyMonitor.recordMessage(crisisLevel);
  }, []);

  return {
    nudge,
    dismissNudge,
    recordMessage,
    checkMessage: dependencyMonitor.checkMessageForDependencyPhrases.bind(dependencyMonitor),
  };
}
