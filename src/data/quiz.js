// ============================================================
// EDIT ME — tweak questions/options freely; just keep each mcq
// question's `options` array length consistent if you want the
// compatibility math to stay simple (any length works, they just
// need to line up for both people).
//
// type: 'mcq'  — scored: counts toward the compatibility chart.
// type: 'text' — free typing: shown to both of you, but excluded
//                from the compatibility score entirely.
// ============================================================

export const QUESTIONS = [
  {
    id: 'q1',
    type: 'mcq',
    prompt: "What's your idea of a perfect date night?",
    options: [
      'A cozy night in with a movie and takeout',
      'A fancy dinner somewhere new',
      'An outdoor adventure — hike, beach, stargazing',
      'Dancing the night away',
    ],
  },
  {
    id: 'q2',
    type: 'mcq',
    prompt: 'How do you most naturally show love?',
    options: [
      'Words — telling you how I feel',
      'Actions — doing things that make your life easier',
      'Touch — hugs, holding hands, being close',
      'Presence — just being fully there together',
    ],
  },
  {
    id: 'q3',
    type: 'mcq',
    prompt: 'When we disagree, what helps most?',
    options: [
      'Talking it out right away',
      'A little space, then talking',
      'Writing it down first',
      'A hug before the words even come',
    ],
  },
  {
    id: 'q4',
    type: 'mcq',
    prompt: 'Where do you picture us growing old?',
    options: [
      'A quiet small town',
      'A busy, exciting city',
      'Somewhere near the water',
      "Wherever you are — the place doesn't matter",
    ],
  },
  {
    id: 'q5',
    type: 'mcq',
    prompt: "What's non-negotiable for our future?",
    options: [
      'Traveling together often',
      'A home full of laughter (and maybe kids/pets)',
      'Building something of our own, side by side',
      'Never losing our friendship',
    ],
  },
  {
    id: 'q6',
    type: 'mcq',
    prompt: 'Pick the weekend that sounds like "us":',
    options: [
      'Slow mornings and coffee, doing nothing together',
      "Trying a new place we've never been",
      'A spontaneous road trip, no real plan',
      'Working on a shared goal together',
    ],
  },
  {
    id: 'q7',
    type: 'mcq',
    prompt: 'What matters most when things get hard?',
    options: [
      'Honesty, even when uncomfortable',
      'Patience and understanding',
      'Laughing through it together',
      'Showing up, every time',
    ],
  },
  {
    id: 'q8',
    type: 'mcq',
    prompt: 'If "us" was one word, it\'d be:',
    options: ['Adventure', 'Home', 'Growth', 'Forever'],
  },
  {
    id: 'q9',
    type: 'mcq',
    prompt: 'Morning person or night owl?',
    options: [
      'Morning person, up with the sun',
      'Night owl, alive after dark',
      'Depends entirely on the day',
      "Whatever schedule you're on",
    ],
  },
  {
    id: 'q10',
    type: 'mcq',
    prompt: 'How do you recharge after a long day?',
    options: [
      'Quiet time alone',
      'Talking it out with you',
      'Doing something active',
      'Cuddled up together, no talking needed',
    ],
  },
  {
    id: 'q11',
    type: 'mcq',
    prompt: 'Biggest priority for the next five years?',
    options: ['Career and growth', 'Family', 'Travel and experiences', 'Building a home together'],
  },
  {
    id: 'q12',
    type: 'mcq',
    prompt: 'How do you handle stress?',
    options: [
      'Make a plan and tackle it',
      'Talk to someone about it',
      'Take a break first, then deal with it',
      'Push through, feel it later',
    ],
  },
  {
    id: 'q13',
    type: 'mcq',
    prompt: 'How do you like to receive love?',
    options: [
      'Thoughtful, small gifts',
      'Compliments and kind words',
      'Undivided attention',
      'Closeness and touch',
    ],
  },
  {
    id: 'q14',
    type: 'mcq',
    prompt: 'Pick a shared tradition for us:',
    options: [
      'A yearly trip, just the two of us',
      'A weekly date night, no matter what',
      'Sunday mornings, always together',
      'Celebrating every little win',
    ],
  },
  {
    id: 'q15',
    type: 'mcq',
    prompt: 'What does "home" feel like to you?',
    options: [
      'Wherever you are',
      'A specific place we build together',
      "Wherever there's laughter",
      'A quiet, safe space',
    ],
  },
  {
    id: 'q16',
    type: 'mcq',
    prompt: "What's your ideal way to spend a rainy day together?",
    options: [
      'Board games or cards, just us',
      'Cooking something new together',
      'Reading, each in our own world but side by side',
      'Talking for hours about everything and nothing',
    ],
  },
  {
    id: 'q17',
    type: 'text',
    prompt: "What's one memory with me you never want to forget?",
  },
  {
    id: 'q18',
    type: 'text',
    prompt: "What's something you've never told me but want to now?",
  },
  {
    id: 'q19',
    type: 'text',
    prompt: 'Describe "us" in one sentence.',
  },
  {
    id: 'q20',
    type: 'text',
    prompt: 'If you could write me one line right now, what would it say?',
  },
]
