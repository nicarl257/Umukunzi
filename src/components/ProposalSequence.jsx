import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import confetti from 'canvas-confetti'
import { setProposalAnswered, subscribeProposalAnswered } from '../lib/firebase.js'
import { isAdmin } from '../lib/identity.js'
import CelebrationSongs from './CelebrationSongs.jsx'
import {
  LETTER_PARAGRAPHS,
  GLITCH_ERRORS,
  FINAL_GLITCH_TITLE,
  FINAL_GLITCH_MESSAGE,
  FINAL_GLITCH_BUTTONS,
} from '../data/proposalSequence.js'

// the letter reveals via the same ink-mask technique the intro
// paragraph uses (text stays in place, a scroll/swipe gesture sweeps
// the mask down through it) rather than physically scrolling — driven
// by an accumulated "virtual" scroll distance, not a real scrollTop.
const LETTER_REVEAL_DISTANCE = 1500 // px of cumulative gesture to fully reveal
const LETTER_ERROR_POINTS = [0.08, 0.55] // two separate interruptions — one right near the start, one further in

const VALID_STAGES = ['letter', 'finale', 'celebration']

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
// letter (three "SYSTEM ERROR" interruptions, the third taking over
// full-screen), the real question (with the elusive "no"), then the
// celebration playlist. Proposal.jsx handles the login/reveal gating
// before this; this component trusts that's already settled.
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
// anywhere near day three.
export default function ProposalSequence({ identity, data, isActive }) {
  const admin = isAdmin(identity)
  const stageKey = `openSlowly.proposalSequence.stage.${identity}`
  const [stage, setStage] = useState(() => {
    if (admin) return 'letter'
    const saved = loadLocal(stageKey, 'letter')
    // a stage saved before the hold-to-reveal step was cut (e.g. 'hold'
    // from earlier testing) wouldn't match any render branch below —
    // fall back to the start rather than silently landing on nothing.
    return VALID_STAGES.includes(saved) ? saved : 'letter'
  })

  // part 1 — the letter
  const letterInkRef = useRef(null) // the masked element — updated imperatively, not via state, same as Letter.jsx's own ink reveal
  const letterProgressRef = useRef(0) // 0–1, the "virtual scroll" position
  const letterErrorsFiredRef = useRef(LETTER_ERROR_POINTS.map(() => false)) // each point fires once, never re-arms
  const [showLetterError, setShowLetterError] = useState(false)
  const showLetterErrorRef = useRef(false) // mirrors the state for a synchronous read inside the gesture handlers below
  const [errorMessage, setErrorMessage] = useState('')
  const [letterFullyRevealed, setLetterFullyRevealed] = useState(false)
  const finalGlitchTimerRef = useRef(null) // see applyLetterDelta — delays the final takeover so she can finish the last line

  // part 2 — the finale + the elusive no
  const arenaRef = useRef(null)
  const noBtnRef = useRef(null)
  const [noPos, setNoPos] = useState(null)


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

  useEffect(() => {
    showLetterErrorRef.current = showLetterError
  }, [showLetterError])

  useEffect(() => {
    return () => {
      if (finalGlitchTimerRef.current) clearTimeout(finalGlitchTimerRef.current)
    }
  }, [])

  // component-scoped (not just inside the effect below) so the
  // explicit "back a bit" button can reuse the exact same reveal math
  // as the wheel/touch gestures, instead of a second copy of it.
  function applyLetterDelta(delta) {
    if (showLetterErrorRef.current) return // paused while she's got a popup to dismiss

    const next = Math.min(1, Math.max(0, letterProgressRef.current + delta / LETTER_REVEAL_DISTANCE))
    letterProgressRef.current = next
    letterInkRef.current?.style.setProperty('--reveal', `${(next * 100).toFixed(2)}%`)

    // the mask only hides pixels — the full (now 19-paragraph) text
    // block is present at its full height from the very start, so
    // once it's taller than the card, the bottom of it sits below the
    // card's own max-height:90vh, clipped. The card's overflow-y:auto
    // would normally let you scroll to it, but every wheel/touch here
    // is captured to drive the reveal instead and never reaches the
    // card as a real scroll — so without this, revealed text past the
    // card's own visible height was genuinely stuck there, unreachable.
    // This scrolls the card to keep pace with how far into the text
    // block the reveal has gone.
    const sheet = letterInkRef.current?.closest('.letter-sheet')
    if (sheet) {
      const maxScroll = Math.max(0, letterInkRef.current.scrollHeight - sheet.clientHeight)
      sheet.scrollTop = maxScroll * next
    }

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
    if (next >= 1) {
      // without a pause here, the full-screen takeover slams down the
      // INSTANT the last word fades in — mid-gesture, before there's
      // been any real time to read that last line at all. This gives
      // her a moment to actually finish it first.
      if (!finalGlitchTimerRef.current) {
        finalGlitchTimerRef.current = setTimeout(() => setLetterFullyRevealed(true), 1800)
      }
    } else if (finalGlitchTimerRef.current) {
      // scrolled back before it fired — don't let it pop up later
      // while she's now reading something earlier in the letter
      clearTimeout(finalGlitchTimerRef.current)
      finalGlitchTimerRef.current = null
    }
  }

  // a fixed nudge backward — scrolling/swiping the "wrong" way already
  // un-reveals the letter (delta just goes negative through the same
  // math above), but nothing on screen ever suggested that was
  // possible, so this gives her an explicit, visible way back to
  // reread something instead of only a gesture she'd have to guess at.
  function handleLetterBack() {
    applyLetterDelta(-LETTER_REVEAL_DISTANCE * 0.18)
  }

  // the letter card itself never scrolls — wheel/touch gestures are
  // captured and converted into "reveal progress" instead, same
  // scrub-not-scroll idea as Letter.jsx's own GSAP-driven ink reveal,
  // just driven locally rather than by the outer page's scroll-track.
  useEffect(() => {
    if (!isActive || stage !== 'letter') return

    function onWheel(e) {
      e.preventDefault()
      applyLetterDelta(e.deltaY)
    }
    let touchY = null
    function onTouchStart(e) {
      touchY = e.touches[0].clientY
    }
    function onTouchMove(e) {
      e.preventDefault()
      if (touchY == null) return
      const y = e.touches[0].clientY
      applyLetterDelta(touchY - y)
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
        <div className="proposal-letter-controls">
          <p className="proposal-scroll-hint">scroll to keep reading</p>
          <button type="button" className="proposal-back-btn" onClick={handleLetterBack}>
            ← back a bit
          </button>
        </div>
        <div className="ink ink--vertical proposal-letter-ink" ref={letterInkRef}>
          {LETTER_PARAGRAPHS.map((p, i) => (
            <p key={i} className="proposal-letter-text">
              {p}
            </p>
          ))}
        </div>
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
                <p className="proposal-error-title">SYSTEM ERROR</p>
                <p className="proposal-error-message">{errorMessage}</p>
                <p className="proposal-error-hint">tap anywhere to continue</p>
              </div>
            </div>,
            document.body
          )}
        {/* the third, climactic glitch — takes over the moment the whole
            letter's revealed, and leads straight into the real question
            instead of dismissing back to the letter. Unlike the two
            above, this one has no backdrop-click escape — the two
            buttons (both really the same "yes") are the only way past
            it, which is the joke: there's nowhere else to go. */}
        {letterFullyRevealed &&
          createPortal(
            <div className="proposal-error-scrim" role="dialog" aria-modal="true">
              <div className="proposal-error-box">
                <svg className="proposal-error-icon" viewBox="0 0 100 90" aria-hidden="true">
                  <path d="M50 8 L94 82 H6 Z" fill="none" stroke="#ff3b3b" strokeWidth="6" strokeLinejoin="round" />
                  <rect x="45" y="32" width="10" height="28" rx="5" fill="#ff3b3b" />
                  <circle cx="50" cy="70" r="6" fill="#ff3b3b" />
                </svg>
                <p className="proposal-error-title">{FINAL_GLITCH_TITLE}</p>
                <p className="proposal-error-message">{FINAL_GLITCH_MESSAGE}</p>
                <div className="proposal-error-actions">
                  {FINAL_GLITCH_BUTTONS.map((label, i) => (
                    <button
                      type="button"
                      key={i}
                      className="proposal-yes-btn proposal-yes-btn--small"
                      onClick={() => setStage('finale')}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            </div>,
            document.body
          )}
      </div>
    )
  }

  // ---- 2. the grand finale + the no trap ----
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

  // ---- 3. celebration ----
  return (
    <div className="quiz-face proposal-sequence proposal-celebration">
      <p className="quiz-eyebrow">level three · our personal story</p>
      <h2 className="quiz-heading">{data.said}</h2>
      <CelebrationSongs identity={identity} />
    </div>
  )
}
