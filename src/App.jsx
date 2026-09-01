import { useState } from 'react'
import Letter from './components/Letter.jsx'
import RotateHint from './components/RotateHint.jsx'
import FilmRails from './components/FilmRails.jsx'
import FullscreenButton from './components/FullscreenButton.jsx'
import MuyeraSettings from './components/MuyeraSettings.jsx'
import { getStoredIdentity } from './lib/identity.js'
// Book.jsx is parked for now (falling/page-turn book) — swap this
// import back to restore it later.

export default function App() {
  const [identity, setIdentity] = useState(() => getStoredIdentity())

  return (
    <>
      <Letter identity={identity} onIdentified={setIdentity} />
      {identity && <FilmRails />}
      {identity === 'muyera' && <MuyeraSettings />}
      <RotateHint />
      <FullscreenButton />
    </>
  )
}
