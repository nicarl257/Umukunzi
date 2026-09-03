import { useEffect, useState } from 'react'
import ProposalSequence from './ProposalSequence.jsx'
import { setProposalRevealed, subscribeProposalReveal } from '../lib/firebase.js'
import { getStoredIdentity, matchIdentity, storeIdentity, isAdmin } from '../lib/identity.js'

export default function Proposal({ data, isActive, peek = false }) {
  const [identity, setIdentity] = useState(() => getStoredIdentity())
  const [loginValue, setLoginValue] = useState('')
  const [loginError, setLoginError] = useState(false)

  const [revealed, setRevealed] = useState(false)
  const [confirmArmed, setConfirmArmed] = useState(false)
  const [revealing, setRevealing] = useState(false)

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

  function handleLogin(e) {
    e.preventDefault()
    const match = matchIdentity(loginValue)
    if (!match) {
      setLoginError(true)
      return
    }
    storeIdentity(match)
    setIdentity(match)
  }

  async function handleReveal() {
    if (!confirmArmed) {
      setConfirmArmed(true)
      return
    }
    setRevealing(true)
    await setProposalRevealed(true)
    setRevealing(false)
  }

  // ---- 1. who's here ----
  if (!identity) {
    return (
      <div className="quiz-face">
        <p className="quiz-eyebrow">level three · our personal story</p>
        <h2 className="quiz-heading">before we go further</h2>
        <p className="quiz-copy">Type your name — this phone will remember you.</p>
        <form className="quiz-login" onSubmit={handleLogin}>
          <input
            type="text"
            value={loginValue}
            onChange={(e) => {
              setLoginValue(e.target.value)
              setLoginError(false)
            }}
            placeholder="your name"
            className="quiz-login-input"
            autoComplete="off"
          />
          <button type="submit" className="quiz-button">
            continue
          </button>
        </form>
        {loginError && (
          <p className="quiz-error">That name doesn't match either of you — try again.</p>
        )}
      </div>
    )
  }

  // admin sees the real thing without ever flipping the real flag —
  // this only affects their own view, Gloria's stays sealed until
  // Muyera actually reveals it for real. `peek` extends the same
  // private-preview idea to Muyera himself (see Gate.jsx's "check the
  // next days" / MuyeraSettings.jsx).
  const effectivelyRevealed = revealed || isAdmin(identity) || peek

  // ---- 2. not revealed yet ----
  if (!effectivelyRevealed) {
    if (identity === 'muyera') {
      return (
        <div className="quiz-face quiz-face--center">
          <p className="quiz-eyebrow">level three · our personal story</p>
          <h2 className="quiz-heading">this page is yours to open</h2>
          <p className="quiz-copy">
            It stays sealed for Gloria until you reveal it — whenever, wherever you're ready.
          </p>
          <button
            type="button"
            className="quiz-nav-btn quiz-nav-btn--primary"
            onClick={handleReveal}
            disabled={revealing}
          >
            {revealing ? 'revealing…' : confirmArmed ? 'tap once more to confirm' : 'reveal it now'}
          </button>
        </div>
      )
    }
    return (
      <div className="quiz-face quiz-face--center">
        <p className="quiz-eyebrow">level three · our personal story</p>
        <h2 className="quiz-heading">this page isn't ready yet</h2>
        <p className="quiz-copy">Come back soon.</p>
      </div>
    )
  }

  // ---- 3. revealed (or a private preview before the real reveal) ----
  return (
    <>
      {!revealed && (
        <p className="quiz-eyebrow">
          {isAdmin(identity) ? 'admin preview' : 'your private preview'} · not revealed for real yet
        </p>
      )}
      <ProposalSequence identity={identity} data={data} isActive={isActive} />
    </>
  )
}
