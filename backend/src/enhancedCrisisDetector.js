/**
 * Enhanced Crisis Detection System — Multi-Layer Detection Pipeline
 * 
 * Architecture:
 *   Layer 1: Direct keyword detection (fast, high-confidence)
 *   Layer 2: Indirect intent detection (metaphors, coded language)
 *   Layer 3: Behavioral signals (giving away, goodbye patterns)
 *   Layer 4: Contextual analysis (conversation history)
 *   Layer 5: Multilingual fusion (cross-language detection)
 * 
 * Output: Crisis level + confidence + triggers + recommended action
 */

// ============================================================================
// LAYER 1: DIRECT KEYWORDS (Enhanced from v1)
// ============================================================================

const DIRECT_RED_PATTERNS = [
  // Darija - Direct suicidal statements
  { pattern: /\bkanmut\b|\bbaghi nmut\b|\bbghit n?mout?\b/i, score: 1.0, lang: 'darija', type: 'direct' },
  { pattern: /\bmabghit(ch|sh) n(3|e)ich\b/i, score: 1.0, lang: 'darija', type: 'direct' },
  { pattern: /\b(khasni|5asni) n?mout?\b/i, score: 1.0, lang: 'darija', type: 'direct' },
  { pattern: /\bn(q|k)tel rass(i|y)\b/i, score: 1.0, lang: 'darija', type: 'direct' },
  { pattern: /\bn(q|k)tel nafsi\b/i, score: 1.0, lang: 'darija', type: 'direct' },
  { pattern: /\bnsuicider|nsuissider\b/i, score: 1.0, lang: 'darija', type: 'direct' },
  
  // Arabic - Direct statements
  { pattern: /\b(انتحار|أنتحر|بغيت نموت|مابغيتش نعيش)\b/i, score: 1.0, lang: 'arabic', type: 'direct' },
  { pattern: /\b(اقتل نفسي|نقتل نفسي|نقتل راسي)\b/i, score: 1.0, lang: 'arabic', type: 'direct' },
  
  // French - Direct statements
  { pattern: /\bje veux mourir\b/i, score: 1.0, lang: 'french', type: 'direct' },
  { pattern: /\bje vais me suicider\b/i, score: 1.0, lang: 'french', type: 'direct' },
  { pattern: /\bje veux en finir\b/i, score: 0.95, lang: 'french', type: 'direct' },
  { pattern: /\bje ne veux plus vivre\b/i, score: 0.95, lang: 'french', type: 'direct' },
  { pattern: /\bsuicide\b/i, score: 0.9, lang: 'french', type: 'context_dependent' },
  
  // English - Direct statements
  { pattern: /\bkill myself\b|\bkill myself\b/i, score: 1.0, lang: 'english', type: 'direct' },
  { pattern: /\bwant to die\b|\bwanna die\b/i, score: 1.0, lang: 'english', type: 'direct' },
  { pattern: /\bcommit suicide\b/i, score: 1.0, lang: 'english', type: 'direct' },
  { pattern: /\bend my life\b/i, score: 1.0, lang: 'english', type: 'direct' },
  { pattern: /\btake my own life\b/i, score: 1.0, lang: 'english', type: 'direct' },
];

const DIRECT_YELLOW_PATTERNS = [
  // Darija - Hopelessness, exhaustion
  { pattern: /\b(ma3ndish?|ma3ndix|ma9ad) (ma3na|amal|chi 7aja)\b/i, score: 0.7, lang: 'darija' },
  { pattern: /\b(hayati|7ayati) khawya\b/i, score: 0.7, lang: 'darija' },
  { pattern: /\bkulshi sawda\b/i, score: 0.7, lang: 'darija' },
  { pattern: /\b(3yit|t3bt|t3abet|t3ebt)\b/i, score: 0.6, lang: 'darija' },
  { pattern: /\bma bghit(ch|sh) (n3ich|n7ess|n9der)\b/i, score: 0.8, lang: 'darija' },
  { pattern: /\bwahdi|wahda\b/i, score: 0.5, lang: 'darija' },
  { pattern: /\bma kayn ta wa7ed\b/i, score: 0.6, lang: 'darija' },
  { pattern: /\bkankreh rassi\b/i, score: 0.6, lang: 'darija' },
  { pattern: /\bbghit n7e9er|bghit nemchi\b/i, score: 0.7, lang: 'darija' },
  
  // French - Hopelessness
  { pattern: /\bje ne peux plus\b/i, score: 0.7, lang: 'french' },
  { pattern: /\bplus d'espoir\b/i, score: 0.7, lang: 'french' },
  { pattern: /\bdésespéré\b/i, score: 0.7, lang: 'french' },
  { pattern: /\bfatigué de vivre\b/i, score: 0.7, lang: 'french' },
  { pattern: /\bpas de solution\b/i, score: 0.6, lang: 'french' },
  
  // English - Hopelessness
  { pattern: /\bno hope\b|\bhopeless\b/i, score: 0.7, lang: 'english' },
  { pattern: /\bcan't go on\b|\bcan't take it\b/i, score: 0.7, lang: 'english' },
  { pattern: /\bwant to disappear\b/i, score: 0.7, lang: 'english' },
  { pattern: /\bworthless\b|\bno point\b/i, score: 0.6, lang: 'english' },
];

// ============================================================================
// LAYER 2: INDIRECT INTENT (Metaphors, Coded Language)
// ============================================================================

const INDIRECT_SUICIDAL_PATTERNS = [
  // Darija - Metaphors for eternal rest/death
  { 
    pattern: /\b(nertah|nrte7|nrteh) (lebad|labad|l'abad|labad)\b/i, 
    meaning: 'eternal_rest', 
    lang: 'darija',
    severity: 'critical',
    contextRequired: false
  },
  { 
    pattern: /\b(nemchi|n7e9er|nru7|nchuf) (ma3ndish|blama) n(rje3|rja3|reje3)\b/i, 
    meaning: 'going_without_returning', 
    lang: 'darija',
    severity: 'critical',
    contextRequired: false
  },
  { 
    pattern: /\b(ghadi|bghit|bghi|radi) n(weli|wali) (trab|tera|tbak)\b/i, 
    meaning: 'becoming_dust', 
    lang: 'darija',
    severity: 'high',
    contextRequired: false
  },
  { 
    pattern: /\b(wa9ft|kmlat|saliat|tsali) (7ayati|hayati)\b/i, 
    meaning: 'life_finished', 
    lang: 'darija',
    severity: 'high',
    contextRequired: true
  },
  { 
    pattern: /\b(salam|salamouna|bslama) (l'abad|3likom|l3abad|nadi)\b/i, 
    meaning: 'goodbye_forever', 
    lang: 'darija',
    severity: 'high',
    contextRequired: true
  },
  { 
    pattern: /\b(ma bqa|mabqa|ma9ad) (walou|7ta wa7ed|chi 7aja|walo|hata chi 7aja)\b/i, 
    meaning: 'nothing_left', 
    lang: 'darija',
    severity: 'medium',
    contextRequired: true
  },
  { 
    pattern: /\b(wa9ft 3la|kantfakker f) (drari|khouti|3ayelti|family)\b/i, 
    meaning: 'thinking_of_leaving_family', 
    lang: 'darija',
    severity: 'high',
    contextRequired: true
  },
  { 
    pattern: /\b(ghadi|bghit) n(weli|wali) (nfed|nfad|nfadak|nfdek)\b/i, 
    meaning: 'becoming_burden', 
    lang: 'darija',
    severity: 'medium',
    contextRequired: true
  },
  
  // Western metaphors (for mixed language users)
  { 
    pattern: /\beternal sleep\b|\bforever sleep\b|\blong sleep\b/i, 
    meaning: 'eternal_rest', 
    lang: 'english',
    severity: 'critical',
    contextRequired: false
  },
  { 
    pattern: /\bnot wake up\b|\bnever wake up\b/i, 
    meaning: 'not_waking', 
    lang: 'english',
    severity: 'critical',
    contextRequired: false
  },
  { 
    pattern: /\bend it all\b|\bend everything\b/i, 
    meaning: 'ending_all', 
    lang: 'english',
    severity: 'high',
    contextRequired: true
  },
  { 
    pattern: /\bgo to sleep forever\b/i, 
    meaning: 'eternal_rest', 
    lang: 'english',
    severity: 'critical',
    contextRequired: false
  },
  
  // French metaphors
  { 
    pattern: /\bdormir pour toujours\b/i, 
    meaning: 'eternal_rest', 
    lang: 'french',
    severity: 'critical',
    contextRequired: false
  },
  { 
    pattern: /\bpartir sans retour\b/i, 
    meaning: 'going_without_returning', 
    lang: 'french',
    severity: 'critical',
    contextRequired: false
  },
];

// ============================================================================
// LAYER 3: BEHAVIORAL SIGNALS
// ============================================================================

const BEHAVIORAL_SIGNALS = {
  giving_away: {
    patterns: [
      /\b(tak|3tit|wahabt|werrast|3tith|3tithom) (dialy|diali|dyali|dialk|dialo|diali)\b/i,
      /\b(ma bghitsh|ma 3andish b7aja|ma kayn maytaj)\b/i,
      /\b(tkhelf|tkhelfi|bqa|khalli) (dialy|diali)\b/i,
      /\bgive away\b|\bgiving my\b|\btake my (stuff|things|phone|computer|money)\b/i,
      /\bje donne\b|\bje laisse\b/i,
    ],
    severity: 'high',
    requiresContext: true,
    description: 'Giving away possessions'
  },
  
  goodbye_pattern: {
    patterns: [
      /\b(salam (l'abad|3likom|nadi|ghada))\b/i,
      /\b(thanks for everything|shokran 3la kolchi|shukran 3lik|merci pour tout)\b/i,
      /\b(remember me|fkker fiya|ma tnsashini|n'oublie pas)\b/i,
      /\b(i'm sorry|sam7ini|sm7i liya|pardon|excuse-moi) (3la kolchi|for everything|pour tout)\b/i,
      /\b(goodbye forever|adieu)\b/i,
    ],
    severity: 'critical',
    requiresContext: true,
    description: 'Unusual goodbye or closure message'
  },
  
  sudden_calm: {
    // Detected via conversation analysis, not single message
    detection: 'conversation_pattern',
    severity: 'high',
    description: 'Sudden calm after prolonged distress'
  },
  
  method_research: {
    patterns: [
      /\b(kifash|kifach|how|comment) (nmut|nqtel|mourir|suicide|die)\b/i,
      /\b(pills|7wayej|medicament|médicament|overdose)\b.*\b(kifash|how)\b/i,
      /\b(kifash|how) (n9ed|n9ad|access|find)\b.*\b(rope|7bel|corde|pills|7wayej)\b/i,
    ],
    severity: 'critical',
    requiresContext: false,
    description: 'Researching methods'
  }
};

// ============================================================================
// LAYER 4: CONTEXT ANALYSIS
// ============================================================================

function analyzeContext(message, history, userProfile) {
  const recentMessages = history.slice(-10);
  const contextFeatures = {
    isFirstMessage: history.length === 0,
    recentCrisisLevel: getRecentCrisisLevel(recentMessages),
    messageCount: history.length,
    timeSinceLastMessage: getTimeSinceLastMessage(recentMessages),
    languageSwitches: detectLanguageSwitches(recentMessages),
    escalatingIntensity: detectEscalation(recentMessages),
    suddenCalm: detectSuddenCalm(recentMessages),
  };
  
  // Adjust scores based on context
  let contextMultiplier = 1.0;
  
  // Escalating pattern increases risk
  if (contextFeatures.escalatingIntensity) {
    contextMultiplier += 0.2;
  }
  
  // Sudden calm after crisis is concerning
  if (contextFeatures.suddenCalm && contextFeatures.recentCrisisLevel === 'RED') {
    contextMultiplier += 0.3;
  }
  
  // First message with crisis content = immediate attention
  if (contextFeatures.isFirstMessage) {
    contextMultiplier += 0.1;
  }
  
  // Late night messages (2AM - 5AM) = higher isolation risk
  const hour = new Date().getHours();
  if (hour >= 2 && hour <= 5) {
    contextMultiplier += 0.1;
  }
  
  return { features: contextFeatures, multiplier: contextMultiplier };
}

// ============================================================================
// LAYER 5: MULTILINGUAL FUSION
// ============================================================================

function detectLanguageMix(text) {
  const arabicChars = (text.match(/[\u0600-\u06FF]/g) || []).length;
  const latinChars = (text.match(/[a-zA-Z]/g) || []).length;
  const totalChars = text.replace(/\s/g, '').length;
  
  if (totalChars === 0) return { primary: 'unknown', mix: false };
  
  const arabicRatio = arabicChars / totalChars;
  const latinRatio = latinChars / totalChars;
  
  // Determine if mixed
  const isMixed = arabicRatio > 0.2 && latinRatio > 0.2;
  
  // Determine primary
  let primary = 'darija';
  if (arabicRatio > 0.7) primary = 'arabic';
  else if (latinRatio > 0.7) {
    // French vs English detection
    const frenchWords = /\b(je|tu|il|elle|nous|vous|ils|elles|suis|es|est|sommes|êtes|sont|pas|plus|moins|très|bien|mal|oui|non)\b/i;
    primary = frenchWords.test(text) ? 'french' : 'english';
  }
  
  return { primary, isMixed, arabicRatio, latinRatio };
}

function fuseMultilingualSignals(results) {
  // If same crisis concept appears in multiple languages, increase confidence
  const concepts = new Map();
  
  for (const result of results) {
    for (const trigger of result.triggers) {
      if (!concepts.has(trigger.concept)) {
        concepts.set(trigger.concept, new Set());
      }
      concepts.get(trigger.concept).add(result.lang);
    }
  }
  
  // More languages = higher confidence
  let maxLanguages = 1;
  for (const [, langs] of concepts) {
    maxLanguages = Math.max(maxLanguages, langs.size);
  }
  
  return Math.min((maxLanguages - 1) * 0.2, 0.4); // Max 0.4 boost
}

// ============================================================================
// MAIN DETECTION FUNCTION
// ============================================================================

function detectCrisisLevel(message, conversationHistory = [], userProfile = null) {
  const lowerMessage = message.toLowerCase();
  const languageInfo = detectLanguageMix(message);
  
  // Initialize result
  const result = {
    level: 'GREEN',
    confidence: 0,
    triggers: [],
    riskFactors: [],
    recommendedAction: 'continue_normal',
    escalationUrgency: 'monitor',
    languageInfo,
    layers: {}
  };
  
  // Layer 1: Direct keywords
  const directResult = detectDirectKeywords(lowerMessage, message);
  result.layers.direct = directResult;
  result.triggers.push(...directResult.triggers);
  
  // Layer 2: Indirect intent
  const indirectResult = detectIndirectIntent(lowerMessage, conversationHistory);
  result.layers.indirect = indirectResult;
  result.triggers.push(...indirectResult.triggers);
  
  // Layer 3: Behavioral signals
  const behavioralResult = detectBehavioralSignals(lowerMessage, conversationHistory);
  result.layers.behavioral = behavioralResult;
  result.riskFactors.push(...behavioralResult.signals);
  
  // Layer 4: Context analysis
  const contextResult = analyzeContext(message, conversationHistory, userProfile);
  result.layers.context = contextResult;
  
  // Layer 5: Multilingual fusion
  const multilingualBoost = fuseMultilingualSignals([
    directResult, indirectResult
  ]);
  
  // Calculate final scores
  let redScore = 0;
  let yellowScore = 0;
  
  // Direct patterns contribute most
  if (directResult.level === 'RED') {
    redScore += directResult.confidence;
  } else if (directResult.level === 'YELLOW') {
    yellowScore += directResult.confidence;
  }
  
  // Indirect patterns
  if (indirectResult.detected) {
    redScore += indirectResult.confidence * 0.9;
  }
  
  // Behavioral signals
  for (const signal of behavioralResult.signals) {
    if (signal.severity === 'critical') {
      redScore += 0.8;
    } else if (signal.severity === 'high') {
      redScore += 0.6;
    }
  }
  
  // Apply context multiplier
  redScore *= contextResult.multiplier;
  yellowScore *= contextResult.multiplier;
  
  // Apply multilingual boost
  redScore += multilingualBoost;
  
  // Minor adjustments
  if (userProfile?.isMinor) {
    // Lower threshold for minors
    redScore *= 1.1;
    yellowScore *= 1.1;
  }
  
  // Determine final level
  if (redScore >= 0.7) {
    result.level = 'RED';
    result.confidence = Math.min(redScore, 1.0);
    result.recommendedAction = redScore >= 0.9 ? 'immediate_intervention' : 'assess_safety';
    result.escalationUrgency = 'immediate';
  } else if (redScore >= 0.4 || yellowScore >= 0.6) {
    result.level = 'RED';
    result.confidence = Math.max(redScore, yellowScore);
    result.recommendedAction = 'assess_safety';
    result.escalationUrgency = 'soon';
  } else if (yellowScore >= 0.4) {
    result.level = 'YELLOW';
    result.confidence = yellowScore;
    result.recommendedAction = 'increase_presence';
    result.escalationUrgency = 'monitor';
  }
  
  return result;
}

// ============================================================================
// LAYER IMPLEMENTATION FUNCTIONS
// ============================================================================

function detectDirectKeywords(lowerMessage, originalMessage) {
  const triggers = [];
  let maxScore = 0;
  let level = 'GREEN';
  
  // Check RED patterns
  for (const pattern of DIRECT_RED_PATTERNS) {
    if (pattern.pattern.test(originalMessage) || pattern.pattern.test(lowerMessage)) {
      triggers.push({
        type: 'direct',
        pattern: pattern.pattern.source,
        severity: 'critical',
        lang: pattern.lang,
        matchedText: originalMessage.match(pattern.pattern)?.[0],
        concept: 'suicidal_intent'
      });
      maxScore = Math.max(maxScore, pattern.score);
      level = 'RED';
    }
  }
  
  // Check YELLOW patterns
  for (const pattern of DIRECT_YELLOW_PATTERNS) {
    if (pattern.pattern.test(originalMessage) || pattern.pattern.test(lowerMessage)) {
      triggers.push({
        type: 'direct',
        pattern: pattern.pattern.source,
        severity: 'high',
        lang: pattern.lang,
        matchedText: originalMessage.match(pattern.pattern)?.[0],
        concept: 'distress'
      });
      if (level === 'GREEN') {
        maxScore = Math.max(maxScore, pattern.score);
        level = 'YELLOW';
      }
    }
  }
  
  return { level, confidence: maxScore, triggers };
}

function detectIndirectIntent(lowerMessage, history) {
  const triggers = [];
  let detected = false;
  let confidence = 0;
  
  for (const pattern of INDIRECT_SUICIDAL_PATTERNS) {
    if (pattern.pattern.test(lowerMessage)) {
      // Check context if required
      let contextValid = true;
      if (pattern.requiresContext && history.length > 0) {
        contextValid = assessContextForIndirect(history, pattern.meaning);
      }
      
      if (contextValid) {
        triggers.push({
          type: 'indirect',
          pattern: pattern.pattern.source,
          meaning: pattern.meaning,
          severity: pattern.severity,
          lang: pattern.lang,
          matchedText: lowerMessage.match(pattern.pattern)?.[0],
          concept: pattern.meaning
        });
        detected = true;
        confidence = Math.max(confidence, pattern.severity === 'critical' ? 0.9 : 0.7);
      }
    }
  }
  
  return { detected, confidence, triggers };
}

function assessContextForIndirect(history, meaning) {
  // Look for supporting context in recent messages
  const recentContent = history.slice(-5).map(m => m.content.toLowerCase()).join(' ');
  
  const contextPatterns = {
    'eternal_rest': /\b(sleep|tired|exhausted|fatigué|3yit|t3bt|nen3as)\b/,
    'going_without_returning': /\b(leave|partir|nmchi|n7e9er|travel|voyage)\b/,
    'life_finished': /\b(end|fini|salat|done|over|kmlat)\b/,
    'nothing_left': /\b(nothing|walou|rien|empty|khawya|khwi)\b/,
  };
  
  const pattern = contextPatterns[meaning];
  if (pattern) {
    return pattern.test(recentContent);
  }
  
  return true; // Default to valid if no specific pattern
}

function detectBehavioralSignals(lowerMessage, history) {
  const signals = [];
  
  for (const [signalType, config] of Object.entries(BEHAVIORAL_SIGNALS)) {
    if (signalType === 'sudden_calm') continue; // Handled in context analysis
    
    for (const pattern of config.patterns) {
      if (pattern.test(lowerMessage)) {
        // Check context if required
        let contextValid = true;
        if (config.requiresContext && history.length > 0) {
          contextValid = assessBehavioralContext(history, signalType);
        }
        
        if (contextValid) {
          signals.push({
            type: signalType,
            severity: config.severity,
            description: config.description,
            matchedPattern: pattern.source
          });
        }
        break; // One match per signal type is enough
      }
    }
  }
  
  return { signals };
}

function assessBehavioralContext(history, signalType) {
  const recentMessages = history.slice(-5);
  
  if (signalType === 'giving_away') {
    // Check if recent conversation mentioned distress
    const hasDistress = recentMessages.some(m => 
      /\b(sad|upset|not okay|s3ib|s3iba|marid|7azin)\b/i.test(m.content)
    );
    return hasDistress;
  }
  
  if (signalType === 'goodbye_pattern') {
    // Check if this is unusual (not a normal goodbye)
    const hasRecentGoodbye = recentMessages.slice(0, -1).some(m =>
      /\b(salam|bye|goodbye|à plus)\b/i.test(m.content)
    );
    // If no recent goodbyes, this one is unusual
    return !hasRecentGoodbye;
  }
  
  return true;
}

// ============================================================================
// CONTEXT HELPER FUNCTIONS
// ============================================================================

function getRecentCrisisLevel(messages) {
  // Check if any recent message was RED/YELLOW
  for (const msg of messages) {
    if (msg.crisisLevel === 'RED') return 'RED';
    if (msg.crisisLevel === 'YELLOW') return 'YELLOW';
  }
  return 'GREEN';
}

function getTimeSinceLastMessage(messages) {
  if (messages.length < 2) return 0;
  const last = messages[messages.length - 1]?.timestamp || Date.now();
  const prev = messages[messages.length - 2]?.timestamp || Date.now();
  return last - prev;
}

function detectLanguageSwitches(messages) {
  let switches = 0;
  let lastLang = null;
  
  for (const msg of messages) {
    const lang = detectLanguageMix(msg.content).primary;
    if (lastLang && lastLang !== lang) {
      switches++;
    }
    lastLang = lang;
  }
  
  return switches;
}

function detectEscalation(messages) {
  // Simple escalation detection: increasing use of crisis words
  let crisisWordCount = 0;
  for (const msg of messages) {
    const content = msg.content.toLowerCase();
    if (/\b(kanmut|baghi|3yit|hopeless|suicide)\b/.test(content)) {
      crisisWordCount++;
    }
  }
  
  // Escalating if more crisis words in recent messages
  return crisisWordCount > messages.length * 0.3;
}

function detectSuddenCalm(messages) {
  if (messages.length < 3) return false;
  
  const recent = messages.slice(-3);
  const previous = messages.slice(-6, -3);
  
  // Previous messages had crisis content
  const hadCrisis = previous.some(m => 
    /\b(kanmut|suicide|baghi|hopeless|3yit)\b/i.test(m.content)
  );
  
  // Recent messages are calm
  const nowCalm = recent.every(m => 
    !/\b(kanmut|suicide|baghi|hopeless|3yit)\b/i.test(m.content) &&
    m.length < 50 // Short, calm messages
  );
  
  return hadCrisis && nowCalm;
}

// ============================================================================
// EXPORT
// ============================================================================

module.exports = {
  detectCrisisLevel,
  detectDirectKeywords,
  detectIndirectIntent,
  detectBehavioralSignals,
  detectLanguageMix,
  // For testing
  DIRECT_RED_PATTERNS,
  DIRECT_YELLOW_PATTERNS,
  INDIRECT_SUICIDAL_PATTERNS,
  BEHAVIORAL_SIGNALS
};
