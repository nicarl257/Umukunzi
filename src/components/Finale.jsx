import { useState } from 'react'
import confetti from 'canvas-confetti'

export default function Finale({ data }) {
  const [answered, setAnswered] = useState(false)

  function handleYes() {
    setAnswered(true)
    confetti({
      particleCount: 130,
      spread: 75,
      origin: { y: 0.6 },
      colors: ['#7d2330', '#f2ede2', '#726f68', '#c9c7c2'],
    })
  }

  return (
    <div className="leaf-face finale-face">
      <div className="leaf-label">day {data.n}</div>
      <div className="finale-photo">
        {data.photo ? (
          <img src={data.photo} alt="" />
        ) : (
          <div className="leaf-photo-placeholder" />
        )}
        <div className="finale-veil" />
      </div>
      <div className="finale-content">
        <p className="finale-question">{data.question}</p>
        {!answered && (
          <button type="button" className="finale-answer" onClick={handleYes}>
            {data.reply}
          </button>
        )}
        <p className={answered ? 'finale-said show' : 'finale-said'}>{data.said}</p>
      </div>
    </div>
  )
}
