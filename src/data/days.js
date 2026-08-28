// ============================================================
// EDIT ME — fill this in as real content arrives.
//
// START_DATE: the calendar date Day 1 unlocks (local time).
//   Day N unlocks N-1 days after START_DATE.
// COVER: cover text + the small embossed mark (keep it to 1-3
//   characters — it's stamped small, centered on the linen).
// DAYS: one entry per day. Each day is a list of `pages` — most
//   days will have just one, but a day can hold several (e.g. a
//   letter photo plus a separate photo of the two of you).
//   `photo` is a path/URL once you have real images (e.g.
//   "/photos/day1-letter.jpg") — leave null for a placeholder.
//   `caption` is the small line under the photo; leave blank to
//   show the unlock date instead.
// FINALE: the day 7 question + photo + reply text.
// ============================================================

export const START_DATE = '2026-08-23'

export const COVER = {
  mark: '♡',
  title: 'seven letters',
  subtitle: 'for you — one at a time',
}

export const DAYS = [
  { n: 1, pages: [{ photo: null, caption: '' }] },
  { n: 2, pages: [{ photo: null, caption: '' }] },
  { n: 3, pages: [{ photo: null, caption: '' }] },
  { n: 4, pages: [{ photo: null, caption: '' }] },
  { n: 5, pages: [{ photo: null, caption: '' }] },
  { n: 6, pages: [{ photo: null, caption: '' }] },
]

export const FINALE = {
  n: 7,
  photo: null, // a photo of the two of them
  question: 'will you be my girlfriend again?',
  reply: 'yes.',
  said: 'she said yes.',
}
