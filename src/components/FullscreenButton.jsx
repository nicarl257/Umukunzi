import { useEffect, useState } from 'react'

function isFullscreen() {
  return !!(document.fullscreenElement || document.webkitFullscreenElement)
}

function isSupported() {
  const el = document.documentElement
  return !!(el.requestFullscreen || el.webkitRequestFullscreen)
}

export default function FullscreenButton() {
  const [fs, setFs] = useState(() => isFullscreen())
  const [supported] = useState(() => typeof document !== 'undefined' && isSupported())

  useEffect(() => {
    function onChange() {
      setFs(isFullscreen())
    }
    document.addEventListener('fullscreenchange', onChange)
    document.addEventListener('webkitfullscreenchange', onChange)
    return () => {
      document.removeEventListener('fullscreenchange', onChange)
      document.removeEventListener('webkitfullscreenchange', onChange)
    }
  }, [])

  async function toggle() {
    const el = document.documentElement
    try {
      if (!isFullscreen()) {
        if (el.requestFullscreen) await el.requestFullscreen()
        else if (el.webkitRequestFullscreen) el.webkitRequestFullscreen()
      } else if (document.exitFullscreen) {
        await document.exitFullscreen()
      } else if (document.webkitExitFullscreen) {
        document.webkitExitFullscreen()
      }
    } catch {
      // the browser can refuse (no user gesture, unsupported, etc.) —
      // nothing useful to do but leave the button as it was
    }
  }

  if (!supported) return null

  return (
    <button
      type="button"
      className="fullscreen-btn"
      onClick={toggle}
      aria-label={fs ? 'Exit full screen' : 'Enter full screen'}
    >
      {fs ? (
        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
          <path
            d="M9 3v3.5A2.5 2.5 0 0 1 6.5 9H3M15 3v3.5A2.5 2.5 0 0 0 17.5 9H21M9 21v-3.5A2.5 2.5 0 0 0 6.5 15H3M15 21v-3.5a2.5 2.5 0 0 1 2.5-2.5H21"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      ) : (
        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
          <path
            d="M3 9V5.5A2.5 2.5 0 0 1 5.5 3H9M15 3h3.5A2.5 2.5 0 0 1 21 5.5V9M21 15v3.5a2.5 2.5 0 0 1-2.5 2.5H15M9 21H5.5A2.5 2.5 0 0 1 3 18.5V15"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      )}
    </button>
  )
}
