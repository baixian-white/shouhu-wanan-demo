import { createRoot } from 'react-dom/client'
import { App } from './App'
import './city.css'
import './panels.css'
import './ai/case.css'
import './ai/assessment.css'
import './story.css'

// A bookmarked presenter session starts at the same city as a fresh demonstration.
if (location.hash === '#ai-stage') history.replaceState(null, '', '#stage')
createRoot(document.getElementById('root')!).render(<App />)
