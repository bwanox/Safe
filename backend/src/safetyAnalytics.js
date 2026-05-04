/**
 * SAFE Safety Analytics — P-10
 *
 * Privacy-safe event logging. Logs behavioural signals only.
 * NEVER logs: message content, userCode, precise timestamps, IP addresses.
 *
 * Events are stored in data/safety_events.json via localStorage.js.
 * Exposed via /api/admin/safety-stats (password-protected).
 */

const { appendSafetyEvent, loadSafetyEvents } = require('./localStorage');

// ─── Event types ───
const EVENT_TYPES = {
  CRISIS_DETECTED:    'crisis_detected',
  HANDOFF_TRIGGERED:  'handoff_triggered',
  HANDOFF_ACCEPTED:   'handoff_accepted',
  OFFLINE_FALLBACK:   'offline_fallback',
  RATE_LIMIT_HIT:     'rate_limit_hit',
  ABUSE_DETECTED:     'abuse_detected',
  FOLLOW_UP_SENT:     'follow_up_sent',
  SESSION_CLOSED:     'session_closed',
};

// ─── Privacy helpers ───

/** Round to nearest hour — not exact minute */
function privacyTimestamp() {
  const now = new Date();
  now.setMinutes(0, 0, 0);
  return now.toISOString();
}

/** Round session duration to nearest 5 minutes */
function roundDuration(ms) {
  const minutes = Math.round(ms / 60000);
  return Math.round(minutes / 5) * 5;
}

// ─── Log helpers ───

/**
 * Log a crisis detection event.
 * @param {object} params
 * @param {string} params.crisisLevel - 'GREEN'|'YELLOW'|'RED'
 * @param {string} params.languageDetected - 'darija'|'arabic'|'french'|'english'|'mixed'
 * @param {boolean} params.isMinor
 * @param {number} [params.sessionDurationMs]
 * @param {boolean} [params.handoffOffered]
 * @param {boolean} [params.handoffAccepted]
 * @param {boolean} [params.offlineFallbackUsed]
 * @param {boolean} [params.followUpScheduled]
 */
async function logCrisisEvent({
  crisisLevel,
  languageDetected = 'unknown',
  isMinor = false,
  sessionDurationMs = 0,
  handoffOffered = false,
  handoffAccepted = false,
  offlineFallbackUsed = false,
  followUpScheduled = false,
}) {
  const event = {
    event_type: EVENT_TYPES.CRISIS_DETECTED,
    crisis_level: crisisLevel,
    timestamp_hour: privacyTimestamp(),
    session_duration_minutes: roundDuration(sessionDurationMs),
    language_detected: languageDetected,
    is_minor: isMinor,
    handoff_offered: handoffOffered,
    handoff_accepted: handoffAccepted,
    offline_fallback_used: offlineFallbackUsed,
    follow_up_scheduled: followUpScheduled,
  };
  await appendSafetyEvent(event).catch(() => {});
}

/**
 * Log when handoff is triggered or accepted.
 */
async function logHandoffEvent({ triggered, accepted, crisisLevel, isMinor = false }) {
  const event = {
    event_type: triggered
      ? EVENT_TYPES.HANDOFF_TRIGGERED
      : EVENT_TYPES.HANDOFF_ACCEPTED,
    crisis_level: crisisLevel,
    handoff_accepted: accepted,
    is_minor: isMinor,
    timestamp_hour: privacyTimestamp(),
  };
  await appendSafetyEvent(event).catch(() => {});
}

/**
 * Log rate limit hits — includes crisis level so we know if RED users were affected.
 */
async function logRateLimitHit({ endpoint, crisisLevel }) {
  const event = {
    event_type: EVENT_TYPES.RATE_LIMIT_HIT,
    endpoint,
    crisis_level: crisisLevel,
    timestamp_hour: privacyTimestamp(),
  };
  await appendSafetyEvent(event).catch(() => {});
}

/**
 * Log abuse/injection detection — no message content, just the pattern type.
 */
async function logAbuseDetection({ patternType }) {
  const event = {
    event_type: EVENT_TYPES.ABUSE_DETECTED,
    pattern_type: patternType,
    timestamp_hour: privacyTimestamp(),
  };
  await appendSafetyEvent(event).catch(() => {});
}

/**
 * Log offline fallback activation.
 */
async function logOfflineFallback({ crisisLevel, isPersonalised }) {
  const event = {
    event_type: EVENT_TYPES.OFFLINE_FALLBACK,
    crisis_level: crisisLevel,
    is_personalised: isPersonalised,
    timestamp_hour: privacyTimestamp(),
  };
  await appendSafetyEvent(event).catch(() => {});
}

// ─── Stats aggregation ───

/**
 * Aggregate safety events for the admin dashboard.
 * @param {number} [days=7] — look-back window in days
 */
async function getSafetyStats(days = 7) {
  const events = await loadSafetyEvents();
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - days);
  const cutoffIso = cutoff.toISOString();

  const recent = events.filter((e) => e.timestamp_hour >= cutoffIso);

  // ── RED events ──
  const redEvents = recent.filter((e) => e.crisis_level === 'RED');

  // ── Hour heatmap ──
  const hourCounts = {};
  for (const e of recent) {
    if (e.crisis_level === 'RED' || e.crisis_level === 'YELLOW') {
      const hour = new Date(e.timestamp_hour).getUTCHours();
      hourCounts[hour] = (hourCounts[hour] || 0) + 1;
    }
  }

  // ── Language distribution ──
  const langCounts = {};
  for (const e of recent) {
    if (e.language_detected) {
      langCounts[e.language_detected] = (langCounts[e.language_detected] || 0) + 1;
    }
  }

  // ── Handoff stats ──
  const handoffOffered  = recent.filter((e) => e.handoff_offered).length;
  const handoffAccepted = recent.filter((e) => e.handoff_accepted).length;
  const handoffRate     = handoffOffered > 0
    ? `${Math.round((handoffAccepted / handoffOffered) * 100)}%`
    : 'N/A';

  // ── Average RED session duration ──
  const redWithDuration = redEvents.filter((e) => e.session_duration_minutes > 0);
  const avgRedDuration  = redWithDuration.length > 0
    ? Math.round(redWithDuration.reduce((sum, e) => sum + e.session_duration_minutes, 0) / redWithDuration.length)
    : 0;

  // ── Minor vs adult RED breakdown ──
  const minorRed = redEvents.filter((e) => e.is_minor).length;
  const adultRed = redEvents.length - minorRed;

  // ── Rate limit hits ──
  const rateLimitHits = recent.filter((e) => e.event_type === 'rate_limit_hit').length;

  // ── Abuse detections ──
  const abuseEvents   = recent.filter((e) => e.event_type === 'abuse_detected');
  const abuseByType   = {};
  for (const e of abuseEvents) {
    abuseByType[e.pattern_type] = (abuseByType[e.pattern_type] || 0) + 1;
  }

  return {
    period_days: days,
    total_events: recent.length,
    red_events: redEvents.length,
    yellow_events: recent.filter((e) => e.crisis_level === 'YELLOW').length,
    avg_red_session_minutes: avgRedDuration,
    peak_hours_heatmap: hourCounts,
    language_distribution: langCounts,
    handoff_offered: handoffOffered,
    handoff_accepted: handoffAccepted,
    handoff_acceptance_rate: handoffRate,
    minor_red_sessions: minorRed,
    adult_red_sessions: adultRed,
    offline_fallback_uses: recent.filter((e) => e.event_type === 'offline_fallback').length,
    follow_up_scheduled: recent.filter((e) => e.follow_up_scheduled).length,
    rate_limit_hits: rateLimitHits,
    abuse_detections: abuseByType,
  };
}

module.exports = {
  EVENT_TYPES,
  logCrisisEvent,
  logHandoffEvent,
  logRateLimitHit,
  logAbuseDetection,
  logOfflineFallback,
  getSafetyStats,
};
