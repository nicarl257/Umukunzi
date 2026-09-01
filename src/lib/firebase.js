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

export async function saveAnswers(personId, answers) {
  const db = await getDb()
  if (!db) {
    console.warn('Firebase is not configured yet — answers were not saved remotely.')
    return false
  }
  const { doc, setDoc, serverTimestamp } = await import('firebase/firestore')
  await setDoc(doc(db, 'quiz_answers', personId), {
    answers,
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
      state[personId] = snap.exists() ? snap.data() : null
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

export function firebaseIsConfigured() {
  return isConfigured
}
