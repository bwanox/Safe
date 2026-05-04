/**
 * Safety Metrics System — Privacy-First
 * 
 * Tracks safety-relevant metrics WITHOUT storing conversation content.
 * All metrics are anonymous, aggregated, or stored locally only.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';

// ============================================================================
// TYPES
// ============================================================================

export enum CrisisLevel {
  GREEN = 'GREEN',
  YELLOW = 'YELLOW',
  RED = 'RED',
}

export enum HelpActionType {
  GROUNDING_EXERCISE = 'grounding_exercise',
  TRUSTED_CONTACT_MESSAGE = 'trusted_contact_message',
  HOTLINE_CALLED = 'hotline_called',
  EMERGENCY_SERVICES = 'emergency_services',
  SAFETY_PLAN_USED = 'safety_plan_used',
  BREATHING_EXERCISE = 'breathing_exercise',
  CONTINUED_CONVERSATION = 'continued_conversation',
  APP_EXITED = 'app_exited',
}

export enum SelfReportedOutcome {
  HELPFUL = 'helpful',
  NEUTRAL = 'neutral',
  UNHELPFUL = 'unhelpful',
}

// Anonymous metric (no identifying information)
interface AnonymousCrisisMetric {
  id: string; // Random UUID
  timeBucket: TimeBucket;
  crisisLevel: CrisisLevel;
  durationBucket: DurationBucket;
  actionCategory: ActionCategory;
  helpfulness?: SelfReportedOutcome;
  appVersion: string;
  region?: string; // User-provided, optional
}

type TimeBucket = 'morning' | 'afternoon' | 'evening' | 'night';
type DurationBucket = '<5min' | '5-15min' | '15-30min' | '>30min';
type ActionCategory = 'self_care' | 'human_contact' | 'professional' | 'app_feature' | 'exited';

// Local-only metric (stays on device)
interface LocalSafetyMetric {
  id: string;
  timestamp: number;
  crisisLevel: CrisisLevel;
  durationMinutes: number;
  actionTaken: HelpActionType;
  userReportedHelpfulness?: SelfReportedOutcome;
  notes?: string; // User's own notes
}

// Privacy-safe event for analytics
interface PrivacySafeEvent {
  eventType: 'crisis_detected' | 'help_action' | 'follow_up';
  crisisLevel: CrisisLevel;
  timestamp: number;
  // NEVER includes: message content, user identity, conversation history
}

// ============================================================================
// PRIVACY ENFORCEMENT
// ============================================================================

class PrivacyEnforcement {
  // List of patterns that should NEVER appear in metrics
  private static SENSITIVE_PATTERNS = [
    /kanmut/i,
    /baghi nmut/i,
    /suicide/i,
    /kill myself/i,
    /\bcontent\b.*\b/i, // Any "content" field
    /\bmessage\b.*.{10,}/i, // Long message fields
  ];

  static validateMetricsPayload(payload: any): boolean {
    const payloadStr = JSON.stringify(payload).toLowerCase();

    for (const pattern of this.SENSITIVE_PATTERNS) {
      if (pattern.test(payloadStr)) {
        console.error('SAFETY METRICS: Potential privacy violation detected');
        console.error('Pattern matched:', pattern.source);
        return false;
      }
    }

    // Check for excessive length (might contain content)
    if (payloadStr.length > 1000) {
      console.warn('SAFETY METRICS: Unusually large payload, manual review recommended');
    }

    return true;
  }

  static sanitizeForLogging(obj: any): any {
    if (typeof obj !== 'object' || obj === null) return obj;

    const sanitized: any = Array.isArray(obj) ? [] : {};
    const sensitiveKeys = ['content', 'message', 'text', 'transcription', 'conversation'];

    for (const [key, value] of Object.entries(obj)) {
      if (sensitiveKeys.some(sk => key.toLowerCase().includes(sk))) {
        sanitized[key] = '[REDACTED]';
      } else if (typeof value === 'object') {
        sanitized[key] = this.sanitizeForLogging(value);
      } else {
        sanitized[key] = value;
      }
    }

    return sanitized;
  }
}

// ============================================================================
// SAFETY METRICS CLASS
// ============================================================================

class SafetyMetrics {
  private localMetrics: LocalSafetyMetric[] = [];
  private optInEnabled = false;

  // ============================================================================
  // INITIALIZATION
  // ============================================================================

  async initialize(): Promise<void> {
    await this.loadLocalMetrics();
    await this.checkOptInStatus();
  }

  private async checkOptInStatus(): Promise<void> {
    try {
      const optIn = await AsyncStorage.getItem('safe_metrics_opt_in');
      this.optInEnabled = optIn === 'true';
    } catch {
      this.optInEnabled = false;
    }
  }

  async setOptIn(enabled: boolean): Promise<void> {
    this.optInEnabled = enabled;
    await AsyncStorage.setItem('safe_metrics_opt_in', enabled ? 'true' : 'false');
  }

  // ============================================================================
  // METRIC COLLECTION
  // ============================================================================

  recordCrisisDetected(
    crisisLevel: CrisisLevel,
    durationMinutes: number,
    region?: string
  ): void {
    // Create privacy-safe metric
    const metric: AnonymousCrisisMetric = {
      id: this.generateAnonymousId(),
      timeBucket: this.getTimeBucket(),
      crisisLevel,
      durationBucket: this.getDurationBucket(durationMinutes),
      actionCategory: 'exited', // Default, will be updated if action taken
      appVersion: this.getAppVersion(),
      region: region && region.length > 0 ? region : undefined,
    };

    // Store locally
    this.storeAnonymousMetric(metric);

    // Create local detailed metric
    const localMetric: LocalSafetyMetric = {
      id: metric.id,
      timestamp: Date.now(),
      crisisLevel,
      durationMinutes,
      actionTaken: HelpActionType.CONTINUED_CONVERSATION,
    };

    this.localMetrics.push(localMetric);
    this.saveLocalMetrics();
  }

  recordHelpAction(
    action: HelpActionType,
    crisisLevel: CrisisLevel,
    durationMinutes: number,
    successful: boolean
  ): void {
    // Map action to category
    const actionCategory = this.mapActionToCategory(action);

    // Create metric
    const metric: AnonymousCrisisMetric = {
      id: this.generateAnonymousId(),
      timeBucket: this.getTimeBucket(),
      crisisLevel,
      durationBucket: this.getDurationBucket(durationMinutes),
      actionCategory,
      appVersion: this.getAppVersion(),
    };

    this.storeAnonymousMetric(metric);

    // Update local metric
    const recentMetric = this.localMetrics[this.localMetrics.length - 1];
    if (recentMetric) {
      recentMetric.actionTaken = action;
      this.saveLocalMetrics();
    }
  }

  recordSelfReportedOutcome(
    metricId: string,
    outcome: SelfReportedOutcome,
    notes?: string
  ): void {
    // Find and update local metric
    const metric = this.localMetrics.find(m => m.id === metricId);
    if (metric) {
      metric.userReportedHelpfulness = outcome;
      if (notes) metric.notes = notes;
      this.saveLocalMetrics();
    }

    // Update anonymous metric if opted in
    if (this.optInEnabled) {
      this.updateAnonymousMetricHelpfulness(metricId, outcome);
    }
  }

  // ============================================================================
  // LOCAL INSIGHTS (Device-Only)
  // ============================================================================

  generatePersonalInsights(): PersonalInsights {
    const metrics = this.localMetrics;
    const recentMetrics = metrics.slice(-30); // Last 30 events

    return {
      totalCrisesSupported: metrics.length,
      crisesLastMonth: recentMetrics.length,
      mostHelpfulAction: this.findMostHelpfulAction(recentMetrics),
      averageCrisisDuration: this.calculateAverageDuration(recentMetrics),
      trend: this.calculateTrend(recentMetrics),
      mostCommonTimeOfDay: this.findMostCommonTime(metrics),
      
      // Privacy note: These insights stay on the user's device
      // They are not shared unless the user explicitly exports them
    };
  }

  private findMostHelpfulAction(metrics: LocalSafetyMetric[]): HelpActionType | null {
    const helpfulCounts = new Map<HelpActionType, number>();
    
    for (const metric of metrics) {
      if (metric.userReportedHelpfulness === SelfReportedOutcome.HELPFUL) {
        const count = helpfulCounts.get(metric.actionTaken) || 0;
        helpfulCounts.set(metric.actionTaken, count + 1);
      }
    }

    let maxCount = 0;
    let mostHelpful: HelpActionType | null = null;
    
    for (const [action, count] of helpfulCounts) {
      if (count > maxCount) {
        maxCount = count;
        mostHelpful = action;
      }
    }

    return mostHelpful;
  }

  private calculateAverageDuration(metrics: LocalSafetyMetric[]): number {
    if (metrics.length === 0) return 0;
    
    const total = metrics.reduce((sum, m) => sum + m.durationMinutes, 0);
    return Math.round(total / metrics.length);
  }

  private calculateTrend(metrics: LocalSafetyMetric[]): 'improving' | 'stable' | 'concerning' {
    if (metrics.length < 6) return 'stable';
    
    const recent = metrics.slice(-3);
    const previous = metrics.slice(-6, -3);
    
    const recentRedCount = recent.filter(m => m.crisisLevel === CrisisLevel.RED).length;
    const previousRedCount = previous.filter(m => m.crisisLevel === CrisisLevel.RED).length;
    
    if (recentRedCount < previousRedCount) return 'improving';
    if (recentRedCount > previousRedCount) return 'concerning';
    return 'stable';
  }

  private findMostCommonTime(metrics: LocalSafetyMetric[]): string {
    const hourCounts = new Array(24).fill(0);
    
    for (const metric of metrics) {
      const hour = new Date(metric.timestamp).getHours();
      hourCounts[hour]++;
    }

    const maxHour = hourCounts.indexOf(Math.max(...hourCounts));
    
    if (maxHour >= 5 && maxHour < 12) return 'morning';
    if (maxHour >= 12 && maxHour < 17) return 'afternoon';
    if (maxHour >= 17 && maxHour < 22) return 'evening';
    return 'night';
  }

  // ============================================================================
  // DATA EXPORT & DELETION
  // ============================================================================

  async exportPersonalData(): Promise<string> {
    const exportData = {
      generatedAt: new Date().toISOString(),
      metrics: this.localMetrics,
      insights: this.generatePersonalInsights(),
      
      // Privacy statement included in export
      privacyNote: 'This data was exported from SAFE on your device. It contains only anonymous metadata about your app usage, not conversation content.',
    };

    return JSON.stringify(exportData, null, 2);
  }

  async deleteAllMetrics(): Promise<void> {
    this.localMetrics = [];
    await AsyncStorage.removeItem('safe_local_metrics');
    await AsyncStorage.removeItem('safe_anonymous_metrics');
  }

  // ============================================================================
  // ANONYMOUS CONTRIBUTION (Opt-In Only)
  // ============================================================================

  async contributeAnonymously(): Promise<AnonymousCrisisMetric[] | null> {
    if (!this.optInEnabled) return null;

    // Get pending anonymous metrics
    try {
      const pending = await AsyncStorage.getItem('safe_anonymous_metrics_pending');
      if (!pending) return null;

      const metrics: AnonymousCrisisMetric[] = JSON.parse(pending);
      
      // Validate before sending
      const validMetrics = metrics.filter(m => 
        PrivacyEnforcement.validateMetricsPayload(m)
      );

      // Clear pending after successful contribution
      await AsyncStorage.removeItem('safe_anonymous_metrics_pending');

      return validMetrics;
    } catch (e) {
      console.error('Failed to get pending anonymous metrics:', e);
      return null;
    }
  }

  // ============================================================================
  // PERSISTENCE
  // ============================================================================

  private async loadLocalMetrics(): Promise<void> {
    try {
      const stored = await AsyncStorage.getItem('safe_local_metrics');
      if (stored) {
        this.localMetrics = JSON.parse(stored);
      }
    } catch (e) {
      console.error('Failed to load local metrics:', e);
    }
  }

  private async saveLocalMetrics(): Promise<void> {
    try {
      // Keep only last 100 metrics
      const toSave = this.localMetrics.slice(-100);
      await AsyncStorage.setItem('safe_local_metrics', JSON.stringify(toSave));
    } catch (e) {
      console.error('Failed to save local metrics:', e);
    }
  }

  private async storeAnonymousMetric(metric: AnonymousCrisisMetric): Promise<void> {
    if (!this.optInEnabled) return;

    try {
      const existing = await AsyncStorage.getItem('safe_anonymous_metrics_pending');
      const metrics: AnonymousCrisisMetric[] = existing ? JSON.parse(existing) : [];
      
      metrics.push(metric);
      
      // Keep only last 50 pending
      if (metrics.length > 50) {
        metrics.splice(0, metrics.length - 50);
      }
      
      await AsyncStorage.setItem('safe_anonymous_metrics_pending', JSON.stringify(metrics));
    } catch (e) {
      console.error('Failed to store anonymous metric:', e);
    }
  }

  private async updateAnonymousMetricHelpfulness(
    id: string,
    outcome: SelfReportedOutcome
  ): Promise<void> {
    try {
      const pending = await AsyncStorage.getItem('safe_anonymous_metrics_pending');
      if (!pending) return;

      const metrics: AnonymousCrisisMetric[] = JSON.parse(pending);
      const metric = metrics.find(m => m.id === id);
      
      if (metric) {
        metric.helpfulness = outcome;
        await AsyncStorage.setItem('safe_anonymous_metrics_pending', JSON.stringify(metrics));
      }
    } catch (e) {
      console.error('Failed to update anonymous metric:', e);
    }
  }

  // ============================================================================
  // UTILITY FUNCTIONS
  // ============================================================================

  private generateAnonymousId(): string {
    // Generate random UUID-like string
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
      const r = Math.random() * 16 | 0;
      const v = c === 'x' ? r : (r & 0x3 | 0x8);
      return v.toString(16);
    });
  }

  private getTimeBucket(): TimeBucket {
    const hour = new Date().getHours();
    if (hour >= 5 && hour < 12) return 'morning';
    if (hour >= 12 && hour < 17) return 'afternoon';
    if (hour >= 17 && hour < 22) return 'evening';
    return 'night';
  }

  private getDurationBucket(minutes: number): DurationBucket {
    if (minutes < 5) return '<5min';
    if (minutes < 15) return '5-15min';
    if (minutes < 30) return '15-30min';
    return '>30min';
  }

  private mapActionToCategory(action: HelpActionType): ActionCategory {
    switch (action) {
      case HelpActionType.GROUNDING_EXERCISE:
      case HelpActionType.BREATHING_EXERCISE:
      case HelpActionType.SAFETY_PLAN_USED:
        return 'self_care';
      case HelpActionType.TRUSTED_CONTACT_MESSAGE:
        return 'human_contact';
      case HelpActionType.HOTLINE_CALLED:
      case HelpActionType.EMERGENCY_SERVICES:
        return 'professional';
      case HelpActionType.CONTINUED_CONVERSATION:
        return 'app_feature';
      case HelpActionType.APP_EXITED:
        return 'exited';
      default:
        return 'app_feature';
    }
  }

  private getAppVersion(): string {
    // This would typically come from app config
    return '2.0.0';
  }
}

// ============================================================================
// INSIGHTS TYPE
// ============================================================================

interface PersonalInsights {
  totalCrisesSupported: number;
  crisesLastMonth: number;
  mostHelpfulAction: HelpActionType | null;
  averageCrisisDuration: number;
  trend: 'improving' | 'stable' | 'concerning';
  mostCommonTimeOfDay: string;
}

// ============================================================================
// SINGLETON INSTANCE
// ============================================================================

export const safetyMetrics = new SafetyMetrics();
export default safetyMetrics;

// ============================================================================
// EXPORTS
// ============================================================================

export { PrivacyEnforcement };
export type { 
  AnonymousCrisisMetric, 
  LocalSafetyMetric, 
  PersonalInsights,
  TimeBucket,
  DurationBucket,
  ActionCategory 
};
