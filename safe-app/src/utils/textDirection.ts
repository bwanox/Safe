const ARABIC_REGEX = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/;

export function isRTL(text: string): boolean {
  if (!text) return false;
  const arabicCharCount = (text.match(new RegExp(ARABIC_REGEX.source, 'g')) || []).length;
  const totalChars = text.replace(/\s/g, '').length;
  return totalChars > 0 && arabicCharCount / totalChars > 0.3;
}

export function getTextAlign(text: string): 'left' | 'right' {
  return isRTL(text) ? 'right' : 'left';
}

export function getWritingDirection(text: string): 'ltr' | 'rtl' {
  return isRTL(text) ? 'rtl' : 'ltr';
}
