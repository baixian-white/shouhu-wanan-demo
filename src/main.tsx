import { createRoot } from 'react-dom/client'
import { App } from './App'
import { linkedStage, practiceBase } from './practiceProtocol'
import './city.css'
import './panels.css'
import './ai/case.css'
import './ai/assessment.css'
import './story.css'

// Preserve the historical city bookmark, but let the linked lab return to the museum.
if (location.hash === '#ai-stage' && !linkedStage(new URL(location.href), document.referrer, practiceBase()))
  history.replaceState(null, '', '#stage')
createRoot(document.getElementById('root')!).render(<App />)
