import { useEffect, useState } from 'react'
import { setCelebrationSongs, subscribeCelebrationSongs } from '../lib/firebase.js'

// stands in for the real YouTube playlist for now — three fill-in
// blanks instead of a hardcoded (and still-placeholder) song list.
// Only Gloria answers it, same as her side of the level-1 wrap-up —
// everyone else just sees her answer once it's saved.
export default function CelebrationSongs({ identity }) {
  const [songs, setSongs] = useState(null) // null = not saved yet
  const [drafts, setDrafts] = useState(['', '', ''])
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState(false)

  useEffect(() => {
    let unsub = () => {}
    let cancelled = false
    subscribeCelebrationSongs((value) => {
      if (!cancelled) setSongs(value)
    }).then((fn) => {
      if (cancelled) fn()
      else unsub = fn
    })
    return () => {
      cancelled = true
      unsub()
    }
  }, [])

  const canAnswer = identity === 'gloria'
  const filled = drafts.every((s) => s.trim())

  async function handleSave() {
    setSaving(true)
    setSaveError(false)
    try {
      const cleaned = drafts.map((s) => s.trim())
      await setCelebrationSongs(cleaned)
      setSongs(cleaned)
    } catch {
      setSaveError(true)
    } finally {
      setSaving(false)
    }
  }

  if (songs) {
    return (
      <div className="celebration-songs">
        <p className="celebration-songs-label">the three songs that speak to her heart</p>
        <ol className="celebration-songs-list">
          {songs.map((title, i) => (
            <li key={i}>{title}</li>
          ))}
        </ol>
      </div>
    )
  }

  if (!canAnswer) {
    return (
      <div className="celebration-songs">
        <p className="celebration-songs-label">waiting on her three songs…</p>
      </div>
    )
  }

  return (
    <div className="celebration-songs">
      <p className="celebration-songs-label">What are the 3 songs that talk to your heart when it comes to love?</p>
      <div className="celebration-songs-form">
        {drafts.map((value, i) => (
          <input
            key={i}
            type="text"
            className="celebration-songs-input"
            value={value}
            onChange={(e) =>
              setDrafts((prev) => {
                const next = [...prev]
                next[i] = e.target.value
                return next
              })
            }
            placeholder={`song ${i + 1}`}
          />
        ))}
      </div>
      <button type="button" className="quiz-button" onClick={handleSave} disabled={!filled || saving}>
        {saving ? 'saving…' : 'save'}
      </button>
      {saveError && <p className="quiz-error">Couldn't save that just now — check your connection and try again.</p>}
    </div>
  )
}
