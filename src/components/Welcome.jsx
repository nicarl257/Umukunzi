import { useState } from 'react'
import { matchIdentity, storeIdentity } from '../lib/identity.js'

export default function Welcome({ onIdentified }) {
  const [value, setValue] = useState('')
  const [error, setError] = useState(false)

  function handleSubmit(e) {
    e.preventDefault()
    const match = matchIdentity(value)
    if (!match) {
      setError(true)
      return
    }
    storeIdentity(match)
    onIdentified(match)
  }

  return (
    <div className="welcome-gate">
      <div className="letter-sheet">
        <p className="quiz-eyebrow">before we begin</p>
        <h2 className="quiz-heading">who's opening this?</h2>
        <p className="quiz-copy">Type your name — this phone will remember you from here on.</p>
        <form className="quiz-login" onSubmit={handleSubmit}>
          <input
            type="text"
            value={value}
            onChange={(e) => {
              setValue(e.target.value)
              setError(false)
            }}
            placeholder="your name"
            className="quiz-login-input"
            autoComplete="off"
            autoFocus
          />
          <button type="submit" className="quiz-button">
            continue
          </button>
        </form>
        {error && <p className="quiz-error">That name isn't recognized — try again.</p>}
      </div>
    </div>
  )
}
