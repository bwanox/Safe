/**
 * Local Embeddings with @xenova/transformers
 * Runs completely offline after first model download (~120MB)
 * Supports Arabic, French, English, Darija via multilingual-e5-small
 */

const { pipeline } = require('@xenova/transformers');

let embedder = null;
let loadingPromise = null;

async function loadEmbedder() {
  if (embedder) return embedder;
  if (loadingPromise) return loadingPromise;

  loadingPromise = pipeline(
    'feature-extraction',
    'Xenova/multilingual-e5-small',
    { quantized: true } // Use quantized model for faster loading
  );

  embedder = await loadingPromise;
  console.log('[Local Embeddings] Model loaded (multilingual-e5-small)');
  return embedder;
}

/**
 * Generate embedding vector locally
 * @param {string} text - Text to embed
 * @returns {Promise<number[]>} - 384-dimensional vector
 */
async function generateLocalEmbedding(text) {
  const embed = await loadEmbedder();

  // For retrieval, prepend the task prefix for better results
  // E5 models expect "query: " for queries and "passage: " for passages
  const prefixedText = text.trim();

  const output = await embed(prefixedText, {
    pooling: 'mean',
    normalize: true,
  });

  return Array.from(output.data);
}

/**
 * Preload the model on startup
 */
async function initializeEmbeddings() {
  await loadEmbedder();
}

module.exports = {
  generateLocalEmbedding,
  initializeEmbeddings,
};
