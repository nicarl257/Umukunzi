import { useEffect, useMemo, useRef, useState } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import Gate from './Gate.jsx'
import Quiz from './Quiz.jsx'
import Proposal from './Proposal.jsx'
import Welcome from './Welcome.jsx'
import MemoryTimeline from './MemoryTimeline.jsx'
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
const VH_QUIZ = 70 // day 2's cut-in — the quiz itself isn't scroll-scrubbed
// day 3's cut-in isn't scroll-scrubbed either, but it still needs to
// be tall enough that a "safe" landing spot exists inside it — see
// handleAdvanceToProposal. The bottom .letter-stage (100vh) sits
// ahead of both entries' spacers in that scroll-stage-block's normal
// flow, so once scrolled position passes (VH_QUIZ + VH_PROPOSAL) vh
// from the block's start, the stage starts UNSTICKING (sliding away
// for the next stage/end-of-page). Since day 3 is the very last
// entry, its whole spacer only avoids that zone once VH_PROPOSAL is
// bigger than the stage's own 100vh — otherwise the "next: day
// three" button jumps straight into a spot that's already sliding
// off-screen, which is exactly the "why is day three up there" bug.
const BOTTOM_STAGE_VH = 100
const VH_PROPOSAL = 260

function vhFor(entry) {
  if (entry.type === 'intro') return VH_INTRO
  if (entry.type === 'title') return VH_TITLE
  if (entry.type === 'buffer') return VH_BUFFER
  if (entry.type === 'timeline') return VH_TIMELINE
  if (entry.type === 'quiz') return VH_QUIZ
  return VH_PROPOSAL // finale
}

function lineClassFor(entry) {
  if (entry.type === 'intro') return 'letter-line intro-line'
  if (entry.type === 'title') return 'letter-line title-line'
  return 'letter-line'
}

// which sticky stage an entry belongs to — 'intro' (top stage),
// 'timeline' (day 1's filmstrip, its own stage), or 'quiz'/'proposal'
// (bottom stage).
function cardFor(entry) {
  if (entry.type === 'timeline') return 'timeline'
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
            const card = p > 0 ? cardFor(entry) : cardFor(entries[i - 1] ?? entry)
            // 'timeline' has no letter-sheet card to toggle — its own
            // sticky stage's visibility is purely a scroll-stage-block
            // containing-block thing, not a data-active-card thing
            if (card === 'intro') {
              topStageRef.current?.setAttribute('data-active-card', card)
            } else if (card === 'quiz' || card === 'proposal') {
              bottomStageRef.current?.setAttribute('data-active-card', card)
            }
            if (activeCardRef.current !== card) {
              activeCardRef.current = card
              setActiveCard(card)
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

  // ---- the quiz is a form, not a scroll-through — lock the page in
  // place while it's the active card, so an accidental swipe/scroll
  // doesn't fight with tapping an option or typing an answer.
  // Blocks the scroll GESTURE itself (wheel/touch/keys) rather than
  // toggling overflow:hidden on html/body — that seemed simpler, but
  // it strips .letter-stage of its scrolling ancestor and breaks
  // position:sticky, which snaps the whole stage to its unstuck
  // static position (scrolled far off-screen). preventDefault on the
  // input events keeps the page's real scrollability intact. ----
  useEffect(() => {
    if (activeCard !== 'quiz') return

    function preventScroll(e) {
      e.preventDefault()
    }
    function preventScrollKeys(e) {
      if (['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', ' ', 'Home', 'End'].includes(e.key)) {
        e.preventDefault()
      }
    }

    window.addEventListener('wheel', preventScroll, { passive: false })
    window.addEventListener('touchmove', preventScroll, { passive: false })
    window.addEventListener('keydown', preventScrollKeys)
    return () => {
      window.removeEventListener('wheel', preventScroll)
      window.removeEventListener('touchmove', preventScroll)
      window.removeEventListener('keydown', preventScrollKeys)
    }
  }, [activeCard])

  // scroll lock means the normal scroll-driven handoff to day 3 can't
  // happen on its own while on the quiz — this jumps straight into
  // the finale's trigger range so data-active-card flips to it. Landing
  // just barely inside that range (rather than partway through it)
  // used to put the stage smack in its own unstick zone — see
  // VH_PROPOSAL's comment — so this aims for the middle of the safe
  // window instead, comfortably before the stage starts sliding away.
  function handleAdvanceToProposal() {
    const quizIndex = entries.findIndex((e) => e.type === 'quiz')
    const nextTrigger = triggerRefs.current[quizIndex + 1]
    if (!nextTrigger) return
    const top = nextTrigger.getBoundingClientRect().top + window.scrollY
    const safeRoomVh = Math.max(0, VH_PROPOSAL - BOTTOM_STAGE_VH)
    const landingOffsetPx = (safeRoomVh * 0.4 * window.innerHeight) / 100
    window.scrollTo({ top: top + Math.max(20, landingOffsetPx), behavior: 'smooth' })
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
  const hasBottomStage = entries.some((entry) => cardFor(entry) === 'quiz' || cardFor(entry) === 'proposal')

  return (
    <div className="scroll-track">
      <p className="intro-hint" ref={introHintRef}>
        scroll to begin reading
      </p>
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
          <div className="letter-stage" ref={bottomStageRef} data-active-card="quiz">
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
          {entries
            .map((entry, i) => ({ entry, i }))
            .filter(({ entry }) => cardFor(entry) === 'quiz' || cardFor(entry) === 'proposal')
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
