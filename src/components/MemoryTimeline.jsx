import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react'
import { MEMORIES } from '../data/timeline.js'

// a tiny seeded PRNG — deterministic so the "random" wobble is stable
// across re-renders and resizes (a fresh Math.random() layout on every
// resize would make the curve visibly jump/reshuffle, not just rescale)
function makeRng(seed) {
  let value = seed
  return () => {
    value = (value * 9301 + 49297) % 233280
    return value / 233280
  }
}

// builds a winding S-curve through N alternating high/low waypoints,
// spread across a row WIDER than the visible track — the row itself
// then translates horizontally as she scrolls (see setProgress
// below), so at any moment only 1-2 items are ever in view together,
// which is what actually gives the amplitude room to be irregular
// without crowding (the earlier "too close" version tried to fit all
// N items inside one screen-width at once). Cubic bezier segments
// with control points held at each endpoint's own y (horizontally
// midway between the two x's) is the standard technique for a
// flowing curve through a series of irregular points.
function buildWavyPath(rowWidth, trackHeight, count) {
  const rng = makeRng(17)
  const marginX = rowWidth * 0.06
  const usableWidth = Math.max(0, rowWidth - marginX * 2)
  const segment = count > 1 ? usableWidth / (count - 1) : 0
  const minGapX = segment * 0.62

  const highRange = [trackHeight * 0.06, trackHeight * 0.25]
  const lowRange = [trackHeight * 0.75, trackHeight * 0.94]

  const points = []
  for (let i = 0; i < count; i++) {
    const evenX = count > 1 ? marginX + segment * i : rowWidth / 2
    const jitter = i === 0 || i === count - 1 ? 0 : (rng() - 0.5) * segment * 0.7
    let x = evenX + jitter
    if (i > 0) x = Math.max(x, points[i - 1].x + minGapX)
    x = Math.min(x, rowWidth - marginX)

    const [lo, hi] = i % 2 === 0 ? highRange : lowRange
    const y = lo + rng() * (hi - lo)

    points.push({ x, y })
  }

  let d = points.length ? `M ${points[0].x} ${points[0].y}` : ''
  for (let i = 1; i < points.length; i++) {
    const prev = points[i - 1]
    const curr = points[i]
    const midX = (prev.x + curr.x) / 2
    d += ` C ${midX} ${prev.y}, ${midX} ${curr.y}, ${curr.x} ${curr.y}`
  }
  return { d, points }
}

// day 1 — a scrapbook memory timeline: a winding, hand-drawn-feeling
// path that draws itself forward (stroke-dashoffset) while the whole
// row of photos slides left, both driven by the same scroll progress
// — she scrolls down like everywhere else on the site, and that
// motion moves the filmstrip sideways. Sits inside its own sticky
// stage in Letter.jsx (see the 'timeline' branch there); setProgress
// is called from that stage's GSAP ScrollTrigger.
const MemoryTimeline = forwardRef(function MemoryTimeline(_props, ref) {
  const trackRef = useRef(null)
  const rowRef = useRef(null)
  const pathRef = useRef(null)
  const itemRefs = useRef([])
  const pathLengthRef = useRef(0)
  const progressRef = useRef(0)
  const [{ d, points, rowWidth }, setLayout] = useState({ d: '', points: [], rowWidth: 0 })
  const tilts = useMemo(() => MEMORIES.map(() => (Math.random() * 4 - 2).toFixed(2)), [])

  useImperativeHandle(ref, () => ({
    setProgress(p) {
      progressRef.current = p
      const row = rowRef.current
      const track = trackRef.current
      const path = pathRef.current
      if (row && track) {
        const maxScroll = Math.max(0, row.scrollWidth - track.clientWidth)
        row.style.transform = `translateX(-${p * maxScroll}px)`
      }
      if (path && pathLengthRef.current) {
        path.style.strokeDashoffset = String(pathLengthRef.current * (1 - p))
      }
      itemRefs.current.forEach((el, i) => {
        if (!el) return
        const threshold = MEMORIES.length > 1 ? i / (MEMORIES.length - 1) : 0
        el.classList.toggle('timeline-item--visible', p >= threshold - 0.06)
      })
    },
  }))

  // (re)build the curve to match the stage's actual size, and
  // re-apply the current progress immediately after — a resize
  // changes both the row's scrollable width and the path's total
  // length, so stale transform/dashoffset values would suddenly show
  // the wrong amount scrolled/drawn.
  useEffect(() => {
    const track = trackRef.current
    if (!track) return

    function measure() {
      const rect = track.getBoundingClientRect()
      const wide = Math.max(rect.width * 2.2, MEMORIES.length * rect.width * 0.68)
      setLayout({ ...buildWavyPath(wide, rect.height, MEMORIES.length), rowWidth: wide })
    }

    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(track)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    const path = pathRef.current
    if (!path || !d) return
    const length = path.getTotalLength()
    pathLengthRef.current = length
    path.style.strokeDasharray = String(length)
    path.style.strokeDashoffset = String(length * (1 - progressRef.current))
  }, [d])

  return (
    <div className="timeline-stage">
      {/* shared, invisible — just holds the sketchy-border filter
         every sticky note references via CSS filter: url(#...) */}
      <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true">
        <filter id="timeline-sketchy-border" x="-20%" y="-20%" width="140%" height="140%">
          <feTurbulence type="fractalNoise" baseFrequency="0.06" numOctaves="2" seed="7" result="noise" />
          <feDisplacementMap in="SourceGraphic" in2="noise" scale="9" />
        </filter>
      </svg>
      <div className="timeline-track" ref={trackRef}>
        <div className="timeline-row" ref={rowRef} style={{ width: rowWidth || undefined }}>
          <svg className="timeline-path-svg" aria-hidden="true">
            <path ref={pathRef} className="timeline-path" d={d} />
          </svg>
          {MEMORIES.map((memory, i) => {
            const pt = points[i]
            const peak = i % 2 === 0
            return (
              <div
                key={memory.photo + i}
                className="timeline-anchor"
                style={pt ? { left: `${pt.x}px`, top: `${pt.y}px` } : undefined}
                ref={(el) => (itemRefs.current[i] = el)}
              >
                <div className="memory-photo-frame">
                  <img src={memory.photo} alt="" style={memory.focus ? { objectPosition: memory.focus } : undefined} />
                </div>
                <div
                  className={peak ? 'memory-note memory-note--below' : 'memory-note memory-note--above'}
                  style={{ '--tilt': `${tilts[i]}deg` }}
                >
                  <span className="memory-note-tape" aria-hidden="true" />
                  <p className="memory-note-text">{memory.note}</p>
                  {memory.location && <p className="memory-note-location">{memory.location}</p>}
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
})

export default MemoryTimeline
