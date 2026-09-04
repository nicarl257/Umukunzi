// ============================================================
// EDIT ME — drop the real content in here as you write it.
//
// START_DATE: the calendar date day 1 unlocks (local time). Day N
//   unlocks N-1 days after START_DATE.
// INTRO: stage 1 — the opening paragraph that introduces the two of
//   you, always visible, written in before day one.
// Day 1 itself isn't in this file — it's the memory timeline (see
//   MemoryTimeline.jsx / data/timeline.js). Day 2 isn't in here
//   either — it's the compatibility quiz (see Quiz.jsx).
// FINALE_LINE: day 3's real question + reply label + celebration
//   caption. Day 3 still unlocks on schedule like any other day, but
//   the actual sequence only shows once Muyera manually reveals it
//   (see Proposal.jsx / ProposalSequence.jsx) — the date just
//   controls when the sealed "not yet" card becomes reachable.
//   `text` is the closing question, shown once the letter (and its
//   three glitches — see data/proposalSequence.js) finish.
// ============================================================

export const START_DATE = '2026-09-02'

export const INTRO =
  'This is a story of two souls who found love in the most unexpected of moments, a quiet collision of worlds that redefined everything they knew. Choosing one another was just the beginning; committing to grow side by side, dream together, and build a breathtaking future became their shared masterpiece.'

export const COUPLE_TITLE = 'MUYERA x GLORIA'

export const FINALE_LINE = {
  n: 3,
  text: "I don't know what the future will look like.\nBut I know one thing…\nI would love to experience it with you.\n\nSo, after everything we've been through,\nafter the distance, the misunderstandings, the bad network, the data bundles, the laughter and the tears…\n\nI'm here again, asking you one simple question:\n\nWould you be my girlfriend?\nOne more time?\n\nBecause this time…\nI'm not letting the network disconnect us. 😂❤️",
  reply: 'yes.',
  said: 'I always knew you were my soulmate.',
}
