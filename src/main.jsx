import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import '@fontsource-variable/schibsted-grotesk'
import '@fontsource-variable/literata'
import '@fontsource-variable/literata/wght-italic.css'
import './styles/base.css'
import './styles/app.css'
import App from './App'
import { SessionProvider } from './providers'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <SessionProvider>
        <App />
      </SessionProvider>
    </BrowserRouter>
  </StrictMode>,
)
