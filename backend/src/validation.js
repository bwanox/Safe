const { config } = require('./config');

function invalid(message, details = {}) {
  const error = new Error(message);
  error.statusCode = 400;
  error.details = details;
  return error;
}

function requireString(value, field, maxLength) {
  if (typeof value !== 'string' || !value.trim()) {
    throw invalid(`${field} must be a non-empty string`);
  }
  if (value.length > maxLength) {
    throw invalid(`${field} exceeds maximum length`, { field, maxLength });
  }
  return value.trim();
}

function validateConsents(consents = {}) {
  if (config.appEnvironment !== 'production' && (!consents || Object.keys(consents).length === 0)) {
    return {
      cloudProcessing: true,
      localStorage: true,
      telemetry: false,
      legalInformation: true,
    };
  }

  const required = ['cloudProcessing', 'localStorage', 'legalInformation'];
  for (const key of required) {
    if (consents[key] !== true) {
      throw invalid(`Missing required consent: ${key}`);
    }
  }

  return {
    cloudProcessing: true,
    localStorage: true,
    telemetry: consents.telemetry === true,
    legalInformation: true,
  };
}

function validateSessionEnvelope(session = {}) {
  const hasSession = session && Object.keys(session).length > 0;
  const anonymousSessionId = hasSession
    ? requireString(session.anonymousSessionId || '', 'session.anonymousSessionId', 128)
    : `dev-${Date.now()}`;
  const preferredLanguage =
    session.preferredLanguage === 'darija' ||
    session.preferredLanguage === 'french' ||
    session.preferredLanguage === 'english'
      ? session.preferredLanguage
      : null;
  return {
    anonymousSessionId,
    platform: typeof session.platform === 'string' ? session.platform : 'unknown',
    locale: typeof session.locale === 'string' ? session.locale : 'unknown',
    clientVersion: typeof session.clientVersion === 'string' ? session.clientVersion : 'unknown',
    environment: typeof session.environment === 'string' ? session.environment : 'unknown',
    preferredLanguage,
  };
}

function validateConversationHistory(conversationHistory = []) {
  if (!Array.isArray(conversationHistory)) {
    throw invalid('conversationHistory must be an array');
  }

  return conversationHistory
    .slice(-config.requestLimits.historyMessages)
    .map((entry) => ({
      role: entry?.role === 'assistant' ? 'assistant' : 'user',
      content: requireString(entry?.content || '', 'conversationHistory.content', 6000),
    }));
}

function validateChatRequest(body = {}) {
  const message = requireString(body.message || '', 'message', config.requestLimits.chatMessageLength);
  const conversationHistory = validateConversationHistory(body.conversationHistory || []);
  const session = validateSessionEnvelope(body.session || {});
  const consents = validateConsents(body.consents || {});

  return {
    ...body,
    message,
    conversationHistory,
    session,
    consents,
  };
}

function validateLegalAnalyzeRequest(body = {}) {
  const situation = requireString(body.situation || '', 'situation', config.requestLimits.legalSituationLength);
  const location = typeof body.location === 'string' ? body.location.trim().slice(0, 120) : '';
  const evidenceDescriptions = Array.isArray(body.evidenceDescriptions)
    ? body.evidenceDescriptions
        .slice(0, config.requestLimits.evidenceDescriptions)
        .filter((item) => typeof item === 'string' && item.trim())
        .map((item) => item.trim().slice(0, 500))
    : [];

  return {
    ...body,
    situation,
    location,
    evidenceDescriptions,
    session: validateSessionEnvelope(body.session || {}),
    consents: validateConsents(body.consents || {}),
  };
}

module.exports = {
  validateChatRequest,
  validateLegalAnalyzeRequest,
};
