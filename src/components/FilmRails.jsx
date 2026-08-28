import { RAIL_MEDIA } from '../data/media.js'

function splitMedia(media) {
  const left = []
  const right = []
  media.forEach((item, i) => (i % 2 === 0 ? left : right).push(item))
  return [left, right]
}

function Frame({ item }) {
  if (item.type === 'video') {
    return (
      <div className="film-frame">
        <div className="film-mat">
          {item.src ? (
            <video src={item.src} muted loop autoPlay playsInline />
          ) : (
            <div className="film-frame-placeholder" />
          )}
          <span className="film-frame-video-badge" aria-hidden="true" />
        </div>
      </div>
    )
  }
  return (
    <div className="film-frame">
      <div className="film-mat">
        {item.src ? <img src={item.src} alt="" /> : <div className="film-frame-placeholder" />}
      </div>
    </div>
  )
}

function Rail({ items, side }) {
  if (items.length === 0) return null
  // the sequence is rendered twice back-to-back so the loop
  // (translateY 0 -> -50%) is seamless
  const sequence = [...items, ...items]
  return (
    <div className={`film-rail film-rail--${side}`} aria-hidden="true">
      <div className={`film-track film-track--${side}`}>
        {sequence.map((item, i) => (
          <Frame key={i} item={item} />
        ))}
      </div>
    </div>
  )
}

export default function FilmRails() {
  const [left, right] = splitMedia(RAIL_MEDIA)
  return (
    <>
      <Rail items={left} side="left" />
      <Rail items={right} side="right" />
    </>
  )
}
