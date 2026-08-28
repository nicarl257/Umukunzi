import { useEffect, useState } from 'react'
import confetti from 'canvas-confetti'
import { setProposalRevealed, subscribeProposalReveal } from '../lib/firebase.js'
import { getStoredIdentity, matchIdentity, storeIdentity, isAdmin } from '../lib/identity.js'

export default function Proposal({ data }) {
  const [identity, setIdentity] = useState(() => getStoredIdentity())
  const [loginValue, setLoginValue] = useState('')
  const [loginError, setLoginError] = useState(false)

  const [revealed, setRevealed] = useState(false)
  const [confirmArmed, setConfirmArmed] = useState(false)
  const [revealing, setRevealing] = useState(false)
  const [answered, setAnswered] = useState(false)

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

  function handleYes() {
    setAnswered(true)
    confetti({
      particleCount: 130,
      spread: 75,
      origin: { y: 0.6 },
      colors: ['#7d2330', '#f2ede2', '#726f68', '#c9c7c2'],
    })
  }

  // ---- 1. who's here ----
  if (!identity) {
    return (
      <div className="quiz-face">
        <p className="quiz-eyebrow">day three</p>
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
  // Muyera actually reveals it for real
  const effectivelyRevealed = revealed || isAdmin(identity)

  // ---- 2. not revealed yet ----
  if (!effectivelyRevealed) {
    if (identity === 'muyera') {
      return (
        <div className="quiz-face quiz-face--center">
          <p className="quiz-eyebrow">day three</p>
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
        <p className="quiz-eyebrow">day three</p>
        <h2 className="quiz-heading">this page isn't ready yet</h2>
        <p className="quiz-copy">Come back soon.</p>
      </div>
    )
  }

  // ---- 3. revealed (or admin previewing before the real reveal) ----
  return (
    <div className="letter-line finale-line">
      {!revealed && <p className="quiz-eyebrow">admin preview · not revealed for real yet</p>}
      <span className="ink" style={{ '--reveal': '100%' }}>
        {data.text}
      </span>
      <span className="finale-reply">
        {!answered && (
          <button type="button" className="finale-answer" onClick={handleYes}>
            {data.reply}
          </button>
        )}
        <span className={answered ? 'finale-said show' : 'finale-said'}>{data.said}</span>
      </span>
    </div>
  )
}
