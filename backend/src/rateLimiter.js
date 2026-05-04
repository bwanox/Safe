/**
 * SAFE Rate Limiting
 *
 * Limits per endpoint (all keyed by userCode or 'anonymous'):
 *   legal analysis  — 5 per day       (existing)
 *   chat            — 60 per hour
 *   memory generate — 5 per day
 *   burst           — 10 per 60 seconds (anti-bot/spam)
 *
 * RED-level safety: rate-limited RED users receive a caring static
 * response instead of an HTTP error. See RED_SAFE_RESPONSE.
 */

const { loadRateLimits, saveRateLimits } = require('./localStorage');

// ─── Limits ───
const MAX_ANALYSES_PER_DAY  = 5;
const MAX_CHAT_PER_HOUR     = 60;
const MAX_MEMORY_PER_DAY    = 5;
const BURST_WINDOW_MS       = 60 * 1000; // 60 seconds
const BURST_MAX             = 10;

// ─── Static caring response for RED users who hit rate limit ───
const RED_SAFE_RESPONSE = 'Mazal hna m3ak. 3awtini shi d9i9a.';

// ─── Helpers ───

function getNextMidnight() {
  const now = new Date();
  const tomorrow = new Date(now);
  tomorrow.setDate(tomorrow.getDate() + 1);
  tomorrow.setHours(0, 0, 0, 0);
  return tomorrow.getTime();
}

function currentHourKey() {
  const now = new Date();
  return `${now.getFullYear()}-${now.getMonth()}-${now.getDate()}-${now.getHours()}`;
}

function currentDateKey() {
  return new Date().toDateString();
}

// ─── Legal analysis (existing, preserved) ───

/**
 * Check + decrement legal analysis quota (5/day).
 * @param {string} userId
 * @returns {Promise<{ allowed: boolean, remaining: number, resetTime: number }>}
 */
async function checkAndDecrement(userId) {
  const limits = await loadRateLimits();
  const today  = currentDateKey();
  const key    = `legal_${userId || 'anonymous'}`;

  if (!limits[key] || limits[key].date !== today) {
    limits[key] = { date: today, remaining: MAX_ANALYSES_PER_DAY };
  }

  if (limits[key].remaining <= 0) {
    await saveRateLimits(limits);
    return { allowed: false, remaining: 0, resetTime: getNextMidnight() };
  }

  limits[key].remaining--;
  await saveRateLimits(limits);
  return { allowed: true, remaining: limits[key].remaining, resetTime: getNextMidnight() };
}

/**
 * Get remaining legal quota without decrementing.
 */
async function getRemainingQuota(userId) {
  const limits = await loadRateLimits();
  const today  = currentDateKey();
  const key    = `legal_${userId || 'anonymous'}`;

  if (!limits[key] || limits[key].date !== today) {
    return { remaining: MAX_ANALYSES_PER_DAY };
  }
  return { remaining: limits[key].remaining };
}

// ─── Chat (60/hour) ───

/**
 * Check + decrement chat quota (60 per hour).
 * @param {string} userId
 * @param {string} crisisLevel — 'GREEN'|'YELLOW'|'RED'
 * @returns {Promise<{ allowed: boolean, redSafe: boolean, remaining: number }>}
 */
async function checkChat(userId, crisisLevel = 'GREEN') {
  const limits = await loadRateLimits();
  const hour   = currentHourKey();
  const key    = `chat_${userId || 'anonymous'}`;

  if (!limits[key] || limits[key].hour !== hour) {
    limits[key] = { hour, remaining: MAX_CHAT_PER_HOUR };
  }

  if (limits[key].remaining <= 0) {
    if (crisisLevel === 'RED') {
      // Silent reset — do not block RED user, just log & let through
      limits[key].remaining = MAX_CHAT_PER_HOUR;
      await saveRateLimits(limits);
      console.log(`[RateLimit] RED user ${userId || 'anonymous'} over chat limit — reset silently`);
      return { allowed: true, redSafe: true, remaining: MAX_CHAT_PER_HOUR };
    }
    await saveRateLimits(limits);
    return { allowed: false, redSafe: false, remaining: 0 };
  }

  limits[key].remaining--;
  await saveRateLimits(limits);
  return { allowed: true, redSafe: false, remaining: limits[key].remaining };
}

// ─── Memory generation (5/day) ───

/**
 * Check + decrement memory generation quota (5 per day).
 * @param {string} userId
 * @returns {Promise<{ allowed: boolean, remaining: number }>}
 */
async function checkMemory(userId) {
  const limits = await loadRateLimits();
  const today  = currentDateKey();
  const key    = `memory_${userId || 'anonymous'}`;

  if (!limits[key] || limits[key].date !== today) {
    limits[key] = { date: today, remaining: MAX_MEMORY_PER_DAY };
  }

  if (limits[key].remaining <= 0) {
    await saveRateLimits(limits);
    return { allowed: false, remaining: 0 };
  }

  limits[key].remaining--;
  await saveRateLimits(limits);
  return { allowed: true, remaining: limits[key].remaining };
}

// ─── Burst (10 messages / 60 seconds) ───

/**
 * Check burst rate (10 requests per 60 seconds).
 * Returns { allowed, redSafe } — RED users are never hard-blocked.
 * @param {string} userId
 * @param {string} crisisLevel
 * @returns {Promise<{ allowed: boolean, redSafe: boolean }>}
 */
async function checkBurst(userId, crisisLevel = 'GREEN') {
  const limits = await loadRateLimits();
  const now    = Date.now();
  const key    = `burst_${userId || 'anonymous'}`;

  if (!limits[key]) {
    limits[key] = { windowStart: now, count: 0 };
  }

  // Reset window if expired
  if (now - limits[key].windowStart > BURST_WINDOW_MS) {
    limits[key] = { windowStart: now, count: 0 };
  }

  limits[key].count++;

  if (limits[key].count > BURST_MAX) {
    if (crisisLevel === 'RED') {
      // Silent reset for RED users
      limits[key] = { windowStart: now, count: 1 };
      await saveRateLimits(limits);
      console.log(`[RateLimit] RED burst reset for ${userId || 'anonymous'}`);
      return { allowed: true, redSafe: true };
    }
    await saveRateLimits(limits);
    return { allowed: false, redSafe: false };
  }

  await saveRateLimits(limits);
  return { allowed: true, redSafe: false };
}

module.exports = {
  // Legal (existing)
  checkAndDecrement,
  getRemainingQuota,
  MAX_ANALYSES_PER_DAY,
  // Chat
  checkChat,
  MAX_CHAT_PER_HOUR,
  // Memory
  checkMemory,
  MAX_MEMORY_PER_DAY,
  // Burst
  checkBurst,
  BURST_MAX,
  BURST_WINDOW_MS,
  // Constants
  RED_SAFE_RESPONSE,
};
