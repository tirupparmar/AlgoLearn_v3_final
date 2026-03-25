import { useState, useEffect, useRef } from 'react'
import { NavLink, useNavigate } from 'react-router-dom'
import { usePortfolioStore } from '../store/portfolioStore'
import { useMarketStore }    from '../store/marketStore'
import { useAuthStore }      from '../store/authStore'

const K = { bg:'#0d1420', border:'#1e2d45', text:'#d1d8e8', dim:'#6b7a99', green:'#26a69a', red:'#ef5350', blue:'#5b8af5', amber:'#f59e0b', panel:'#161b27', card:'#1c2333' }
const BACKEND = import.meta.env.VITE_BACKEND_URL || 'http://localhost:4000'
const fmt  = n => n == null ? '—' : Number(n).toLocaleString('en-IN', { minimumFractionDigits:2, maximumFractionDigits:2 })
const fmtC = n => `₹${fmt(n)}`

export default function Navbar() {
  const navigate = useNavigate()
  const cash      = usePortfolioStore(s => s.cash)
  const holdings  = usePortfolioStore(s => s.holdings)
  const prices    = useMarketStore(s => s.prices)
  const indices   = useMarketStore(s => s.indices)
  const marketStatus   = useMarketStore(s => s.marketStatus)
  const lastDataSource = useMarketStore(s => s.lastDataSource)
  const { user, logout, isAdmin } = useAuthStore()
  const [showUser,   setShowUser]   = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [announcements, setAnnouncements] = useState([])
  const [showAnnounce,  setShowAnnounce]  = useState(false)
  const [istTime, setIstTime] = useState('')
  const [activeSession, setActiveSession] = useState(null)
  const token = useAuthStore(s => s.token)
  const menuRef = useRef(null)

  useEffect(() => {
    const tick = () => {
      const ist = new Date(new Date().toLocaleString('en-US',{timeZone:'Asia/Kolkata'}))
      setIstTime(ist.toLocaleTimeString('en-IN',{hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:false}))
    }
    tick(); const iv = setInterval(tick, 1000); return () => clearInterval(iv)
  }, [])

  useEffect(() => {
    if (!token) return
    fetch(`${BACKEND}/api/announcements`, { headers:{Authorization:`Bearer ${token}`} })
      .then(r=>r.json()).then(d=>setAnnouncements(d.announcements||[])).catch(()=>{})
    fetch(`${BACKEND}/api/session`, { headers:{Authorization:`Bearer ${token}`} })
      .then(r=>r.json()).then(d=>setActiveSession(d.active||null)).catch(()=>{})
  }, [token])

  // Close dropdown on outside click
  useEffect(() => {
    const handler = e => { if (menuRef.current && !menuRef.current.contains(e.target)) { setShowUser(false); setShowAnnounce(false) } }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [])

  const invested  = Object.entries(holdings).reduce((sum,[sym,h]) => sum + h.qty*(prices[sym]||h.avgPrice), 0)
  const total     = cash + invested
  const pnl       = total - 1_000_000
  const pnlUp     = pnl >= 0
  const statusColor = marketStatus==='open' ? K.green : marketStatus==='pre-open' ? K.amber : K.dim
  const statusLabel = { open:'● LIVE', 'pre-open':'◎ PRE', closed:'○ CLOSED' }[marketStatus] || '○ CLOSED'

  const LINKS = [
    { to:'/',            label:'Dashboard', icon:'📊' },
    { to:'/market',      label:'Market',    icon:'📈' },
    { to:'/indicators',  label:'Indicators',icon:'🔬' },
    { to:'/strategy',    label:'Strategy',  icon:'⚙️' },
    { to:'/trading',     label:'Trading',   icon:'💹' },
    { to:'/arbitrage',   label:'Arb & HFT', icon:'⚡' },
    { to:'/options',     label:'Options',   icon:'📊' },
    { to:'/leaderboard', label:'Leaderboard',icon:'🏆' },
    { to:'/profile',     label:'Profile',   icon:'👤' },
    ...(isAdmin() ? [{ to:'/admin', label:'Admin', icon:'🛡', admin:true }] : []),
  ]

  return (
    <nav style={{ background:K.bg, borderBottom:`1px solid ${K.border}`, position:'sticky', top:0, zIndex:200 }}>
      {/* Session lock banner */}
      {activeSession?.locked && (
        <div style={{ background:'#7c1d1d', color:'#fca5a5', padding:'4px 16px', fontSize:12, textAlign:'center', fontWeight:600 }}>
          🔒 Trading Locked — Admin has paused the session: {activeSession.name}
        </div>
      )}

      {/* Ticker strip */}
      <div style={{ display:'flex', alignItems:'center', gap:12, padding:'4px 16px', borderBottom:`1px solid ${K.border}`, fontSize:12, overflowX:'auto', whiteSpace:'nowrap' }}>
        <span style={{ fontWeight:800, color:K.blue, fontSize:13, flexShrink:0, letterSpacing:'0.02em' }}>
          AlgoLearn<span style={{color:K.green}}>India</span>
        </span>
        {Object.values(indices).map(idx => (
          <span key={idx.name} style={{ display:'flex', alignItems:'center', gap:4, flexShrink:0 }}>
            <span style={{ color:K.dim, fontSize:11 }}>{idx.name}</span>
            <span style={{ fontFamily:'monospace', fontWeight:700, color:K.text }}>{(idx.value||0).toLocaleString('en-IN',{maximumFractionDigits:2})}</span>
            <span style={{ fontSize:11, color:(idx.changePct||0)>=0?K.green:K.red }}>
              {(idx.changePct||0)>=0?'+':''}{(idx.changePct||0).toFixed(2)}%
            </span>
          </span>
        ))}
        <span style={{ marginLeft:'auto', display:'flex', alignItems:'center', gap:10, flexShrink:0 }}>
          <span style={{ color:statusColor, fontSize:11, fontWeight:700 }}>{statusLabel}</span>
          <span style={{ color:K.dim, fontSize:11, fontFamily:'monospace' }}>{istTime} IST</span>
          <span style={{ color:lastDataSource==='live'?K.green:K.amber, fontSize:10 }}>
            {lastDataSource==='live'?'● LIVE DATA':'◎ SIMULATION'}
          </span>
        </span>
      </div>

      {/* Main nav bar */}
      <div style={{ display:'flex', alignItems:'center', padding:'0 16px', height:48 }}>
        {/* Desktop nav links */}
        <div className="desktop-nav" style={{ display:'flex', alignItems:'center', gap:2, flex:1, overflowX:'auto' }}>
          {LINKS.map(l => (
            <NavLink key={l.to} to={l.to} end={l.to==='/'} style={({ isActive }) => ({
              padding:'6px 10px', borderRadius:6, fontSize:13, fontWeight:600, textDecoration:'none', transition:'all 0.15s', whiteSpace:'nowrap',
              color: isActive ? '#fff' : K.dim,
              background: isActive ? (l.admin ? '#7c3aed22' : '#1e3a5f') : 'transparent',
              borderBottom: isActive ? `2px solid ${l.admin?'#8b5cf6':K.blue}` : '2px solid transparent'
            })}>
              <span style={{marginRight:4}}>{l.icon}</span>{l.label}
            </NavLink>
          ))}
        </div>

        {/* Portfolio mini summary */}
        <div style={{ display:'flex', alignItems:'center', gap:12, marginLeft:'auto', flexShrink:0 }} ref={menuRef}>
          <div className="portfolio-mini" style={{ display:'flex', flexDirection:'column', alignItems:'flex-end' }}>
            <span style={{ fontSize:11, color:K.dim }}>Portfolio</span>
            <span style={{ fontSize:13, fontFamily:'monospace', fontWeight:700, color:K.text }}>{fmtC(total)}</span>
          </div>
          <div style={{ display:'flex', flexDirection:'column', alignItems:'flex-end' }}>
            <span style={{ fontSize:10, color:K.dim }}>P&L</span>
            <span style={{ fontSize:12, fontFamily:'monospace', fontWeight:700, color:pnlUp?K.green:K.red }}>
              {pnlUp?'+':''}{fmtC(pnl)}
            </span>
          </div>

          {/* Announcements bell */}
          {announcements.length > 0 && (
            <button onClick={() => setShowAnnounce(!showAnnounce)} style={{ background:'none', border:'none', cursor:'pointer', position:'relative', padding:4 }}>
              <span style={{ fontSize:18 }}>🔔</span>
              <span style={{ position:'absolute', top:0, right:0, background:K.red, color:'#fff', borderRadius:'50%', width:14, height:14, fontSize:9, display:'flex', alignItems:'center', justifyContent:'center', fontWeight:700 }}>{announcements.length}</span>
            </button>
          )}
          {showAnnounce && (
            <div style={{ position:'absolute', top:80, right:60, background:K.card, border:`1px solid ${K.border}`, borderRadius:8, padding:12, width:300, zIndex:300, boxShadow:'0 8px 32px rgba(0,0,0,0.4)' }}>
              <div style={{ fontSize:12, fontWeight:700, color:K.text, marginBottom:8 }}>📢 Announcements</div>
              {announcements.map(a => (
                <div key={a.id} style={{ padding:'6px 0', borderBottom:`1px solid ${K.border}`, fontSize:11 }}>
                  <div style={{ color:K.text }}>{a.text}</div>
                  <div style={{ color:K.dim, fontSize:10, marginTop:2 }}>— {a.from} · {new Date(a.time).toLocaleString('en-IN')}</div>
                </div>
              ))}
            </div>
          )}

          {/* User menu */}
          <button onClick={()=>setShowUser(!showUser)} style={{ background:K.panel, border:`1px solid ${K.border}`, borderRadius:8, padding:'6px 12px', cursor:'pointer', display:'flex', alignItems:'center', gap:8, color:K.text, fontSize:13 }}>
            <span style={{ width:28, height:28, borderRadius:'50%', background:'linear-gradient(135deg,#5b8af5,#26a69a)', display:'flex', alignItems:'center', justifyContent:'center', fontSize:14, fontWeight:700 }}>
              {(user?.name||'U')[0].toUpperCase()}
            </span>
            <span className="hide-mobile" style={{ maxWidth:100, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{user?.name}</span>
            <span style={{ fontSize:10, color:K.dim }}>▼</span>
          </button>
          {showUser && (
            <div style={{ position:'absolute', top:80, right:16, background:K.card, border:`1px solid ${K.border}`, borderRadius:8, padding:8, width:200, zIndex:300, boxShadow:'0 8px 32px rgba(0,0,0,0.4)' }}>
              <div style={{ padding:'8px 12px', borderBottom:`1px solid ${K.border}` }}>
                <div style={{ fontSize:13, fontWeight:700, color:K.text }}>{user?.name}</div>
                <div style={{ fontSize:11, color:K.dim }}>{user?.batch}</div>
                <div style={{ fontSize:10, color:isAdmin()?'#8b5cf6':K.amber, marginTop:2, fontWeight:600, textTransform:'uppercase' }}>{user?.role}</div>
              </div>
              <button onClick={()=>{navigate('/profile');setShowUser(false)}} style={{ width:'100%', background:'none', border:'none', padding:'8px 12px', textAlign:'left', color:K.text, cursor:'pointer', fontSize:13, borderRadius:4, display:'block' }}>👤 My Profile</button>
              <button onClick={()=>{logout();navigate('/login')}} style={{ width:'100%', background:'none', border:'none', padding:'8px 12px', textAlign:'left', color:K.red, cursor:'pointer', fontSize:13, borderRadius:4, display:'block' }}>↩ Logout</button>
            </div>
          )}

          {/* Hamburger */}
          <button className="hamburger-btn" onClick={()=>setMobileOpen(!mobileOpen)} style={{ display:'none', background:'none', border:'none', cursor:'pointer', padding:6, color:K.text, fontSize:22 }}>
            {mobileOpen ? '✕' : '☰'}
          </button>
        </div>
      </div>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div style={{ background:K.panel, borderTop:`1px solid ${K.border}`, padding:8 }} className="mobile-drawer">
          {LINKS.map(l => (
            <NavLink key={l.to} to={l.to} end={l.to==='/'} onClick={()=>setMobileOpen(false)}
              style={({ isActive }) => ({
                display:'block', padding:'12px 16px', borderRadius:6, textDecoration:'none',
                color: isActive ? '#fff' : K.dim,
                background: isActive ? '#1e3a5f' : 'transparent',
                fontSize:15, fontWeight:600, marginBottom:2
              })}>
              {l.icon} {l.label}
            </NavLink>
          ))}
          <div style={{ borderTop:`1px solid ${K.border}`, marginTop:8, padding:'12px 16px' }}>
            <div style={{ fontSize:12, color:K.dim }}>{user?.name} · {user?.batch}</div>
            <button onClick={()=>{logout();navigate('/login');setMobileOpen(false)}} style={{ marginTop:8, color:K.red, background:'none', border:`1px solid ${K.red}22`, borderRadius:6, padding:'6px 12px', cursor:'pointer', fontSize:13 }}>↩ Logout</button>
          </div>
        </div>
      )}

      <style>{`
        @media (max-width: 768px) {
          .desktop-nav { display: none !important; }
          .hamburger-btn { display: block !important; }
          .hide-mobile { display: none !important; }
          .portfolio-mini { display: none !important; }
        }
      `}</style>
    </nav>
  )
}
