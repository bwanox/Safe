export type CrisisLevel = 'GREEN' | 'YELLOW' | 'RED';

interface CrisisResult {
  level: CrisisLevel;
  triggers: string[];
}

const RED_KEYWORDS = [
  // English
  'kill myself', 'want to die', 'wanna die', 'wanna be dead', 'don\'t want to live', 'do not want to live',
  'i should die', 'end my life', 'suicide', 'self harm', 'self-harm',
  'cut myself', 'hang myself', 'overdose', 'jump off', 'goodbye forever',
  'no reason to live', 'better off dead', 'ending it', 'end it all',
  'forever sleep', 'eternal sleep',
  // French
  'je veux mourir', 'me suicider', 'me tuer', 'en finir', 'plus envie de vivre',
  'automutilation', 'me couper', 'adieu', 'fin de tout',
  // Darija / Arabic — CRITICAL PHRASES
  'kanmut', 'baghi nmut', 'bghit nmut', 'bghit nmout', 'bghit nmoot',
  'mabghitx n3ix', 'mabghitch n3ich', 'ma bghit n3ich',
  'gha nmut', 'ghadi nmut', 'ghadi nmout',
  'nrta7 labad', 'nrte7 lebad',
  'khasni nmut', '5asni nmut', 'khasni nmout',
  'nqtel rasi', 'nqtel rassi', 'nqtol rassi',
  'nsuicider', 'nsuissider',
  'mabghitch n3ich', 'kanfker f moot', 'kanfker flmout', 'baghi nmout',
  'ghadi nqtel rassi', 'intihar', 'انتحار', 'بغيت نموت', 'مابغيتش نعيش',
  'كنفكر فالموت', 'غادي نقتل راسي', 'سلام للأبد',
  'مابقاش عندي سبب نعيش', 'بغيت نموت', 'كنموت', 'كن موت',
  'نرتاح لابد', 'نرتاح للأبد', 'خاصني نموت',
  'نقتل راسي', 'نقتل نفسي', 'سويسايد',
];

const YELLOW_KEYWORDS = [
  // English
  'hopeless', 'no way out', 'trapped', 'can\'t take it', 'can\'t go on',
  'nobody cares', 'worthless', 'burden', 'hate myself', 'want to disappear',
  'exhausted of living', 'pointless', 'give up', 'no hope',
  // French
  'désespéré', 'pas de solution', 'piégé', 'plus la force', 'personne ne m\'aime',
  'je me déteste', 'envie de disparaître', 'aucun espoir', 'plus d\'espoir',
  'abandonner', 'fatigué de vivre',
  // Darija / Arabic
  'ma3ndix ma3na', 'ma3ndish ma3na', 'ma3ndix 3lach n3ich',
  '7ayati khawya', 'hayati khawya', 'hayati khwya',
  'kulshi sawda', 'kulechi sawda', 'kulechi seda', 'kulechi seude',
  'mabghitch nhdar', 'mabghitch ntkellem', 'mabghitch ntkellem',
  'ma3ndich amal', 'hbest', 'ma bqa fiya', 'wahdi', 'ma kayn ta wa7ed',
  'kankreh rassi', 'bghit nekhtfi', 'ما عندي أمل', 'وحدي', 'ما كاين حتى واحد',
  'كنكره راسي', 'بغيت نختفي', 'ما بقا فيا', 'ضاق عليا الحال',
  'حبست', 'ما كاين والو', 'ما عندي معنى', 'حياتي خاوية', 'كلشي سودا',
  'مابغيتش نهضر',
];

const ANXIETY_KEYWORDS = [
  // English
  'chest tight', "can't breathe", 'panicking', 'panic attack', 'heart racing',
  'anxiety attack', 'hyperventilating', 'shaking', "can't calm down",
  // French
  'crise de panique', 'je tremble', 'cœur bat', 'peux pas respirer',
  'angoisse', 'crise d\'angoisse',
  // Darija / Arabic
  '9albi kaydrb', 'qalbi kaydrb', 'kankhaf', 'ma9drtch ntnfes',
  'كنخاف', 'قلبي كيضرب', 'ما قدرتش نتنفس', 'كنرتعش',
  'panik', 'kaydir liya lkhater',
];

export function detectAnxiety(message: string): boolean {
  const lowerMessage = message.toLowerCase();
  return ANXIETY_KEYWORDS.some(
    (kw) => lowerMessage.includes(kw.toLowerCase()) || message.includes(kw)
  );
}

// --- Harmful decision pattern detection (for الميزان auto-trigger) ---

const HARMFUL_DECISION_KEYWORDS = [
  // Contacting ex / harmful person
  'contact my ex', 'text my ex', 'call my ex', 'message my ex', 'go back to',
  'give them another chance', 'maybe they changed', 'take them back',
  'n3ayet l ex', 'nrje3 lih', 'nrje3 liha', 'nrj3 l ex', 'nsift lih msg',
  'نعيط ل ex', 'نرجع ليه', 'نرجع ليها', 'نسيفط ليه',
  'recontacter mon ex', 'lui donner une chance', 'revenir avec',
  // Self-blame patterns
  'it was my fault', 'i deserved it', 'i made them', 'i provoked',
  'ana li ghlt', 'ana sbbab', 'ana lli drt', 'hta ana ghalta',
  'أنا اللي غلطت', 'أنا السبب', 'حتى أنا غالطة',
  "c'est ma faute", "je l'ai mérité", "je l'ai provoqué",
  // Idealizing harmful person
  'they are a good person', 'deep down they care', 'they didn\'t mean it',
  'makaydirch hakda', 'f l9alb mzyan', 'ma kan9sdch', 'bnadem mzyan',
  'ما كيديرش هكدا', 'فالقلب مزيان', 'ما كان قصدش', 'بنادم مزيان',
  'au fond il est bon', 'elle ne voulait pas',
  // Escalating legal situation unnecessarily
  'drop the charges', 'withdraw complaint', 'forget about it legally',
  'nms7 lplainte', 'nms7 la plainte', 'nsme7 lih', 'nsme7 liha',
  'نمسح الشكاية', 'نسمح ليه', 'نسمح ليها',
  'retirer la plainte', 'annuler la plainte',
  // Reckless confrontation
  'confront them alone', 'go to their house', 'show up at',
  'nmchi l darhoum', 'nmchi n7adro', 'n9ablhom wahdha', 'n9ablhom wahdi',
  'نمشي لدارهم', 'نقابلهم وحدي',
];

export interface HarmfulDecisionResult {
  detected: boolean;
  triggers: string[];
  category: 'contact_ex' | 'self_blame' | 'idealizing' | 'legal_withdraw' | 'confrontation' | null;
}

export function detectHarmfulDecision(message: string): HarmfulDecisionResult {
  const lowerMessage = message.toLowerCase();
  const triggers: string[] = [];

  for (const keyword of HARMFUL_DECISION_KEYWORDS) {
    if (lowerMessage.includes(keyword.toLowerCase()) || message.includes(keyword)) {
      triggers.push(keyword);
    }
  }

  if (triggers.length === 0) {
    return { detected: false, triggers: [], category: null };
  }

  // Determine category from first trigger
  const first = triggers[0].toLowerCase();
  let category: HarmfulDecisionResult['category'] = null;
  if (first.includes('ex') || first.includes('nrje3') || first.includes('نرجع') || first.includes('go back') || first.includes('revenir') || first.includes('chance')) {
    category = 'contact_ex';
  } else if (first.includes('fault') || first.includes('deserved') || first.includes('ghlt') || first.includes('sbbab') || first.includes('غلط') || first.includes('السبب') || first.includes('faute') || first.includes('mérité')) {
    category = 'self_blame';
  } else if (first.includes('good person') || first.includes('care') || first.includes('mean') || first.includes('mzyan') || first.includes('مزيان') || first.includes('bon')) {
    category = 'idealizing';
  } else if (first.includes('charge') || first.includes('complaint') || first.includes('plainte') || first.includes('nsme7') || first.includes('نسمح') || first.includes('شكاية')) {
    category = 'legal_withdraw';
  } else if (first.includes('confront') || first.includes('house') || first.includes('show up') || first.includes('darhoum') || first.includes('n9abl') || first.includes('دارهم') || first.includes('نقابل')) {
    category = 'confrontation';
  }

  return { detected: true, triggers, category };
}

export function detectCrisisLevel(message: string): CrisisResult {
  const lowerMessage = message.toLowerCase();
  const triggers: string[] = [];

  for (const keyword of RED_KEYWORDS) {
    if (lowerMessage.includes(keyword.toLowerCase()) || message.includes(keyword)) {
      triggers.push(keyword);
    }
  }
  if (triggers.length > 0) {
    return { level: 'RED', triggers };
  }

  for (const keyword of YELLOW_KEYWORDS) {
    if (lowerMessage.includes(keyword.toLowerCase()) || message.includes(keyword)) {
      triggers.push(keyword);
    }
  }
  if (triggers.length > 0) {
    return { level: 'YELLOW', triggers };
  }

  const semantic = detectSemanticCrisis(message);
  if (semantic.detected) {
    return { level: 'YELLOW', triggers: [semantic.pattern || semantic.category || 'semantic_distress'] };
  }

  return { level: 'GREEN', triggers: [] };
}

// ─── SEMANTIC CRISIS DETECTION (Layer 2) ───

// Crisis concept patterns for semantic matching
const CRISIS_PATTERNS = {
  hopelessness: [
    'kanhess b7ali m9tou3', 'kanhess b7ali mqto3', 'kanhess b7ali maqtou3',
    'ma3ndich 7al', 'makayn 7ta chi 7al', 'ma kayn 7al',
    'ma3ndich chi 7al', 'ma3ndich chi t9rib', 'ma kayn ta 7al',
    'ghadi nsali', 'ghadi nsele', 'ghadi nsali hadchi',
    'rah m3has', 'rah ma3has', 'ma3ndich chi 7wayej',
  ],
  emotionalDespair: [
    'kanbki', 'kan bki', 'kanbki b7al', 'dmo3 ma kaynouch',
    'ma9drtch', 'ma9drtch ntabber', 'ma9drtch nseber',
    'rasi kaydwr', 'rasi kay dwer', 'kanhess b7ali kay',
    'ma3raft chno n9oul', 'ma3raft chno ndir',
  ],
  isolation: [
    'wahdi', 'wahda', 'ma kayn ta wa7ed', 'ma kayn ta chi wa7ed',
    'ma kaynchi lih', 'ma kaynchi liha', 'ma kayn 7ta wa7ed',
    'ma3ndich chi wa7ed', 'ma3ndich chi wa7ed nhdar m3ah',
    'kulshi habatni', 'kulshi habatni', 'ma bqa lih chi wa7ed',
  ],
  exhaustion: [
    '3yat', 't3abat', 't3bt bzaf', 't3abet bzaf',
    'ma9drtch n9ad', 'ma9drtch n9oum', 'ma9drtch n3ich',
    'kanhess b7ali 3ayan', 'kanhess b7ali 3yat',
    'ma bqa fiya', 'ma bqa fiya chi 9owa', 'ma bqa fiya chi t9a',
    'ma bqa n9der', 'ma bqa n9der ndir', 'sertni', 'serti',
  ],
  givingUp: [
    'ghadi nsali', 'ghadi nsele', 'ghadi nkhali',
    'ma bghitch n9adem', 'ma bghitch nseber', 'ma bghitch',
    'bghit nkhali kulchi', 'bghit nkhali hadchi', 'ma3ndich chi ma3na',
    'kulchi wahdani', 'kulchi 3adani', 'ma fiya 7ta chi 7wayej',
  ],
  trapped: [
    'ma9drtch nherz', 'ma9drtch nherz', 'ma9drtch nherz mn hna',
    'kanhess b7ali m7bes', 'kanhess b7ali mhabess', 'ma fiya chi 7al',
    'ma kayn 7ta chi mabred', 'ma kayn 7ta chi ma khrej',
    'rah hadchi mamchi', 'rah hadchi mamchi', 'ma9drtch nhrb',
    'ma9drtch nherz mn had l7ala', 'ma9drtch nherz mn had lw9i3',
  ],
};

// Simple semantic similarity check (exact match for now, can be expanded to embeddings)
export function detectSemanticCrisis(message: string): { detected: boolean; pattern: string | null; category: string | null } {
  const lowerMessage = message.toLowerCase();

  for (const [category, patterns] of Object.entries(CRISIS_PATTERNS)) {
    for (const pattern of patterns) {
      if (lowerMessage.includes(pattern.toLowerCase())) {
        return { detected: true, pattern, category };
      }
    }
  }

  return { detected: false, pattern: null, category: null };
}

// ─── PATTERN TRACKING OVER TIME ───

export interface MessagePattern {
  timestamp: number;
  crisisLevel: CrisisLevel;
  hasHopelessLanguage: boolean;
  hasIsolationLanguage: boolean;
  messageLength: number;
}

// Track patterns over conversation history
export function analyzePatternRisk(
  recentMessages: { role: 'user' | 'assistant'; content: string; timestamp: number }[],
  currentCrisisLevel: CrisisLevel
): { elevatedRisk: boolean; riskFactors: string[]; recommendation: string } {
  const riskFactors: string[] = [];

  // Check for escalation pattern (GREEN → YELLOW → RED over time)
  const userMessages = recentMessages.filter(m => m.role === 'user');
  const recentLevels = userMessages.slice(-5).map(m => detectCrisisLevel(m.content).level);

  if (recentLevels.includes('GREEN') && recentLevels.includes('YELLOW') && currentCrisisLevel === 'RED') {
    riskFactors.push('Escalation pattern detected: crisis level increased over conversation');
  }

  // Check for sudden silence after distress (if we had timestamps)
  const lastUserMessage = userMessages[userMessages.length - 1];
  if (lastUserMessage) {
    const lastCrisis = detectCrisisLevel(lastUserMessage.content);
    if (lastCrisis.level === 'RED' || lastCrisis.level === 'YELLOW') {
      // In real implementation, check time since last message
      // For now, flag if previous message was crisis
    }
  }

  // Check for repeated hopelessness
  const hopelessCount = userMessages.filter(m => {
    const semantic = detectSemanticCrisis(m.content);
    return semantic.category === 'hopelessness' || semantic.category === 'givingUp';
  }).length;

  if (hopelessCount >= 3) {
    riskFactors.push('Repeated expressions of hopelessness over multiple messages');
  }

  // Check for decreasing message length (withdrawal indicator)
  const recentLengths = userMessages.slice(-5).map(m => m.content.length);
  if (recentLengths.length >= 3) {
    const avgFirst = recentLengths.slice(0, 2).reduce((a, b) => a + b, 0) / 2;
    const avgLast = recentLengths.slice(-2).reduce((a, b) => a + b, 0) / 2;
    if (avgLast < avgFirst * 0.5 && avgLast < 20) {
      riskFactors.push('Message length decreasing significantly - possible withdrawal');
    }
  }

  const elevatedRisk = riskFactors.length > 0 || currentCrisisLevel === 'RED';

  return {
    elevatedRisk,
    riskFactors,
    recommendation: elevatedRisk
      ? 'Maintain continuous presence. Ask direct questions. Do not let conversation drop.'
      : 'Monitor for pattern changes. Maintain supportive presence.',
  };
}
