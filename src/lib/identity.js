const KEY = 'openSlowly.whoami'

// the couple — the only two who go into the compatibility chart
export const PEOPLE = ['muyera', 'gloria']

// admin/builder identities — see everything, bypass every date and
// seal, never counted anywhere the couple's answers are compared
export const ADMINS = ['kirise']

export const ALL_IDENTITIES = [...PEOPLE, ...ADMINS]

export function getStoredIdentity() {
  try {
    const v = localStorage.getItem(KEY)
    return ALL_IDENTITIES.includes(v) ? v : null
  } catch {
    return null
  }
}

export function matchIdentity(input) {
  const normalized = input.trim().toLowerCase()
  return ALL_IDENTITIES.includes(normalized) ? normalized : null
}

export function storeIdentity(personId) {
  try {
    localStorage.setItem(KEY, personId)
  } catch {
    // ignore — worst case they just re-enter their name next visit
  }
}

export function otherPerson(personId) {
  return PEOPLE.find((p) => p !== personId)
}

export function isAdmin(identity) {
  return ADMINS.includes(identity)
}

// Muyera skips the calendar-date wait everywhere (including day 3, so
// he can reach the reveal control whenever he decides to propose) —
// but he still takes the real quiz and still has to manually unseal
// each day himself, same as always. Gloria's own date gate is
// untouched, so nothing reaches her early.
export function skipsDateGate(identity) {
  return isAdmin(identity) || identity === 'muyera'
}
