import { Suspense, lazy } from 'react'
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom'
import Index from './pages/Index'
import Events from './pages/Events'
import Manifesti from './pages/Manifesti'
import Agents from './pages/Agents'
import Sarah from './pages/Sarah'
import Gandalf from './pages/Gandalf'
import NotFound from './pages/NotFound'
import PrivacyPolicy from './pages/PrivacyPolicy'
import CookiePolicy from './pages/CookiePolicy'
import ManifestoArticle from './pages/ManifestoArticle'
import { ScrollToTop } from './components/ScrollToTop'
import { IntroOnce } from './components/IntroOnce'
import { NerdMode } from './components/nerd/NerdMode'
import './index.css'

const SarahLive = lazy(() => import('./pages/SarahLive'))

function AppShell() {
  const { pathname } = useLocation()
  const isSarahLive = pathname === '/sarah-live' || pathname.startsWith('/sarah-live/')

  if (isSarahLive) {
    return (
      <Suspense
        fallback={
          <div className="min-h-screen bg-background flex items-center justify-center font-mono text-xs text-muted-foreground">
            BOOT // SARAH_LIVE…
          </div>
        }
      >
        <SarahLive />
      </Suspense>
    )
  }

  return (
    <>
      <ScrollToTop />
      <IntroOnce>
        <Routes>
          <Route path="/" element={<Index />} />
          <Route path="/eventi" element={<Events />} />
          <Route path="/manifesti" element={<Manifesti />} />
          <Route path="/manifesto" element={<Navigate to="/manifesti" replace />} />
          <Route path="/manifesto/di-chi-e-l-intelligenza" element={<ManifestoArticle />} />
          <Route path="/agenti" element={<Agents />} />
          <Route path="/sarah" element={<Sarah />} />
          <Route path="/gandalf" element={<Gandalf />} />
          <Route path="/privacy-policy" element={<PrivacyPolicy />} />
          <Route path="/cookie-policy" element={<CookiePolicy />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </IntroOnce>
      <NerdMode />
    </>
  )
}

function App() {
  return (
    <BrowserRouter>
      <AppShell />
    </BrowserRouter>
  )
}

export default App
