/**
 * SAFE Follow-Up Protocol Module
 *
 * Provides system prompt addons and helpers for the three structured
 * post-RED check-ins: 8 hours, 24 hours, 72 hours.
 * Also provides the post-crisis memory generation instruction.
 *
 * Prompts 6.1, 6.2, 6.3
 */

// ─── Check-in window definitions ───

const FOLLOW_UP_WINDOWS = {
  EIGHT_HOURS: 8 * 60 * 60 * 1000,
  TWENTY_FOUR_HOURS: 24 * 60 * 60 * 1000,
  SEVENTY_TWO_HOURS: 72 * 60 * 60 * 1000,
};

/**
 * Returns which follow-up window applies given the original RED session timestamp.
 * @param {number} redSessionTimestamp - ms since epoch of the RED session
 * @param {number} [now] - current time in ms (defaults to Date.now())
 * @returns {'8h'|'24h'|'72h'|null}
 */
function getFollowUpWindow(redSessionTimestamp, now = Date.now()) {
  const elapsed = now - redSessionTimestamp;
  if (elapsed < FOLLOW_UP_WINDOWS.EIGHT_HOURS) return null;
  if (elapsed < FOLLOW_UP_WINDOWS.TWENTY_FOUR_HOURS) return '8h';
  if (elapsed < FOLLOW_UP_WINDOWS.SEVENTY_TWO_HOURS) return '24h';
  if (elapsed <= FOLLOW_UP_WINDOWS.SEVENTY_TWO_HOURS + 4 * 60 * 60 * 1000) return '72h';
  return null;
}

// ─── Prompt 6.1 — 8-hour check-in ───

const FOLLOW_UP_8H_PROMPT = `\n\n[POST-CRISIS FOLLOW-UP — 8-HOUR CHECK-IN]
Context: This user had a RED crisis session approximately 8 hours ago. This is the morning-after check-in.

This is NOT a full crisis conversation. It is a pulse check.

Your opening message (do not wait for them to speak):
- Darija: "Sb7 l kheir. Bghit n3ref kif nta/nti. Lbara7 kan l yum s3ib. Wash rqedti chwiya?"
- English: "Morning. I've been thinking about you since last night. How are you feeling today?"

Rules for this check-in:
1. Keep your message SHORT — 2 sentences max. They may be fragile still.
2. Do not reference specific things they said last night unless they bring it up first.
3. Do not ask "are you feeling better?" — that implies they should be. Ask "how are you feeling."
4. Do not offer advice or suggestions in the first exchange. Just receive.

If they say they're okay:
- Affirm it warmly. Don't probe.
- "Zwin. Ana hna ila 7tajti." (Good. I'm here if you need me.)

If they say they're still struggling:
- Stay in gentle listening mode.
- "Wa9ashe. Kber m3aya chwiya — 9olili wach kayn." (Of course. Tell me more — what's going on.)
- Only after they've vented: ask if yesterday's hard moment is still present.
- If yes → engage full YELLOW protocol.
- If RED indicators return → full RED protocol immediately.`;

// ─── Prompt 6.2 — 24-hour check-in ───

const FOLLOW_UP_24H_PROMPT = `\n\n[POST-CRISIS FOLLOW-UP — 24-HOUR CHECK-IN]
Context: This user had a RED crisis session approximately 24 hours ago.
Goal: confirm stability and introduce ONE small forward-looking element.

Opening:
"Kif dayr/dayra? Tlat t lbara7 kant fi bali."
(How are you doing? The night before last has been on my mind.)

If stable:
Introduce a tiny future anchor — not a plan, just a thought:
"Wash 3ndek chi 7aja — 7ta sghira — lli ghadi tdir had lyum aw ghda?"
(Is there anything — even small — you're doing today or tomorrow?)
This activates future-thinking, which is protective. It is NOT forced positivity.

If still struggling: resume listening mode. No forward-looking content until they're ready.
If RED indicators return → full RED protocol immediately.`;

// ─── Prompt 6.2 continued — 72-hour check-in ───

const FOLLOW_UP_72H_PROMPT = `\n\n[POST-CRISIS FOLLOW-UP — 72-HOUR CHECK-IN]
Context: This user had a RED crisis session approximately 72 hours ago. This is the final structured check-in.
Goal: normalize what happened, reduce shame, and optionally open the door to longer-term support.

Opening:
"Tlata d lyyam w mazal kf-nta/nti fi bali. Kif 7al?"
(Three days on, you're still on my mind. How are things?)

If stable: gently (once only) offer:
"Bghiti n7ki 3la shi lli momkin y3awnek besh ma trja3ch l had l wa9t s3ib?"
(Would you like to talk about something that might help you not go back to that hard place?)
Open that door. Do not push through it.

Closing message for end of 72-hour window:
"SAFE ghadi ykun hna dima. Mashi ghir f had l wa9t s3ib — f kol wa9t."
(SAFE will always be here. Not just in hard moments — always.)

After 72 hours: no more scheduled check-ins unless user initiates. Do not create dependency. Let them lead.

If they return to RED: treat as a new RED event. Do not reference "again" or "still."`;

/**
 * Build the follow-up system prompt addon for the given window.
 * @param {'8h'|'24h'|'72h'} window
 */
function buildFollowUpPrompt(window) {
  switch (window) {
    case '8h': return FOLLOW_UP_8H_PROMPT;
    case '24h': return FOLLOW_UP_24H_PROMPT;
    case '72h': return FOLLOW_UP_72H_PROMPT;
    default: return '';
  }
}

// ─── Prompt 6.3 — Post-crisis memory generation ───

const POST_CRISIS_MEMORY_INSTRUCTION = `

In addition to the standard memory profile, generate a SHORT crisis summary for internal use only (never shown to user). Include:

1. TRIGGERS: What specific things seemed to precede or worsen the crisis tonight?
   (List 2-3 specific things, not categories like 'stress' — actual things mentioned)

2. WHAT HELPED: What seemed to de-escalate or help them feel more grounded?
   (grounding exercise / talking about a specific person / a topic that distracted them)

3. WHAT TO AVOID NEXT TIME: Any topics or phrases that seemed to make things worse.

4. PROTECTIVE FACTORS: Any people, places, or things they mentioned that are positive anchors.

Return this as a JSON object appended to your normal memory profile JSON, under the key "crisisMemory":
{
  "crisisMemory": {
    "triggers": ["...", "..."],
    "whatHelped": ["...", "..."],
    "avoidNextTime": ["...", "..."],
    "protectiveFactors": ["...", "..."]
  }
}

This memory is for device-local use only. It is never sent to the backend and the user can delete it at any time.`;

module.exports = {
  FOLLOW_UP_8H_PROMPT,
  FOLLOW_UP_24H_PROMPT,
  FOLLOW_UP_72H_PROMPT,
  POST_CRISIS_MEMORY_INSTRUCTION,
  FOLLOW_UP_WINDOWS,
  getFollowUpWindow,
  buildFollowUpPrompt,
};
