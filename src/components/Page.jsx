export default function Page({ n, pageIndex, pageCount, photo, caption, unlockDateLabel }) {
  return (
    <div className="leaf-face">
      <div className="leaf-label">
        day {n}
        {pageCount > 1 ? ` · ${pageIndex + 1}/${pageCount}` : ''}
      </div>
      <div className="leaf-photo">
        {photo ? (
          <img src={photo} alt="" />
        ) : (
          <div className="leaf-photo-placeholder" />
        )}
      </div>
      <div className="leaf-caption">{caption || unlockDateLabel}</div>
    </div>
  )
}
