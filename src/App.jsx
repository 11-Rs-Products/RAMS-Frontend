import { lazy, Suspense, useEffect, useState } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { LibraryProvider } from './providers'
import { useLibrary, useSession } from './state'
import Home from './pages/Home'
import Workspace from './pages/Workspace'
import Help from './pages/Help'
import Shelf from './parts/Shelf'
import SignIn from './parts/SignIn'
import { Icon, Mark } from './ui/Icon'

const Admin = lazy(() => import('./pages/Admin'))

export default function App() {
  const { user, ready, offline, retry, isAdmin } = useSession()
  const [shelfOpen, setShelfOpen] = useState(false)
  const location = useLocation()
  const [shownAt, setShownAt] = useState(location.key)
  if (shownAt !== location.key) { // moving to another page closes the drawer on small screens
    setShownAt(location.key)
    setShelfOpen(false)
  }

  useEffect(() => {
    if (!shelfOpen) return
    const close = (event) => event.key === 'Escape' && setShelfOpen(false)
    window.addEventListener('keydown', close)
    return () => window.removeEventListener('keydown', close)
  }, [shelfOpen])

  if (!ready) return <div className="splash" role="status" aria-label="Loading"><Mark size={40} /></div>
  if (offline) {
    return (
      <div className="splash">
        <Mark size={40} />
        <h1>RAMS isn’t answering</h1>
        <p>The server may be waking up, which can take a minute. This page opens by itself once it’s back.</p>
        <button type="button" className="button" onClick={retry}>Try now</button>
      </div>
    )
  }
  return (
    <LibraryProvider key={user?.id ?? 'visitor'} user={user}>
      <div className={user ? 'app' : 'app app-visitor'}>
        {user && (
          <>
            <button className="icon-button shelf-toggle" aria-label="Open your sources" aria-expanded={shelfOpen} onClick={() => setShelfOpen(true)}>
              <Icon name="menu" />
            </button>
            <Shelf open={shelfOpen} onClose={() => setShelfOpen(false)} />
          </>
        )}
        <Suspense fallback={null}>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/help" element={<Help />} />
            <Route path="/admin" element={isAdmin ? <Admin /> : <Navigate to="/" replace />} />
            <Route path="/:kind/:id" element={user ? <Workspace /> : <Navigate to="/" replace />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </div>
      <Lost />
      <SignIn />
    </LibraryProvider>
  )
}

function Lost() {
  const { lost } = useLibrary()
  return lost ? <p className="lost" role="status"><span className="pulse" />Lost contact with RAMS. Trying again.</p> : null
}
