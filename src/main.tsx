import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { ErrorBoundary } from './components/ui/ErrorBoundary.tsx'
import { startTheme } from './app/theme.ts'
import { startAccounts } from './account/accountStore.ts'
import { startAnalytics } from './app/analytics.ts'

startTheme()
startAccounts()
startAnalytics()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
)
