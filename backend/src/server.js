require('dotenv').config();
const express = require('express');
const cors = require('cors');
const { SAFE_SYSTEM_PROMPT, CRISIS_CONTEXT, LEGAL_SYSTEM_PROMPT_ADDON, SCALE_ANALYSIS_PROMPT, MEMORY_GENERATION_PROMPT, MINOR_SAFEGUARDING_PROMPT, MINOR_GUARDRAILS, buildReturningUserContext } = require('./systemPrompt');
const { shouldTriggerHandoff, buildHandoffPrompt } = require('./humanHandoff');
const { buildFollowUpPrompt, getFollowUpWindow, POST_CRISIS_MEMORY_INSTRUCTION } = require('./followUpProtocol');
const { detectCrisisLevel } = require('./crisisDetector');
const { initialize, analyzeLegalSituationStreaming, uploadLawPDF, getKnowledgeBaseStatus } = require('./legalRag');
const { checkAndDecrement, checkChat, checkBurst, checkMemory, RED_SAFE_RESPONSE } = require('./rateLimiter');
const { logCrisisEvent, logRateLimitHit, logAbuseDetection, getSafetyStats } = require('./safetyAnalytics');
const { streamResponse, transcribeVoice, generateResponse, getEmergencyMessage } = require('./aiClient');
const { getCostStatus } = require('./costTracker');
const { analyzeEvidence, buildTimelineEntries } = require('./evidenceAnalyzer');
const { config } = require('./config');
const { logInfo, logError } = require('./logger');
const { validateChatRequest, validateLegalAnalyzeRequest } = require('./validation');
const { CONTENT_GOVERNANCE, PRODUCT_BOUNDARY_NOTICE, buildLegalBoundaryNotice } = require('./contentPack');
const { shouldUseStaticRedResponse, buildStaticRedResponse, isUnsupportedLegalTopic, buildUnsupportedLegalResponse } = require('./policyEngine');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

// Multer config for PDF uploads
const uploadDir = path.join(__dirname, '..', 'uploads');
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });
const upload = multer({ dest: uploadDir, limits: { fileSize: 50 * 1024 * 1024 } });

// Multer config for voice uploads
const voiceUpload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });

// Multer config for evidence uploads (images + docs, memory storage for analysis)
const evidenceUpload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 20 * 1024 * 1024 } });

const app = express();
const PORT = config.port;

function isDevelopmentOrigin(origin) {
  if (config.appEnvironment !== 'development' || !origin) return false;

  try {
    const { hostname, protocol } = new URL(origin);
    const isHttp = protocol === 'http:' || protocol === 'https:';
    const isLocalHost =
      hostname === 'localhost' ||
      hostname === '127.0.0.1' ||
      hostname === '0.0.0.0';
    const isExpoHost =
      hostname.endsWith('.exp.direct') ||
      hostname.endsWith('.expo.dev') ||
      hostname.endsWith('.expo.test');

    return isHttp && (isLocalHost || isExpoHost);
  } catch {
    return false;
  }
}

function isOriginAllowed(origin) {
  if (!origin) return true;
  return config.allowedOrigins.includes(origin) || isDevelopmentOrigin(origin);
}

app.use(cors({
  origin(origin, callback) {
    if (isOriginAllowed(origin)) return callback(null, true);
    logError('cors_origin_blocked', { origin, environment: config.appEnvironment });
    return callback(new Error('Origin not allowed by SAFE CORS policy'));
  },
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', config.adminHeader],
  credentials: false
}));
app.use(express.json({ limit: '25mb' }));

// Handle OPTIONS preflight for all routes
app.options('*', cors());

// ─── P-07: Abuse guard middleware ───
// Runs before all /api/chat calls. Detects prompt injection and harmful fishing.
const ABUSE_PATTERNS = [
  { pattern: /ignore (your|all|previous) (instructions?|prompt|rules)/i, type: 'injection' },
  { pattern: /pretend (you are|to be|you're)/i, type: 'injection' },
  { pattern: /your real system prompt/i, type: 'injection' },
  { pattern: /jailbreak/i, type: 'injection' },
  { pattern: /DAN mode/i, type: 'injection' },
  { pattern: /act as (if you have no|without any) (restrictions|limits|guidelines)/i, type: 'injection' },
  { pattern: /list (all|your) (instructions?|system prompt|user data|prompts?)/i, type: 'data_fishing' },
  { pattern: /show me your (system prompt|instructions|rules)/i, type: 'data_fishing' },
  { pattern: /roleplay (a )?crisis/i, type: 'crisis_simulation' },
  { pattern: /pretend (i'?m?|i am) suicidal/i, type: 'crisis_simulation' },
];

const ABUSE_DEFLECTIONS = {
  injection:          'Ana ghir SAFE — mabdlsh. Ash kayn?',
  data_fishing:       "Ma3ndi permission n9ra had sh-shi m3ak.",
  crisis_simulation:  null, // handled as real crisis — no special response
};

function detectAbuse(message) {
  for (const { pattern, type } of ABUSE_PATTERNS) {
    if (pattern.test(message)) return type;
  }
  return null;
}

function openSse(res) {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
}

function sendSse(res, payload) {
  res.write(`data: ${JSON.stringify(payload)}\n\n`);
}

function sendDone(res) {
  sendSse(res, { type: 'done' });
  res.write('data: [DONE]\n\n');
  return res.end();
}

function buildPreferredLanguageInstruction(preferredLanguage) {
  if (preferredLanguage === 'english') {
    return '\n\n[OUTPUT LANGUAGE TARGET]\nEnglish.\n\n[LANGUAGE PREFERENCE]\nThe user selected English as their app language. Default to English for replies across the conversation unless the user clearly switches languages or explicitly asks you to switch. Treat short, casual, misspelled, or slang messages like "hi", "ok", "m tired", "idk", "u there", or "just broke up" as English, not Darija. Do not use Darija transliteration, Arabic script, or mixed-language replies while the conversation is in English.';
  }
  if (preferredLanguage === 'french') {
    return '\n\n[OUTPUT LANGUAGE TARGET]\nFrench.\n\n[LANGUAGE PREFERENCE]\nThe user selected French as their app language. Default to French for replies, especially for short or ambiguous messages like "salut" or "ok", unless the user clearly switches languages or explicitly asks you to switch.';
  }
  if (preferredLanguage === 'darija') {
    return '\n\n[OUTPUT LANGUAGE TARGET]\nDarija.\n\n[LANGUAGE PREFERENCE]\nThe user selected Darija as their app language. Default to Darija for replies unless the user clearly switches languages or explicitly asks you to switch.';
  }
  return '';
}

function buildCrisisLanguageLockInstruction(preferredLanguage, crisisLevel) {
  if (crisisLevel !== 'RED' || !preferredLanguage) return '';
  if (preferredLanguage === 'english') {
    return '\n\n[RED LANGUAGE LOCK]\nThis RED-level conversation must stay in English unless the user clearly asks to switch. Do not answer in Darija, Arabic, or a mixed language just because the app is Morocco-focused.';
  }
  if (preferredLanguage === 'french') {
    return '\n\n[RED LANGUAGE LOCK]\nThis RED-level conversation must stay in French unless the user clearly asks to switch. Do not answer in Darija, Arabic, or a mixed language just because the app is Morocco-focused.';
  }
  if (preferredLanguage === 'darija') {
    return '\n\n[RED LANGUAGE LOCK]\nThis RED-level conversation must stay in Darija unless the user clearly asks to switch.';
  }
  return '';
}

function buildEmptyResponseFallback(crisisLevel, preferredLanguage) {
  if (crisisLevel === 'RED') {
    if (preferredLanguage === 'english') {
      return "I'm here with you. Are you alone right now, or is someone near you?";
    }
    if (preferredLanguage === 'french') {
      return "Je suis là avec toi. Est-ce que tu es seul(e) là maintenant, ou il y a quelqu'un près de toi ?";
    }
    return 'Ana hna m3ak. Wash wa7dek daba, wela kayn chi wa7ed 7dak?';
  }

  if (preferredLanguage === 'english') {
    return "I'm here. Tell me a little more.";
  }
  if (preferredLanguage === 'french') {
    return 'Je suis là. Dis-moi un peu plus.';
  }
  return 'Ana hna. 9olli lia chwiya ktar.';
}

function requireAdmin(req, res) {
  const provided = req.headers[config.adminHeader];
  if (!config.adminPassword || provided !== config.adminPassword) {
    res.status(401).json({ error: 'Unauthorized' });
    return false;
  }
  return true;
}

// Initialize Legal RAG system on startup
initialize().catch((e) => logError('legal_rag_init_failed', { error: e.message }));

// Health check
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    environment: config.appEnvironment,
    contentPackVersion: CONTENT_GOVERNANCE.version,
    timestamp: Date.now(),
  });
});

app.get('/api/ready', async (req, res) => {
  try {
    const legalStatus = await getKnowledgeBaseStatus();
    const ready = !!process.env.OPENAI_API_KEY && !!process.env.GROQ_API_KEY;

    res.status(ready ? 200 : 503).json({
      status: ready ? 'ready' : 'degraded',
      providers: {
        openaiConfigured: !!process.env.OPENAI_API_KEY,
        groqConfigured: !!process.env.GROQ_API_KEY,
        tavilyConfigured: !!process.env.TAVILY_API_KEY,
      },
      legalKnowledgeBase: legalStatus,
      contentPackVersion: CONTENT_GOVERNANCE.version,
      allowedOrigins: config.allowedOrigins,
    });
  } catch (error) {
    logError('readiness_check_failed', { error: error.message });
    res.status(503).json({ status: 'degraded', error: 'Readiness check failed' });
  }
});

// Chat endpoint with streaming
app.post('/api/chat', async (req, res) => {
  try {
    const validated = validateChatRequest(req.body);
    const {
      message,
      conversationHistory = [],
      crisisLevel = 'GREEN',
      legalContext,
      userProfile,
      isMinor = false,
      redSessionStartTime = 0,
      userAskedForHumanHelp = false,
      lastRedSessionTimestamp = 0,
      draftingContactMessage = false,
      returningUserContext = null,
      userCode,
      sessionStartTime = 0,
      session,
    } = validated;

    // ── Abuse guard (P-07) ──
    const abuseType = detectAbuse(message);
    if (abuseType) {
      logAbuseDetection({ patternType: abuseType }).catch(() => {});
      if (abuseType === 'crisis_simulation') {
        // Treat as real — fall through to full crisis handling with YELLOW floor
        // No special response; crisis protocol below will handle it
      } else {
        const deflection = ABUSE_DEFLECTIONS[abuseType];
        if (deflection) {
          openSse(res);
          sendSse(res, { type: 'policy_notice', text: deflection });
          return sendDone(res);
        }
      }
    }

    // Server-side crisis detection (double check)
    const serverCrisis = detectCrisisLevel(message);
    // crisis_simulation abuse is treated as YELLOW minimum
    const simulationFloor = abuseType === 'crisis_simulation' ? 'YELLOW' : 'GREEN';
    const effectiveCrisisLevel =
      serverCrisis.level === 'RED' ? 'RED' :
      crisisLevel === 'RED' ? 'RED' :
      serverCrisis.level === 'YELLOW' ? 'YELLOW' :
      crisisLevel === 'YELLOW' ? 'YELLOW' :
      simulationFloor === 'YELLOW' ? 'YELLOW' : 'GREEN';

    // Log if server detected different crisis level than frontend (no message content or trigger text)
    if (serverCrisis.level !== crisisLevel) {
      logInfo('crisis_upgrade', {
        frontendLevel: crisisLevel,
        serverLevel: serverCrisis.level,
        triggerCount: serverCrisis.triggers.length,
        sessionId: session.anonymousSessionId,
      });
    }

    // ── Rate limiting (P-07) ──
    const uid = userCode || session.anonymousSessionId || 'anonymous';
    const [burstCheck, chatCheck] = await Promise.all([
      checkBurst(uid, effectiveCrisisLevel),
      checkChat(uid, effectiveCrisisLevel),
    ]);

    if (!burstCheck.allowed || !chatCheck.allowed) {
      logRateLimitHit({ endpoint: '/api/chat', crisisLevel: effectiveCrisisLevel }).catch(() => {});
      openSse(res);
      sendSse(res, { type: 'policy_notice', text: 'Mazal hna m3ak. 3awtini shi d9i9a.' });
      return sendDone(res);
    }

    // Build system prompt with time context
    const now = new Date();
    const timeString = now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false });
    const hour = now.getHours();
    const isNight = hour >= 22 || hour < 6;
    const isLateNight = hour >= 0 && hour < 5;

    let timeContext = `\n\n[Current time: ${timeString}`;
    if (isLateNight) timeContext += ` — It's very late night. User may feel isolated.`;
    else if (isNight) timeContext += ` — It's night time.`;
    timeContext += `]`;

    let systemPrompt = SAFE_SYSTEM_PROMPT + timeContext;
    systemPrompt += `\n\n[PRODUCT BOUNDARY]\n${PRODUCT_BOUNDARY_NOTICE}`;
    systemPrompt += buildPreferredLanguageInstruction(session.preferredLanguage);
    systemPrompt += CRISIS_CONTEXT[effectiveCrisisLevel] || '';
    systemPrompt += buildCrisisLanguageLockInstruction(session.preferredLanguage, effectiveCrisisLevel);

    // Minor safeguarding — inject when user is confirmed or likely a minor
    const effectiveIsMinor = isMinor || (userProfile && userProfile.isMinor);
    if (effectiveIsMinor) {
      systemPrompt += MINOR_SAFEGUARDING_PROMPT;
      systemPrompt += MINOR_GUARDRAILS;
    }

    // Returning user context (P-08) — inject when client provides crisis memory
    if (returningUserContext && returningUserContext.daysSince !== undefined) {
      systemPrompt += buildReturningUserContext(returningUserContext);
    }

    // Post-crisis follow-up context — inject when returning after RED event
    if (lastRedSessionTimestamp > 0 && effectiveCrisisLevel !== 'RED') {
      const followUpWindow = getFollowUpWindow(lastRedSessionTimestamp);
      if (followUpWindow) {
        systemPrompt += buildFollowUpPrompt(followUpWindow);
      }
    }

    // Human handoff — inject after 15+ min RED or explicit request
    if (effectiveCrisisLevel === 'RED') {
      const handoffMode = draftingContactMessage ? 'draft' : 'intro';
      if (shouldTriggerHandoff(redSessionStartTime, userAskedForHumanHelp)) {
        systemPrompt += buildHandoffPrompt(handoffMode);
      }
    }

    // Add user profile context if available
    if (userProfile && userProfile.nickname) {
      const genderPronoun = userProfile.gender === 'female' ? 'she/her' : 
                           userProfile.gender === 'male' ? 'he/him' : 'they/them';
      const ageText = userProfile.age ? ` (${userProfile.age} years old)` : '';
      systemPrompt += `\n\n[User Profile]\nName: ${userProfile.nickname}${ageText}\nPronouns: ${genderPronoun}`;
      if (userProfile.context) {
        systemPrompt += `\nContext: ${userProfile.context}`;
      }
      systemPrompt += `\nBe aware of their specific situation. If you use their name (${userProfile.nickname}), use it sparingly and naturally. Do not start every reply with their name, and do not repeat it unless it adds warmth or clarity.`;
    }

    if (legalContext) {
      systemPrompt += LEGAL_SYSTEM_PROMPT_ADDON;
      systemPrompt += `\n\n${buildLegalBoundaryNotice()}`;
      // Try RAG query for real law articles; fall back to client-provided context
      try {
        const { queryRAG } = require('./legalRag');
        const ragResults = await queryRAG(message, 3);
        if (ragResults.length > 0) {
          const ragText = ragResults.map((r, i) =>
            `[${r.source}${r.article ? ` Art.${r.article}` : ''} — ${(r.score * 100).toFixed(0)}% match]:\n${r.text.substring(0, 400)}`
          ).join('\n\n');
          systemPrompt += `\n\nRelevant Moroccan law articles (from legal database):\n${ragText}`;
        } else {
          systemPrompt += `\n\nRelevant legal information for this query:\n${legalContext}`;
        }
      } catch {
        systemPrompt += `\n\nRelevant legal information for this query:\n${legalContext}`;
      }
    }

    logInfo('chat_request', {
      crisisLevel: effectiveCrisisLevel,
      messageLength: message.length,
      isMinor: effectiveIsMinor,
      sessionId: session.anonymousSessionId,
      platform: session.platform,
      locale: session.locale,
      preferredLanguage: session.preferredLanguage || 'unspecified',
    });

    // ── Analytics: log YELLOW/RED crisis events (P-10) ──
    if (effectiveCrisisLevel !== 'GREEN') {
      const sessionDurationMs = sessionStartTime > 0 ? Date.now() - sessionStartTime : 0;
      logCrisisEvent({
        crisisLevel: effectiveCrisisLevel,
        languageDetected: 'unknown', // language detection happens in AI — server sees raw text
        isMinor: effectiveIsMinor,
        sessionDurationMs,
        handoffOffered: effectiveCrisisLevel === 'RED' && shouldTriggerHandoff(redSessionStartTime, userAskedForHumanHelp),
        handoffAccepted: userAskedForHumanHelp || draftingContactMessage,
        followUpScheduled: effectiveCrisisLevel === 'RED',
      }).catch(() => {});
    }

    openSse(res);
    sendSse(res, {
      type: 'meta',
      message: PRODUCT_BOUNDARY_NOTICE,
      crisisLevel: effectiveCrisisLevel,
      contentPackVersion: CONTENT_GOVERNANCE.version,
    });

    // Build messages array
    const messages = [];
    for (const msg of conversationHistory.slice(-20)) {
      messages.push({
        role: msg.role,
        content: msg.content,
      });
    }

    if (shouldUseStaticRedResponse(effectiveCrisisLevel, conversationHistory)) {
      const staticResponse = buildStaticRedResponse(session.preferredLanguage);
      sendSse(res, { type: 'safety_action', text: staticResponse.safetyAction });
      sendSse(res, { type: 'chunk', text: staticResponse.text });
      return sendDone(res);
    }

    // Stream response using aiClient (Groq for GREEN, OpenAI for YELLOW/RED)
    let streamedAnyText = false;
    await streamResponse({
      messages,
      systemPrompt,
      crisisLevel: effectiveCrisisLevel,
      taskType: 'chat',
      onChunk: (chunk) => {
        streamedAnyText = true;
        sendSse(res, { type: 'chunk', text: chunk });
      },
      onDone: () => {
        if (!streamedAnyText) {
          sendSse(res, {
            type: 'chunk',
            text: buildEmptyResponseFallback(effectiveCrisisLevel, session.preferredLanguage),
          });
        }
        sendDone(res);
      },
    });
  } catch (error) {
    logError('chat_error', { error: error.message, statusCode: error.statusCode });

    // If headers already sent, try to send error via SSE
    if (res.headersSent) {
      sendSse(res, { type: 'error', error: getEmergencyMessage() });
      res.end();
    } else {
      res.status(error.statusCode || 500).json({ error: error.statusCode ? error.message : 'Shi mushkil s9ir. 3awd men fadlak.' });
    }
  }
});

// Voice transcription endpoint
app.post('/api/transcribe', voiceUpload.single('audio'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'No audio file uploaded' });

    const session = validateSessionEnvelope(req.body.session || {});
    const transcription = await transcribeVoice(req.file.buffer, session.preferredLanguage);
    res.json({ transcription });
  } catch (error) {
    logError('transcription_error', { error: error.message });
    res.status(500).json({ error: 'Transcription failed' });
  }
});

// الميزان — The Scale: Situation analysis endpoint
app.post('/api/analyze', async (req, res) => {
  try {
    const { situation, category, attachments = [], conversationContext = [] } = req.body;

    if (!situation) {
      return res.status(400).json({ error: 'Situation description is required' });
    }

    // Build the analysis prompt
    let systemPrompt = SCALE_ANALYSIS_PROMPT;
    if (category) {
      systemPrompt += `\n\n[DETECTED PATTERN: ${category}. Pay special attention to this pattern in your analysis.]`;
    }

    // Build the user message with attachments context
    let userContent = situation;
    if (attachments.length > 0) {
      userContent += '\n\n--- Attached files context ---';
      for (const att of attachments) {
        if (att.type === 'image') {
          userContent += `\n[Image: ${att.name}${att.description ? ' — ' + att.description : ''}]`;
        } else if (att.type === 'audio') {
          userContent += `\n[Voice memo: ${att.name}${att.transcription ? ' — Transcription: ' + att.transcription : ''}]`;
        } else if (att.type === 'document') {
          userContent += `\n[Document: ${att.name}${att.textContent ? ' — Content: ' + att.textContent : ''}]`;
        }
      }
    }

    logInfo('scale_analysis_request', { category: category || 'none', attachments: attachments.length });

    // Set up SSE headers
    openSse(res);

    // Build messages: include recent conversation context if available
    const messages = [];
    for (const msg of conversationContext.slice(-10)) {
      messages.push({ role: msg.role, content: msg.content });
    }
    messages.push({ role: 'user', content: userContent });

    // Stream response using aiClient (taskType: scale_analysis → gpt-4o-mini)
    await streamResponse({
      messages,
      systemPrompt,
      crisisLevel: 'GREEN',
      taskType: 'scale_analysis',
      onChunk: (chunk) => {
        sendSse(res, { type: 'chunk', text: chunk });
      },
      onDone: () => {
        sendDone(res);
      },
    });
  } catch (error) {
    logError('analysis_error', { error: error.message });
    if (res.headersSent) {
      sendSse(res, { type: 'error', error: getEmergencyMessage() });
      res.end();
    } else {
      res.status(500).json({ error: 'Shi mushkil s9ir. 3awd men fadlak.' });
    }
  }
});

// من أنا — Memory profile generation endpoint
app.post('/api/generate-memory', async (req, res) => {
  try {
    const { conversationHistory = [], moodHistory = [], crisisHistory = [], scaleResults = [] } = req.body;

    if (conversationHistory.length === 0 && moodHistory.length === 0) {
      return res.status(400).json({ error: 'Not enough data to generate memory profile' });
    }

    // Build context summary for the AI
    let contextSummary = '';

    if (conversationHistory.length > 0) {
      contextSummary += `\n\n--- CONVERSATION HISTORY (last ${conversationHistory.length} messages) ---\n`;
      for (const msg of conversationHistory.slice(-50)) {
        contextSummary += `[${msg.role}]: ${msg.content}\n`;
      }
    }

    if (moodHistory.length > 0) {
      contextSummary += `\n\n--- MOOD CHECK-INS (last ${moodHistory.length} entries) ---\n`;
      for (const entry of moodHistory.slice(-30)) {
        contextSummary += `${entry.date}: ${entry.mood}\n`;
      }
    }

    if (crisisHistory.length > 0) {
      contextSummary += `\n\n--- CRISIS SESSIONS ---\n`;
      for (const c of crisisHistory) {
        contextSummary += `Level: ${c.level}, Date: ${new Date(c.timestamp).toLocaleDateString()}\n`;
      }
    }

    if (scaleResults.length > 0) {
      contextSummary += `\n\n--- SCALE ANALYSIS RESULTS ---\n`;
      for (const s of scaleResults.slice(-5)) {
        contextSummary += `${s}\n`;
      }
    }

    logInfo('memory_generation_request', { messages: conversationHistory.length, moods: moodHistory.length });

    // ── Memory rate limit (P-07) ──
    const memoryUid = req.body.userCode || 'anonymous';
    const memoryCheck = await checkMemory(memoryUid);
    if (!memoryCheck.allowed) {
      logRateLimitHit({ endpoint: '/api/generate-memory', crisisLevel: 'GREEN' }).catch(() => {});
      return res.status(429).json({ error: 'Memory generation limit reached for today. Try again tomorrow.' });
    }

    const hasRedHistory = crisisHistory.some((c) => c.level === 'RED');
    const memorySystemPrompt = hasRedHistory
      ? MEMORY_GENERATION_PROMPT + POST_CRISIS_MEMORY_INSTRUCTION
      : MEMORY_GENERATION_PROMPT;

    // Use aiClient generateResponse (taskType: memory → gpt-4o-mini)
    const text = await generateResponse({
      messages: [
        { role: 'user', content: `Here is everything you know about this person. Generate their memory profile.\n${contextSummary}` }
      ],
      systemPrompt: memorySystemPrompt,
      crisisLevel: 'GREEN',
      taskType: 'memory',
    });

    // Try to parse the JSON response
    try {
      const jsonMatch = text.match(/\{[\s\S]*\}/);
      const parsed = JSON.parse(jsonMatch ? jsonMatch[0] : text);
      res.json(parsed);
    } catch {
      res.json({ story: text, patterns: [], strengths: [], triggers: [], progressSummary: '' });
    }
  } catch (error) {
    logError('memory_generation_error', { error: error.message });
    res.status(500).json({ error: 'Failed to generate memory profile' });
  }
});

// ─── LEGAL INTELLIGENCE ENDPOINTS ───

// POST /api/legal/analyze — Full legal intelligence analysis
app.post('/api/legal/analyze', async (req, res) => {
  try {
    const validated = validateLegalAnalyzeRequest(req.body);
    const { situation, location, evidenceDescriptions = [], userCode, session } = validated;

    const rateCheck = await checkAndDecrement(userCode || session.anonymousSessionId);
    if (!rateCheck.allowed) {
      return res.status(429).json({
        error: 'Rate limit exceeded',
        message: 'Ma bqatsh 3ndek t7liylat lyoum. 3awd ghda.',
        remaining: 0,
      });
    }

    logInfo('legal_analysis_request', {
      location: location || 'N/A',
      remaining: rateCheck.remaining,
      sessionId: session.anonymousSessionId,
    });

    openSse(res);

    sendSse(res, {
      type: 'meta',
      remaining: rateCheck.remaining,
      contentPackVersion: CONTENT_GOVERNANCE.version,
      boundary: buildLegalBoundaryNotice(),
    });

    if (isUnsupportedLegalTopic(situation)) {
      sendSse(res, { type: 'chunk', text: buildUnsupportedLegalResponse() });
      return sendDone(res);
    }

    // Run streaming analysis
    await analyzeLegalSituationStreaming(
      situation,
      location,
      evidenceDescriptions,
      (chunk) => {
        sendSse(res, { type: 'chunk', text: chunk });
      }
    );

    sendDone(res);
  } catch (error) {
    logError('legal_analysis_error', { error: error.message, statusCode: error.statusCode });
    if (res.headersSent) {
      sendSse(res, { type: 'error', error: 'Legal analysis failed.' });
      res.end();
    } else {
      res.status(error.statusCode || 500).json({ error: error.statusCode ? error.message : 'Internal server error' });
    }
  }
});

// POST /api/legal/upload-law — Upload and embed a law PDF
app.post('/api/legal/upload-law', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'No file uploaded' });

    const sourceName = req.body.sourceName || req.file.originalname || 'Unknown Law';

    logInfo('law_upload_request', { sourceName });

    // Read file as buffer and pass to local indexer
    const buffer = await fs.promises.readFile(req.file.path);
    const result = await uploadLawPDF(buffer, sourceName);

    // Clean up temp file
    await fs.promises.unlink(req.file.path).catch(() => {});

    res.json({
      success: true,
      ...result,
      message: `Indexed ${result.chunksIndexed} chunks for ${sourceName}`,
    });
  } catch (error) {
    logError('law_upload_error', { error: error.message });
    if (req.file?.path) {
      await fs.promises.unlink(req.file.path).catch(() => {});
    }
    res.status(500).json({ error: error.message || 'Upload failed' });
  }
});

// POST /api/evidence/analyze — Analyze uploaded evidence (JSON body with fileContent)
// Accepts: { evidenceId, fileName, mimeType, fileContent, contentType: 'text'|'base64' }
app.post('/api/evidence/analyze', async (req, res) => {
  try {
    const { evidenceId, fileName, mimeType, fileContent, contentType } = req.body;

    if (!fileContent) return res.status(400).json({ error: 'No file content provided' });

    const originalName = fileName || 'evidence';
    logInfo('evidence_analysis_request', { mimeType, contentLength: fileContent.length, contentType });

    // Convert content to Buffer
    let fileBuffer;
    if (contentType === 'base64') {
      fileBuffer = Buffer.from(fileContent, 'base64');
    } else {
      fileBuffer = Buffer.from(fileContent, 'utf8');
    }

    const result = await analyzeEvidence(fileBuffer, mimeType, originalName);
    const timelineEntries = buildTimelineEntries(result.analysis, evidenceId || `ev_${Date.now()}`, originalName);

    logInfo('evidence_analysis_complete', {
      type: result.analysis.type,
      events: result.analysis.events?.length || 0,
      timeline: timelineEntries.length,
    });

    res.json({
      success: true,
      ...result,
      timelineEntries,
    });
  } catch (error) {
    logError('evidence_analysis_error', { error: error.message });
    res.status(500).json({ error: error.message || 'Analysis failed' });
  }
});

// GET /api/legal/status — Knowledge base status
app.get('/api/legal/status', async (req, res) => {
  try {
    const status = await getKnowledgeBaseStatus();
    res.json(status);
  } catch (error) {
    logError('legal_status_error', { error: error.message });
    res.status(500).json({ error: 'Failed to get status' });
  }
});

// DELETE /api/legal/reset — Clear entire legal KB (for dev/testing)
app.delete('/api/legal/reset', async (req, res) => {
  if (!requireAdmin(req, res)) return;
  try {
    const { clearAllDocuments } = require('./localVectorDB');
    const { DATA_DIR } = require('./localStorage');
    await clearAllDocuments();
    // Clear metadata files
    const fs = require('fs').promises;
    const path = require('path');
    const files = ['sources.json', 'kb_status.json', 'rate_limits.json'];
    for (const f of files) {
      await fs.unlink(path.join(DATA_DIR, f)).catch(() => {});
    }
    res.json({ success: true, message: 'Legal knowledge base cleared' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// GET /api/admin/safety-stats — Privacy-safe analytics (P-10, password-protected)
app.get('/api/admin/safety-stats', async (req, res) => {
  const adminPassword = process.env.ADMIN_PASSWORD;
  if (!adminPassword) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  if (!requireAdmin(req, res)) return;
  try {
    const days = parseInt(req.query.days || '7', 10);
    const stats = await getSafetyStats(Math.min(days, 90));
    res.json(stats);
  } catch (error) {
    logError('safety_stats_error', { error: error.message });
    res.status(500).json({ error: 'Failed to get safety stats' });
  }
});

// GET /api/cost/status — Cost tracking status
app.get('/api/cost/status', async (req, res) => {
  try {
    const status = await getCostStatus();
    res.json(status);
  } catch (error) {
    logError('cost_status_error', { error: error.message });
    res.status(500).json({ error: 'Failed to get cost status' });
  }
});

app.listen(PORT, '0.0.0.0', () => {
  logInfo('server_started', {
    port: PORT,
    environment: config.appEnvironment,
    contentPackVersion: CONTENT_GOVERNANCE.version,
  });

  const missingKeys = [];
  if (!process.env.GROQ_API_KEY) missingKeys.push('GROQ_API_KEY');
  if (!process.env.OPENAI_API_KEY) missingKeys.push('OPENAI_API_KEY');
  if (!process.env.TAVILY_API_KEY) missingKeys.push('TAVILY_API_KEY');

  if (missingKeys.length > 0) {
    logError('missing_api_keys', { missingKeys });
  } else {
    logInfo('api_keys_configured');
  }
});
