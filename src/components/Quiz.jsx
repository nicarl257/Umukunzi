import { useEffect, useMemo, useState } from 'react'
import { QUESTIONS } from '../data/quiz.js'
import { saveAnswers, subscribeAnswers } from '../lib/firebase.js'
import { getStoredIdentity, matchIdentity, storeIdentity, otherPerson, isAdmin } from '../lib/identity.js'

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

// mcq answers are stored as an array of up to two selected option
// indices — this also accepts a bare number, so an answer saved back
// when a question only allowed one choice still reads correctly.
function toSelection(value) {
  if (Array.isArray(value)) return value
  return value == null ? [] : [value]
}

function computeCompatibility(mine, theirs) {
  const mcq = QUESTIONS.map((q, i) => ({ q, i })).filter(({ q }) => q.type === 'mcq')
  let matches = 0
  const rows = mcq.map(({ q, i }) => {
    const mineSel = toSelection(mine[i])
    const theirSel = toSelection(theirs[i])
    // a match means the two picks overlap on at least one option, not
    // that both pairs are identical — with two choices allowed, "one
    // shared answer" is still worth counting as compatible.
    const isMatch = mineSel.length > 0 && mineSel.some((v) => theirSel.includes(v))
    if (isMatch) matches++
    return {
      prompt: q.prompt,
      mine: mineSel.length ? mineSel.map((v) => q.options[v]).join(' & ') : '—',
      theirs: theirSel.length ? theirSel.map((v) => q.options[v]).join(' & ') : '—',
      isMatch,
    }
  })
  const pct = mcq.length ? Math.round((matches / mcq.length) * 100) : 0
  const textRows = QUESTIONS.map((q, i) => ({ q, i }))
    .filter(({ q }) => q.type === 'text')
    .map(({ q, i }) => ({ prompt: q.prompt, mine: mine[i] || '—', theirs: theirs[i] || '—' }))
  return { pct, rows, textRows }
}

function NextControl({ onNext }) {
  if (!onNext) return null
  return (
    <button type="button" className="quiz-skip-btn" onClick={onNext}>
      next: level three →
    </button>
  )
}

// the mcq half of the results — shared between the couple's own chart
// (state 4 below) and admin's spectator view of it, which needs the
// exact same gauge/breakdown but never has "mine" answers of its own.
function CompatibilityGauge({ pct }) {
  return (
    <div className="quiz-gauge" style={{ '--pct': pct }}>
      <div className="quiz-gauge-inner">
        <span className="quiz-gauge-pct">{pct}%</span>
        <span className="quiz-gauge-label">matched</span>
      </div>
    </div>
  )
}
function CompatibilityBreakdown({ rows }) {
  return (
    <div className="quiz-breakdown">
      {rows.map((row, i) => (
        <div key={i} className={row.isMatch ? 'quiz-row quiz-row--match' : 'quiz-row'}>
          <p className="quiz-row-prompt">{row.prompt}</p>
          <p className="quiz-row-answers">
            <span>{row.mine}</span>
            <span className="quiz-row-sep">·</span>
            <span>{row.theirs}</span>
          </p>
        </div>
      ))}
    </div>
  )
}

export default function Quiz({ onNext }) {
  const [identity, setIdentity] = useState(() => getStoredIdentity())
  const [loginValue, setLoginValue] = useState('')
  const [loginError, setLoginError] = useState(false)

  const [index, setIndex] = useState(0)
  const [answers, setAnswers] = useState(() => Array(QUESTIONS.length).fill(null))
  const [submitted, setSubmitted] = useState(false)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState(false)
  const [remote, setRemote] = useState({ muyera: null, gloria: null })
  const [reviewOpen, setReviewOpen] = useState(false)

  // load any in-progress answers once we know who's answering
  useEffect(() => {
    if (!identity) return
    const savedAnswers = loadLocal(`openSlowly.quiz.answers.${identity}`, null)
    if (Array.isArray(savedAnswers) && savedAnswers.length === QUESTIONS.length) {
      setAnswers(savedAnswers)
    }
    setSubmitted(loadLocal(`openSlowly.quiz.submitted.${identity}`, false))
  }, [identity])

  // keep a local backup as they go, so leaving and coming back resumes
  useEffect(() => {
    if (!identity) return
    saveLocal(`openSlowly.quiz.answers.${identity}`, answers)
  }, [identity, answers])

  useEffect(() => {
    let unsub = () => {}
    let cancelled = false
    subscribeAnswers((state) => {
      if (!cancelled) setRemote(state)
    }).then((fn) => {
      if (cancelled) fn()
      else unsub = fn
    })
    return () => {
      cancelled = true
      unsub()
    }
  }, [])

  const question = QUESTIONS[index]
  const isLast = index === QUESTIONS.length - 1
  const currentSelection = Array.isArray(answers[index]) ? answers[index] : []
  const canAdvance = question.type === 'text' ? true : currentSelection.length > 0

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

  function selectOption(optionIndex) {
    setAnswers((prev) => {
      const next = [...prev]
      const current = Array.isArray(next[index]) ? next[index] : []
      if (current.includes(optionIndex)) {
        next[index] = current.filter((v) => v !== optionIndex)
      } else if (current.length < 2) {
        next[index] = [...current, optionIndex]
      } else {
        // already at the two-choice cap — tapping a third does
        // nothing until one of the two picks is deselected first
        next[index] = current
      }
      return next
    })
  }

  function setTextAnswer(value) {
    setAnswers((prev) => {
      const next = [...prev]
      next[index] = value
      return next
    })
  }

  async function handleFinish() {
    setSaving(true)
    setSaveError(false)
    try {
      await saveAnswers(identity, answers)
      setSubmitted(true)
      saveLocal(`openSlowly.quiz.submitted.${identity}`, true)
    } catch {
      // a failed write must never leave "finish" stuck on "saving…"
      // forever with no way to retry
      setSaveError(true)
    } finally {
      setSaving(false)
    }
  }

  const other = identity ? otherPerson(identity) : null
  const otherAnswers = other ? remote[other]?.answers : null

  const compatibility = useMemo(() => {
    if (!submitted || !otherAnswers) return null
    return computeCompatibility(answers, otherAnswers)
  }, [submitted, otherAnswers, answers])

  // admin never answers the quiz, so there's no "mine" to compare —
  // this is a straight muyera-vs-gloria read once both of THEM have
  // actually submitted for real.
  const adminCompatibility = useMemo(() => {
    if (!isAdmin(identity) || !remote.muyera?.answers || !remote.gloria?.answers) return null
    return computeCompatibility(remote.muyera.answers, remote.gloria.answers)
  }, [identity, remote])

  // ---- 0. admin preview — not part of the couple's quiz, but can
  // watch the results once both of them have actually finished ----
  if (isAdmin(identity)) {
    if (!adminCompatibility) {
      return (
        <div className="quiz-face quiz-face--center">
          <p className="quiz-eyebrow">level two · admin</p>
          <h2 className="quiz-heading">this one's between Muyera &amp; Gloria</h2>
          <p className="quiz-copy">The results show up here once they've both finished.</p>
          <NextControl onNext={onNext} />
        </div>
      )
    }
    return (
      <div className="quiz-face">
        <p className="quiz-eyebrow">level two · admin — their results</p>
        <CompatibilityGauge pct={adminCompatibility.pct} />
        <CompatibilityBreakdown rows={adminCompatibility.rows} />
        {adminCompatibility.textRows.length > 0 && (
          <div className="quiz-texts">
            <p className="quiz-texts-heading">in their own words</p>
            {adminCompatibility.textRows.map((row, i) => (
              <div key={i} className="quiz-text-row">
                <p className="quiz-row-prompt">{row.prompt}</p>
                <p className="quiz-text-answer">muyera: {row.mine}</p>
                <p className="quiz-text-answer quiz-text-answer--theirs">gloria: {row.theirs}</p>
              </div>
            ))}
          </div>
        )}
        <NextControl onNext={onNext} />
      </div>
    )
  }

  // ---- 1. who's answering ----
  if (!identity) {
    return (
      <div className="quiz-face">
        <p className="quiz-eyebrow">level two · get to know each other better</p>
        <h2 className="quiz-heading">a little compatibility test</h2>
        <p className="quiz-copy">Type your name to begin — this phone will remember you.</p>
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
        {loginError && <p className="quiz-error">That name doesn't match either of you — try again.</p>}
      </div>
    )
  }

  // ---- 2. still answering ----
  if (!submitted) {
    return (
      <div className="quiz-face">
        <p className="quiz-eyebrow">
          question {index + 1} of {QUESTIONS.length}
        </p>
        <h2 className="quiz-prompt">{question.prompt}</h2>

        {question.type === 'mcq' ? (
          <div className="quiz-options">
            <p className="quiz-hint">choose up to two — tap again to unselect</p>
            {question.options.map((opt, i) => {
              const selected = currentSelection.includes(i)
              return (
                <button
                  type="button"
                  key={i}
                  className={selected ? 'quiz-option selected' : 'quiz-option'}
                  onClick={() => selectOption(i)}
                  disabled={!selected && currentSelection.length >= 2}
                >
                  {opt}
                </button>
              )
            })}
          </div>
        ) : (
          <textarea
            className="quiz-text-input"
            value={answers[index] || ''}
            onChange={(e) => setTextAnswer(e.target.value)}
            placeholder="type as much or as little as you like…"
            rows={4}
          />
        )}

        <div className="quiz-nav">
          <button
            type="button"
            className="quiz-nav-btn"
            onClick={() => setIndex((n) => Math.max(0, n - 1))}
            disabled={index === 0}
          >
            back
          </button>
          {isLast ? (
            <button
              type="button"
              className="quiz-nav-btn quiz-nav-btn--primary"
              onClick={handleFinish}
              disabled={!canAdvance || saving}
            >
              {saving ? 'saving…' : 'finish'}
            </button>
          ) : (
            <button
              type="button"
              className="quiz-nav-btn quiz-nav-btn--primary"
              onClick={() => setIndex((n) => Math.min(QUESTIONS.length - 1, n + 1))}
              disabled={!canAdvance}
            >
              next
            </button>
          )}
        </div>
        {saveError && (
          <p className="quiz-error">Couldn't save that just now — check your connection and try again.</p>
        )}
      </div>
    )
  }

  // ---- 3. submitted, waiting on the other person ----
  if (!otherAnswers) {
    return (
      <div className="quiz-face quiz-face--center">
        <p className="quiz-eyebrow">answers saved</p>
        <h2 className="quiz-heading">waiting on {other}…</h2>
        <p className="quiz-copy">
          The chart appears the moment {other} finishes too — no need to refresh anything.
        </p>
        <NextControl onNext={onNext} />
      </div>
    )
  }

  // ---- 4. both done — the chart ----
  return (
    <div className="quiz-face">
      <p className="quiz-eyebrow">compatibility</p>
      <CompatibilityGauge pct={compatibility.pct} />
      <CompatibilityBreakdown rows={compatibility.rows} />

      {compatibility.textRows.length > 0 && (
        <div className="quiz-texts">
          <div className="quiz-texts-header">
            <p className="quiz-texts-heading">in your own words</p>
            {!reviewOpen && (
              <button
                type="button"
                className="quiz-review-btn"
                onClick={() => setReviewOpen(true)}
              >
                review {other}&rsquo;s answers
              </button>
            )}
          </div>
          {compatibility.textRows.map((row, i) => (
            <div key={i} className="quiz-text-row">
              <p className="quiz-row-prompt">{row.prompt}</p>
              <p className="quiz-text-answer">{row.mine}</p>
              <p
                className={
                  reviewOpen
                    ? 'quiz-text-answer quiz-text-answer--theirs'
                    : 'quiz-text-answer quiz-text-answer--hidden'
                }
              >
                {reviewOpen ? row.theirs : 'hidden until you review'}
              </p>
            </div>
          ))}
        </div>
      )}
      <NextControl onNext={onNext} />
    </div>
  )
}
