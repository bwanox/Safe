/**
 * Model Router — Groq (free) + OpenAI (paid) Hybrid System
 *
 * Routing logic:
 * - Voice: Groq Whisper (free)
 * - RED crisis: OpenAI GPT-4o (quality)
 * - Legal/Scale: OpenAI GPT-4o-mini (good quality, cheap)
 * - YELLOW crisis: OpenAI GPT-4o-mini
 * - GREEN/normal: Groq Llama-4-Scout (free, fast)
 */

/**
 * Select AI provider and model based on crisis level and task type
 * @param {string} crisisLevel - 'GREEN' | 'YELLOW' | 'RED'
 * @param {string} taskType - 'chat' | 'legal' | 'scale_analysis' | 'voice' | 'memory'
 * @returns {{ provider: string, model: string }}
 */
function selectProvider(crisisLevel = 'GREEN', taskType = 'chat') {
  // Voice transcription always uses Groq Whisper
  if (taskType === 'voice') {
    return { provider: 'groq', model: 'whisper-large-v3' };
  }

  // RED crisis: best quality regardless of cost
  if (crisisLevel === 'RED') {
    return { provider: 'openai', model: 'gpt-4o' };
  }

  // Legal and scale analysis: need good quality + Arabic, use cheaper OpenAI
  if (taskType === 'legal' || taskType === 'scale_analysis') {
    return { provider: 'openai', model: 'gpt-4o-mini' };
  }

  // YELLOW crisis: needs quality but not full GPT-4o
  if (crisisLevel === 'YELLOW') {
    return { provider: 'openai', model: 'gpt-4o-mini' };
  }

  // Everything else (GREEN, normal chat, memory): Groq free tier
  return { provider: 'groq', model: 'meta-llama/llama-4-scout-17b-16e-instruct' };
}

/**
 * Get temperature and max tokens based on task type
 * @param {string} taskType
 * @returns {{ temperature: number, maxTokens: number }}
 */
function getGenerationParams(taskType = 'chat') {
  // Legal and scale need lower temperature for accuracy
  if (taskType === 'legal' || taskType === 'scale_analysis') {
    return { temperature: 0.3, maxTokens: 2048 };
  }

  // Chat is more creative
  return { temperature: 0.7, maxTokens: 1024 };
}

module.exports = {
  selectProvider,
  getGenerationParams,
};
