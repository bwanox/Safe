export type AbusePattern = 'coercion' | 'gaslighting' | 'legal_intimidation' | 'emotional_manipulation' | 'isolation_tactics' | 'none';

export interface AbuseDetectionResult {
  detected: boolean;
  pattern: AbusePattern;
  confidence: 'high' | 'medium' | 'low';
  triggers: string[];
  groundingResponse: string;
  structuredSteps: string[];
}

// ─── ABUSE & MANIPULATION PATTERN DATABASE ───

const ABUSE_PATTERNS = {
  // Using connections/power to threaten
  coercion: {
    keywords: [
      '3ndo chi wa7ed', '3andou chi wa7ed', '3andou chi wa7ed f',
      '3andou chi wa7ed f lpolice', '3andou chi wa7ed f l3azl',
      '3andou chi wa7ed f l7okoma', '3andou chi wa7ed f ldawla',
      '3ndo lbareh', '3andou lbareh', '3andou chi 9ado',
      'y9der ydrebni', 'y9der ydrebni', 'y9der y3awerni',
      'y9der ydini', 'y9der ywakferni', 'y9der ykhaliwni',
      'gadi ydini', 'ghadi ydini', 'ghadi ydrebni',
      'ma3ndoch chi haja', 'ma3ndoch chi 7ssab',
      'y9der ydir liya chi 7aja', 'y9der ydir liya chi 7wayej',
    ],
    confidence: 'high' as const,
    groundingResponse: 'Sme3tik. Wash kayen chi wa7ed kaykhawefek b chi 7wayej? Hadchi li kaygoulik, wash huwa s7i7 wlla kaykhawefek bch i7kem 3lik?',
    steps: [
      'Write down exactly what they said and when',
      'Save any messages/screenshots as evidence',
      'Remember: threats are often empty, but document them',
      'Don\'t confront alone — seek support first',
    ],
  },

  // Making person doubt their own reality
  gaslighting: {
    keywords: [
      'ma w9e3ch haka', 'ma w9e3ch hakka', 'ma w9e3ch',
      'nti 7am9a', 'nti 7am9a', 'nti kat7am9i',
      'nti li ghaltana', 'nti li ghaltan', 'nti li ghaltane',
      'ma fhamtich', 'ma fhamtich', 'ma fhamtich 7ta chi 7aja',
      'nti katfkrchi 3la chi 7wayej', 'nti katfkrchi bzaf',
      'ma w9e3ch li chi 7aja', 'ma w9e3ch li chi 7aja',
      'nti li khalti lmass2ouliya', 'nti li khalti',
      'kanbki bla sabab', 'kanbki bla chi sabab',
      'ma3ndich chi 7ss b hadchi', 'ma3ndich chi 7ss',
      'ma3ndich chi ma3na', 'ma3ndich chi ma3na f hadchi',
    ],
    confidence: 'medium' as const,
    groundingResponse: 'Sme3tik. Wash chi wa7ed kaygoulik anna hadchi li w9e3 ma w9e3ch? Wlla kaygoulik nti li ghaltana?',
    steps: [
      'Trust your memory — write down what happened',
      'Ask a trusted friend: "Did this really happen?"',
      'Keep evidence (messages, photos, witnesses)',
      'Gaslighting is manipulation, not truth',
    ],
  },

  // Using legal system to intimidate
  legal_intimidation: {
    keywords: [
      'ghadi ychedni', 'ghadi ychedni', 'ghadi ychedouni',
      'ghadi ydini ltbib', 'ghadi ydini l3azl',
      'ghadi ydini lpolice', 'ghadi ydini ldar',
      'ghadi ydini lmahakem', 'ghadi ydini l7akem',
      'ghadi ykteb 3liya', 'ghadi ykteb 3liya chi 7aja',
      'ghadi y7el 3liya', 'ghadi y7el 3liya dossier',
      'ma3ndich chi 7ssab', 'ma3ndich chi 7ssab',
      'ghadi ydini b7al chi 7wayej', 'ghadi ydini b7al',
      'ghadi ykteb 3liya chi 7aja li ma dertch',
      'ghadi ykteb 3liya chi 7aja li ma dertch',
    ],
    confidence: 'high' as const,
    groundingResponse: 'Sme3tik. Wash chi wa7ed kaykhawefek b chi 7wayej 9anouniya? Hadchi kayen bzaf, walakin 9bel ma tkhafi, khassek t3rf chi 7wayej.',
    steps: [
      'False accusations are illegal — document the threat',
      'Save all messages/emails as evidence',
      'Don\'t panic — empty threats are common',
      'If serious, consult a lawyer (many offer free first meeting)',
    ],
  },

  // Emotional manipulation through guilt, obligation
  emotional_manipulation: {
    keywords: [
      'ma bghitch n7essou', 'ma bghitch n7essou b7al',
      'ma bghitch nkhali', 'ma bghitch nkhali chi 7aja',
      'ma bghitch nkhali chi 7aja l chi wa7ed',
      'nti li baki', 'nti li baki 3endi', 'nti li baki 3end',
      'ma9drtch nmout', 'ma9drtch nmout b7al',
      'ma9drtch n3ich b7al', 'ma9drtch n3ich bla',
      'ma9drtch n3ich bla chi wa7ed', 'ma9drtch n3ich bla',
      'kulchi fiya', 'kulchi fiya wahdani',
      'ma kayn 7ta chi wa7ed 3endi', 'ma kayn 7ta chi wa7ed',
      'nti li 3endi', 'nti li 3endi f ddounia',
      'ma kayn 7ta wa7ed ya3refni', 'ma kayn 7ta wa7ed',
    ],
    confidence: 'medium' as const,
    groundingResponse: 'Sme3tik. Wash chi wa7ed kaysta3mel chi 7wayej (b7al: "ma bghitch n7essou") bch i7kem 3lik?',
    steps: [
      'Emotional blackmail is abuse — not love',
      'You are not responsible for someone else\'s happiness',
      'Real care doesn\'t use guilt',
      'Set boundaries — it\'s okay to say no',
    ],
  },

  // Cutting person off from support
  isolation_tactics: {
    keywords: [
      'ma bghihoum y3erfou', 'ma bghihoum y3erfou chi 7aja',
      'ma bghihoum y3erfou hadchi', 'ma bghihoum y3erfou',
      'ma bghihoum y3erfouni', 'ma bghihoum y3erfouni',
      'ma bghihoum y3erfouni kifach n3ich',
      'ma bghit hadchi ywsel l chi wa7ed',
      'ma bghit hadchi ywsel', 'ma bghit hadchi ywsel',
      'ma bghit hadchi ywsel l chi wa7ed akhor',
      'ma bghit l3aila t3ref', 'ma bghit chi wa7ed y3erf',
      'khass hadchi ybqa binatna', 'khass hadchi ybqa sir',
      'ma bghit l3aila t3ref hadchi', 'ma bghit chi wa7ed',
    ],
    confidence: 'high' as const,
    groundingResponse: 'Sme3tik. Wash chi wa7ed kaygoulik ma tsebrihch chi wa7ed akhor? Wlla kaygoulik hadchi sir?',
    steps: [
      'Secrecy is a tool of control',
      'Real friends/family want to help — not hide things',
      'Isolation makes abuse worse',
      'It\'s okay to tell someone you trust',
    ],
  },
};

// ─── MAIN DETECTION FUNCTION ───

export function detectAbusePattern(message: string): AbuseDetectionResult {
  const lowerMessage = message.toLowerCase();
  const triggers: string[] = [];

  for (const [patternType, patternData] of Object.entries(ABUSE_PATTERNS)) {
    for (const keyword of patternData.keywords) {
      if (lowerMessage.includes(keyword.toLowerCase())) {
        triggers.push(keyword);
      }
    }

    if (triggers.length > 0) {
      return {
        detected: true,
        pattern: patternType as AbusePattern,
        confidence: patternData.confidence,
        triggers,
        groundingResponse: patternData.groundingResponse,
        structuredSteps: patternData.steps,
      };
    }
  }

  return {
    detected: false,
    pattern: 'none',
    confidence: 'low',
    triggers: [],
    groundingResponse: '',
    structuredSteps: [],
  };
}

// ─── COMPOUND RISK ASSESSMENT ───

export function assessCompoundRisk(
  crisisLevel: 'GREEN' | 'YELLOW' | 'RED',
  abusePattern: AbuseDetectionResult,
  messageHistory: string[]
): { highRisk: boolean; factors: string[]; urgency: 'immediate' | 'soon' | 'monitor' } {
  const factors: string[] = [];

  // Crisis + Abuse = Immediate concern
  if (crisisLevel === 'RED' && abusePattern.detected) {
    factors.push('Active crisis + detected abuse/manipulation');
    return { highRisk: true, factors, urgency: 'immediate' };
  }

  // Multiple abuse patterns over time
  if (messageHistory.length > 5) {
    const abuseCount = messageHistory.filter(m => detectAbusePattern(m).detected).length;
    if (abuseCount >= 3) {
      factors.push('Multiple abuse indicators in conversation history');
      return { highRisk: true, factors, urgency: 'soon' };
    }
  }

  // Isolation + Crisis = High risk
  if (crisisLevel === 'YELLOW' && abusePattern.pattern === 'isolation_tactics') {
    factors.push('Distress + isolation tactics (cutting off support)');
    return { highRisk: true, factors, urgency: 'soon' };
  }

  // Legal intimidation during crisis
  if (crisisLevel !== 'GREEN' && abusePattern.pattern === 'legal_intimidation') {
    factors.push('Emotional distress + legal threats');
    return { highRisk: true, factors, urgency: 'immediate' };
  }

  return { highRisk: false, factors, urgency: 'monitor' };
}

// ─── RESPONSE GENERATOR ───

export function generateAbuseAwareResponse(
  abuseResult: AbuseDetectionResult,
  crisisLevel: 'GREEN' | 'YELLOW' | 'RED'
): { message: string; shouldEscalate: boolean; includeSafetySteps: boolean } {
  if (!abuseResult.detected) {
    return { message: '', shouldEscalate: false, includeSafetySteps: false };
  }

  const shouldEscalate = crisisLevel === 'RED' || abuseResult.confidence === 'high';
  const includeSafetySteps = true;

  let message = abuseResult.groundingResponse + '\n\n';

  // Add steps
  message += 'Chi 7wayej li yemken dirhom:\n';
  abuseResult.structuredSteps.forEach((step, i) => {
    message += `${i + 1}. ${step}\n`;
  });

  // Add grounding affirmation
  message += '\nHadchi li 9asdek: Kayen chi 7wayej khaybin f had lw9i3, walakin nta/nti ma3ndekch lmakla wahdak/wahdek. SAFE hna m3ak/m3ak.';

  return { message, shouldEscalate, includeSafetySteps };
}

// ─── EXPORT ALL ───

export { ABUSE_PATTERNS };
export default detectAbusePattern;
