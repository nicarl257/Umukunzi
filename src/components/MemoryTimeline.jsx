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
//
// `centerLast` flattens the final waypoint to dead-center instead of
// the usual high/low band — the branch-cluster finale (see
// buildBranches) arrives level rather than swooping in from a peak or
// valley, per the design.
function buildWavyPath(rowWidth, trackHeight, count, { centerLast = false } = {}) {
  const rng = makeRng(17)
  const marginX = rowWidth * 0.06
  const usableWidth = Math.max(0, rowWidth - marginX * 2)
  const segment = count > 1 ? usableWidth / (count - 1) : 0
  const minGapX = segment * 0.7

  const highRange = [trackHeight * 0.06, trackHeight * 0.25]
  const lowRange = [trackHeight * 0.75, trackHeight * 0.94]

  const points = []
  for (let i = 0; i < count; i++) {
    const evenX = count > 1 ? marginX + segment * i : rowWidth / 2
    const jitter = i === 0 || i === count - 1 ? 0 : (rng() - 0.5) * segment * 0.7
    let x = evenX + jitter
    if (i > 0) x = Math.max(x, points[i - 1].x + minGapX)
    x = Math.min(x, rowWidth - marginX)

    let y
    if (centerLast && i === count - 1) {
      y = trackHeight * 0.5
    } else {
      const [lo, hi] = i % 2 === 0 ? highRange : lowRange
      y = lo + rng() * (hi - lo)
    }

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

// the finale fork: from the trunk point, two short curves split off to
// the two branch photos (one above, one below), and the shared note
// sits further right again, vertically centered between them. Offsets
// are fractions of the TRACK's own visible size (not the wide row),
// so the fork scales sensibly at any breakpoint instead of needing a
// separate fixed-px number per media query.
function buildBranches(trunk, trackWidth, trackHeight) {
  const dx = trackWidth * 0.17
  const dy = trackHeight * 0.24
  const midX = trunk.x + dx * 0.5
  const a = { x: trunk.x + dx, y: trunk.y - dy }
  const b = { x: trunk.x + dx, y: trunk.y + dy }
  const note = { x: trunk.x + dx + trackWidth * 0.13, y: trunk.y }
  return {
    a,
    b,
    note,
    dA: `M ${trunk.x} ${trunk.y} Q ${midX} ${trunk.y}, ${a.x} ${a.y}`,
    dB: `M ${trunk.x} ${trunk.y} Q ${midX} ${trunk.y}, ${b.x} ${b.y}`,
  }
}

const FINALE_INDEX = MEMORIES.length - 1
const HAS_FINALE_BRANCHES = !!MEMORIES[FINALE_INDEX]?.branches

// The sticky stage's own box (100vh) precedes the trigger spacer
// (MEMORIES.length * 90vh — must match Letter.jsx's VH_TIMELINE) in
// the block's normal flow, so it starts UNSTICKING — sliding away as
// the next stage takes over — once scroll progress reaches
// 1 - 100/(count*90), well before raw progress reaches 1. Mapping the
// whole row/path/reveal animation across the FULL [0,1] range means
// the last item or two can end up marked "visible" only after the
// stage has already scrolled mostly off-screen. Compressing into
// [0, SAFE_MAX] instead makes everything (including the last item)
// finish with a comfortable buffer while the stage is still fully
// stuck — the remaining scroll is just a graceful hold before the
// next stage's own handoff.
const STAGE_VH = 100
const PER_ITEM_VH = 90
const UNSTICK_START = 1 - STAGE_VH / (MEMORIES.length * PER_ITEM_VH)
const SAFE_MAX = Math.max(0.5, UNSTICK_START - 0.1)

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
  const branchARef = useRef(null)
  const branchBRef = useRef(null)
  const itemRefs = useRef([])
  const pathLengthRef = useRef(0)
  const progressRef = useRef(0)
  const [{ d, points, rowWidth, branches }, setLayout] = useState({
    d: '',
    points: [],
    rowWidth: 0,
    branches: null,
  })
  const tilts = useMemo(() => MEMORIES.map(() => (Math.random() * 4 - 2).toFixed(2)), [])

  useImperativeHandle(ref, () => ({
    setProgress(p) {
      progressRef.current = p
      // see SAFE_MAX above — everything scroll-driven finishes by
      // raw progress SAFE_MAX, not 1, so it's all fully settled with
      // room to spare before the stage starts unsticking
      const effectiveP = Math.min(p / SAFE_MAX, 1)
      const row = rowRef.current
      const track = trackRef.current
      const path = pathRef.current
      if (row && track) {
        const maxScroll = Math.max(0, row.scrollWidth - track.clientWidth)
        row.style.transform = `translateX(-${effectiveP * maxScroll}px)`
      }
      if (path && pathLengthRef.current) {
        path.style.strokeDashoffset = String(pathLengthRef.current * (1 - effectiveP))
      }
      itemRefs.current.forEach((el, i) => {
        if (!el) return
        const threshold = MEMORIES.length > 1 ? i / (MEMORIES.length - 1) : 0
        const visible = effectiveP >= threshold - 0.06
        el.classList.toggle('timeline-item--visible', visible)
        // the branch <path>s live in the row's own <svg>, a SIBLING of
        // the anchors (not a descendant of this one), so the
        // .timeline-item--visible ancestor-selector in timeline.css
        // can't reach them — toggle them directly instead, in step
        // with the finale anchor's own visibility.
        if (i === FINALE_INDEX) {
          branchARef.current?.classList.toggle('timeline-item--visible', visible)
          branchBRef.current?.classList.toggle('timeline-item--visible', visible)
        }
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
      // point spacing (marginX/segment inside buildWavyPath) is a
      // FRACTION of whatever width it's given, so the trunk always
      // lands near ~94% of that width regardless of how big it is —
      // simply inflating the row width doesn't actually buy the fork
      // extra room after the trunk, since the trunk's own position
      // scales right along with it. The row's actual width instead
      // gets set from the fork's own geometry below, so it's exactly
      // as wide as it needs to be to reveal the note at full scroll —
      // no more (which would leave the trunk stranded off-screen once
      // fully scrolled — maxScroll would overshoot past it) and no
      // less (which would clip the note).
      const spacingWidth = Math.max(rect.width * 2.5, MEMORIES.length * rect.width * 0.78)
      const layout = buildWavyPath(spacingWidth, rect.height, MEMORIES.length, { centerLast: HAS_FINALE_BRANCHES })
      let wide = spacingWidth
      let branchLayout = null
      if (HAS_FINALE_BRANCHES) {
        const trunk = layout.points[layout.points.length - 1]
        branchLayout = buildBranches(trunk, rect.width, rect.height)
        // matches timeline.css's own max-height:520px breakpoint —
        // can't read the note's real rendered width here (it hasn't
        // rendered at this width yet), so this mirrors the CSS values
        const noteWidthEstimate = window.innerHeight <= 520 ? 320 : 480
        wide = branchLayout.note.x + noteWidthEstimate + rect.width * 0.05
      }
      setLayout({ ...layout, rowWidth: wide, branches: branchLayout })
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

  // the two branch strokes draw in via a CSS transition gated by the
  // .timeline-item--visible class (see timeline.css) rather than
  // scroll-driven JS — they're a fixed short flourish, not something
  // that needs to track scroll position precisely the way the main
  // path does.
  useEffect(() => {
    if (!branches) return
    ;[branchARef.current, branchBRef.current].forEach((el) => {
      if (!el) return
      const length = el.getTotalLength()
      el.style.strokeDasharray = String(length)
      el.style.setProperty('--branch-len', String(length))
    })
  }, [branches])

  return (
    <div className="timeline-stage">
      <p className="timeline-eyebrow">level one · an image that talks</p>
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
            {branches && <path ref={branchARef} className="timeline-path branch-path" d={branches.dA} />}
            {branches && <path ref={branchBRef} className="timeline-path branch-path" d={branches.dB} />}
          </svg>
          {MEMORIES.map((memory, i) => {
            const pt = points[i]

            if (i === FINALE_INDEX && memory.branches && branches && pt) {
              return (
                <div
                  key={memory.photo + i}
                  className="timeline-anchor"
                  style={{ left: `${pt.x}px`, top: `${pt.y}px` }}
                  ref={(el) => (itemRefs.current[i] = el)}
                >
                  <div className="memory-photo-frame">
                    <img
                      src={memory.photo}
                      alt=""
                      style={memory.focus ? { objectPosition: memory.focus } : undefined}
                    />
                  </div>
                  <div
                    className="memory-photo-frame"
                    style={{ left: `${branches.a.x - pt.x}px`, top: `${branches.a.y - pt.y}px` }}
                  >
                    <img
                      src={memory.branches[0].photo}
                      alt=""
                      style={memory.branches[0].focus ? { objectPosition: memory.branches[0].focus } : undefined}
                    />
                  </div>
                  <div
                    className="memory-photo-frame"
                    style={{ left: `${branches.b.x - pt.x}px`, top: `${branches.b.y - pt.y}px` }}
                  >
                    <img
                      src={memory.branches[1].photo}
                      alt=""
                      style={memory.branches[1].focus ? { objectPosition: memory.branches[1].focus } : undefined}
                    />
                  </div>
                  <div
                    className="memory-note memory-note--branchside"
                    style={{
                      '--tilt': `${tilts[i]}deg`,
                      left: `${branches.note.x - pt.x}px`,
                      top: `${branches.note.y - pt.y}px`,
                    }}
                  >
                    <span className="memory-note-tape" aria-hidden="true" />
                    <p className="memory-note-text">{memory.note}</p>
                    {memory.location && <p className="memory-note-location">{memory.location}</p>}
                  </div>
                </div>
              )
            }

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
