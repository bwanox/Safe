/**
 * SAFE Legal Intelligence System — LOCAL + OPENAI HYBRID
 *
 * Architecture:
 *   Layer 1: vectra (local vector DB) + Xenova multilingual-e5-small
 *   Layer 2: Tavily web search + OpenAI gpt-4o-mini synthesis
 *   Layer 3: OpenAI gpt-4o-mini synthesis (streaming)
 */

const pdfParse = require('pdf-parse');
const fs = require('fs').promises;
const path = require('path');
const { tavily } = require('@tavily/core');

const { initDB, addDocument, queryDocuments, getDocumentCount } = require('./localVectorDB');
const { initializeEmbeddings } = require('./localEmbeddings');
const {
  ensureDirectories,
  saveSources,
  loadSources,
  addSource,
  saveKBStatus,
  loadKBStatus,
  saveUploadedLaw,
} = require('./localStorage');
const { streamResponse } = require('./aiClient');
const { LEGAL_INFORMATION_BOUNDARY, LEGAL_ALLOWED_RESPONSE_SECTIONS } = require('./contentPack');

// ─── Config ───

const CHUNK_SIZE = 500; // word count
const CHUNK_OVERLAP = 50; // word overlap
const SIMILARITY_THRESHOLD = 0.72;

// Tavily client
const tvly = tavily({ apiKey: process.env.TAVILY_API_KEY });

// ─── Initialization ───

async function initialize() {
  await ensureDirectories();
  await initializeEmbeddings();
  await initDB();
  console.log('[Legal RAG] Initialized (local mode)');
}

// ─── Text Chunking ───

function chunkText(text, chunkSize = CHUNK_SIZE, overlap = CHUNK_OVERLAP) {
  const words = text.split(/\s+/).filter((w) => w.length > 0);
  const chunks = [];

  for (let i = 0; i < words.length; i += chunkSize - overlap) {
    const chunk = words.slice(i, i + chunkSize).join(' ');
    if (chunk.length > 50) {
      // Extract article number if present
      const articleMatch = chunk.match(/(?:article|المادة|الفصل|art\.?)\s*(\d+[-\d]*)/i);
      chunks.push({
        text: chunk,
        articleNumber: articleMatch ? articleMatch[1] : null,
      });
    }
  }

  return chunks;
}

function detectLanguage(text) {
  const arabicChars = (text.match(/[\u0600-\u06FF]/g) || []).length;
  const totalChars = text.replace(/\s/g, '').length;
  return arabicChars / totalChars > 0.3 ? 'arabic' : 'french';
}

// ─── Upload & Index ───

async function uploadLawPDF(fileBuffer, sourceName) {
  const data = await pdfParse(fileBuffer);
  const text = data.text;

  console.log(`[Legal RAG] PDF: ${sourceName} | ${data.numpages} pages | ${text.length} chars`);

  const chunks = chunkText(text);
  console.log(`[Legal RAG] Chunking into ${chunks.length} segments...`);

  let indexed = 0;
  for (const chunk of chunks) {
    await addDocument(chunk.text, {
      source: sourceName,
      article: chunk.articleNumber,
      language: detectLanguage(chunk.text),
    });
    indexed++;
    if (indexed % 100 === 0) {
      console.log(`[Legal RAG] Indexed ${indexed}/${chunks.length}...`);
    }
  }

  // Save source metadata
  await addSource({
    name: sourceName,
    chunks: chunks.length,
    language: detectLanguage(text),
  });

  // Update KB status
  const current = await loadKBStatus();
  await saveKBStatus({
    documentCount: (current.documentCount || 0) + chunks.length,
    sources: (await loadSources()).map((s) => s.name),
  });

  // Save original file
  const timestamp = Date.now();
  await saveUploadedLaw(`${timestamp}_${sourceName.replace(/[^a-z0-9]/gi, '_')}.pdf`, fileBuffer);

  console.log(`[Legal RAG] Done: ${indexed} chunks indexed for ${sourceName}`);
  return { success: true, chunksIndexed: indexed, source: sourceName };
}

async function uploadLawText(text, sourceName) {
  console.log(`[Legal RAG] Text: ${sourceName} | ${text.length} chars`);

  const chunks = chunkText(text);
  for (const chunk of chunks) {
    await addDocument(chunk.text, {
      source: sourceName,
      article: chunk.articleNumber,
      language: detectLanguage(chunk.text),
    });
  }

  await addSource({
    name: sourceName,
    chunks: chunks.length,
    language: detectLanguage(text),
  });

  const current = await loadKBStatus();
  await saveKBStatus({
    documentCount: (current.documentCount || 0) + chunks.length,
    sources: (await loadSources()).map((s) => s.name),
  });

  return { success: true, chunksIndexed: chunks.length, source: sourceName };
}

// ─── RAG Query (Layer 1) ───

async function queryRAG(situationText, topK = 5) {
  const results = await queryDocuments(situationText, topK, SIMILARITY_THRESHOLD);
  return results.map((r) => ({
    text: r.item.metadata.text,
    source: r.item.metadata.source,
    article: r.item.metadata.article,
    score: r.score,
  }));
}

// ─── Web Search (Layer 2) ───

function generateSearchQueries(situation, location) {
  const base = situation.substring(0, 200);
  const year = new Date().getFullYear();

  const queries = [
    `jurisprudence maroc ${base} ${year}`,
    `قضايا المغرب ${base} أحكام محكمة ${year}`,
  ];

  if (location) {
    queries.push(`${location} tribunal cas similaire résultat maroc`);
    queries.push(`محكمة ${location} قرارات ${base}`);
  }

  // Add wasta query
  queries.push(`wasta connexions maroc justice résultat réel cas ${year}`);

  return queries;
}

async function searchLegalCases(situation, location) {
  const base = situation.substring(0, 200);
  const year = new Date().getFullYear();

  const queries = [
    `jurisprudence maroc ${base} ${year}`,
    `قضايا المغرب ${base} أحكام محكمة ${year}`,
  ];

  if (location) {
    queries.push(`${location} tribunal cas similaire résultat maroc`);
    queries.push(`محكمة ${location} قرارات ${base}`);
  }

  // Add wasta query
  queries.push(`wasta connexions maroc justice résultat réel cas ${year}`);

  const allResults = [];

  for (const query of queries) {
    try {
      const response = await tvly.search(query, {
        maxResults: 3,
        searchDepth: 'basic',
        includeAnswer: false,
      });

      if (response.results && response.results.length > 0) {
        for (const result of response.results) {
          allResults.push({
            title: result.title || '',
            content: result.content || '',
            url: result.url || '',
          });
        }
      }
    } catch (e) {
      console.error(`[Legal RAG] Tavily search error for "${query}":`, e.message);
    }
  }

  if (allResults.length === 0) {
    return 'No web search results found.';
  }

  // Deduplicate by URL
  const seen = new Set();
  const unique = allResults.filter((r) => {
    if (seen.has(r.url)) return false;
    seen.add(r.url);
    return true;
  });

  // Format for synthesis
  return unique.map((r) => `[${r.title}]\n${r.content}\n(${r.url})`).join('\n\n---\n\n');
}

async function webSearchLegal(situation, location) {
  if (!process.env.TAVILY_API_KEY) {
    return 'Web search unavailable (no Tavily API key).';
  }

  try {
    // Step 1: Search Tavily for raw results
    const rawResults = await searchLegalCases(situation, location);

    if (rawResults === 'No web search results found.') {
      return 'No recent cases found via web search.';
    }

    // Step 2: Synthesize with OpenAI gpt-4o-mini
    const synthesisPrompt = `You are a legal research assistant. Synthesize these search results about Moroccan court cases into a concise summary.

Situation: "${situation}"
${location ? `Location: ${location}` : ''}

Search Results:
${rawResults.substring(0, 4000)}

Summarize:
1. Recent similar cases and actual outcomes (2-3 sentences)
2. How courts ruled (favorable/unfavorable to plaintiff)
3. Whether wasta/connections influenced outcomes (be honest)
4. City-specific tendencies if ${location} mentioned
5. Any law updates 2024-2025

Keep it factual and concise. If cases are mixed or mostly unfavorable, say so clearly.`;

    // Use aiClient generateResponse for non-streaming synthesis
    const { generateResponse } = require('./aiClient');
    const synthesis = await generateResponse({
      messages: [{ role: 'user', content: synthesisPrompt }],
      systemPrompt: 'You are a legal research assistant. Provide factual summaries of court cases.',
      crisisLevel: 'GREEN',
      taskType: 'legal',
    });

    return synthesis || 'Web search completed but synthesis failed.';
  } catch (e) {
    console.error('[Legal RAG] Web search error:', e.message);
    return 'Web search failed. Analysis based on local laws only.';
  }
}

// ─── Claude Synthesis (Layer 3) ───

const LEGAL_SYNTHESIS_PROMPT = `You are SAFE's Morocco-only legal information system for an adults-only public beta.

Hard boundaries:
- ${LEGAL_INFORMATION_BOUNDARY}
- Do not predict case outcomes.
- Do not write as if SAFE is a lawyer.
- Do not answer outside Morocco.
- If confidence is low, say so clearly and narrow the answer.

Every answer must contain these sections exactly:
${LEGAL_ALLOWED_RESPONSE_SECTIONS.map((section) => `- ${section}`).join('\n')}

Section rules:
- Confidence: HIGH, MEDIUM, or LOW with one sentence why.
- Moroccan legal information: cite only sources actually present in the provided context.
- Why it may apply here: connect the law to the user's facts without certainty claims.
- Evidence and documentation: give practical evidence-preservation steps.
- Safer next step: one concrete next action; mention lawyer/legal aid only as verification, not as the whole answer.
- Sources reviewed: short list of local law source names and any web source titles.

Language rules:
- Match the user's language; Darija is acceptable and encouraged.
- Keep the answer informational, calm, and specific.
- No robotic disclaimer block.
`;

// ─── Streaming Analysis ───

async function analyzeLegalSituationStreaming(
  situation,
  location,
  evidenceDescriptions = [],
  onChunk
) {
  const fullSituation = evidenceDescriptions.length
    ? `${situation}\n\nEvidence available:\n${evidenceDescriptions.map((d, i) => `${i + 1}. ${d}`).join('\n')}`
    : situation;

  // Layer 1: RAG (local)
  const ragResults = await queryRAG(fullSituation);
  console.log(`[Legal RAG] RAG returned ${ragResults.length} results`);

  // Layer 2: Web search (API)
  const webResults = await webSearchLegal(fullSituation, location);

  // Build context
  const ragContext =
    ragResults.length > 0
      ? ragResults
          .map((r, i) => `[${r.source}${r.article ? ` Art.${r.article}` : ''}]:\n${r.text.substring(0, 300)}`)
          .join('\n\n')
      : 'Ma lqi 7ta qanun specific f base — analysis generale.';

  const userMessage = `
Wad3iyati: ${fullSituation}
${location ? `Mdina: ${location}` : ''}

L-9awanin li l9ithom:
${ragContext}

L-7alat l-9adima:
${webResults}

3tini t7lil samim w mufassal b darija.`;

  // Layer 3: Stream synthesis using aiClient (taskType: legal → gpt-4o-mini)
  await streamResponse({
    messages: [{ role: 'user', content: userMessage }],
    systemPrompt: LEGAL_SYNTHESIS_PROMPT,
    crisisLevel: 'YELLOW',
    taskType: 'legal',
    onChunk,
    onDone: () => {},
  });
}

// ─── Status ───

async function getKnowledgeBaseStatus() {
  const stats = await getDocumentCount();
  const sources = await loadSources();
  const kb = await loadKBStatus();

  return {
    configured: true,
    totalChunks: stats?.totalDocumentCount || 0,
    sources: sources.map((s) => s.name),
    lastUpdated: kb.lastUpdated || null,
    contentPackVersion: require('./config').config.contentPackVersion,
  };
}

// ─── Legacy compatibility ───

async function analyzeLegalSituation(situation, location, evidenceDescriptions = []) {
  // Non-streaming wrapper for backwards compatibility
  let fullText = '';
  await analyzeLegalSituationStreaming(situation, location, evidenceDescriptions, (chunk) => {
    fullText += chunk;
  });
  return { analysis: fullText };
}

module.exports = {
  initialize,
  uploadLawPDF,
  uploadLawText,
  queryRAG,
  webSearchLegal,
  analyzeLegalSituation,
  analyzeLegalSituationStreaming,
  getKnowledgeBaseStatus,
};
