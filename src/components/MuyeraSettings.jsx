import { useEffect, useState } from 'react'
import { START_DATE, FINALE_LINE } from '../data/letter.js'
import { effectiveUnlockInfo, toDatetimeLocalValue, fmtDate } from '../utils/dates.js'
import {
  subscribeUnlockStatus,
  setDayUnlockOverride,
  setDayUnsealed,
  subscribeProposalReveal,
  setProposalRevealed,
} from '../lib/firebase.js'

// A same-day proposal doesn't fit the fixed start-date schedule, so
// this gives Muyera a private control panel to move day 2 and day 3's
// unlock moment (and seal/reveal them) without touching code — see
// Letter.jsx's effectiveUnlockInfo(n, START_DATE, override) calls and
// Gate.jsx's "check the next days" peek button, which this panel
// complements. Only ever rendered for identity === 'muyera' (App.jsx).
export default function MuyeraSettings() {
  const [open, setOpen] = useState(false)
  const [unsealed, setUnsealed] = useState({})
  const [revealed, setRevealed] = useState(false)
  const [day2Input, setDay2Input] = useState('')
  const [day3Input, setDay3Input] = useState('')
  const [busy, setBusy] = useState('')

  useEffect(() => {
    let unsub = () => {}
    let cancelled = false
    subscribeUnlockStatus((state) => {
      if (!cancelled) setUnsealed(state)
    }).then((fn) => {
      if (cancelled) fn()
      else unsub = fn
    })
    return () => {
      cancelled = true
      unsub()
    }
  }, [])

  useEffect(() => {
    let unsub = () => {}
    let cancelled = false
    subscribeProposalReveal((value) => {
      if (!cancelled) setRevealed(value)
    }).then((fn) => {
      if (cancelled) fn()
      else unsub = fn
    })
    return () => {
      cancelled = true
      unsub()
    }
  }, [])

  // seed both inputs from whatever's currently effective (an existing
  // override, else the normal schedule) each time the panel opens, so
  // it never shows stale values from before a live update landed
  useEffect(() => {
    if (!open) return
    const day2 = effectiveUnlockInfo(2, START_DATE, unsealed.day2_unlockAt)
    const day3 = effectiveUnlockInfo(FINALE_LINE.n, START_DATE, unsealed.day3_unlockAt)
    setDay2Input(toDatetimeLocalValue(day2.date))
    setDay3Input(toDatetimeLocalValue(day3.date))
  }, [open, unsealed.day2_unlockAt, unsealed.day3_unlockAt])

  async function handleSaveOverride(dayKey, value) {
    setBusy(dayKey)
    await setDayUnlockOverride(dayKey, value)
    setBusy('')
  }

  async function handleClearOverride(dayKey, setInput) {
    setBusy(dayKey)
    await setDayUnlockOverride(dayKey, null)
    const n = dayKey === 'day2' ? 2 : FINALE_LINE.n
    setInput(toDatetimeLocalValue(unlockDateFallback(n)))
    setBusy('')
  }

  function unlockDateFallback(n) {
    return effectiveUnlockInfo(n, START_DATE, null).date
  }

  async function handleToggleSeal(dayKey) {
    setBusy(dayKey + '-seal')
    await setDayUnsealed(dayKey, !unsealed[dayKey])
    setBusy('')
  }

  async function handleToggleReveal() {
    setBusy('reveal')
    await setProposalRevealed(!revealed)
    setBusy('')
  }

  const day2Effective = effectiveUnlockInfo(2, START_DATE, unsealed.day2_unlockAt)
  const day3Effective = effectiveUnlockInfo(FINALE_LINE.n, START_DATE, unsealed.day3_unlockAt)

  return (
    <>
      <button
        type="button"
        className="muyera-settings-btn"
        onClick={() => setOpen(true)}
        aria-label="Open your settings"
      >
        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
          <path
            d="M12 15.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Z"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
          />
          <path
            d="M19.4 13.5a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V19.5a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1.08-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H4.5a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1.08 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H10.5a1.65 1.65 0 0 0 1-1.51V4.5a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V10.5a1.65 1.65 0 0 0 1.51 1H19.5a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.4"
          />
        </svg>
      </button>

      {open && (
        <div className="settings-scrim" role="dialog" aria-modal="true">
          <div className="settings-card">
            <button type="button" className="settings-close" onClick={() => setOpen(false)} aria-label="Close">
              ×
            </button>
            <p className="gate-eyebrow">your settings</p>
            <h2 className="gate-title">day 2 &amp; day 3 timing</h2>
            <p className="gate-copy">
              Move either day's opening moment — handy if you're proposing the same day and don't want to wait on
              the normal schedule. Sealing/revealing still needs your say, same as always.
            </p>

            <div className="settings-section">
              <h3>day 2 — the quiz</h3>
              <p className="settings-current">
                opens <b>{fmtDate(day2Effective.date)}</b>
                {day2Effective.isOverride ? ' (your override)' : ' (normal schedule)'}
              </p>
              <div className="settings-row">
                <input
                  type="datetime-local"
                  value={day2Input}
                  onChange={(e) => setDay2Input(e.target.value)}
                  className="settings-input"
                />
                <button
                  type="button"
                  className="gate-btn"
                  disabled={busy === 'day2'}
                  onClick={() => handleSaveOverride('day2', day2Input)}
                >
                  set
                </button>
              </div>
              <div className="settings-row">
                <button
                  type="button"
                  className="gate-btn gate-btn--quiet"
                  disabled={busy === 'day2' || !day2Effective.isOverride}
                  onClick={() => handleClearOverride('day2', setDay2Input)}
                >
                  clear override
                </button>
                <button
                  type="button"
                  className="gate-btn gate-btn--quiet"
                  disabled={busy === 'day2-seal'}
                  onClick={() => handleToggleSeal('day2')}
                >
                  {unsealed.day2 ? 'reseal it' : 'unseal it now'}
                </button>
              </div>
            </div>

            <div className="settings-section">
              <h3>day 3 — the proposal</h3>
              <p className="settings-current">
                reachable <b>{fmtDate(day3Effective.date)}</b>
                {day3Effective.isOverride ? ' (your override)' : ' (normal schedule)'}
              </p>
              <div className="settings-row">
                <input
                  type="datetime-local"
                  value={day3Input}
                  onChange={(e) => setDay3Input(e.target.value)}
                  className="settings-input"
                />
                <button
                  type="button"
                  className="gate-btn"
                  disabled={busy === 'day3'}
                  onClick={() => handleSaveOverride('day3', day3Input)}
                >
                  set
                </button>
              </div>
              <div className="settings-row">
                <button
                  type="button"
                  className="gate-btn gate-btn--quiet"
                  disabled={busy === 'day3' || !day3Effective.isOverride}
                  onClick={() => handleClearOverride('day3', setDay3Input)}
                >
                  clear override
                </button>
                <button type="button" className="gate-btn gate-btn--quiet" disabled={busy === 'reveal'} onClick={handleToggleReveal}>
                  {revealed ? 'hide it again' : 'reveal it now'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
