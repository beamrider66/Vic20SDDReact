import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './ui/App'
import { ProjectSessionProvider } from './state/ProjectSessionContext'
import 'flexlayout-react/style/dark.css'
import './ui/styles.css'

const rootElement = document.getElementById('root')

if (rootElement === null) {
  throw new Error('Application root element was not found')
}

createRoot(rootElement).render(
  <StrictMode>
    <ProjectSessionProvider>
      <App />
    </ProjectSessionProvider>
  </StrictMode>,
)
