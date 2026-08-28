import { useEffect, useMemo, useRef, useState } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import Gate from './Gate.jsx'
import Quiz from './Quiz.jsx'
import Proposal from './Proposal.jsx'
import Welcome from './Welcome.jsx'
import { INTRO, COUPLE_TITLE, LINES, FINALE_LINE, START_DATE } from '../data/letter.js'
import { unlockDateFor, isUnlocked, fmtDate } from '../utils/dates.js'
import { isAdmin } from '../lib/identity.js'
import { subscribeUnlockStatus } from '../lib/firebase.js'

gsap.registerPlugin(ScrollTrigger)

const VH_PER_LINE = 100
const VH_INTRO = 170 // more scroll distance for the longer opening paragraph
const VH_TITLE = 90
const VH_BUFFER = 45 // quiet pause after the title before the daily card cuts in
const VH_QUIZ = 70 // day 2's cut-in — the quiz itself isn't scroll-scrubbed
const VH_PROPOSAL = 70 // day 3's cut-in — also not scroll-scrubbed

function vhFor(entry) {
  if (entry.type === 'intro') return VH_INTRO
  if (entry.type === 'title') return VH_TITLE
  if (entry.type === 'buffer') return VH_BUFFER
  if (entry.type === 'quiz') return VH_QUIZ
  if (entry.type === 'finale') return VH_PROPOSAL
  return VH_PER_LINE
}

function lineClassFor(entry) {
  if (entry.type === 'intro') return 'letter-line intro-line'
  if (entry.type === 'title') return 'letter-line title-line'
  return 'letter-line'
}

// which card (intro / daily / quiz / proposal) an entry belongs to
function cardFor(entry) {
  if (entry.type === 'quiz') return 'quiz'
  if (entry.type === 'finale') return 'proposal'
  if (entry.type === 'line') return 'daily'
  return 'intro' // intro, title, buffer
}

export default function Letter({ identity, onIdentified }) {
  const stageRef = useRef(null)
  const introHintRef = useRef(null)
  const inkRefs = useRef([])
  const triggerRefs = useRef([])
  const [unsealed, setUnsealed] = useState({})
  const [gateOpen, setGateOpen] = useState(false)
  const [tick, setTick] = useState(0)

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

  const { entries, nextUnlockDate, awaitingUnsealKey, allUnlocked } = useMemo(() => {
    const list = [
      { type: 'intro', key: 'intro', text: INTRO },
      { type: 'title', key: 'title', text: COUPLE_TITLE },
      { type: 'buffer', key: 'buffer' },
    ]
    let firstLockedDate = null
    let sealedKey = null
    let blocked = false

    // day 1 is a written line, day 2 is the compatibility quiz, and
    // day 3 (below, as FINALE_LINE) is the proposal — the end. Each
    // day needs its date reached AND Muyera's manual unseal (admin
    // bypasses both entirely).
    for (let n = 1; n <= 2 && !blocked; n++) {
      const dayKey = `day${n}`
      const unlockDate = unlockDateFor(n, START_DATE)
      const dateOk = admin || isUnlocked(n, START_DATE)
      const sealOk = admin || !!unsealed[dayKey]

      if (n === 2) {
        if (dateOk && sealOk) {
          list.push({ type: 'quiz', key: 'day2-quiz', n })
          continue
        }
        blocked = true
        if (!dateOk) firstLockedDate = unlockDate
        else sealedKey = dayKey
        continue
      }

      const line = LINES.find((l) => l.n === n)
      if (!line) continue
      if (dateOk && sealOk) {
        list.push({ type: 'line', key: `l${n}`, n, text: line.text })
        continue
      }
      blocked = true
      if (!dateOk) firstLockedDate = unlockDate
      else sealedKey = dayKey
    }

    if (!blocked) {
      const finaleUnlockDate = unlockDateFor(FINALE_LINE.n, START_DATE)
      if (admin || isUnlocked(FINALE_LINE.n, START_DATE)) {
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
  }, [tick, unsealed, admin])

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
            if (ink) {
              ink.style.setProperty('--reveal', `${(p * 100).toFixed(2)}%`)
              ink.parentElement.classList.toggle('active', p > 0 && p < 1)
              ink.parentElement.classList.toggle('done', p >= 1)
            }
            const card = p > 0 ? cardFor(entry) : cardFor(entries[i - 1] ?? entry)
            stageRef.current?.setAttribute('data-active-card', card)
          },
        })
      })
    }, stageRef)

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

  function handleRevisit() {
    setGateOpen(false)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
  function handleWait() {
    setGateOpen(false)
  }

  if (!identity) {
    return <Welcome onIdentified={onIdentified} />
  }

  return (
    <div className="scroll-track">
      <p className="intro-hint" ref={introHintRef}>
        scroll to begin reading
      </p>
      <div className="letter-stage" ref={stageRef} data-active-card="intro">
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
        <div className="letter-sheet letter-sheet--daily">
          {entries
            .map((entry, i) => ({ entry, i }))
            .filter(({ entry }) => entry.type === 'line')
            .map(({ entry, i }) => (
              <p key={entry.key} className={lineClassFor(entry)}>
                <span className="ink" ref={(el) => (inkRefs.current[i] = el)}>
                  {entry.text}
                </span>
              </p>
            ))}
        </div>
        <div className="letter-sheet letter-sheet--quiz">
          <Quiz />
        </div>
        <div className="letter-sheet letter-sheet--proposal">
          <Proposal data={FINALE_LINE} />
        </div>
      </div>
      {entries.map((entry) => (
        <div
          className="scroll-trigger"
          key={`trigger-${entry.key}`}
          style={{ height: `${vhFor(entry)}vh` }}
          ref={(el) => triggerRefs.current.push(el)}
        />
      ))}
      <div className="scroll-end-spacer" style={{ height: '100vh' }} />
      {gateOpen && (
        <Gate
          nextDate={nextUnlockDate}
          awaitingUnsealKey={awaitingUnsealKey}
          onRevisit={handleRevisit}
          onWait={handleWait}
        />
      )}
    </div>
  )
}
