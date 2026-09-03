import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import confetti from 'canvas-confetti'
import { setProposalAnswered, subscribeProposalAnswered } from '../lib/firebase.js'
import { isAdmin } from '../lib/identity.js'
import { LETTER_PARAGRAPHS, GLITCH_ERRORS, HOLD_TAUNTS, PLAYLIST } from '../data/proposalSequence.js'

// the letter reveals via the same ink-mask technique the intro
// paragraph uses (text stays in place, a scroll/swipe gesture sweeps
// the mask down through it) rather than physically scrolling — driven
// by an accumulated "virtual" scroll distance, not a real scrollTop.
const LETTER_REVEAL_DISTANCE = 1500 // px of cumulative gesture to fully reveal
const LETTER_ERROR_POINTS = [0.35, 0.75] // two separate interruptions, at these fractions through

// press-and-hold for the "shake" test instead — no DeviceMotion, no
// permission prompt, no sensor calibration. A plain pointer down/up
// duration works identically on every device, every time.
const HOLD_DURATION_MS = 2800
const HOLD_RING_RADIUS = 44
const HOLD_RING_CIRCUMFERENCE = 2 * Math.PI * HOLD_RING_RADIUS

function loadLocal(key, fallback) {
  try {
    const raw = localStorage.getItem(key)
    return raw === null ? fallback : JSON.parse(raw)
  } catch {
    return fallback
  }
}

function saveLocal(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // best-effort only — a failed local cache isn't fatal here
  }
}

// what plays once Muyera's already revealed day 3 — the glitchy
// letter, the press-and-hold tease, the real question (with the
// elusive "no"), then the celebration playlist. Proposal.jsx handles
// the login/reveal gating before this; this component trusts that's
// already settled.
//
// isActive: whether this is genuinely the on-screen card right now.
// Letter.jsx mounts Proposal (and this) unconditionally from the very
// first page load — which card is "showing" is purely a CSS
// display:none toggle on a sibling div, driven by scroll position.
// For an admin identity, effectivelyRevealed is true immediately, so
// this component exists in the tree from t=0 regardless of where
// she's actually scrolled to — the letter's wheel/touch capture is a
// global window listener, so it MUST stay gated on isActive, or it
// hijacks input for the whole site before she's ever scrolled
// anywhere near day three. (The hold button below doesn't need this —
// its pointer handlers are scoped to the button element itself.)
export default function ProposalSequence({ identity, data, isActive }) {
  const admin = isAdmin(identity)
  const stageKey = `openSlowly.proposalSequence.stage.${identity}`
  const [stage, setStage] = useState(() => (admin ? 'letter' : loadLocal(stageKey, 'letter')))

  // part 1 — the letter
  const letterInkRef = useRef(null) // the masked element — updated imperatively, not via state, same as Letter.jsx's own ink reveal
  const letterProgressRef = useRef(0) // 0–1, the "virtual scroll" position
  const letterErrorsFiredRef = useRef(LETTER_ERROR_POINTS.map(() => false)) // each point fires once, never re-arms
  const [showLetterError, setShowLetterError] = useState(false)
  const showLetterErrorRef = useRef(false) // mirrors the state for a synchronous read inside the gesture handlers below
  const [errorMessage, setErrorMessage] = useState('')
  const [letterFullyRevealed, setLetterFullyRevealed] = useState(false)

  // part 2 — press and hold to reveal
  const [holdProgress, setHoldProgress] = useState(0) // 0–1
  const [holdComplete, setHoldComplete] = useState(false)
  const holdStartRef = useRef(null)
  const holdRafRef = useRef(null)
  const holdCompleteTimeoutRef = useRef(null)

  // part 3 — the finale + the elusive no
  const arenaRef = useRef(null)
  const noBtnRef = useRef(null)
  const [noPos, setNoPos] = useState(null)

  // part 4 — celebration
  const [currentTrack, setCurrentTrack] = useState(0)

  // her real "yes" is authoritative once it lands — a reload after
  // answering shouldn't replay the whole buildup. admin always starts
  // fresh instead (below), so kirise can repeatedly QA the sequence.
  useEffect(() => {
    if (admin) return
    let unsub = () => {}
    let cancelled = false
    subscribeProposalAnswered((value) => {
      if (!cancelled && value) setStage('celebration')
    }).then((fn) => {
      if (cancelled) fn()
      else unsub = fn
    })
    return () => {
      cancelled = true
      unsub()
    }
  }, [admin])

  useEffect(() => {
    if (admin) return
    saveLocal(stageKey, stage)
  }, [admin, stageKey, stage])

  // ---- press-and-hold wiring for part 2 ----
  // cleanup on unmount only — pointerup/pointerleave/pointercancel
  // already stop the loop on every normal path out of a hold
  useEffect(() => {
    return () => {
      if (holdRafRef.current) cancelAnimationFrame(holdRafRef.current)
      if (holdCompleteTimeoutRef.current) clearTimeout(holdCompleteTimeoutRef.current)
    }
  }, [])

  function handleHoldStart() {
    if (holdComplete) return
    holdStartRef.current = performance.now()

    function tick(now) {
      const elapsed = now - holdStartRef.current
      const p = Math.min(1, elapsed / HOLD_DURATION_MS)
      setHoldProgress(p)
      if (p >= 1) {
        setHoldComplete(true)
        holdRafRef.current = null
        // the reveal line shows briefly before the emotional gear-shift
        holdCompleteTimeoutRef.current = setTimeout(() => setStage('finale'), 1400)
        return
      }
      holdRafRef.current = requestAnimationFrame(tick)
    }
    holdRafRef.current = requestAnimationFrame(tick)
  }

  function handleHoldEnd() {
    if (holdComplete) return
    if (holdRafRef.current) {
      cancelAnimationFrame(holdRafRef.current)
      holdRafRef.current = null
    }
    holdStartRef.current = null
    setHoldProgress(0)
  }

  useEffect(() => {
    showLetterErrorRef.current = showLetterError
  }, [showLetterError])

  // the letter card itself never scrolls — wheel/touch gestures are
  // captured and converted into "reveal progress" instead, same
  // scrub-not-scroll idea as Letter.jsx's own GSAP-driven ink reveal,
  // just driven locally rather than by the outer page's scroll-track.
  useEffect(() => {
    if (!isActive || stage !== 'letter') return

    function applyDelta(delta) {
      if (showLetterErrorRef.current) return // paused while she's got a popup to dismiss

      const next = Math.min(1, Math.max(0, letterProgressRef.current + delta / LETTER_REVEAL_DISTANCE))
      letterProgressRef.current = next
      letterInkRef.current?.style.setProperty('--reveal', `${(next * 100).toFixed(2)}%`)

      // at most one new interruption per gesture, even if a big scroll
      // jumps past both points at once — the second one still fires,
      // on whatever the next bit of scrolling is, once this one's live
      for (let i = 0; i < LETTER_ERROR_POINTS.length; i++) {
        if (!letterErrorsFiredRef.current[i] && next >= LETTER_ERROR_POINTS[i]) {
          letterErrorsFiredRef.current[i] = true
          setErrorMessage(GLITCH_ERRORS[i % GLITCH_ERRORS.length])
          setShowLetterError(true)
          break
        }
      }
      if (next >= 1) setLetterFullyRevealed(true)
    }

    function onWheel(e) {
      e.preventDefault()
      applyDelta(e.deltaY)
    }
    let touchY = null
    function onTouchStart(e) {
      touchY = e.touches[0].clientY
    }
    function onTouchMove(e) {
      e.preventDefault()
      if (touchY == null) return
      const y = e.touches[0].clientY
      applyDelta(touchY - y)
      touchY = y
    }

    window.addEventListener('wheel', onWheel, { passive: false })
    window.addEventListener('touchstart', onTouchStart, { passive: true })
    window.addEventListener('touchmove', onTouchMove, { passive: false })
    return () => {
      window.removeEventListener('wheel', onWheel)
      window.removeEventListener('touchstart', onTouchStart)
      window.removeEventListener('touchmove', onTouchMove)
    }
  }, [isActive, stage])

  function evadeNo() {
    const arena = arenaRef.current?.getBoundingClientRect()
    const btn = noBtnRef.current?.getBoundingClientRect()
    if (!arena || !btn) return
    setNoPos({
      left: Math.random() * Math.max(0, arena.width - btn.width),
      top: Math.random() * Math.max(0, arena.height - btn.height),
    })
  }

  function handleYes() {
    confetti({
      particleCount: 130,
      spread: 75,
      origin: { y: 0.6 },
      colors: ['#7d2330', '#f2ede2', '#726f68', '#c9c7c2'],
    })
    if (!admin) setProposalAnswered(true)
    setStage('celebration')
  }

  // ---- 1. the glitchy letter ----
  if (stage === 'letter') {
    return (
      <div className="quiz-face proposal-sequence">
        <p className="quiz-eyebrow">level three · our personal story</p>
        <p className="proposal-scroll-hint">scroll to keep reading</p>
        <div className="ink ink--vertical proposal-letter-ink" ref={letterInkRef}>
          {LETTER_PARAGRAPHS.map((p, i) => (
            <p key={i} className="proposal-letter-text">
              {p}
            </p>
          ))}
        </div>
        {letterFullyRevealed && (
          <button type="button" className="quiz-nav-btn quiz-nav-btn--primary" onClick={() => setStage('hold')}>
            hold on →
          </button>
        )}
        {showLetterError &&
          createPortal(
            // .letter-sheet has its own backdrop-filter, which makes it
            // the containing block for any position:fixed descendant —
            // without a portal straight to body, this "full-screen"
            // takeover would actually be trapped to the card's own
            // bounds (verified empirically, not just a theoretical risk).
            <div
              className="proposal-error-scrim"
              role="dialog"
              aria-modal="true"
              onClick={() => setShowLetterError(false)}
            >
              <div className="proposal-error-box">
                <svg className="proposal-error-icon" viewBox="0 0 100 90" aria-hidden="true">
                  <path d="M50 8 L94 82 H6 Z" fill="none" stroke="#ff3b3b" strokeWidth="6" strokeLinejoin="round" />
                  <rect x="45" y="32" width="10" height="28" rx="5" fill="#ff3b3b" />
                  <circle cx="50" cy="70" r="6" fill="#ff3b3b" />
                </svg>
                <p className="proposal-error-title">ERROR-404</p>
                <p className="proposal-error-message">{errorMessage}</p>
                <p className="proposal-error-hint">tap anywhere to continue</p>
              </div>
            </div>,
            document.body
          )}
      </div>
    )
  }

  // ---- 2. press and hold to reveal ----
  if (stage === 'hold') {
    let holdTauntIndex = -1
    if (holdComplete) holdTauntIndex = 2
    else if (holdProgress >= 0.66) holdTauntIndex = 1
    else if (holdProgress >= 0.33) holdTauntIndex = 0

    return (
      <div className="quiz-face quiz-face--center proposal-sequence">
        <p className="quiz-eyebrow">level three · our personal story</p>
        <h2 className="quiz-heading">hold on to reveal the year's surprise</h2>
        <button
          type="button"
          className="proposal-hold-btn"
          onPointerDown={handleHoldStart}
          onPointerUp={handleHoldEnd}
          onPointerLeave={handleHoldEnd}
          onPointerCancel={handleHoldEnd}
        >
          <svg className="proposal-hold-ring-svg" viewBox="0 0 100 100" aria-hidden="true">
            <circle className="proposal-hold-ring-track" cx="50" cy="50" r={HOLD_RING_RADIUS} />
            <circle
              className="proposal-hold-ring-progress"
              cx="50"
              cy="50"
              r={HOLD_RING_RADIUS}
              strokeDasharray={HOLD_RING_CIRCUMFERENCE}
              strokeDashoffset={HOLD_RING_CIRCUMFERENCE * (1 - holdProgress)}
            />
          </svg>
          <span className="proposal-hold-btn-label">{holdComplete ? '' : 'hold'}</span>
        </button>
        {holdTauntIndex >= 0 && <p className="proposal-hold-taunt">{HOLD_TAUNTS[holdTauntIndex]}</p>}
      </div>
    )
  }

  // ---- 3. the grand finale + the no trap ----
  if (stage === 'finale') {
    return (
      <div className="quiz-face quiz-face--center proposal-sequence">
        <p className="quiz-eyebrow">level three · our personal story</p>
        <p className="proposal-letter-text">{data.text}</p>
        <div className="proposal-finale-arena" ref={arenaRef}>
          <button type="button" className="proposal-yes-btn" onClick={handleYes}>
            {data.reply}
          </button>
          <button
            type="button"
            ref={noBtnRef}
            className={noPos ? 'proposal-no-btn proposal-no-btn--placed' : 'proposal-no-btn'}
            style={noPos ? { left: `${noPos.left}px`, top: `${noPos.top}px` } : undefined}
            onMouseOver={evadeNo}
            onTouchStart={evadeNo}
            onClick={evadeNo}
          >
            no
          </button>
        </div>
      </div>
    )
  }

  // ---- 4. celebration ----
  const track = PLAYLIST[currentTrack] ?? PLAYLIST[0]
  return (
    <div className="quiz-face proposal-sequence proposal-celebration">
      <p className="quiz-eyebrow">level three · our personal story</p>
      <h2 className="quiz-heading">{data.said}</h2>
      {track?.videoId && (
        <iframe
          className="proposal-video-frame"
          src={`https://www.youtube.com/embed/${track.videoId}?autoplay=1&rel=0`}
          title={track.title || 'celebration song'}
          allow="autoplay; encrypted-media"
          allowFullScreen
        />
      )}
      {PLAYLIST.length > 1 && (
        <div className="proposal-playlist">
          {PLAYLIST.map((t, i) => (
            <button
              key={i}
              type="button"
              className={
                i === currentTrack ? 'proposal-playlist-track proposal-playlist-track--active' : 'proposal-playlist-track'
              }
              onClick={() => setCurrentTrack(i)}
            >
              {t.title}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
