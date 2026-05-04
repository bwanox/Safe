/**
 * Cost Tracker — Track OpenAI usage locally
 *
 * Approximate costs per call:
 * - gpt-4o RED session: $0.03
 * - gpt-4o-mini legal: $0.008
 * - gpt-4o-mini scale: $0.006
 * - gpt-4o-mini YELLOW: $0.005
 */

const fs = require('fs').promises;
const path = require('path');

const COSTS = {
  'gpt-4o': 0.03,
  'gpt-4o-mini-legal': 0.008,
  'gpt-4o-mini-scale': 0.006,
  'gpt-4o-mini-yellow': 0.005,
  'gpt-4o-mini-memory': 0.004,
};

const BUDGET = 4.0; // $4 credit

const DATA_DIR = path.join(__dirname, '..', 'data');
const COST_FILE = path.join(DATA_DIR, 'cost_tracker.json');

// Default cost tracker state
const defaultState = {
  totalSpent: 0.0,
  sessions: {
    red_crisis: 0,
    legal: 0,
    scale: 0,
    yellow: 0,
    memory: 0,
  },
  lastReset: new Date().toISOString(),
};

async function loadCostData() {
  try {
    const data = await fs.readFile(COST_FILE, 'utf-8');
    return JSON.parse(data);
  } catch {
    return { ...defaultState };
  }
}

async function saveCostData(data) {
  try {
    await fs.mkdir(DATA_DIR, { recursive: true });
    await fs.writeFile(COST_FILE, JSON.stringify(data, null, 2));
  } catch (e) {
    console.error('[CostTracker] Failed to save:', e.message);
  }
}

function getCostKey(model, taskType, crisisLevel) {
  if (model === 'gpt-4o') return 'gpt-4o';
  if (taskType === 'legal') return 'gpt-4o-mini-legal';
  if (taskType === 'scale_analysis') return 'gpt-4o-mini-scale';
  if (crisisLevel === 'YELLOW') return 'gpt-4o-mini-yellow';
  if (taskType === 'memory') return 'gpt-4o-mini-memory';
  return 'gpt-4o-mini-legal'; // default
}

function getSessionKey(model, taskType, crisisLevel) {
  if (model === 'gpt-4o') return 'red_crisis';
  if (taskType === 'legal') return 'legal';
  if (taskType === 'scale_analysis') return 'scale';
  if (crisisLevel === 'YELLOW') return 'yellow';
  if (taskType === 'memory') return 'memory';
  return 'legal';
}

async function trackCost(taskType, crisisLevel, model) {
  const data = await loadCostData();
  const costKey = getCostKey(model, taskType, crisisLevel);
  const sessionKey = getSessionKey(model, taskType, crisisLevel);
  const cost = COSTS[costKey] || 0.008;

  data.totalSpent += cost;
  data.sessions[sessionKey] = (data.sessions[sessionKey] || 0) + 1;

  await saveCostData(data);

  const remaining = BUDGET - data.totalSpent;
  console.log(`[CostTracker] Spent: $${data.totalSpent.toFixed(3)} | Remaining: $${remaining.toFixed(2)} | ${sessionKey}`);

  return { spent: data.totalSpent, remaining };
}

async function getCostStatus() {
  const data = await loadCostData();
  const remaining = Math.max(0, BUDGET - data.totalSpent);

  // Calculate estimated sessions left
  const remainingBudget = remaining;
  const estimatedSessionsLeft = {
    red_crisis: Math.floor(remainingBudget / COSTS['gpt-4o']),
    legal: Math.floor(remainingBudget / COSTS['gpt-4o-mini-legal']),
    scale: Math.floor(remainingBudget / COSTS['gpt-4o-mini-scale']),
    normal_chat: 'unlimited (Groq)',
  };

  return {
    spent: `$${data.totalSpent.toFixed(2)}`,
    remaining: `$${remaining.toFixed(2)}`,
    budget: `$${BUDGET.toFixed(2)}`,
    sessions: data.sessions,
    estimatedSessionsLeft,
    lastReset: data.lastReset,
  };
}

async function resetCosts() {
  await saveCostData({ ...defaultState });
  return defaultState;
}

module.exports = {
  trackCost,
  getCostStatus,
  resetCosts,
  BUDGET,
};
