/**
 * Local Vector Database using Vectra
 * No Supabase. No external dependencies. Pure local JSON files.
 */

const { LocalIndex } = require('vectra');
const path = require('path');
const { generateLocalEmbedding } = require('./localEmbeddings');

const INDEX_DIR = path.join(__dirname, '..', 'data', 'legal_vectors');

let index = null;
let initPromise = null;

/**
 * Initialize or load the local vector index
 */
async function initDB() {
  if (index) return index;
  if (initPromise) return initPromise;

  initPromise = (async () => {
    index = new LocalIndex(INDEX_DIR);

    if (!(await index.isIndexCreated())) {
      await index.createIndex({
        version: 1,
        deleteIfExists: false,
      });
      console.log('[Local Vector DB] Created new index at:', INDEX_DIR);
    } else {
      console.log('[Local Vector DB] Loaded existing index:', INDEX_DIR);
    }

    return index;
  })();

  return initPromise;
}

/**
 * Add a document to the vector index
 * @param {string} text - Document text
 * @param {Object} metadata - { source, article, language, dateAdded }
 * @returns {Promise<void>}
 */
async function addDocument(text, metadata) {
  const db = await initDB();
  const vector = await generateLocalEmbedding(text);

  await db.insertItem({
    vector,
    metadata: {
      text,
      source: metadata.source || 'Unknown',
      article: metadata.article || null,
      language: metadata.language || 'unknown',
      dateAdded: metadata.dateAdded || new Date().toISOString(),
    },
  });
}

/**
 * Query documents by similarity
 * @param {string} queryText - Search query
 * @param {number} topK - Number of results (default 5)
 * @param {number} threshold - Minimum similarity score (0-1)
 * @returns {Promise<Array>} - Array of results with { item, score }
 */
async function queryDocuments(queryText, topK = 5, threshold = 0.72) {
  const db = await initDB();
  const vector = await generateLocalEmbedding(queryText);

  const results = await db.queryItems(vector, topK);

  // Filter by threshold
  return results.filter((r) => r.score >= threshold);
}

/**
 * Delete all documents (for reset)
 */
async function clearAllDocuments() {
  const db = await initDB();
  await db.deleteIndex();
  await db.createIndex();
}

/**
 * Get total document count
 */
async function getDocumentCount() {
  const db = await initDB();
  return await db.getIndexStats();
}

module.exports = {
  initDB,
  addDocument,
  queryDocuments,
  clearAllDocuments,
  getDocumentCount,
};
