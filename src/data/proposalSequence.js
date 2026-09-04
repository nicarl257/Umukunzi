// ============================================================
// EDIT ME — this is the content for what plays after Muyera reveals
// day 3 (see ProposalSequence.jsx).
//
// LETTER_PARAGRAPHS: the letter she reads first, top to bottom, one
//   beat per entry — \n inside a beat is a real line break (see the
//   white-space: pre-line rule on .proposal-letter-text). Twice while
//   revealing it, a fake "SYSTEM ERROR" interrupts her — see
//   GLITCH_ERRORS below. She dismisses it and keeps going. Once the
//   whole letter is revealed, a THIRD, final glitch takes over
//   full-screen (see FINAL_GLITCH_* below) — dismissing that one leads
//   straight into the real question (FINALE_LINE in data/letter.js),
//   no hold-to-reveal step in between.
// GLITCH_ERRORS: exactly two, shown in order as she crosses each of
//   ProposalSequence.jsx's LETTER_ERROR_POINTS.
// FINAL_GLITCH_TITLE / FINAL_GLITCH_MESSAGE: the third, climactic
//   glitch — styled the same as the two above but bigger stakes.
// FINAL_GLITCH_BUTTONS: the two (deliberately identical-in-substance)
//   "yes" choices — the joke is that there's only ever one real answer.
//
// The celebration screen's song playlist isn't content here — Gloria
// answers "what are your 3 songs" live on that screen instead (see
// CelebrationSongs.jsx), and it's saved to Firestore, not this file.
// ============================================================

export const LETTER_PARAGRAPHS = [
  'My best friend,',
  "I don't really know where to start this letter, because there are so many things I would like to say to you.",
  'Maybe I should start from where everything began…\nThis journey started with a message…\nBeautiful messages, long conversations, and those little moments that slowly brought us closer.',
  'Step by step, we started talking more, learning about each other, sharing our stories, our dreams, our happiness… and even our craziness 😂.',
  'Then came distance.',
  "And honestly, distance was not our best friend. 😂\nIt brought misunderstandings, missed moments, and days when things didn't feel as beautiful as we wanted them to.",
  'But somehow, we kept finding our way back to each other.',
  'Sometimes, data bundles were our little heroes. 😂🥰\nGoing to different places just to find better network, simply so I could see you in HD… because apparently, seeing you in 144p was not enough. 😂',
  "There were days we were happy.\nThere were days we were sad.\nThere were moments we didn't understand each other.",
  'But through all of that…\nour hearts somehow remained connected. 🥹',
  // --- first glitch fires around here ---
  "So today, I'm asking you something from my heart.",
  'Can we still be together again?',
  "Because honestly, I don't want distance, misunderstandings, bad network, or anything else to separate us.",
  // --- second glitch fires around here ---
  "I'm still here.",
  "And although the network used to break some of our beautiful moments,\nI don't want anything to break us again.",
  'I just want to be with you.',
  'To make you smile.\nTo laugh with you.\nTo annoy you sometimes. 😂\nTo support you.\nTo create beautiful memories with you.',
  'And, of course…\nto have the privilege of calling you my private property 😂😂😂',
  'Okay, okay…\nI mean my love, my babe, my honey, my favorite person… 🥰\nWhatever name you allow me to use. 😂',
  "I don't know what the future will look like.\nBut I know one thing…\nI would love to experience it with you.",
  "So, after everything we've been through,\nafter the distance, the misunderstandings, the bad network, the data bundles, the laughter and the tears…",
  "I'm here again, asking you one simple question:",
  // --- letter ends here; the final glitch takes over full-screen,
  // right before the real question in FINALE_LINE (data/letter.js) ---
]

export const GLITCH_ERRORS = [
  'The system is having difficulty processing how much I still care about you.\n\nPlease try again…',
  'Connection to your heart detected.\n\nAttempting to reconnect…\n\nConnection successful. 👀',
]

export const FINAL_GLITCH_TITLE = 'FINAL SYSTEM ERROR'
export const FINAL_GLITCH_MESSAGE =
  'WARNING:\n\nThe person trying to access your heart is already deeply attached.\n\nRecommended action:\nGive him another chance. 🥰\n\nProceed?'
export const FINAL_GLITCH_BUTTONS = ['YES 🥰', 'YES 😂🥰']
