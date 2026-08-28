// ============================================================
// EDIT ME — drop the real lines in here as you write them.
//
// START_DATE: the calendar date line 1 unlocks (local time).
//   Line N unlocks N-1 days after START_DATE.
// INTRO: stage 1 — the opening paragraph that introduces the two of
//   you, always visible, written in before day one's line.
// LINES: one entry per day — a single line/sentence that gets
//   "handwritten" onto the page as the day unlocks. Day 2 isn't in
//   here — it's the compatibility quiz instead (see Quiz.jsx). Day 3
//   isn't in here either — it's the finale (see FINALE_LINE below).
// FINALE_LINE: day 3's question + reply text. Day 3 still unlocks on
//   schedule like any other day, but the actual question only shows
//   once Muyera manually reveals it (see Finale.jsx) — the date just
//   controls when the sealed "not yet" card becomes reachable.
// ============================================================

export const START_DATE = '2026-08-23'

export const INTRO =
  'This is a story of two souls who found love in the most unexpected of moments, a quiet collision of worlds that redefined everything they knew. Choosing one another was just the beginning; committing to grow side by side, dream together, and build a breathtaking future became their shared masterpiece.'

// the couple's names, shown once as a large centered title right
// after the intro paragraph — not repeated per day.
export const COUPLE_TITLE = 'MUYERA x GLORIA'

export const LINES = [{ n: 1, text: '( your line for day one goes here )' }]

export const FINALE_LINE = {
  n: 3,
  text: 'so — will you be my girlfriend again?',
  reply: 'yes.',
  said: 'she said yes.',
}
