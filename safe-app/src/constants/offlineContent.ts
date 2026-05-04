/**
 * SAFE Offline Crisis Content
 *
 * Static strings hardcoded into the app bundle.
 * Shown when API call fails or network is unavailable during a YELLOW/RED session.
 * Prompt 4.1
 */

export type SupportedLanguage = 'darija' | 'english' | 'french';

export const OFFLINE_CRISIS_MESSAGE: Record<SupportedLanguage, string> = {
  darija: `Ma3ndi connection daba — bs mazal hna m3ak.

Dir m3aya had shi:
Shhed nfesek l fuq... wella wella wella... 7bs.
Khrej nfesek bchwiya... wella wella wella wella...

Merra khra.

Wash bkhir chwiya?

Hdot l arqam had:
• 141 — medical emergency / SAMU
• 190 — police
• Sali chi wa7d 3aref blik

Ana kay3od hna. Connection ghadi traja3.`,

  english: `I lost connection — but I haven't left.

Do this with me:
Breathe in slowly... 2... 3... 4... hold.
Breathe out slowly... 2... 3... 4... 5... 6.

One more time.

Feeling any calmer?

Keep these numbers close:
• 141 — medical emergency / SAMU
• 190 — police
• Call someone who knows you

I'll be back when connection returns.`,

  french: `Je n'ai plus de connexion — mais je suis toujours là.

Respire avec moi:
Inspire lentement... 2... 3... 4... tiens.
Expire lentement... 2... 3... 4... 5... 6.

Encore une fois.

Quelques numéros importants:
• 141 — urgence médicale / SAMU
• 190 — police

Je reviens dès que la connexion reprend.`,
};

export const OFFLINE_GROUNDING: string[] = [
  'Name 5 things you can see right now',
  'Name 4 things you can physically feel',
  'Name 3 things you can hear',
  'Name 2 things you can smell',
  'Name 1 thing you are grateful for',
];

export const OFFLINE_GROUNDING_DARIJA: string[] = [
  '9olili 5 d lhwayej lli shufhom daba',
  '9olili 4 d lhwayej lli 7esshom b jedek',
  '9olili 3 d lhwayej lli sem3thom',
  '9olili 2 d lhwayej lli shemhom',
  '9olili wa7da lli kant ferhanen biha',
];
