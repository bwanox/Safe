/**
 * Local File Storage — replaces Supabase
 * Stores all metadata, sources, status as local JSON files
 */

const fs = require('fs').promises;
const path = require('path');

const DATA_DIR = path.join(__dirname, '..', 'data');

const PATHS = {
  sources: path.join(DATA_DIR, 'sources.json'),
  rateLimit: path.join(DATA_DIR, 'rate_limits.json'),
  kbStatus: path.join(DATA_DIR, 'kb_status.json'),
  uploadedLaws: path.join(DATA_DIR, 'uploaded_laws'),
  safetyEvents: path.join(DATA_DIR, 'safety_events.json'),
};

/**
 * Ensure all data directories exist
 */
async function ensureDirectories() {
  try {
    await fs.mkdir(DATA_DIR, { recursive: true });
    await fs.mkdir(PATHS.uploadedLaws, { recursive: true });
  } catch (e) {
    console.error('[Local Storage] Failed to create directories:', e.message);
    throw e;
  }
}

/**
 * Save the list of indexed law sources
 */
async function saveSources(sources) {
  await fs.writeFile(PATHS.sources, JSON.stringify(sources, null, 2));
}

/**
 * Load the list of indexed law sources
 */
async function loadSources() {
  try {
    const data = await fs.readFile(PATHS.sources, 'utf8');
    return JSON.parse(data);
  } catch {
    return [];
  }
}

/**
 * Add a new source to the list
 */
async function addSource(source) {
  const sources = await loadSources();
  sources.push({
    ...source,
    addedAt: new Date().toISOString(),
  });
  await saveSources(sources);
  return sources;
}

/**
 * Save knowledge base status
 */
async function saveKBStatus(status) {
  await fs.writeFile(
    PATHS.kbStatus,
    JSON.stringify(
      {
        ...status,
        lastUpdated: new Date().toISOString(),
      },
      null,
      2
    )
  );
}

/**
 * Load knowledge base status
 */
async function loadKBStatus() {
  try {
    const data = await fs.readFile(PATHS.kbStatus, 'utf8');
    return JSON.parse(data);
  } catch {
    return {
      documentCount: 0,
      sources: [],
      lastUpdated: null,
    };
  }
}

/**
 * Load rate limits from file
 */
async function loadRateLimits() {
  try {
    const data = await fs.readFile(PATHS.rateLimit, 'utf8');
    return JSON.parse(data);
  } catch {
    return {};
  }
}

/**
 * Save rate limits to file
 */
async function saveRateLimits(limits) {
  await fs.writeFile(PATHS.rateLimit, JSON.stringify(limits, null, 2));
}

/**
 * Save uploaded law file to local storage
 */
async function saveUploadedLaw(filename, buffer) {
  const filepath = path.join(PATHS.uploadedLaws, filename);
  await fs.writeFile(filepath, buffer);
  return filepath;
}

/**
 * List uploaded law files
 */
async function listUploadedLaws() {
  try {
    const files = await fs.readdir(PATHS.uploadedLaws);
    return files;
  } catch {
    return [];
  }
}

/**
 * Load safety events log
 */
async function loadSafetyEvents() {
  try {
    const data = await fs.readFile(PATHS.safetyEvents, 'utf8');
    return JSON.parse(data);
  } catch {
    return [];
  }
}

/**
 * Append a safety event and save
 */
async function appendSafetyEvent(event) {
  const events = await loadSafetyEvents();
  events.push(event);
  // Keep last 10,000 events to prevent unbounded growth
  const trimmed = events.slice(-10000);
  await fs.writeFile(PATHS.safetyEvents, JSON.stringify(trimmed, null, 2));
}

module.exports = {
  DATA_DIR,
  PATHS,
  ensureDirectories,
  saveSources,
  loadSources,
  addSource,
  saveKBStatus,
  loadKBStatus,
  loadRateLimits,
  saveRateLimits,
  saveUploadedLaw,
  listUploadedLaws,
  loadSafetyEvents,
  appendSafetyEvent,
};
