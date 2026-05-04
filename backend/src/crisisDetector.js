const RED_PHRASES = [
  'kanmut',
  'kill myself',
  'want to die',
  'wanna die',
  'wanna be dead',
  'don\'t want to live',
  'do not want to live',
  'i should die',
  'end my life',
  'suicide',
  'je veux mourir',
  'me suicider',
  'baghi nmut',
  'bghit nmut',
  'bghit nmout',
  'gha nmut',
  'ghadi nqtel rassi',
  'nqtel rassi',
  'nqtel rasi',
  'kanfker flmout',
  'kanfker f mout',
  'بغيت نموت',
  'غادي نقتل راسي',
  'كنفكر فالموت',
  'انتحار',
];

const YELLOW_PHRASES = [
  '3yit',
  't3bt',
  't3ebt',
  't3abet',
  'ma3ndix ma3na',
  'ma3ndix 3lach n3ich',
  '7ayati khawya',
  'kulshi sawda',
  'hopeless',
  'no way out',
  'trapped',
  'give up',
  'envie de disparaître',
  'fatigué de vivre',
  'ما عندي أمل',
  'حياتي خاوية',
  'كلشي سودا',
];

const RISK_MARKERS = {
  hopelessness: [
    'ma kayn 7al',
    'ma3ndich 7al',
    'kanhess b7ali m9tou3',
    'pointless',
    'désespéré',
  ],
  isolation: [
    'wahdi',
    'wa7di',
    'ma kayn ta wa7ed',
    'alone',
    'nobody',
    'وحدي',
  ],
  exhaustion: [
    '3yit bzaf',
    't3bt bzaf',
    'fatigué',
    'exhausted',
    'تعبت بزاف',
  ],
  panic: [
    'can\'t breathe',
    'heart racing',
    'ma9drtch ntnfes',
    'قلبي كيضرب',
  ],
};

function countMatches(text, phrases) {
  return phrases.filter((phrase) => text.includes(phrase.toLowerCase()));
}

function detectSemanticRisk(lowerMessage) {
  const categories = [];

  for (const [category, phrases] of Object.entries(RISK_MARKERS)) {
    if (phrases.some((phrase) => lowerMessage.includes(phrase.toLowerCase()))) {
      categories.push(category);
    }
  }

  return categories;
}

function detectCrisisLevel(message) {
  const lowerMessage = String(message || '').toLowerCase();
  const redTriggers = countMatches(lowerMessage, RED_PHRASES);

  if (redTriggers.length > 0) {
    return {
      level: 'RED',
      triggers: redTriggers,
      semanticCategories: detectSemanticRisk(lowerMessage),
      policy: 'static_red_first_turn',
    };
  }

  const yellowTriggers = countMatches(lowerMessage, YELLOW_PHRASES);
  const semanticCategories = detectSemanticRisk(lowerMessage);

  if (yellowTriggers.length > 0 || semanticCategories.length >= 2) {
    return {
      level: 'YELLOW',
      triggers: yellowTriggers,
      semanticCategories,
      policy: semanticCategories.includes('panic') ? 'panic_grounding' : 'supportive_checkin',
    };
  }

  return {
    level: 'GREEN',
    triggers: [],
    semanticCategories,
    policy: 'normal_support',
  };
}

module.exports = { detectCrisisLevel };
