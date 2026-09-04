import { useEffect, useMemo, useRef, useState } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import Gate from './Gate.jsx'
import Quiz from './Quiz.jsx'
import Proposal from './Proposal.jsx'
import Welcome from './Welcome.jsx'
import MemoryTimeline from './MemoryTimeline.jsx'
import QuickNav from './QuickNav.jsx'
import TimelineFeedback from './TimelineFeedback.jsx'
import { INTRO, COUPLE_TITLE, FINALE_LINE, START_DATE } from '../data/letter.js'
import { MEMORIES } from '../data/timeline.js'
import { effectiveUnlockInfo, fmtDate } from '../utils/dates.js'
import { isAdmin, skipsDateGate } from '../lib/identity.js'
import { subscribeUnlockStatus } from '../lib/firebase.js'

gsap.registerPlugin(ScrollTrigger)

const VH_INTRO = 170 // more scroll distance for the longer opening paragraph
const VH_TITLE = 90
const VH_BUFFER = 45 // quiet pause after the title before day 1's timeline begins
const VH_TIMELINE = MEMORIES.length * 90 // scroll distance to scrub all the way through the filmstrip
const VH_FEEDBACK = 90 // day 1's wrap-up cut-in — comments/replies, not scroll-scrubbed either
const VH_QUIZ = 70 // day 2's cut-in — the quiz itself isn't scroll-scrubbed
const VH_PROPOSAL = 90 // day 3's cut-in — also not scroll-scrubbed
// The bottom .letter-stage (100vh) sits ahead of feedback/quiz/
// proposal's spacers in that scroll-stage-block's normal flow, so
// once scrolled position passes (sum of whichever of those spacers
// currently exist) vh from the block's start, the stage starts
// UNSTICKING (sliding away). Which entry ends up LAST varies by
// viewer — Gloria might only have feedback+quiz until day 3 unlocks
// for her, while Muyera (bypassing the date gate) already has all
// three — so whichever entry is currently last needs its own safety
// margin, not just proposal specifically (that was the "why is day
// three up there" bug, and it turned out to just as easily be quiz:
// "continue to day two" landing in what was, for Gloria specifically,
// already the unstick zone). This buffer gets added to whichever
// entry is rendered last below, so there's always a safe landing
// spot right after any of them, regardless of what's unlocked yet.
const VH_TAIL_BUFFER = 200

function vhFor(entry) {
  if (entry.type === 'intro') return VH_INTRO
  if (entry.type === 'title') return VH_TITLE
  if (entry.type === 'buffer') return VH_BUFFER
  if (entry.type === 'timeline') return VH_TIMELINE
  if (entry.type === 'feedback') return VH_FEEDBACK
  if (entry.type === 'quiz') return VH_QUIZ
  return VH_PROPOSAL // finale
}

// the scroll-lock keydown guards below intercept ' '/arrow/Home/End
// to stop keyboard scrolling — but the same keys are needed to type
// (a space, moving the cursor) inside the quiz's text answers and the
// wrap-up's comment/reply boxes, which live inside the very cards
// those guards are protecting. Without this check, every space bar
// press while typing was silently swallowed instead of typing a space.
function isTypingTarget(el) {
  const tag = el?.tagName
  return tag === 'INPUT' || tag === 'TEXTAREA' || !!el?.isContentEditable
}

// which "Level N" (as shown to the couple) an entry belongs to — used
// by QuickNav to jump straight to a level instead of scrolling through
// whatever's already unlocked before it. Distinct from cardFor: level
// 1 covers both the timeline and its feedback wrap-up.
function levelFor(entry) {
  if (entry.type === 'timeline' || entry.type === 'feedback') return 1
  if (entry.type === 'quiz') return 2
  if (entry.type === 'finale') return 3
  return null
}

function lineClassFor(entry) {
  if (entry.type === 'intro') return 'letter-line intro-line'
  if (entry.type === 'title') return 'letter-line title-line'
  return 'letter-line'
}

// which sticky stage an entry belongs to — 'intro' (top stage),
// 'timeline' (day 1's filmstrip, its own stage), or
// 'feedback'/'quiz'/'proposal' (bottom stage).
function cardFor(entry) {
  if (entry.type === 'timeline') return 'timeline'
  if (entry.type === 'feedback') return 'feedback'
  if (entry.type === 'quiz') return 'quiz'
  if (entry.type === 'finale') return 'proposal'
  return 'intro' // intro, title, buffer
}

export default function Letter({ identity, onIdentified }) {
  // three sticky "cameras" now, not one — day 1's filmstrip needs its
  // own scrub behavior (horizontal motion, not an ink reveal) and
  // can't share a stage with intro/quiz/proposal's card-switching.
  // Top covers intro/title/buffer, timeline is day 1's filmstrip,
  // bottom covers quiz/proposal.
  const topStageRef = useRef(null)
  const timelineApiRef = useRef(null) // imperative handle exposed by MemoryTimeline — setProgress(p)
  const bottomStageRef = useRef(null)
  const introHintRef = useRef(null)
  const inkRefs = useRef([])
  const triggerRefs = useRef([])
  const activeCardRef = useRef('intro')
  const [unsealed, setUnsealed] = useState({})
  const [gateOpen, setGateOpen] = useState(false)
  const [tick, setTick] = useState(0)
  const [activeCard, setActiveCard] = useState('intro')
  // Muyera's private look-ahead — see Gate.jsx's "check the next days"
  // button. Lets him keep scrolling past a sealed day without actually
  // unsealing it for Gloria; never written to Firestore, resets on
  // reload.
  const [peekMode, setPeekMode] = useState(false)

  useEffect(() => {
    const id = setInterval(() => setTick((t) => t + 1), 60_000)
    return () => clearInterval(id)
  }, [])

  // the daily gate wall's seal state — day1/day2 stay sealed for
  // everyone but the admin until Muyera opens them, even past their date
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

  const admin = isAdmin(identity)
  const dateBypass = skipsDateGate(identity)

  const { entries, nextUnlockDate, awaitingUnsealKey, allUnlocked } = useMemo(() => {
    const list = [
      { type: 'intro', key: 'intro', text: INTRO },
      { type: 'title', key: 'title', text: COUPLE_TITLE },
      { type: 'buffer', key: 'buffer' },
    ]
    let firstLockedDate = null
    let sealedKey = null
    let blocked = false

    // day 1 is the memory timeline (scrubbed like everything else,
    // just horizontally instead of an ink reveal — see cardFor/
    // vhFor), day 2 is the compatibility quiz, and day 3 (below, as
    // FINALE_LINE) is the proposal — the end. Each day needs its date
    // reached AND Muyera's manual unseal (admin bypasses both
    // entirely; Muyera himself skips just the date, so he can still
    // open each day's seal for real whenever he wants, and still
    // takes the actual quiz).
    for (let n = 1; n <= 2 && !blocked; n++) {
      const dayKey = `day${n}`
      // only day 2 (and the finale, below) support Muyera's date
      // override — see MuyeraSettings.jsx — day 1 stays on the fixed
      // schedule since there's no same-day-proposal reason to move it
      const override = n === 2 ? unsealed.day2_unlockAt : null
      const { date: unlockDate, unlocked: dateUnlocked } = effectiveUnlockInfo(n, START_DATE, override)
      const dateOk = dateBypass || dateUnlocked
      const sealOk = admin || !!unsealed[dayKey] || (peekMode && identity === 'muyera')

      if (n === 1) {
        if (dateOk && sealOk) {
          list.push({ type: 'timeline', key: 'day1-timeline', n })
          // the wrap-up (Gloria's comments + Muyera's replies) rides
          // along on day 1's own unlock — it's a continuation of the
          // same day, not a separately-scheduled one
          list.push({ type: 'feedback', key: 'day1-feedback', n })
          continue
        }
        blocked = true
        if (!dateOk) firstLockedDate = unlockDate
        else sealedKey = dayKey
        continue
      }

      // n === 2
      if (dateOk && sealOk) {
        list.push({ type: 'quiz', key: 'day2-quiz', n })
        continue
      }
      blocked = true
      if (!dateOk) firstLockedDate = unlockDate
      else sealedKey = dayKey
    }

    if (!blocked) {
      const { date: finaleUnlockDate, unlocked: finaleUnlocked } = effectiveUnlockInfo(
        FINALE_LINE.n,
        START_DATE,
        unsealed.day3_unlockAt
      )
      if (dateBypass || finaleUnlocked) {
        list.push({ type: 'finale', key: 'finale', n: FINALE_LINE.n, text: FINALE_LINE.text })
      } else {
        firstLockedDate = finaleUnlockDate
      }
    }

    return {
      entries: list,
      nextUnlockDate: firstLockedDate,
      awaitingUnsealKey: sealedKey,
      allUnlocked: !firstLockedDate && !sealedKey,
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tick, unsealed, admin, dateBypass, identity, peekMode])

  inkRefs.current = []
  triggerRefs.current = []

  // ---- each line is "written" as its own scroll segment passes, and
  // every entry (lines or not) can cut the visible card over ----
  useEffect(() => {
    const ctx = gsap.context(() => {
      entries.forEach((entry, i) => {
        const triggerEl = triggerRefs.current[i]
        if (!triggerEl) return
        const ink = inkRefs.current[i] // undefined for buffer/quiz — that's fine

        ScrollTrigger.create({
          trigger: triggerEl,
          start: 'top top',
          end: 'bottom top',
          scrub: 0.5,
          onUpdate: (self) => {
            const p = self.progress
            if (entry.type === 'timeline') {
              timelineApiRef.current?.setProgress(p)
            } else if (ink) {
              ink.style.setProperty('--reveal', `${(p * 100).toFixed(2)}%`)
              ink.parentElement.classList.toggle('active', p > 0 && p < 1)
              ink.parentElement.classList.toggle('done', p >= 1)
            }
            // p===0 means THIS entry hasn't been reached yet — it used
            // to fall back to guessing "must still be on the previous
            // entry" here, but every entry's onUpdate re-fires on
            // every ScrollTrigger.refresh() (entries changes reference
            // every 60s via `tick`, or whenever the unlock-status
            // listener delivers a snapshot), not just the one actually
            // being scrolled through. A LATER not-yet-reached entry
            // refiring after the real one (e.g. the finale, guessing
            // "quiz" as its previous) could stomp the correct value
            // right back to something stale — even though the DOM
            // card was already showing the right thing, since only the
            // genuinely-active entry (p>0) ever touches it directly.
            // That silently desynced React's activeCard state from
            // what was on screen, which un-mounted this card's own
            // scroll-lock effect — and with it, every button's tap
            // handling — while a reader was still sitting right on it.
            // Only an entry that's actually been reached gets to say
            // anything now; nothing else is left to guess.
            if (p > 0) {
              const card = cardFor(entry)
              // 'timeline' has no letter-sheet card to toggle — its own
              // sticky stage's visibility is purely a scroll-stage-block
              // containing-block thing, not a data-active-card thing
              if (card === 'intro') {
                topStageRef.current?.setAttribute('data-active-card', card)
              } else if (card === 'feedback' || card === 'quiz' || card === 'proposal') {
                bottomStageRef.current?.setAttribute('data-active-card', card)
              }
              if (activeCardRef.current !== card) {
                activeCardRef.current = card
                setActiveCard(card)
              }
            }
          },
        })
      })
    }, topStageRef)

    // entries can change size after mount (identity resolving, a day
    // getting unsealed) — re-measure so trigger start/end positions
    // reflect the current document instead of a stale layout.
    ScrollTrigger.refresh()

    return () => ctx.revert()
  }, [entries])

  // ---- fade the "scroll down" hint out fast once scrolling begins ----
  useEffect(() => {
    function onScroll() {
      if (!introHintRef.current) return
      const fade = Math.max(0, 1 - window.scrollY / 300)
      introHintRef.current.style.opacity = String(fade)
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  // ---- remember scroll position between visits ----
  useEffect(() => {
    const saved = Number(sessionStorage.getItem('openSlowly.letterScrollY'))
    if (saved) window.scrollTo(0, saved)

    let ticking = false
    function onScroll() {
      if (ticking) return
      ticking = true
      requestAnimationFrame(() => {
        sessionStorage.setItem('openSlowly.letterScrollY', String(window.scrollY))
        ticking = false
      })
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  // ---- can't scroll past the last unlocked line ----
  useEffect(() => {
    if (allUnlocked) return

    function isAtBottom() {
      return window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 4
    }
    function trigger() {
      if (isAtBottom()) setGateOpen(true)
    }
    function onWheel(e) {
      if (e.deltaY > 0) trigger()
    }
    let touchStartY = null
    function onTouchStart(e) {
      touchStartY = e.touches[0].clientY
    }
    function onTouchMove(e) {
      if (touchStartY != null && touchStartY - e.touches[0].clientY > 24) trigger()
    }
    function onKeyDown(e) {
      if (isTypingTarget(e.target)) return
      if (['ArrowDown', 'PageDown', ' '].includes(e.key)) trigger()
    }

    window.addEventListener('wheel', onWheel, { passive: true })
    window.addEventListener('touchstart', onTouchStart, { passive: true })
    window.addEventListener('touchmove', onTouchMove, { passive: true })
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('wheel', onWheel)
      window.removeEventListener('touchstart', onTouchStart)
      window.removeEventListener('touchmove', onTouchMove)
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [allUnlocked, entries.length])

  // ---- the quiz (and the wrap-up's comment box) are forms, not a
  // scroll-through — lock the page in place while either is the
  // active card, so an accidental swipe/scroll doesn't fight with
  // tapping an option or typing a comment/answer.
  // Blocks the scroll GESTURE itself (wheel/touch/keys) rather than
  // toggling overflow:hidden on html/body — that seemed simpler, but
  // it strips .letter-stage of its scrolling ancestor and breaks
  // position:sticky, which snaps the whole stage to its unstuck
  // static position (scrolled far off-screen). preventDefault on the
  // input events keeps the page's real scrollability intact. ----
  useEffect(() => {
    if (activeCard !== 'quiz' && activeCard !== 'feedback') return

    // the card itself (.letter-sheet) can scroll internally — it's
    // capped at max-height:90vh with its own overflow-y:auto, and the
    // feedback card in particular grows with every comment Gloria
    // posts. Blocking wheel/touch unconditionally, like this used to,
    // also blocked scrolling THAT, which could scroll its own
    // "continue" button permanently out of reach with no way back —
    // exactly what the quiz-lock was never meant to do. This only
    // blocks the gesture once the card has no more room to move in
    // that direction, so it can't chain into unsticking the page.
    function cardScrollRoom(target, deltaY) {
      const sheet = target.closest?.('.letter-sheet')
      if (!sheet) return false
      const atTop = sheet.scrollTop <= 0
      const atBottom = sheet.scrollTop + sheet.clientHeight >= sheet.scrollHeight - 1
      return (deltaY > 0 && !atBottom) || (deltaY < 0 && !atTop)
    }

    function preventScroll(e) {
      if (cardScrollRoom(e.target, e.deltaY)) return
      e.preventDefault()
    }

    let touchStartY = null
    let touchStartTarget = null
    let gestureStartY = null // fixed for the whole gesture — see onTouchEnd
    function onTouchStart(e) {
      touchStartY = e.touches[0].clientY
      touchStartTarget = e.target
      gestureStartY = touchStartY
    }

    // Chromium (and mobile Safari) can flat-out swallow a tap that
    // lands shortly after a scroll gesture ends, on roughly the same
    // spot — a "was this really a tap, or the tail end of that fling"
    // suppression baked into the browser's own gesture recognizer, not
    // something this app's preventDefault calls control. touchstart
    // and touchend still fire reliably even when that happens; only
    // the synthesized click gets dropped. Every path off this card is
    // exactly that shape — scroll up to a button, then tap it — so
    // this fires the click ourselves off a genuine tap (minimal
    // movement, same target) and preventDefault()s the touchend to
    // stop the browser's own (possibly-suppressed, possibly-not)
    // click from ALSO firing and double-activating the button.
    function onTouchEnd(e) {
      const startTarget = touchStartTarget
      const startY = gestureStartY
      touchStartTarget = null
      gestureStartY = null
      if (!startTarget || e.target !== startTarget) return
      const endY = e.changedTouches[0]?.clientY
      // compared against gestureStartY (fixed at touchstart), NOT
      // touchStartY (which preventTouchScroll keeps sliding forward to
      // the latest position as a scroll progresses) — comparing against
      // that instead would make the RELEASE of any long scroll look
      // like a zero-movement tap too, since it's only ever a few px
      // from wherever the finger happens to be at that instant.
      if (endY == null || startY == null || Math.abs(endY - startY) >= 5) return
      const clickable = startTarget.closest?.('button, a')
      if (!clickable) return
      e.preventDefault()
      clickable.click()
    }

    function preventTouchScroll(e) {
      if (touchStartY == null) {
        e.preventDefault()
        return
      }
      const currentY = e.touches[0].clientY
      const deltaY = touchStartY - currentY // positive = finger moving up = scrolling down
      // a real tap still fires a touchmove or two with a few px of
      // jitter, not zero movement — and cardScrollRoom(target, 0) is
      // false in BOTH directions at once (neither > 0 nor < 0), which
      // made this preventDefault() on what was actually a stationary
      // tap. preventDefault on touchmove is exactly what suppresses
      // the browser's touch-to-click synthesis afterward, so this was
      // silently swallowing taps on every button in this card — the
      // continue button, quiz options, post/reply — at random,
      // whenever a tap's jitter happened to land near zero. Below this
      // threshold it's not a scroll attempt at all, so let it through.
      if (Math.abs(deltaY) < 5) {
        touchStartY = currentY
        return
      }
      if (cardScrollRoom(e.target, deltaY)) {
        touchStartY = currentY
        return
      }
      e.preventDefault()
    }

    function preventScrollKeys(e) {
      if (isTypingTarget(e.target)) return
      if (
        ['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', ' ', 'Home', 'End'].includes(e.key) &&
        !cardScrollRoom(e.target, e.key === 'ArrowUp' || e.key === 'PageUp' || e.key === 'Home' ? -1 : 1)
      ) {
        e.preventDefault()
      }
    }

    window.addEventListener('wheel', preventScroll, { passive: false })
    window.addEventListener('touchstart', onTouchStart, { passive: true })
    window.addEventListener('touchmove', preventTouchScroll, { passive: false })
    window.addEventListener('touchend', onTouchEnd, { passive: false })
    window.addEventListener('keydown', preventScrollKeys)
    return () => {
      window.removeEventListener('wheel', preventScroll)
      window.removeEventListener('touchstart', onTouchStart)
      window.removeEventListener('touchmove', preventTouchScroll)
      window.removeEventListener('touchend', onTouchEnd)
      window.removeEventListener('keydown', preventScrollKeys)
    }
  }, [activeCard])

  // scroll lock means the normal scroll-driven handoff between bottom-
  // stage cards can't happen on its own — this jumps straight into
  // the next entry's trigger range so data-active-card flips to it. A
  // small fixed offset is enough now that whichever entry is
  // currently LAST always carries VH_TAIL_BUFFER after it (see that
  // constant's comment) — every entry has a safe landing spot right
  // past its own start, whether or not it happens to be the last one
  // for this particular viewer.
  function advanceWithinBottomStage(fromType) {
    const fromIndex = entries.findIndex((e) => e.type === fromType)
    const nextTrigger = triggerRefs.current[fromIndex + 1]
    if (!nextTrigger) {
      // the next level isn't unlocked for this viewer yet, so there's
      // nowhere to jump to — show the same "come back later / contact
      // Muyera" explanation the normal end-of-document gate shows.
      // Without this, the button would just silently do nothing: the
      // scroll-lock above means she can never actually scroll all the
      // way to the real end of the document to trigger that gate on
      // her own, so this is the only way she'd ever see it.
      setGateOpen(true)
      return
    }
    const top = nextTrigger.getBoundingClientRect().top + window.scrollY
    window.scrollTo({ top: top + 40, behavior: 'smooth' })
  }

  // the wrap-up's comment box locks scroll too (see the effect
  // above), so this is the only way from it into day two.
  function handleAdvanceToQuiz() {
    advanceWithinBottomStage('feedback')
  }

  function handleAdvanceToProposal() {
    advanceWithinBottomStage('quiz')
  }

  // QuickNav's jump — same trigger-position math as
  // advanceWithinBottomStage, but to any already-unlocked level from
  // anywhere in the document, not just the next one in sequence.
  function jumpToLevel(n) {
    const idx = entries.findIndex((e) => levelFor(e) === n)
    const trigger = triggerRefs.current[idx]
    if (idx === -1 || !trigger) return
    const top = trigger.getBoundingClientRect().top + window.scrollY
    window.scrollTo({ top: top + 40, behavior: 'smooth' })
  }

  function handleRevisit() {
    setGateOpen(false)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
  function handleWait() {
    setGateOpen(false)
  }
  // Muyera-only: look ahead at what's next without unsealing it for
  // real — see the peekMode state declaration above.
  function handlePeek() {
    setPeekMode(true)
    setGateOpen(false)
  }

  if (!identity) {
    return <Welcome onIdentified={onIdentified} />
  }

  // each later stage only belongs in the document once something's
  // actually unlocked for it — otherwise it'd be a real, reachable
  // 100vh sticky element sitting there with no triggers gating it,
  // exposing content before its day is really unlocked (day 1
  // unlocked but day 2 not yet is a real, valid state, and so on).
  const hasTimelineStage = entries.some((entry) => cardFor(entry) === 'timeline')
  const hasBottomStage = entries.some(
    (entry) => cardFor(entry) === 'feedback' || cardFor(entry) === 'quiz' || cardFor(entry) === 'proposal'
  )
  const unlockedLevels = [1, 2, 3].filter((n) => entries.some((entry) => levelFor(entry) === n))
  const activeLevel =
    activeCard === 'timeline' || activeCard === 'feedback' ? 1 : activeCard === 'quiz' ? 2 : activeCard === 'proposal' ? 3 : null

  return (
    <div className="scroll-track">
      <p className="intro-hint" ref={introHintRef}>
        scroll to begin reading
      </p>
      <QuickNav levels={unlockedLevels} activeLevel={activeLevel} onJump={jumpToLevel} />
      {peekMode && identity === 'muyera' && (
        <div className="peek-banner">
          <span>previewing... Gloria still sees it sealed</span>
          <button type="button" onClick={() => setPeekMode(false)}>
            exit preview
          </button>
        </div>
      )}
      <div className="scroll-stage-block">
        <div className="letter-stage" ref={topStageRef} data-active-card="intro">
          <div className="letter-sheet letter-sheet--intro">
            {entries
              .map((entry, i) => ({ entry, i }))
              .filter(({ entry }) => entry.type === 'intro' || entry.type === 'title')
              .map(({ entry, i }) => (
                <p key={entry.key} className={lineClassFor(entry)}>
                  <span
                    className={entry.type === 'intro' ? 'ink ink--vertical' : 'ink'}
                    ref={(el) => (inkRefs.current[i] = el)}
                  >
                    {entry.text}
                  </span>
                </p>
              ))}
          </div>
        </div>
        {entries
          .map((entry, i) => ({ entry, i }))
          .filter(({ entry }) => cardFor(entry) === 'intro')
          .map(({ entry, i }) => (
            <div
              className="scroll-trigger"
              key={`trigger-${entry.key}`}
              style={{ height: `${vhFor(entry)}vh` }}
              ref={(el) => (triggerRefs.current[i] = el)}
            />
          ))}
      </div>

      {hasTimelineStage && (
        <div className="scroll-stage-block">
          <MemoryTimeline ref={timelineApiRef} />
          {entries
            .map((entry, i) => ({ entry, i }))
            .filter(({ entry }) => cardFor(entry) === 'timeline')
            .map(({ entry, i }) => (
              <div
                className="scroll-trigger"
                key={`trigger-${entry.key}`}
                style={{ height: `${vhFor(entry)}vh` }}
                ref={(el) => (triggerRefs.current[i] = el)}
              />
            ))}
        </div>
      )}

      {hasBottomStage && (
        <div className="scroll-stage-block">
          <div className="letter-stage" ref={bottomStageRef} data-active-card="feedback">
            <div className="letter-sheet letter-sheet--feedback">
              <TimelineFeedback identity={identity} onNext={handleAdvanceToQuiz} />
            </div>
            <div className="letter-sheet letter-sheet--quiz">
              <Quiz onNext={handleAdvanceToProposal} />
            </div>
            <div className="letter-sheet letter-sheet--proposal">
              <Proposal
                data={FINALE_LINE}
                isActive={activeCard === 'proposal'}
                peek={peekMode && identity === 'muyera'}
              />
            </div>
          </div>
          {(() => {
            const bottomEntries = entries
              .map((entry, i) => ({ entry, i }))
              .filter(({ entry }) => cardFor(entry) === 'feedback' || cardFor(entry) === 'quiz' || cardFor(entry) === 'proposal')
            return bottomEntries.map(({ entry, i }, idx) => (
              <div
                className="scroll-trigger"
                key={`trigger-${entry.key}`}
                style={{
                  // whichever entry is currently LAST for this viewer
                  // gets the tail buffer — see VH_TAIL_BUFFER above
                  height: `${vhFor(entry) + (idx === bottomEntries.length - 1 ? VH_TAIL_BUFFER : 0)}vh`,
                }}
                ref={(el) => (triggerRefs.current[i] = el)}
              />
            ))
          })()}
        </div>
      )}

      <div className="scroll-end-spacer" style={{ height: '100vh' }} />
      {gateOpen && (
        <Gate
          nextDate={nextUnlockDate}
          awaitingUnsealKey={awaitingUnsealKey}
          onRevisit={handleRevisit}
          onWait={handleWait}
          onPeek={handlePeek}
        />
      )}
    </div>
  )
}
