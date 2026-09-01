import { useEffect, useState } from 'react'
import { fmtCountdown, fmtDate, msUntil } from '../utils/dates.js'
import { getStoredIdentity } from '../lib/identity.js'
import { setDayUnsealed } from '../lib/firebase.js'

export default function Gate({ nextDate, awaitingUnsealKey, onRevisit, onWait, onPeek, unit = 'line' }) {
  const [remaining, setRemaining] = useState(() => (nextDate ? msUntil(nextDate) : 0))
  const [identity] = useState(() => getStoredIdentity())
  const [confirmArmed, setConfirmArmed] = useState(false)
  const [unsealing, setUnsealing] = useState(false)

  useEffect(() => {
    if (!nextDate) return
    const id = setInterval(() => setRemaining(msUntil(nextDate)), 1000)
    return () => clearInterval(id)
  }, [nextDate])

  async function handleUnseal() {
    if (!confirmArmed) {
      setConfirmArmed(true)
      return
    }
    setUnsealing(true)
    await setDayUnsealed(awaitingUnsealKey, true)
    setUnsealing(false)
  }

  if (awaitingUnsealKey) {
    if (identity === 'muyera') {
      return (
        <div className="gate-scrim">
          <div className="gate-card" role="dialog" aria-modal="true">
            <p className="gate-eyebrow">that's every {unit} so far</p>
            <h2 className="gate-title">the next one is ready to open</h2>
            <p className="gate-copy">It stays sealed for Gloria until you unseal it.</p>
            <div className="gate-actions">
              <button type="button" className="gate-btn" onClick={handleUnseal} disabled={unsealing}>
                {unsealing ? 'unsealing…' : confirmArmed ? 'tap once more to confirm' : 'unseal it now'}
              </button>
              <button type="button" className="gate-btn gate-btn--quiet" onClick={onRevisit}>
                revisit earlier days
              </button>
              <button type="button" className="gate-btn gate-btn--quiet" onClick={onPeek}>
                check the next days
              </button>
            </div>
            <p className="gate-hint">
              "check the next days" only shows it to you — it stays sealed for Gloria until you unseal it for real.
            </p>
          </div>
        </div>
      )
    }
    return (
      <div className="gate-scrim">
        <div className="gate-card" role="dialog" aria-modal="true">
          <p className="gate-eyebrow">that's every {unit} so far</p>
          <h2 className="gate-title">contact Muyera to unseal it</h2>
          <p className="gate-copy">The next page is ready — he just hasn't opened it yet.</p>
          <div className="gate-actions">
            <button type="button" className="gate-btn" onClick={onRevisit}>
              revisit earlier days
            </button>
            <button type="button" className="gate-btn gate-btn--quiet" onClick={onWait}>
              I'll wait
            </button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="gate-scrim">
      <div className="gate-card" role="dialog" aria-modal="true">
        <p className="gate-eyebrow">that's every {unit} so far</p>
        <h2 className="gate-title">the rest isn't written yet</h2>
        <p className="gate-copy">
          the next {unit} opens <b>{fmtDate(nextDate)}</b>
          <br />
          <span className="gate-countdown">{fmtCountdown(remaining)}</span> from now
        </p>
        <div className="gate-actions">
          <button type="button" className="gate-btn" onClick={onRevisit}>
            revisit earlier days
          </button>
          <button type="button" className="gate-btn gate-btn--quiet" onClick={onWait}>
            I'll wait
          </button>
        </div>
      </div>
    </div>
  )
}
