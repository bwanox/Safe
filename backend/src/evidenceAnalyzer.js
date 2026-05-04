/**
 * SAFE Evidence Analyzer
 *
 * Analyzes uploaded evidence (images, documents, screenshots):
 *   1. Extracts text/content via OpenAI Vision
 *   2. Detects if evidence is a conversation (chat screenshot)
 *   3. Parses conversation into structured messages with sender/time/content
 *   4. Classifies abuse/threat patterns in each message
 *   5. Returns timeline-ready entries linked to the evidence
 */

const { OpenAI } = require('openai');
const fs = require('fs').promises;
const path = require('path');

let _openai = null;
function getOpenAI() {
  if (!_openai) _openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  return _openai;
}

// ─── Abuse pattern classifier ───

const THREAT_PATTERNS = [
  'kill', 'hurt', 'destroy', 'ruin', 'punish', 'beat', 'hit', 'finish you',
  'nqtlk', 'ndrbk', 'n7rqk', 'nkhlik', 'ma t9dri', 'ghadi tjib', 'ghadi twali',
  'menace', 'menacer', 'tuer', 'frapper', 'détruire',
];
const COERCION_PATTERNS = [
  'if you', 'unless you', 'or else', 'you better', 'i will tell',
  'ila ma diritich', 'ila mchiiti', 'ghadi n9ol', 'n3arref',
  'sinon', 'si tu ne', 'je vais dire',
];
const MANIPULATION_PATTERNS = [
  'you made me', 'your fault', 'you deserve', 'no one will believe',
  'nti li', 'nta li', 'ghaltana nti', 'ma had ytsad9k',
  'c\'est ta faute', 'personne ne te croira',
];

function classifyMessage(text) {
  const lower = text.toLowerCase();
  const tags = [];
  if (THREAT_PATTERNS.some((p) => lower.includes(p))) tags.push('threat');
  if (COERCION_PATTERNS.some((p) => lower.includes(p))) tags.push('coercion');
  if (MANIPULATION_PATTERNS.some((p) => lower.includes(p))) tags.push('manipulation');
  if (tags.length === 0) tags.push('contact');
  return tags;
}

// ─── Image → conversation analysis via OpenAI Vision ───

async function analyzeImageEvidence(imageBase64, mimeType = 'image/jpeg') {
  const prompt = `You are analyzing evidence for a legal case involving harassment or abuse.

Look at this image carefully and do the following:

1. DETECT: Is this a chat/messaging conversation screenshot (WhatsApp, SMS, Instagram, Messenger, etc.)?

2. IF YES — extract a JSON structured conversation:
{
  "type": "conversation",
  "platform": "WhatsApp" | "SMS" | "Instagram" | "Messenger" | "Other",
  "messages": [
    {
      "sender": "them" | "user",
      "content": "exact message text",
      "timestamp": "time if visible, else null",
      "isVoiceNote": false
    }
  ],
  "summary": "2-sentence summary of what this conversation shows",
  "threatLevel": "HIGH" | "MEDIUM" | "LOW" | "NONE",
  "keyPatterns": ["threat", "coercion", "manipulation", "contact", "apology", "love_bombing"]
}

3. IF NOT a conversation — extract:
{
  "type": "document" | "photo" | "screenshot_other",
  "extractedText": "all visible text",
  "summary": "what this shows",
  "threatLevel": "HIGH" | "MEDIUM" | "LOW" | "NONE",
  "keyPatterns": []
}

IMPORTANT:
- Preserve exact message wording, do not paraphrase
- "them" = the person sending to the user (potential abuser), "user" = the person who uploaded this
- If you cannot determine sender, use "unknown"
- If timestamp visible, include it exactly as shown
- Return ONLY valid JSON, no markdown, no explanation`;

  const response = await getOpenAI().chat.completions.create({
    model: 'gpt-4o',
    messages: [
      {
        role: 'user',
        content: [
          { type: 'text', text: prompt },
          {
            type: 'image_url',
            image_url: {
              url: `data:${mimeType};base64,${imageBase64}`,
              detail: 'high',
            },
          },
        ],
      },
    ],
    max_tokens: 2000,
    temperature: 0,
  });

  const raw = response.choices[0]?.message?.content || '{}';
  try {
    // Strip markdown code blocks if present
    const cleaned = raw.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
    return JSON.parse(cleaned);
  } catch {
    return { type: 'unknown', extractedText: raw, summary: 'Could not parse', threatLevel: 'LOW', keyPatterns: [] };
  }
}

// ─── Document text → event + conversation analysis ───

// Scan raw text for all dates with day>12 (unambiguous DD/MM) to determine the real date range.
// Returns { minTs, maxTs, hint } where hint is a string like "December 2025 – April 2026".
function detectDateRange(text) {
  // Match DD/MM/YYYY or D/M/YYYY where we can be sure about order
  const allDates = [];
  const re = /(\d{1,2})[\/-](\d{1,2})[\/-](\d{4})/g;
  let m;
  while ((m = re.exec(text)) !== null) {
    const [, a, b, y] = m;
    // Only trust entries where one part is unambiguously a day (>12)
    let day, mon;
    if (+a > 12) { day = +a; mon = +b; }
    else if (+b > 12) { day = +b; mon = +a; }
    else continue; // ambiguous — skip
    if (mon < 1 || mon > 12 || day < 1 || day > 31) continue;
    allDates.push(Date.UTC(+y, mon - 1, day));
  }
  if (allDates.length === 0) return null;
  const minTs = Math.min(...allDates);
  const maxTs = Math.max(...allDates);
  const fmt = (ts) => new Date(ts).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
  return { minTs, maxTs, hint: `${fmt(minTs)} – ${fmt(maxTs)}` };
}

async function analyzeTextChunk(text, dateHint) {
  const prompt = `You are a legal evidence analyst helping build a harassment/abuse case timeline.

Analyze this text carefully. It may be:
- A chat/message conversation
- A written account / journal / notes about incidents  
- A document describing events
- A log of contacts or threats

Your job is to extract EVERY distinct event, message, threat, or incident into structured data.

Return this JSON structure:
{
  "type": "conversation" | "incident_log" | "document",
  "platform": "WhatsApp" | "SMS" | "Email" | "Notes" | null,
  "summary": "2-sentence summary of what this evidence shows",
  "threatLevel": "HIGH" | "MEDIUM" | "LOW" | "NONE",
  "keyPatterns": ["threat", "coercion", "manipulation", "contact", "apology", "love_bombing"],
  "messages": [
    // ONLY if type is "conversation" — each individual message
    {
      "sender": "them" | "user" | "unknown",
      "content": "exact message text",
      "timestamp": "date/time if visible, else null",
      "isVoiceNote": false
    }
  ],
  "events": [
    // ALWAYS fill this — extract every distinct event, incident, or statement
    // Include messages too if it's a conversation
    {
      "date": "exact date/time string from text, or null if not mentioned",
      "description": "Clear 1-sentence description of what happened — use their actual words when quoting",
      "category": "threat" | "harassment" | "contact" | "manipulation" | "legal" | "incident" | "apology",
      "severity": "HIGH" | "MEDIUM" | "LOW"
    }
  ]
}

RULES:
- Extract EVERY event, do not summarize multiple into one
- Preserve exact quotes from threatening messages
- Copy dates EXACTLY as they appear in the text (e.g. "29/12/2025 18:04:04")
- DATE FORMAT: dates in this file use DD/MM/YYYY order (day first, then month)
${dateHint ? `- This conversation spans ${dateHint} — use this to resolve any ambiguous dates` : ''}
- events[] must never be empty — extract at least one entry per piece of content
- Return ONLY valid JSON, no markdown

Text to analyze:
"""
${text}
"""`;
  const response = await getOpenAI().chat.completions.create({
    model: 'gpt-4o-mini',
    messages: [{ role: 'user', content: prompt }],
    max_tokens: 3000,
    temperature: 0,
  });

  const raw = response.choices[0]?.message?.content || '{}';
  try {
    const cleaned = raw.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
    return JSON.parse(cleaned);
  } catch {
    return { type: 'document', summary: raw.substring(0, 200), threatLevel: 'LOW', keyPatterns: [], events: [], messages: [] };
  }
}

// Split large texts into chunks and merge results
async function analyzeTextEvidence(text) {
  const CHUNK_SIZE = 6000;

  // Detect date range from unambiguous dates in the full text
  const dateRange = detectDateRange(text);
  const dateHint = dateRange?.hint || null;
  if (dateHint) console.log(`[Evidence] Detected date range: ${dateHint}`);

  if (text.length <= CHUNK_SIZE) {
    const result = await analyzeTextChunk(text, dateHint);
    if (dateRange) fixAmbiguousDates(result, dateRange);
    return result;
  }

  // Split into chunks, try to break at newlines
  const chunks = [];
  let start = 0;
  while (start < text.length) {
    let end = Math.min(start + CHUNK_SIZE, text.length);
    // Try to break at a newline
    if (end < text.length) {
      const lastNl = text.lastIndexOf('\n', end);
      if (lastNl > start + CHUNK_SIZE / 2) end = lastNl + 1;
    }
    chunks.push(text.slice(start, end));
    start = end;
  }

  console.log(`[Evidence] Large file: ${chunks.length} chunks (${text.length} chars)`);

  // Process all chunks in parallel
  const results = await Promise.all(chunks.map(c => analyzeTextChunk(c, dateHint).catch(() => null)));

  // Merge results
  const merged = {
    type: 'conversation',
    platform: null,
    summary: '',
    threatLevel: 'NONE',
    keyPatterns: [],
    messages: [],
    events: [],
  };

  const THREAT_ORDER = ['HIGH', 'MEDIUM', 'LOW', 'NONE'];
  const summaries = [];

  for (const r of results) {
    if (!r) continue;
    if (r.type === 'conversation') merged.type = 'conversation';
    else if (r.type === 'incident_log' && merged.type !== 'conversation') merged.type = 'incident_log';
    merged.platform = merged.platform || r.platform;
    if (summaries.length < 2) summaries.push(r.summary);
    // Keep highest threat level
    const curr = THREAT_ORDER.indexOf(merged.threatLevel);
    const next = THREAT_ORDER.indexOf(r.threatLevel);
    if (next < curr) merged.threatLevel = r.threatLevel;
    // Merge patterns deduped
    for (const p of (r.keyPatterns || [])) {
      if (!merged.keyPatterns.includes(p)) merged.keyPatterns.push(p);
    }
    merged.messages.push(...(r.messages || []));
    merged.events.push(...(r.events || []));
  }

  merged.summary = summaries.join(' ');
  if (dateRange) fixAmbiguousDates(merged, dateRange);
  console.log(`[Evidence] Merged: ${merged.messages.length} msgs, ${merged.events.length} events, threat=${merged.threatLevel}`);
  return merged;
}

// Post-process: for any event/message date where day<=12 and month<=12 (ambiguous),
// check if swapping day<->month produces a timestamp inside the known range.
function fixAmbiguousDates(result, { minTs, maxTs }) {
  // Expand range by 45 days on each side to tolerate edge chunks
  const lo = minTs - 45 * 86400000;
  const hi = maxTs + 45 * 86400000;
  const inRange = (ts) => ts >= lo && ts <= hi;

  const fixDate = (dateStr) => {
    if (!dateStr) return dateStr;
    const m = dateStr.match(/^(\d{1,2})[\/-](\d{1,2})[\/-](\d{4})(.*)?$/);
    if (!m) return dateStr;
    const [, a, b, y, rest = ''] = m;
    if (+a > 12 || +b > 12) return dateStr; // already unambiguous
    // Parse as-is (DD/MM)
    const tsAsIs = Date.UTC(+y, +b - 1, +a);
    // Parse flipped (MM/DD → treat first as month)
    const tsFlip = Date.UTC(+y, +a - 1, +b);
    if (inRange(tsAsIs)) return dateStr; // original is fine
    if (inRange(tsFlip)) {
      // Swap: rebuild string with b as day, a as month
      const fixed = `${b.padStart(2,'0')}/${a.padStart(2,'0')}/${y}${rest}`;
      console.log(`[DateFix] ${dateStr} → ${fixed}`);
      return fixed;
    }
    return dateStr; // neither fits — leave as-is
  };

  for (const ev of (result.events || [])) ev.date = fixDate(ev.date);
  for (const msg of (result.messages || [])) msg.timestamp = fixDate(msg.timestamp);
}

// ─── Build timeline entries from parsed evidence ───

const CATEGORY_ICONS = {
  threat: '🔴',
  harassment: '🟠',
  manipulation: '🟡',
  coercion: '🟠',
  contact: '🔵',
  legal: '⚖️',
  incident: '⚡',
  apology: '🟢',
  document: '📄',
};

// Parse a date string extracted from evidence text into a timestamp.
// IMPORTANT: always treats D/M/YYYY as day-first (European/Moroccan format).
// Never uses ambiguous Date.parse which assumes MM/DD on most platforms.
function parseEventDate(dateStr, fallback) {
  if (!dateStr) return fallback;
  const s = dateStr.trim();

  // 1. DD/MM/YYYY HH:MM:SS  or  DD-MM-YYYY HH:MM:SS  (most common in your files)
  const dmy = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})(?:[T ](\d{2}):(\d{2})(?::(\d{2}))?)?/);
  if (dmy) {
    const [, d, m, y, hh = '0', mm = '0', ss = '0'] = dmy;
    const t = Date.UTC(+y, +m - 1, +d, +hh, +mm, +ss);
    if (!isNaN(t)) return t;
  }

  // 2. YYYY-MM-DD HH:MM:SS  (ISO-like)
  const iso = s.match(/^(\d{4})[\/\-](\d{2})[\/\-](\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2}))?)?/);
  if (iso) {
    const [, y, m, d, hh = '0', mm = '0', ss = '0'] = iso;
    const t = Date.UTC(+y, +m - 1, +d, +hh, +mm, +ss);
    if (!isNaN(t)) return t;
  }

  // 3. "29 Dec 2025" or "Dec 29 2025" or "29 December 2025"
  const MONTHS = { jan:0,feb:1,mar:2,apr:3,may:4,jun:5,jul:6,aug:7,sep:8,oct:9,nov:10,dec:11,
    janvier:0,février:1,fevrier:1,mars:2,avril:3,mai:4,juin:5,juillet:6,août:7,aout:7,
    septembre:8,octobre:9,novembre:10,décembre:11,decembre:11 };
  const named = s.match(/(\d{1,2})\s+([a-zéûôàè]+)\.?\s+(\d{4})/i)
             || s.match(/([a-zéûôàè]+)\.?\s+(\d{1,2})[,\s]+(\d{4})/i);
  if (named) {
    let day, mon, year;
    if (/^\d/.test(named[1])) { day = +named[1]; mon = named[2].toLowerCase().slice(0,3); year = +named[3]; }
    else { mon = named[1].toLowerCase().slice(0,3); day = +named[2]; year = +named[3]; }
    const mIdx = MONTHS[mon] ?? MONTHS[named[1]?.toLowerCase().slice(0,3)];
    if (mIdx !== undefined) {
      const t = Date.UTC(year, mIdx, day);
      if (!isNaN(t)) return t;
    }
  }

  return fallback;
}

function buildTimelineEntries(analysisResult, evidenceId, evidenceFileName) {
  const entries = [];
  const now = Date.now();

  // ── Case 1: Has extracted events[] (text/doc/incident_log) ──
  if (analysisResult.events?.length > 0) {
    // Summary entry first
    entries.push({
      id: `ev_${evidenceId}_summary`,
      date: now,
      description: `📎 ${evidenceFileName} — ${(analysisResult.summary || '').substring(0, 200)}`,
      category: 'evidence',
      source: 'auto',
      linkedEvidenceIds: [evidenceId],
      createdAt: now,
    });

    // One entry per extracted event
    analysisResult.events.forEach((event, idx) => {
      const icon = CATEGORY_ICONS[event.category] || '📌';
      const datePrefix = event.date ? `[${event.date}] ` : '';
      entries.push({
        id: `ev_${evidenceId}_event_${idx}`,
        date: parseEventDate(event.date, now),
        description: `${icon} ${datePrefix}${event.description}`,
        category: event.category === 'legal' ? 'legal' :
                  event.category === 'incident' ? 'incident' :
                  event.category === 'contact' ? 'contact' : 'evidence',
        source: 'auto',
        linkedEvidenceIds: [evidenceId],
        createdAt: now,
        rawTimestamp: event.date || null,
      });
    });
    return entries;
  }

  // ── Case 2: Conversation with messages[] ──
  if (analysisResult.type === 'conversation' && analysisResult.messages?.length > 0) {
    // Summary entry
    entries.push({
      id: `ev_${evidenceId}_summary`,
      date: now,
      description: `📎 ${analysisResult.platform || 'Chat'} conversation (${analysisResult.messages.length} msgs) — ${analysisResult.summary || ''}`,
      category: 'evidence',
      source: 'auto',
      linkedEvidenceIds: [evidenceId],
      createdAt: now,
    });

    // One entry per significant message
    analysisResult.messages.forEach((msg, idx) => {
      const tags = classifyMessage(msg.content || '');
      const isSignificant = tags.some((t) => ['threat', 'coercion', 'manipulation'].includes(t));
      if (!isSignificant && idx !== 0 && idx !== analysisResult.messages.length - 1) return;

      const icon = tags[0] === 'threat' ? '🔴' :
                   tags[0] === 'coercion' ? '🟠' :
                   tags[0] === 'manipulation' ? '🟡' : '🔵';
      const who = msg.sender === 'them' ? 'Howa/Hiya' : msg.sender === 'user' ? 'Nta/Nti' : '?';
      const preview = (msg.content || '').substring(0, 120);
      const tsPrefix = msg.timestamp ? `[${msg.timestamp}] ` : '';

      entries.push({
        id: `ev_${evidenceId}_msg_${idx}`,
        date: parseEventDate(msg.timestamp, now),
        description: `${icon} ${tsPrefix}${who}: "${preview}${(msg.content || '').length > 120 ? '...' : ''}"`,
        category: 'evidence',
        source: 'auto',
        linkedEvidenceIds: [evidenceId],
        createdAt: now,
        rawTimestamp: msg.timestamp || null,
      });
    });
    return entries;
  }

  // ── Case 3: Fallback — at least a summary entry ──
  const threatIcon = analysisResult.threatLevel === 'HIGH' ? '🔴' :
                     analysisResult.threatLevel === 'MEDIUM' ? '🟠' :
                     analysisResult.threatLevel === 'LOW' ? '🟡' : '📄';
  entries.push({
    id: `ev_${evidenceId}_doc`,
    date: now,
    description: `${threatIcon} ${evidenceFileName} — ${analysisResult.summary || 'Evidence uploaded'}`,
    category: 'evidence',
    source: 'auto',
    linkedEvidenceIds: [evidenceId],
    createdAt: now,
  });

  return entries;
}

// ─── Map analysis to EvidenceTag ───

function inferEvidenceTag(analysisResult) {
  const patterns = analysisResult.keyPatterns || [];
  if (patterns.includes('threat')) return 'threat';
  if (patterns.includes('coercion')) return 'harassment';
  if (patterns.includes('manipulation')) return 'manipulation';
  if (patterns.includes('contact') || analysisResult.type === 'conversation') return 'contact';
  return 'context';
}

function inferRelevance(analysisResult) {
  if (analysisResult.threatLevel === 'HIGH') return 'HIGH';
  if (analysisResult.threatLevel === 'MEDIUM') return 'MEDIUM';
  return 'LOW';
}

function buildSafeAssessment(analysisResult) {
  const level = analysisResult.threatLevel || 'LOW';
  const patterns = (analysisResult.keyPatterns || []).join(', ');
  const eventCount = analysisResult.events?.length || 0;
  if (analysisResult.type === 'conversation') {
    const msgCount = analysisResult.messages?.length || 0;
    return `${msgCount} messages analyzed. Threat: ${level}. Patterns: ${patterns || 'none'}. ${analysisResult.summary || ''}`;
  }
  if (eventCount > 0) {
    return `${eventCount} events extracted. Threat: ${level}. Patterns: ${patterns || 'none'}. ${analysisResult.summary || ''}`;
  }
  return `Threat: ${level}. ${analysisResult.summary || ''}`;
}

// ─── Main export ───

async function analyzeEvidence(fileBuffer, mimeType, fileName) {
  try {
    let analysisResult;

    if (mimeType?.startsWith('image/')) {
      const base64 = fileBuffer.toString('base64');
      analysisResult = await analyzeImageEvidence(base64, mimeType);
    } else if (
      mimeType === 'application/pdf' ||
      mimeType === 'text/plain' ||
      mimeType === 'application/msword' ||
      mimeType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
      mimeType?.includes('text')
    ) {
      let text = '';
      if (mimeType === 'text/plain' || mimeType?.includes('text')) {
        text = fileBuffer.toString('utf8');
      } else if (mimeType === 'application/pdf') {
        try {
          const pdfParse = require('pdf-parse');
          const data = await pdfParse(fileBuffer);
          text = data.text;
        } catch {
          text = fileBuffer.toString('utf8', 0, Math.min(fileBuffer.length, 6000));
        }
      } else {
        // For .doc/.docx try raw UTF8 extraction (limited but better than nothing)
        text = fileBuffer.toString('utf8', 0, Math.min(fileBuffer.length, 6000))
          .replace(/[\x00-\x08\x0b-\x0c\x0e-\x1f\x7f-\x9f]/g, ' ')
          .replace(/\s+/g, ' ').trim();
      }
      if (!text || text.length < 20) {
        analysisResult = {
          type: 'document',
          summary: `${fileName} — Could not extract text content from this file type.`,
          threatLevel: 'LOW',
          keyPatterns: [],
          events: [],
          messages: [],
        };
      } else {
        analysisResult = await analyzeTextEvidence(text);
      }
    } else {
      // Unsupported type
      analysisResult = {
        type: 'document',
        summary: `${fileName} uploaded.`,
        threatLevel: 'LOW',
        keyPatterns: [],
        events: [],
        messages: [],
      };
    }

    return {
      analysis: analysisResult,
      suggestedTag: inferEvidenceTag(analysisResult),
      suggestedRelevance: inferRelevance(analysisResult),
      safeAssessment: buildSafeAssessment(analysisResult),
      isConversation: analysisResult.type === 'conversation',
      parsedMessages: analysisResult.type === 'conversation' ? (analysisResult.messages || []) : [],
    };
  } catch (error) {
    console.error('[Evidence Analyzer] Error:', error.message);
    return {
      analysis: { type: 'unknown', summary: 'Analysis failed', threatLevel: 'LOW', keyPatterns: [] },
      suggestedTag: 'context',
      suggestedRelevance: 'LOW',
      safeAssessment: 'SAFE ma9darch y7lel had dalil. Kteb description b yadek.',
      isConversation: false,
      parsedMessages: [],
      error: error.message,
    };
  }
}

module.exports = {
  analyzeEvidence,
  buildTimelineEntries,
};
