// ============================================================
// EDIT ME — this is the content for what plays after Muyera reveals
// day 3 (see ProposalSequence.jsx).
//
// LETTER_PARAGRAPHS: the poem she reads first, top to bottom, one
//   stanza per entry — \n inside a stanza is a real line break (see
//   the white-space: pre-line rule on .proposal-letter-text). Partway
//   through revealing it, a fake error interrupts her — see
//   GLITCH_ERRORS below. She dismisses it and keeps going.
// GLITCH_ERRORS: pick as many playful fake-error lines as you want —
//   one is chosen at random each time.
// HOLD_TAUNTS: exactly 3, shown as she presses and holds to reveal —
//   the first two appear as milestones partway through the hold, the
//   3rd IS the reveal line ("ok I was just bullying you"), shown the
//   moment the hold completes, right before the real question.
// PLAYLIST: the celebration songs. videoId is the part of the
//   YouTube URL after watch?v= (or after youtu.be/).
// ============================================================

export const LETTER_PARAGRAPHS = [
  "Dearest GLORIA BARARE, you've made it through,\nOur little journey, built for two.\nEvery laugh and late-night chat,\nReminds me of just where I'm at.",
  "You bring such light into my days,\nYour smile resets me in all ways.\nMy favorite person, tried and true,\nMy greatest adventure starts with you.",
  "We fit in ways I never knew,\nMy future holds a place for you.\nI hope this brought a smile today,\nNow hold tight for what's on the way..",
]

export const GLITCH_ERRORS = [
  'Error 404: too much cheese detected.',
  'Warning: heart rate exceeding maximum limit.',
]

export const HOLD_TAUNTS = [
  "Hmm, not so fast. Keep holding!",
  '( EDIT ME — second milestone prod )',
  'Okay okay, I was just bullying you 😂',
]

export const PLAYLIST = [{ title: '( EDIT ME — song title )', videoId: '( EDIT ME )' }]
