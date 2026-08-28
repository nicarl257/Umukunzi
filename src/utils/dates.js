export function unlockDateFor(n, startDate) {
  const d = new Date(`${startDate}T00:00:00`)
  d.setDate(d.getDate() + (n - 1))
  return d
}

export function startOfToday() {
  const d = new Date()
  d.setHours(0, 0, 0, 0)
  return d
}

// To click through content that hasn't unlocked yet, log in as the
// admin identity (see src/lib/identity.js) instead of editing this —
// that bypasses dates and seals for you without affecting Muyera or
// Gloria's real experience.
export function isUnlocked(n, startDate) {
  return startOfToday().getTime() >= unlockDateFor(n, startDate).getTime()
}

export function fmtDate(d) {
  return d.toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  })
}

export function fmtStamp(d) {
  return d
    .toLocaleDateString('en-US', { month: 'short', day: '2-digit' })
    .toUpperCase()
}

export function msUntil(date) {
  return date.getTime() - Date.now()
}

export function fmtCountdown(ms) {
  if (ms <= 0) return 'any moment now'
  const totalMinutes = Math.floor(ms / 60000)
  const days = Math.floor(totalMinutes / (60 * 24))
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60)
  const minutes = totalMinutes % 60
  const parts = []
  if (days) parts.push(`${days}d`)
  if (days || hours) parts.push(`${hours}h`)
  parts.push(`${minutes}m`)
  return parts.join(' ')
}
