import { StrictMode, Suspense, lazy } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/inter/400.css'
import '@fontsource/inter/500.css'
import '@fontsource/inter/600.css'
import '@fontsource/space-grotesk/500.css'
import '@fontsource/space-grotesk/600.css'
import './index.css'
import App from './App'

// Mode orateur : seconde fenêtre ouverte depuis la soutenance (?orateur), synchronisée avec elle.
const Orateur = lazy(() => import('./soutenance/Orateur'))
const orateur = new URLSearchParams(window.location.search).has('orateur')

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {orateur ? (
      <Suspense fallback={null}>
        <Orateur />
      </Suspense>
    ) : (
      <App />
    )}
  </StrictMode>,
)
