// ============================================================
// EDIT ME — paste your real Firebase config here once you've
// created the project (see the setup steps you were given).
// Everything else in this file works as-is once this is filled in.
// ============================================================

const firebaseConfig = {
  apiKey: 'AIzaSyBZ77bxm-AzGo7HtViNsdOVRXzt6G4X78k',
  authDomain: 'umukunzi-31ef5.firebaseapp.com',
  projectId: 'umukunzi-31ef5',
  storageBucket: 'umukunzi-31ef5.firebasestorage.app',
  messagingSenderId: '605494506522',
  appId: '1:605494506522:web:bf78b890cb8aaf25ea0da3',
}

const isConfigured = firebaseConfig.apiKey !== 'REPLACE_ME'

let dbPromise = null

async function getDb() {
  if (!isConfigured) return null
  if (!dbPromise) {
    dbPromise = (async () => {
      const { initializeApp } = await import('firebase/app')
      const { getFirestore } = await import('firebase/firestore')
      const app = initializeApp(firebaseConfig)
      return getFirestore(app)
    })()
  }
  return dbPromise
}

// a multi-select mcq answer is itself an array (the selected option
// indices) — but Firestore flatly rejects an array nested directly
// inside another array ("nested arrays are not supported"), and
// `answers` is exactly that: an array of per-question answers. Maps
// (plain objects) nested in an array ARE allowed, so each array
// answer gets wrapped in one on the way out and unwrapped on the way
// back in — text answers and untouched questions pass through as-is.
// Without this, setDoc() below throws, and since nothing upstream
// used to catch it, "finish" would sit on "saving…" forever.
function encodeAnswers(answers) {
  return answers.map((a) => (Array.isArray(a) ? { multi: a } : a))
}
function decodeAnswers(answers) {
  return (answers || []).map((a) => (a && typeof a === 'object' && Array.isArray(a.multi) ? a.multi : a))
}

export async function saveAnswers(personId, answers) {
  const db = await getDb()
  if (!db) {
    console.warn('Firebase is not configured yet — answers were not saved remotely.')
    return false
  }
  const { doc, setDoc, serverTimestamp } = await import('firebase/firestore')
  await setDoc(doc(db, 'quiz_answers', personId), {
    answers: encodeAnswers(answers),
    updatedAt: serverTimestamp(),
  })
  return true
}

// calls back with { muyera: {...}|null, gloria: {...}|null } and keeps
// calling back live as either person's answers change.
export async function subscribeAnswers(callback) {
  const db = await getDb()
  if (!db) return () => {}

  const { doc, onSnapshot } = await import('firebase/firestore')
  const state = { muyera: null, gloria: null }

  const unsubs = ['muyera', 'gloria'].map((personId) =>
    onSnapshot(doc(db, 'quiz_answers', personId), (snap) => {
      state[personId] = snap.exists() ? { ...snap.data(), answers: decodeAnswers(snap.data().answers) } : null
      callback({ ...state })
    })
  )

  return () => unsubs.forEach((u) => u())
}

// ---- day 3's manual reveal — Muyera decides the exact moment ----

export async function setProposalRevealed(value) {
  const db = await getDb()
  if (!db) {
    console.warn('Firebase is not configured yet — reveal state was not saved remotely.')
    return false
  }
  const { doc, setDoc, serverTimestamp } = await import('firebase/firestore')
  await setDoc(doc(db, 'proposal_status', 'state'), {
    revealed: value,
    updatedAt: serverTimestamp(),
  })
  return true
}

// calls back with true/false and keeps calling back live as it changes
export async function subscribeProposalReveal(callback) {
  const db = await getDb()
  if (!db) return () => {}

  const { doc, onSnapshot } = await import('firebase/firestore')
  return onSnapshot(doc(db, 'proposal_status', 'state'), (snap) => {
    callback(!!snap.data()?.revealed)
  })
}

// her actual "yes" — same doc as the reveal flag, merged in so it
// doesn't clobber `revealed`. Lets a reload after answering skip
// straight back to the celebration instead of replaying everything.
export async function setProposalAnswered(value) {
  const db = await getDb()
  if (!db) {
    console.warn('Firebase is not configured yet — the answer was not saved remotely.')
    return false
  }
  const { doc, setDoc, serverTimestamp } = await import('firebase/firestore')
  await setDoc(
    doc(db, 'proposal_status', 'state'),
    { answeredYes: value, updatedAt: serverTimestamp() },
    { merge: true }
  )
  return true
}

// calls back with true/false and keeps calling back live as it changes
export async function subscribeProposalAnswered(callback) {
  const db = await getDb()
  if (!db) return () => {}

  const { doc, onSnapshot } = await import('firebase/firestore')
  return onSnapshot(doc(db, 'proposal_status', 'state'), (snap) => {
    callback(!!snap.data()?.answeredYes)
  })
}

// Gloria's three love songs, asked on the celebration screen — same
// doc as the reveal/answer flags above, merged in for the same reason.
export async function setCelebrationSongs(songs) {
  const db = await getDb()
  if (!db) {
    console.warn('Firebase is not configured yet — the songs were not saved remotely.')
    return false
  }
  const { doc, setDoc, serverTimestamp } = await import('firebase/firestore')
  await setDoc(doc(db, 'proposal_status', 'state'), { celebrationSongs: songs, updatedAt: serverTimestamp() }, { merge: true })
  return true
}

// calls back with string[]|null and keeps calling back live as it changes
export async function subscribeCelebrationSongs(callback) {
  const db = await getDb()
  if (!db) return () => {}

  const { doc, onSnapshot } = await import('firebase/firestore')
  return onSnapshot(doc(db, 'proposal_status', 'state'), (snap) => {
    callback(snap.data()?.celebrationSongs ?? null)
  })
}

// ---- the daily gate wall — Muyera unseals each day, past the date
// arriving. Keyed like { day1: true, day2: true } in one doc. ----

export async function setDayUnsealed(dayKey, value) {
  const db = await getDb()
  if (!db) {
    console.warn('Firebase is not configured yet — seal state was not saved remotely.')
    return false
  }
  const { doc, setDoc, serverTimestamp } = await import('firebase/firestore')
  await setDoc(
    doc(db, 'unlock_status', 'state'),
    { [dayKey]: value, updatedAt: serverTimestamp() },
    { merge: true }
  )
  return true
}

// a per-day override moment (see MuyeraSettings.jsx / dates.js's
// effectiveUnlockInfo) — same doc as the seal flags above, keyed
// '{dayKey}_unlockAt'. Pass null to clear it and fall back to the
// normal start-date schedule.
export async function setDayUnlockOverride(dayKey, isoStringOrNull) {
  const db = await getDb()
  if (!db) {
    console.warn('Firebase is not configured yet — the override was not saved remotely.')
    return false
  }
  const { doc, setDoc, serverTimestamp } = await import('firebase/firestore')
  await setDoc(
    doc(db, 'unlock_status', 'state'),
    { [`${dayKey}_unlockAt`]: isoStringOrNull || null, updatedAt: serverTimestamp() },
    { merge: true }
  )
  return true
}

// calls back with the whole { day1: bool, day2: bool, ... } map and
// keeps calling back live as any day's seal changes.
export async function subscribeUnlockStatus(callback) {
  const db = await getDb()
  if (!db) return () => {}

  const { doc, onSnapshot } = await import('firebase/firestore')
  return onSnapshot(doc(db, 'unlock_status', 'state'), (snap) => {
    callback(snap.exists() ? snap.data() : {})
  })
}

// ---- day 1's wrap-up — Gloria's reflections on the memory timeline,
// each optionally pinned to one photo, with Muyera able to reply to
// each one. One document per comment (a subcollection, not one big
// array field) so her posting a new comment and him replying to an
// older one can never race each other into overwriting one write with
// the other. ----

export async function addTimelineComment(photoIndex, author, text) {
  const db = await getDb()
  if (!db) {
    console.warn('Firebase is not configured yet — the comment was not saved remotely.')
    return false
  }
  const { collection, addDoc, serverTimestamp } = await import('firebase/firestore')
  await addDoc(collection(db, 'timeline_feedback'), {
    photoIndex: photoIndex ?? null,
    author,
    text,
    createdAt: serverTimestamp(),
    replies: [],
  })
  return true
}

// replies live as a plain array on the comment's own doc — only
// Muyera ever writes to it, so there's no concurrent-writer risk the
// way the top-level comments would have if they worked the same way.
// serverTimestamp() can't be used inside arrayUnion, so this stamps
// the reply with the client's own clock instead.
export async function addTimelineCommentReply(commentId, author, text) {
  const db = await getDb()
  if (!db) {
    console.warn('Firebase is not configured yet — the reply was not saved remotely.')
    return false
  }
  const { doc, updateDoc, arrayUnion } = await import('firebase/firestore')
  await updateDoc(doc(db, 'timeline_feedback', commentId), {
    replies: arrayUnion({ author, text, createdAt: new Date().toISOString() }),
  })
  return true
}

// calls back with every comment (oldest first), each shaped like
// { id, photoIndex, author, text, createdAt, replies: [...] }, and
// keeps calling back live as comments/replies come in from either side.
export async function subscribeTimelineComments(callback) {
  const db = await getDb()
  if (!db) return () => {}

  const { collection, query, orderBy, onSnapshot } = await import('firebase/firestore')
  const q = query(collection(db, 'timeline_feedback'), orderBy('createdAt', 'asc'))
  return onSnapshot(q, (snap) => {
    callback(snap.docs.map((d) => ({ id: d.id, ...d.data() })))
  })
}

export function firebaseIsConfigured() {
  return isConfigured
}
