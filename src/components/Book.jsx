import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import Leaf from './Leaf.jsx'
import Page from './Page.jsx'
import Finale from './Finale.jsx'
import Gate from './Gate.jsx'
import { COVER, DAYS, FINALE, START_DATE } from '../data/days.js'
import { unlockDateFor, isUnlocked, fmtDate } from '../utils/dates.js'

gsap.registerPlugin(ScrollTrigger)

const VH_PER_LEAF = 130 // higher = slower, more deliberate turn

const DROP_VH = 160 // scroll distance the fall takes

export default function Book() {
  const stageRef = useRef(null)
  const bookDropRef = useRef(null)
  const bookTiltRef = useRef(null)
  const dropTriggerRef = useRef(null)
  const introHintRef = useRef(null)
  const leafRefs = useRef([])
  const triggerRefs = useRef([])
  const [gateOpen, setGateOpen] = useState(false)
  const [tick, setTick] = useState(0)

  // Re-check unlock state periodically so a page unlocks live if the
  // book is left open across midnight, with no reload needed.
  useEffect(() => {
    const id = setInterval(() => setTick((t) => t + 1), 60_000)
    return () => clearInterval(id)
  }, [])

  const { leaves, nextUnlockDate, allUnlocked } = useMemo(() => {
    const list = [{ type: 'cover', key: 'cover' }]
    let firstLockedDate = null

    DAYS.forEach((day) => {
      const unlockDate = unlockDateFor(day.n, START_DATE)
      if (isUnlocked(day.n, START_DATE)) {
        day.pages.forEach((page, pi) => {
          list.push({
            type: 'page',
            key: `d${day.n}-${pi}`,
            n: day.n,
            pageIndex: pi,
            pageCount: day.pages.length,
            photo: page.photo,
            caption: page.caption,
            unlockDate,
          })
        })
      } else if (!firstLockedDate) {
        firstLockedDate = unlockDate
      }
    })

    const finaleUnlockDate = unlockDateFor(FINALE.n, START_DATE)
    if (isUnlocked(FINALE.n, START_DATE)) {
      list.push({ type: 'finale', key: 'finale', data: FINALE })
    } else if (!firstLockedDate) {
      firstLockedDate = finaleUnlockDate
    }

    return { leaves: list, nextUnlockDate: firstLockedDate, allUnlocked: !firstLockedDate }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tick])

  leafRefs.current = []
  triggerRefs.current = []

  // ---- the book falls onto the rocks before any pages can turn ----
  useLayoutEffect(() => {
    const ctx = gsap.context(() => {
      const drop = bookDropRef.current
      const tilt = bookTiltRef.current
      const dropEl = dropTriggerRef.current
      const stage = stageRef.current
      if (!drop || !tilt || !dropEl) return

      const fallY = gsap.parseEase('power2.in')
      const bounceY = gsap.parseEase('bounce.out')
      const settleRotate = gsap.parseEase('power2.out')

      function apply(p) {
        // the first ~70% is a clean accelerating drop; the tail end is
        // where bounce.out's rebounds live, so blend into it late.
        const fallPortion = Math.min(p / 0.7, 1)
        const eased = p < 0.7 ? fallY(fallPortion) * 0.82 : bounceY(p)
        const y = gsap.utils.interpolate(-230, 0, eased)
        const rx = gsap.utils.interpolate(2, 15, settleRotate(p))
        const ry = gsap.utils.interpolate(4, -11, settleRotate(p))
        // yPercent and rotateX/rotateY compound oddly on the same GSAP
        // target, so the fall (translate) and the tilt (rotate) are
        // split across two nested elements instead.
        gsap.set(drop, { yPercent: y })
        gsap.set(tilt, { rotateX: rx, rotateY: ry })
        if (stage) {
          const grounded = Math.max(0, Math.min(1, eased))
          stage.style.setProperty('--shadow-scale', (0.35 + grounded * 0.65).toFixed(3))
          stage.style.setProperty('--shadow-opacity', (0.1 + grounded * 0.8).toFixed(3))
        }
        if (introHintRef.current) {
          introHintRef.current.style.opacity = String(Math.max(0, 1 - p * 5))
        }
      }

      apply(0)
      ScrollTrigger.create({
        trigger: dropEl,
        start: 'top top',
        end: 'bottom top',
        scrub: 0.4,
        onUpdate: (self) => apply(self.progress),
      })
    }, stageRef)

    return () => ctx.revert()
  }, [])

  // ---- the flip itself: scroll position drives rotation directly ----
  useEffect(() => {
    const ctx = gsap.context(() => {
      for (let i = 0; i < leaves.length - 1; i++) {
        const leafEl = leafRefs.current[i]
        const triggerEl = triggerRefs.current[i]
        if (!leafEl || !triggerEl) continue

        const front = leafEl.querySelector('.face.front')

        ScrollTrigger.create({
          trigger: triggerEl,
          start: 'top top',
          end: 'bottom top',
          scrub: 0.9,
          onUpdate: (self) => {
            const p = self.progress
            const lift = Math.sin(p * Math.PI) // peaks mid-turn
            gsap.set(leafEl, {
              rotateY: -176 * p,
              z: lift * 26,
            })
            if (front) {
              front.style.setProperty('--lift', lift.toFixed(3))
            }
          },
        })
      }
    }, stageRef)

    return () => ctx.revert()
  }, [leaves])

  // ---- remember scroll position between visits ----
  useEffect(() => {
    const saved = Number(sessionStorage.getItem('openSlowly.scrollY'))
    if (saved) window.scrollTo(0, saved)

    let ticking = false
    function onScroll() {
      if (ticking) return
      ticking = true
      requestAnimationFrame(() => {
        sessionStorage.setItem('openSlowly.scrollY', String(window.scrollY))
        ticking = false
      })
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  // ---- can't scroll past the last unlocked page ----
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
  }, [allUnlocked, leaves.length])

  function handleRevisit() {
    setGateOpen(false)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
  function handleWait() {
    setGateOpen(false)
  }

  function nextLeafHasPhoto(i) {
    const nxt = leaves[i + 1]
    return !!nxt && (nxt.type === 'page' || nxt.type === 'finale')
  }

  function renderFace(leaf, i) {
    if (leaf.type === 'cover') {
      return (
        <div className="cover-face">
          <div className="cover-spine" />
          <div className="cover-rivets">
            <span className="rivet" />
            <span className="rivet" />
            <span className="rivet" />
          </div>
          <div className="cover-inner">
            <div className="cover-mark">{COVER.mark}</div>
            <h1 className="cover-title">{COVER.title}</h1>
            <p className="cover-sub">{COVER.subtitle}</p>
          </div>
          <p className="cover-hint">scroll to open</p>
        </div>
      )
    }
    if (leaf.type === 'page') {
      return (
        <Page
          n={leaf.n}
          pageIndex={leaf.pageIndex}
          pageCount={leaf.pageCount}
          photo={leaf.photo}
          caption={leaf.caption}
          unlockDateLabel={fmtDate(leaf.unlockDate)}
        />
      )
    }
    return <Finale data={leaf.data} />
  }

  return (
    <div className="scroll-track">
      <div className="stage-wrap" ref={stageRef}>
        <p className="intro-hint" ref={introHintRef}>
          scroll down
        </p>
        <div className="stage">
          <div className="book-drop" ref={bookDropRef}>
            <div className="book-tilt" ref={bookTiltRef}>
              <div className="book">
                {leaves.map((leaf, i) => (
                  <Leaf
                    key={leaf.key}
                    zIndex={leaves.length - i}
                    vellum={nextLeafHasPhoto(i)}
                    ref={(el) => (leafRefs.current[i] = el)}
                  >
                    {renderFace(leaf, i)}
                  </Leaf>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
      <div className="scroll-trigger" ref={dropTriggerRef} style={{ height: `${DROP_VH}vh` }} />
      {leaves.slice(0, -1).map((leaf) => (
        <div
          className="scroll-trigger"
          key={`trigger-${leaf.key}`}
          style={{ height: `${VH_PER_LEAF}vh` }}
          ref={(el) => triggerRefs.current.push(el)}
        />
      ))}
      {/* The sticky stage still occupies one viewport-height of normal
          flow before the first trigger, so the last trigger's "bottom
          hits top" end point sits one viewport-height past what the
          document can actually scroll to. This spacer closes that gap. */}
      <div className="scroll-end-spacer" style={{ height: '100vh' }} />
      {gateOpen && (
        <Gate nextDate={nextUnlockDate} onRevisit={handleRevisit} onWait={handleWait} unit="page" />
      )}
    </div>
  )
}
