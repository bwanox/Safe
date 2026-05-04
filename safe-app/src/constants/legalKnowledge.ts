/**
 * Legal keyword detection — triggers the legal suggestion UI.
 * Actual legal content is now provided by RAG + web search (server-side).
 * This file only detects whether a message has legal relevance.
 */

const LEGAL_KEYWORDS = [
  // Harassment
  'harassment', 'harcèlement', 'تحرش', 'ta7aroch', 'harcelement',
  // Threats / wasta
  'threats', 'menaces', 'تهديد', 'thdidat', 'wasta', 'connections', 'ma3rifa', 'pistons',
  // Police
  'police', 'bolice', 'commissariat', 'garde à vue', 'interrogation', 'بوليس', 'شرطة',
  // Evidence
  'evidence', 'proof', 'preuve', 'دليل', 'screenshot', 'recording',
  // Lawyers
  'lawyer', 'avocat', 'محامي', 'mo7ami', 'legal help', 'aide juridique',
  // Online / cyber
  'online', 'cyber', 'facebook', 'instagram', 'نشر', 'chantage', 'blackmail', 'ابتزاز',
  // Domestic violence
  'violence', '3onf', 'عنف', 'beaten', 'darb', 'ضرب',
  // Divorce / family
  'divorce', 'tala9', 'طلاق', 'nafaqa', 'نفقة', 'hadana', 'حضانة',
  // General legal
  'law', 'loi', 'قانون', '9anun', 'tribunal', 'mahkama', 'محكمة', 'judge', '9adi', 'قاضي',
  'rights', 'droits', 'حقوق', '7o9ou9',
];

export function hasLegalRelevance(message: string): boolean {
  const lower = message.toLowerCase();
  return LEGAL_KEYWORDS.some((kw) => lower.includes(kw.toLowerCase()));
}

export function extractLegalKeywords(message: string): string[] {
  const lower = message.toLowerCase();
  return LEGAL_KEYWORDS.filter((kw) => lower.includes(kw.toLowerCase()));
}

// Legacy compatibility — still used by ChatScreen to detect legal context
export function findRelevantLegalEntries(message: string): { detected: boolean; keywords: string[] } {
  const keywords = extractLegalKeywords(message);
  return { detected: keywords.length > 0, keywords };
}
