import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { useEffect } from 'react'
import Navbar      from './components/Navbar'
import Dashboard   from './pages/Dashboard'
import Market      from './pages/Market'
import Indicators  from './pages/Indicators'
import Strategy    from './pages/Strategy'
import Trading     from './pages/Trading'
import Arbitrage   from './pages/Arbitrage'
import Leaderboard from './pages/Leaderboard'
import Login       from './pages/Login'
import Admin       from './pages/Admin'
import Profile     from './pages/Profile'
import Options     from './pages/Options'
import { useMarketStore }    from './store/marketStore'
import { useAuthStore }      from './store/authStore'
import { usePortfolioStore } from './store/portfolioStore'

function Protected({ children, adminOnly = false }) {
  const { isLoggedIn, isAdmin } = useAuthStore()
  if (!isLoggedIn()) return <Navigate to="/login" replace />
  if (adminOnly && !isAdmin()) return <Navigate to="/" replace />
  return children
}

export default function App() {
  const { initPrices, startTicks, stopTicks } = useMarketStore()
  const { isLoggedIn } = useAuthStore()
  const syncFromServer = usePortfolioStore(s => s.syncFromServer)
  const token          = useAuthStore(s => s.token)

  useEffect(() => {
    initPrices()
    startTicks()
    return () => stopTicks()
  }, [])

  useEffect(() => {
    if (token) syncFromServer(token)
  }, [token])

  return (
    <BrowserRouter basename="/">
      <div style={{ minHeight: '100vh', background: '#0e1117' }}>
        {isLoggedIn() && <Navbar />}
        <main style={{ maxWidth: 1600, margin: '0 auto', padding: isLoggedIn() ? '20px 16px' : '0' }}>
          <Routes>
            <Route path="/login" element={isLoggedIn() ? <Navigate to="/" replace /> : <Login />} />
            <Route path="/"            element={<Protected><Dashboard /></Protected>} />
            <Route path="/market"      element={<Protected><Market /></Protected>} />
            <Route path="/indicators"  element={<Protected><Indicators /></Protected>} />
            <Route path="/strategy"    element={<Protected><Strategy /></Protected>} />
            <Route path="/trading"     element={<Protected><Trading /></Protected>} />
            <Route path="/arbitrage"   element={<Protected><Arbitrage /></Protected>} />
            <Route path="/leaderboard" element={<Protected><Leaderboard /></Protected>} />
            <Route path="/profile"     element={<Protected><Profile /></Protected>} />
            <Route path="/options"     element={<Protected><Options /></Protected>} />
            <Route path="/admin"       element={<Protected adminOnly><Admin /></Protected>} />
            <Route path="*"            element={<Navigate to={isLoggedIn() ? '/' : '/login'} replace />} />
          </Routes>
        </main>
      </div>
    </BrowserRouter>
  )
}
