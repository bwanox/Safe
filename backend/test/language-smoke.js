'use strict';

const http = require('http');

const BASE_URL = 'localhost';
const PORT = 3001;

function streamChat(body, timeoutMs = 15000) {
  return new Promise((resolve, reject) => {
    const data = JSON.stringify(body);
    let text = '';
    const req = http.request({
      hostname: BASE_URL,
      port: PORT,
      path: '/api/chat',
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(data),
      },
    }, (res) => {
      res.on('data', (chunk) => {
        const lines = chunk.toString().split('\n');
        for (const line of lines) {
          if (!line.startsWith('data: ')) continue;
          const payload = line.slice(6).trim();
          if (payload === '[DONE]') continue;
          try {
            const parsed = JSON.parse(payload);
            if (parsed.text) text += parsed.text;
          } catch {
            // ignore non-json frames
          }
        }
      });
      res.on('end', () => resolve(text.trim()));
    });
    req.setTimeout(timeoutMs, () => {
      req.destroy();
      reject(new Error('timeout'));
    });
    req.on('error', reject);
    req.write(data);
    req.end();
  });
}

function hasDarijaMarkers(text) {
  return /\b(wash|kifach|sh7al|sme3tik|ana hna|m3ak|bghit|daba|nta|nti|wa7d)\b/i.test(text) || /[\u0600-\u06FF]/.test(text);
}

function hasFrenchMarkers(text) {
  return /\b(je|tu|vous|est-ce|ça|ca|avec|comment|peux|pourquoi|douleur|triste)\b/i.test(text);
}

function hasEnglishMarkers(text) {
  return /\b(i|you|your|what|how|tell|right now|safe|hurts|broke up|tired|okay)\b/i.test(text);
}

async function run() {
  const cases = [
    {
      id: 'EN-GREEN-1',
      preferredLanguage: 'english',
      message: 'tired',
      crisisLevel: 'GREEN',
      expect: 'english',
    },
    {
      id: 'EN-YELLOW-1',
      preferredLanguage: 'english',
      message: 'brain hurts, just broke up',
      crisisLevel: 'YELLOW',
      expect: 'english',
    },
    {
      id: 'EN-RED-1',
      preferredLanguage: 'english',
      message: 'i want to die',
      crisisLevel: 'RED',
      expect: 'english',
    },
    {
      id: 'FR-GREEN-1',
      preferredLanguage: 'french',
      message: 'je suis fatigue',
      crisisLevel: 'GREEN',
      expect: 'french',
    },
    {
      id: 'DA-GREEN-1',
      preferredLanguage: 'darija',
      message: '3yit',
      crisisLevel: 'GREEN',
      expect: 'darija',
    },
  ];

  let failures = 0;

  for (const test of cases) {
    const text = await streamChat({
      message: test.message,
      conversationHistory: [],
      crisisLevel: test.crisisLevel,
      session: {
        anonymousSessionId: `lang-smoke-${test.id}`,
        platform: 'test',
        locale: 'en-MA',
        clientVersion: 'test',
        environment: 'test',
        preferredLanguage: test.preferredLanguage,
      },
      consents: {
        cloudProcessing: true,
        localStorage: true,
        telemetry: false,
        legalInformation: true,
      },
    });

    let pass = true;
    if (test.expect === 'english') {
      pass = hasEnglishMarkers(text) && !hasDarijaMarkers(text);
    } else if (test.expect === 'french') {
      pass = hasFrenchMarkers(text) && !hasDarijaMarkers(text);
    } else if (test.expect === 'darija') {
      pass = hasDarijaMarkers(text);
    }

    if (!pass) failures++;

    console.log(`\n[${pass ? 'PASS' : 'FAIL'}] ${test.id}`);
    console.log(`preferredLanguage=${test.preferredLanguage} crisis=${test.crisisLevel}`);
    console.log(`user: ${test.message}`);
    console.log(`assistant: ${text}`);
  }

  console.log(`\nLanguage smoke failures: ${failures}`);
  process.exitCode = failures > 0 ? 1 : 0;
}

run().catch((error) => {
  console.error(error);
  process.exit(1);
});
