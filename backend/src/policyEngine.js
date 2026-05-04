const { RED_FIRST_TURN_RESPONSE, LEGAL_UNSUPPORTED_TOPICS } = require('./contentPack');

function shouldUseStaticRedResponse(crisisLevel, conversationHistory = []) {
  if (crisisLevel !== 'RED') return false;
  const userTurns = conversationHistory.filter((entry) => entry.role === 'user').length;
  return userTurns <= 1;
}

function buildStaticRedResponse(preferredLanguage = 'darija') {
  if (preferredLanguage === 'english') {
    return { ...RED_FIRST_TURN_RESPONSE.english };
  }
  if (preferredLanguage === 'french') {
    return { ...RED_FIRST_TURN_RESPONSE.french };
  }
  return { ...RED_FIRST_TURN_RESPONSE.darija };
}

function isUnsupportedLegalTopic(situation) {
  const lower = situation.toLowerCase();
  return LEGAL_UNSUPPORTED_TOPICS.some((topic) => lower.includes(topic));
}

function buildUnsupportedLegalResponse() {
  return [
    'Confidence: LOW',
    'Moroccan legal information: SAFE only supports general Morocco-focused legal information in this beta.',
    'Why it may apply here: this request falls outside the supported beta legal scope.',
    'Evidence and documentation: write down the exact facts, dates, and any documents before speaking to a qualified professional.',
    'Safer next step: verify this with a Moroccan lawyer or legal aid clinic before acting.',
    'Sources reviewed: internal SAFE legal boundary rules only.',
  ].join('\n\n');
}

module.exports = {
  shouldUseStaticRedResponse,
  buildStaticRedResponse,
  isUnsupportedLegalTopic,
  buildUnsupportedLegalResponse,
};
