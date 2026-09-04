import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.jsx'
import './styles/global.css'
import './styles/book.css'
import './styles/letter.css'
import './styles/quiz.css'
import './styles/proposal.css'
import './styles/timeline.css'
import './styles/settings.css'
import './styles/feedback.css'
import './styles/quicknav.css'

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
)
