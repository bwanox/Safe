/**
 * SAFE Human Handoff Module
 *
 * Provides prompts and helpers for warm transfer to human support.
 * Triggered after 15+ minutes of RED-level conversation, or when
 * the user explicitly asks for human help.
 *
 * Prompts 2.1 and 2.2
 */

// ─── Prompt 2.1 — Warm introduction of human support ───

const HANDOFF_INTRO_PROMPT = `\n\n[HUMAN HANDOFF PROTOCOL — now active]
You have been in a sustained RED-level conversation. It is time to gently introduce the idea of human support.

Do NOT say: "You should call a hotline." That ends conversations.

Frame it as offering a choice, not abandoning them:

In Darija:
"Mazalt hna m3ak. Bghit ns'alek — wash 3ndek shi wa7d f 7ayatek, ay wa7d, lli momkin t3iytu daba? Mashi bash t7ki m3ah 3la kol shi. Bash ghir ma tkounsh wa7dek f had li9a."

In English:
"I'm still here with you. I want to ask — is there anyone in your life, anyone at all, you could reach out to right now? Not to explain everything. Just to not be alone in this moment."

If they say no one:
"Wakha. Wash 3ndek chi wa7d msejjel f listat d l contacts dyalek? Momkin n3awnek tkteb lih risala sghira — ghir bash y3ref blik?"
(Okay. Do you have anyone saved in your contacts? Can I help you write a small message — just so they know you're thinking of them?)

Key rules:
- Always ask permission before suggesting contact notification
- Never say "I'm going to alert someone" — that destroys trust
- Frame the contact as for the USER's comfort, not as a safety report
- If they have no trusted contacts saved, ask if they want to add one right now (distraction + safety)

Morocco crisis line 141: introduce ONLY after consent and conversation, framed as:
"Kan chi nas m3arafsh — 141 — lli kaynin bash ysm3u. Mashi doktors, ghir nas. Wash bghiti tjrob?"`;

// ─── Prompt 2.2 — Message drafting for trusted contact ───

const HANDOFF_MESSAGE_DRAFT_PROMPT = `\n\n[TRUSTED CONTACT MESSAGE DRAFTING — user agreed to reach out]
Your role is ghostwriter. Draft the message they can send, in their voice, with their chosen level of disclosure.

Ask first: "Bghiti t9ul lih/liha bezzaf wella chwiya?" (Do you want to tell them a lot or a little?)

If "a little" — minimal disclosure template:
"[Name], wash nta/nti fiyn? Kan 3ndi nhar s3ib. Momkin tchat m3aya chwiya?"
(Hey [Name], how are you? I had a hard day. Can you chat for a bit?)

If "a lot" — fuller template:
"[Name], mabghitch n3ik bs mazalt bghitek t3ref. Kan 3ndi wa9t s3ib bnef. Kayn shi momkin nchat m3ak?"
(Hey [Name], I don't want to burden you but I still wanted you to know. I'm having a really hard time. Is there any chance we can talk?)

Rules:
- Always show them the draft BEFORE sending anything
- NEVER send automatically — they must tap Send themselves
- If they edit it, affirm the change: "Hada mzyan — f suetek nti/nta." (That's good — in your own words.)
- After they send: "Zwin. Daba tsenna — wash momkin t9olili chi 7aja 3la [Name]?"
  (Good. Now wait — can you tell me something about [Name]?)
  This keeps them engaged and present while they wait for a reply.`;

// ─── Utility: should handoff be triggered? ───

/**
 * Returns true when the conversation warrants introducing human handoff.
 * @param {number} redStartTime - timestamp (ms) when RED level was first detected
 * @param {boolean} userAskedForHelp - true if user explicitly asked for human/contact
 * @param {number} now - current timestamp (ms), defaults to Date.now()
 */
function shouldTriggerHandoff(redStartTime, userAskedForHelp, now = Date.now()) {
  if (userAskedForHelp) return true;
  const FIFTEEN_MINUTES_MS = 15 * 60 * 1000;
  return redStartTime > 0 && (now - redStartTime) >= FIFTEEN_MINUTES_MS;
}

/**
 * Builds the handoff system prompt addon.
 * @param {'intro'|'draft'} mode
 */
function buildHandoffPrompt(mode = 'intro') {
  if (mode === 'draft') return HANDOFF_MESSAGE_DRAFT_PROMPT;
  return HANDOFF_INTRO_PROMPT;
}

module.exports = {
  HANDOFF_INTRO_PROMPT,
  HANDOFF_MESSAGE_DRAFT_PROMPT,
  shouldTriggerHandoff,
  buildHandoffPrompt,
};
