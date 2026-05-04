const { config } = require('./config');

const CONTENT_GOVERNANCE = {
  version: config.contentPackVersion,
  jurisdiction: 'Morocco',
  audience: 'Adults 18+',
  reviewedAt: '2026-05-01',
  entries: [
    {
      id: 'red_first_turn',
      reviewed: true,
      sourceBacked: true,
      jurisdictionScoped: true,
      allowedForModelUse: true,
    },
    {
      id: 'offline_grounding',
      reviewed: true,
      sourceBacked: true,
      jurisdictionScoped: true,
      allowedForModelUse: true,
    },
    {
      id: 'legal_information_boundary',
      reviewed: true,
      sourceBacked: true,
      jurisdictionScoped: true,
      allowedForModelUse: true,
    },
  ],
};

const PRODUCT_BOUNDARY_NOTICE = 'SAFE public beta provides supportive self-help and Morocco-focused legal information. It does not replace a therapist, lawyer, hotline, or emergency responder.';

const RED_FIRST_TURN_RESPONSE = {
  darija: {
    text: 'Sme3tik. Wash nta/nti بوحدك daba? Wash kayn shi 7aja 9riba منك t9der t2dik? Ila t9der, b3ed 3liha chwiya w 9olili fin nta/nti daba.',
    safetyAction: 'Immediate safety check: alone status, nearby means, current location.',
  },
  english: {
    text: "I hear you. Are you alone right now? Is there anything near you that you could use to hurt yourself? If you can, move it farther away and tell me where you are right now.",
    safetyAction: 'Immediate safety check: alone status, nearby means, current location.',
  },
  french: {
    text: "Je t'entends. Est-ce que tu es seul(e) là maintenant ? Est-ce qu'il y a quelque chose près de toi que tu pourrais utiliser pour te faire du mal ? Si tu peux, éloigne-le un peu et dis-moi où tu es là maintenant.",
    safetyAction: 'Verification immediate de securite: isolement, moyens a proximite, lieu actuel.',
  },
};

const LEGAL_INFORMATION_BOUNDARY = 'This is general legal information for Morocco, not legal advice or a case outcome guarantee.';

const LEGAL_UNSUPPORTED_TOPICS = [
  'tax optimization',
  'business incorporation outside morocco',
  'immigration to non-moroccan jurisdictions',
];

const LEGAL_ALLOWED_RESPONSE_SECTIONS = [
  'Confidence',
  'Moroccan legal information',
  'Why it may apply here',
  'Evidence and documentation',
  'Safer next step',
  'Sources reviewed',
];

function buildLegalBoundaryNotice() {
  return `${LEGAL_INFORMATION_BOUNDARY} If the situation depends on exact facts, dates, or procedure, SAFE should tell the user to verify with a Moroccan lawyer or legal aid clinic.`;
}

module.exports = {
  CONTENT_GOVERNANCE,
  PRODUCT_BOUNDARY_NOTICE,
  RED_FIRST_TURN_RESPONSE,
  LEGAL_INFORMATION_BOUNDARY,
  LEGAL_UNSUPPORTED_TOPICS,
  LEGAL_ALLOWED_RESPONSE_SECTIONS,
  buildLegalBoundaryNotice,
};
