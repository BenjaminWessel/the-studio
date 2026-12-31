import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './app/App'
import { watchForInstall } from './app/install'
import { ErrorScreen } from './app/ErrorScreen'
import { StartupProblem } from './app/StartupProblem'
import { openDatabase } from './data/db'
import { flushDrafts, hasUnsavedText } from './data/drafts'
import { requestProtection } from './data/storage'
import './index.css'

watchForInstall()
const root = createRoot(document.getElementById('root')!)

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') void flushDrafts()
})
// Only asks "Leave site?" in the moment before the last words are saved.
window.addEventListener('beforeunload', (event) => {
  if (!hasUnsavedText()) return
  void flushDrafts()
  event.preventDefault()
})

async function start() {
  if (!('indexedDB' in window) || !navigator.storage || !('randomUUID' in crypto)) {
    root.render(
      <StartupProblem title="This browser can’t run The Studio">
        It’s missing something the studio needs to save your songs. Open this page in an up-to-date Chrome or Edge on a computer.
      </StartupProblem>,
    )
    return
  }
  try {
    await openDatabase()
  } catch (error) {
    console.error(error)
    root.render(
      <StartupProblem title="Your songs couldn’t be opened">
        Don’t clear your browser data, because your songs may still be there. Close any other tabs with The Studio open, check that you aren’t in a private window and that your disk isn’t full, then reload.
      </StartupProblem>,
    )
    return
  }
  void requestProtection()
  root.render(<StrictMode><ErrorScreen><App /></ErrorScreen></StrictMode>)
}

void start()
