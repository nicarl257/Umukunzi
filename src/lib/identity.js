const KEY = 'openSlowly.whoami'

// the couple — the only two who go into the compatibility chart
export const PEOPLE = ['muyera', 'gloria']

// the admin/builder identity — sees everything, bypasses every date
// and seal, never counted anywhere the couple's answers are compared
export const ADMIN = 'kirise'

export const ALL_IDENTITIES = [...PEOPLE, ADMIN]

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
  return identity === ADMIN
}
