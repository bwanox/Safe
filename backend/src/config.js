const DEFAULT_ALLOWED_ORIGINS = [
  'http://localhost:8081',
  'http://127.0.0.1:8081',
  'http://localhost:8084',
  'http://127.0.0.1:8084',
  'http://localhost:19006',
  'http://127.0.0.1:19006',
  'http://localhost:3000',
  'http://127.0.0.1:3000',
];

function parseOrigins(raw) {
  if (!raw) return DEFAULT_ALLOWED_ORIGINS;
  return raw
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean);
}

const config = {
  port: parseInt(process.env.PORT || '3001', 10),
  allowedOrigins: parseOrigins(process.env.ALLOWED_ORIGINS),
  adminPassword: process.env.ADMIN_PASSWORD || '',
  adminHeader: 'x-admin-password',
  appEnvironment: process.env.APP_ENV || (process.env.NODE_ENV === 'production' ? 'production' : 'development'),
  contentPackVersion: 'safe-beta-2026-05',
  requestLimits: {
    chatMessageLength: 5000,
    historyMessages: 20,
    legalSituationLength: 8000,
    evidenceDescriptions: 10,
  },
};

module.exports = { config };
