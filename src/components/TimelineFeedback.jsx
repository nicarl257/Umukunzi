import { useEffect, useState } from 'react'
import { MEMORIES } from '../data/timeline.js'
import { subscribeTimelineComments, addTimelineComment, addTimelineCommentReply } from '../lib/firebase.js'

// Firestore hands back a Timestamp (with .toDate()) once a write's
// confirmed, but a reply's createdAt is a plain ISO string (see
// firebase.js's addTimelineCommentReply) — this reads either, plus
// the brief moment right after posting where serverTimestamp() is
// still null pending server confirmation.
function fmtRelative(value) {
  if (!value) return 'just now'
  const date = typeof value?.toDate === 'function' ? value.toDate() : new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  const diffMs = Date.now() - date.getTime()
  const mins = Math.floor(diffMs / 60000)
  if (mins < 1) return 'just now'
  if (mins < 60) return `${mins}m ago`
  const hours = Math.floor(mins / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.floor(hours / 24)
  if (days < 7) return `${days}d ago`
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

// Day 1's wrap-up, right before day two — Gloria can leave a general
// reaction or pin a note to any one memory; Muyera can reply to each,
// Instagram-comment style (who, when, threaded replies). Sits as a
// third card in the bottom .letter-stage, alongside quiz/proposal —
// see Letter.jsx's cardFor/entries.
export default function TimelineFeedback({ identity, onNext }) {
  const [comments, setComments] = useState([])
  const [draft, setDraft] = useState('')
  const [selectedPhoto, setSelectedPhoto] = useState(null) // null = general thought
  const [posting, setPosting] = useState(false)
  const [postError, setPostError] = useState(false)
  const [replyDrafts, setReplyDrafts] = useState({})
  const [replyingTo, setReplyingTo] = useState(null)
  const [replyBusy, setReplyBusy] = useState(null)
  const [replyError, setReplyError] = useState(null)

  useEffect(() => {
    let unsub = () => {}
    let cancelled = false
    subscribeTimelineComments((list) => {
      if (!cancelled) setComments(list)
    }).then((fn) => {
      if (cancelled) fn()
      else unsub = fn
    })
    return () => {
      cancelled = true
      unsub()
    }
  }, [])

  const canCompose = identity === 'gloria'
  const canReply = identity === 'muyera'

  async function handlePost() {
    const text = draft.trim()
    if (!text) return
    setPosting(true)
    setPostError(false)
    try {
      const ok = await addTimelineComment(selectedPhoto, 'gloria', text)
      if (!ok) throw new Error('not saved')
      setDraft('')
      setSelectedPhoto(null)
    } catch {
      // leave the draft in place so nothing typed gets lost — a failed
      // write must never leave the post button stuck disabled forever
      setPostError(true)
    } finally {
      setPosting(false)
    }
  }

  async function handleReply(commentId) {
    const text = (replyDrafts[commentId] || '').trim()
    if (!text) return
    setReplyBusy(commentId)
    setReplyError(null)
    try {
      const ok = await addTimelineCommentReply(commentId, 'muyera', text)
      if (!ok) throw new Error('not saved')
      setReplyDrafts((d) => ({ ...d, [commentId]: '' }))
      setReplyingTo(null)
    } catch {
      setReplyError(commentId)
    } finally {
      setReplyBusy(null)
    }
  }

  return (
    <div className="quiz-face feedback-face">
      <p className="quiz-eyebrow">level one wrap-up</p>
      <h2 className="quiz-heading">before level two…</h2>
      <p className="quiz-copy">
        {canCompose
          ? 'How did that feel to look back on? Say as much as you like — or tap a memory below and leave a note on that one specifically.'
          : canReply
            ? "Whatever Gloria leaves here is just for you to read — and reply to, right below it."
            : "Gloria's reflections on level one, once she leaves them."}
      </p>

      {canCompose && (
        <div className="feedback-composer">
          <div className="feedback-photo-picker">
            <button
              type="button"
              className={
                selectedPhoto === null
                  ? 'feedback-photo-chip feedback-photo-chip--general selected'
                  : 'feedback-photo-chip feedback-photo-chip--general'
              }
              onClick={() => setSelectedPhoto(null)}
            >
              general thought
            </button>
            {MEMORIES.map((memory, i) => (
              <button
                type="button"
                key={memory.photo + i}
                className={selectedPhoto === i ? 'feedback-photo-chip selected' : 'feedback-photo-chip'}
                onClick={() => setSelectedPhoto(i)}
                aria-label={`Comment on memory ${i + 1}`}
              >
                <img src={memory.photo} alt="" style={memory.focus ? { objectPosition: memory.focus } : undefined} />
              </button>
            ))}
          </div>
          <textarea
            className="quiz-text-input"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={
              selectedPhoto === null ? 'what did that feel like to look back on?' : 'say something about this one…'
            }
            rows={3}
          />
          <button type="button" className="quiz-button" onClick={handlePost} disabled={posting || !draft.trim()}>
            {posting ? 'posting…' : 'post'}
          </button>
          {postError && (
            <p className="quiz-error">Couldn't post that just now — check your connection and try again.</p>
          )}
        </div>
      )}

      <div className="feedback-comments">
        {comments.length === 0 && <p className="feedback-empty">no comments yet</p>}
        {comments.map((c) => (
          <div key={c.id} className="feedback-comment">
            <span className="feedback-avatar feedback-avatar--gloria">G</span>
            <div className="feedback-comment-body">
              <div className="feedback-comment-head">
                <span className="feedback-comment-author">Gloria</span>
                <span className="feedback-comment-time">{fmtRelative(c.createdAt)}</span>
              </div>
              {c.photoIndex != null && MEMORIES[c.photoIndex] && (
                <div className="feedback-comment-photo">
                  <img
                    src={MEMORIES[c.photoIndex].photo}
                    alt=""
                    style={MEMORIES[c.photoIndex].focus ? { objectPosition: MEMORIES[c.photoIndex].focus } : undefined}
                  />
                  <span>on this memory</span>
                </div>
              )}
              <p className="feedback-comment-text">{c.text}</p>

              {(c.replies || []).map((r, ri) => (
                <div className="feedback-reply" key={ri}>
                  <span className="feedback-avatar feedback-avatar--muyera">M</span>
                  <div>
                    <div className="feedback-comment-head">
                      <span className="feedback-comment-author">Muyera</span>
                      <span className="feedback-comment-time">{fmtRelative(r.createdAt)}</span>
                    </div>
                    <p className="feedback-comment-text">{r.text}</p>
                  </div>
                </div>
              ))}

              {canReply &&
                (replyingTo === c.id ? (
                  <div className="feedback-reply-box">
                    <input
                      type="text"
                      value={replyDrafts[c.id] || ''}
                      onChange={(e) => setReplyDrafts((d) => ({ ...d, [c.id]: e.target.value }))}
                      placeholder="reply…"
                      autoFocus
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleReply(c.id)
                      }}
                    />
                    <button type="button" onClick={() => handleReply(c.id)} disabled={replyBusy === c.id}>
                      {replyBusy === c.id ? '…' : 'reply'}
                    </button>
                    {replyError === c.id && <p className="quiz-error">Couldn't send that — try again.</p>}
                  </div>
                ) : (
                  <button type="button" className="feedback-reply-toggle" onClick={() => setReplyingTo(c.id)}>
                    reply
                  </button>
                ))}
            </div>
          </div>
        ))}
      </div>

      <button type="button" className="feedback-continue-btn" onClick={onNext}>
        continue to level two →
      </button>
    </div>
  )
}
