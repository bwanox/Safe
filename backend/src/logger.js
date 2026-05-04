function sanitizeMeta(meta = {}) {
  const copy = { ...meta };
  delete copy.message;
  delete copy.conversationHistory;
  delete copy.legalContext;
  delete copy.fileContent;
  return copy;
}

function logInfo(event, meta = {}) {
  console.log(JSON.stringify({
    level: 'info',
    event,
    timestamp: new Date().toISOString(),
    ...sanitizeMeta(meta),
  }));
}

function logError(event, meta = {}) {
  console.error(JSON.stringify({
    level: 'error',
    event,
    timestamp: new Date().toISOString(),
    ...sanitizeMeta(meta),
  }));
}

module.exports = {
  logInfo,
  logError,
};
