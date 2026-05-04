/**
 * AI Client — Unified client for Groq + OpenAI with fallback
 *
 * Features:
 * - streamResponse: Streams responses from selected provider
 * - transcribeVoice: Uses Groq Whisper for transcription
 * - Automatic fallback on failure
 * - Cost tracking integration
 */

const Groq = require('groq-sdk');
const OpenAI = require('openai');
const { selectProvider, getGenerationParams } = require('./modelRouter');
const { trackCost } = require('./costTracker');

// Initialize clients
const groqClient = new Groq({
  apiKey: process.env.GROQ_API_KEY,
});

const openaiClient = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

const STREAM_TIMEOUTS = {
  firstChunkMs: 12000,
  idleMs: 12000,
  totalMs: 45000,
};

function withStreamGuards(runStream, onChunk, onDone) {
  let settled = false;
  let sawChunk = false;
  let firstChunkTimer = null;
  let idleTimer = null;
  let totalTimer = null;

  const clearTimers = () => {
    if (firstChunkTimer) clearTimeout(firstChunkTimer);
    if (idleTimer) clearTimeout(idleTimer);
    if (totalTimer) clearTimeout(totalTimer);
  };

  const guardedOnChunk = (chunk) => {
    if (settled) return;
    sawChunk = true;
    if (firstChunkTimer) {
      clearTimeout(firstChunkTimer);
      firstChunkTimer = null;
    }
    if (idleTimer) clearTimeout(idleTimer);
    idleTimer = setTimeout(() => {
      if (settled) return;
      settled = true;
      clearTimers();
      rejectOnce(new Error('Stream stalled while waiting for the next chunk'));
    }, STREAM_TIMEOUTS.idleMs);
    onChunk(chunk);
  };

  const guardedOnDone = () => {
    if (settled) return;
    settled = true;
    clearTimers();
    onDone?.();
    resolveOnce();
  };

  let resolveOnce;
  let rejectOnce;

  const guardedPromise = new Promise((resolve, reject) => {
    resolveOnce = resolve;
    rejectOnce = reject;

    firstChunkTimer = setTimeout(() => {
      if (settled) return;
      settled = true;
      clearTimers();
      reject(new Error('Timed out waiting for first response chunk'));
    }, STREAM_TIMEOUTS.firstChunkMs);

    totalTimer = setTimeout(() => {
      if (settled) return;
      settled = true;
      clearTimers();
      reject(new Error('Stream exceeded total time limit'));
    }, STREAM_TIMEOUTS.totalMs);

    Promise.resolve(runStream(guardedOnChunk, guardedOnDone))
      .then(() => {
        if (settled) return;
        if (!sawChunk) {
          settled = true;
          clearTimers();
          reject(new Error('Provider returned without any streamed content'));
          return;
        }
        guardedOnDone();
      })
      .catch((error) => {
        if (settled) return;
        settled = true;
        clearTimers();
        reject(error);
      });
  });

  return guardedPromise;
}

/**
 * Stream response from AI provider
 * @param {Object} options
 * @param {Array} options.messages — conversation history
 * @param {string} options.systemPrompt — system prompt
 * @param {string} options.crisisLevel — 'GREEN' | 'YELLOW' | 'RED'
 * @param {string} options.taskType — 'chat' | 'legal' | 'scale_analysis' | 'memory'
 * @param {Function} options.onChunk — callback for each text chunk
 * @param {Function} options.onDone — callback when streaming complete
 */
async function streamResponse({
  messages = [],
  systemPrompt = '',
  crisisLevel = 'GREEN',
  taskType = 'chat',
  onChunk,
  onDone,
}) {
  const { provider, model } = selectProvider(crisisLevel, taskType);
  const { temperature, maxTokens } = getGenerationParams(taskType);

  console.log(`[AI Client] Using ${provider} — ${model} | Crisis: ${crisisLevel} | Task: ${taskType}`);

  // Format messages with system prompt
  const formattedMessages = [
    { role: 'system', content: systemPrompt },
    ...messages,
  ];

  try {
    if (provider === 'groq') {
      await withStreamGuards(
        (guardedOnChunk, guardedOnDone) =>
          streamFromGroq(model, formattedMessages, temperature, maxTokens, guardedOnChunk, guardedOnDone, taskType, crisisLevel),
        onChunk,
        onDone
      );
    } else {
      await withStreamGuards(
        (guardedOnChunk, guardedOnDone) =>
          streamFromOpenAI(model, formattedMessages, temperature, maxTokens, guardedOnChunk, guardedOnDone, taskType, crisisLevel),
        onChunk,
        onDone
      );
    }
  } catch (error) {
    console.error(`[AI Client] ${provider} failed:`, error.message);

    // Fallback: if Groq fails, try OpenAI gpt-4o-mini
    if (provider === 'groq') {
      console.log('[AI Client] Groq failed, falling back to OpenAI gpt-4o-mini');
      try {
        await withStreamGuards(
          (guardedOnChunk, guardedOnDone) =>
            streamFromOpenAI('gpt-4o-mini', formattedMessages, temperature, maxTokens, guardedOnChunk, guardedOnDone, taskType, crisisLevel),
          onChunk,
          onDone
        );
      } catch (fallbackError) {
        console.error('[AI Client] OpenAI fallback also failed:', fallbackError.message);
        throw fallbackError;
      }
    }
    // Fallback: if OpenAI fails, try Groq Scout
    else {
      console.log('[AI Client] OpenAI failed, falling back to Groq Scout');
      try {
        await withStreamGuards(
          (guardedOnChunk, guardedOnDone) =>
            streamFromGroq('meta-llama/llama-4-scout-17b-16e-instruct', formattedMessages, temperature, maxTokens, guardedOnChunk, guardedOnDone, taskType, crisisLevel),
          onChunk,
          onDone
        );
      } catch (fallbackError) {
        console.error('[AI Client] Groq fallback also failed:', fallbackError.message);
        throw fallbackError;
      }
    }
  }
}

async function streamFromGroq(model, messages, temperature, maxTokens, onChunk, onDone, taskType, crisisLevel) {
  const stream = await groqClient.chat.completions.create({
    model,
    messages,
    temperature,
    max_tokens: maxTokens,
    stream: true,
  });

  for await (const chunk of stream) {
    const content = chunk.choices[0]?.delta?.content;
    if (content) {
      onChunk(content);
    }
  }

  onDone?.();
}

async function streamFromOpenAI(model, messages, temperature, maxTokens, onChunk, onDone, taskType, crisisLevel) {
  const stream = await openaiClient.chat.completions.create({
    model,
    messages,
    temperature,
    max_tokens: maxTokens,
    stream: true,
  });

  for await (const chunk of stream) {
    const content = chunk.choices[0]?.delta?.content;
    if (content) {
      onChunk(content);
    }
  }

  // Track cost after successful OpenAI call
  await trackCost(taskType, crisisLevel, model);

  onDone?.();
}

/**
 * Transcribe audio using Groq Whisper
 * @param {Buffer} audioBuffer — audio file buffer
 * @returns {Promise<string>} — transcription text
 */
async function transcribeVoice(audioBuffer, preferredLanguage = null) {
  console.log('[AI Client] Using groq — whisper-large-v3 for transcription');

  try {
    // Create a temporary file from buffer
    const fs = require('fs');
    const path = require('path');
    const os = require('os');

    const tempFile = path.join(os.tmpdir(), `voice_${Date.now()}.webm`);
    fs.writeFileSync(tempFile, audioBuffer);

    // Map preferred language to Whisper language code
    const langMap = {
      'english': 'en',
      'french': 'fr',
      'darija': 'ar', // Whisper uses 'ar' for Arabic/Darija
      'arabic': 'ar',
    };
    const languageCode = langMap[preferredLanguage] || undefined; // undefined = auto-detect

    const transcription = await groqClient.audio.transcriptions.create({
      file: fs.createReadStream(tempFile),
      model: 'whisper-large-v3',
      language: languageCode,
      response_format: 'text',
    });

    // Clean up temp file
    fs.unlinkSync(tempFile);

    return transcription.text || '';
  } catch (error) {
    console.error('[AI Client] Voice transcription failed:', error.message);
    throw new Error('Shi mushkil s9ir f transcription. 3awd men fadlak.');
  }
}

/**
 * Generate non-streaming response (for memory generation, etc.)
 * @param {Object} options
 * @param {Array} options.messages
 * @param {string} options.systemPrompt
 * @param {string} options.crisisLevel
 * @param {string} options.taskType
 * @returns {Promise<string>} — full response text
 */
async function generateResponse({
  messages = [],
  systemPrompt = '',
  crisisLevel = 'GREEN',
  taskType = 'memory',
}) {
  const { provider, model } = selectProvider(crisisLevel, taskType);
  const { temperature, maxTokens } = getGenerationParams(taskType);

  console.log(`[AI Client] Generate using ${provider} — ${model}`);

  const formattedMessages = [
    { role: 'system', content: systemPrompt },
    ...messages,
  ];

  try {
    if (provider === 'groq') {
      const response = await groqClient.chat.completions.create({
        model,
        messages: formattedMessages,
        temperature,
        max_tokens: maxTokens,
      });
      return response.choices[0]?.message?.content || '';
    } else {
      const response = await openaiClient.chat.completions.create({
        model,
        messages: formattedMessages,
        temperature,
        max_tokens: maxTokens,
      });
      await trackCost(taskType, crisisLevel, model);
      return response.choices[0]?.message?.content || '';
    }
  } catch (error) {
    console.error(`[AI Client] ${provider} failed:`, error.message);

    // Fallback to gpt-4o-mini
    if (provider === 'groq') {
      console.log('[AI Client] Falling back to OpenAI gpt-4o-mini');
      const response = await openaiClient.chat.completions.create({
        model: 'gpt-4o-mini',
        messages: formattedMessages,
        temperature,
        max_tokens: maxTokens,
      });
      await trackCost(taskType, crisisLevel, 'gpt-4o-mini');
      return response.choices[0]?.message?.content || '';
    } else {
      console.log('[AI Client] Falling back to Groq Scout');
      const response = await groqClient.chat.completions.create({
        model: 'meta-llama/llama-4-scout-17b-16e-instruct',
        messages: formattedMessages,
        temperature,
        max_tokens: maxTokens,
      });
      return response.choices[0]?.message?.content || '';
    }
  }
}

/**
 * Map preferred language to ISO code for transcription
 * @param {string} preferredLanguage - 'english' | 'french' | 'darija' | 'arabic'
 * @returns {string|null} ISO language code or null for auto-detect
 */
function getLanguageCode(preferredLanguage) {
  const map = {
    'english': 'en',
    'french': 'fr',
    'darija': 'ar',
    'arabic': 'ar',
  };
  return map[preferredLanguage] || null;
}

/**
 * Get hardcoded fallback message when everything fails
 * @returns {string}
 */
function getEmergencyMessage() {
  return '3ndna mushkil s9ir daba. SAFE mazal hna m3ak. Ila kntit f 7ala tar2iya, 3yet l 141.';
}

module.exports = {
  streamResponse,
  transcribeVoice,
  generateResponse,
  getEmergencyMessage,
};
