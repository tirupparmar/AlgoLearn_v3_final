import { useState } from 'react'
import { useAuthStore }      from '../store/authStore'
import { usePortfolioStore } from '../store/portfolioStore'

const K = {
  bg:'#0e1117', panel:'#161b27', card:'#1c2333', border:'#2a3347',
  text:'#d1d8e8', dim:'#6b7a99', green:'#26a69a', greenBg:'#0d2a28',
  red:'#ef5350', blue:'#5b8af5', amber:'#f59e0b', navy:'#0C447C'
}

const inp = {
  width: '100%', padding: '10px 14px', background: '#1c2333',
  border: `1px solid ${K.border}`, borderRadius: 6,
  color: K.text, fontSize: 14, fontFamily: 'inherit', outline: 'none',
  boxSizing: 'border-box'
}

export default function Login() {
  const [tab,       setTab]       = useState('login')
  const [username,  setUsername]  = useState('')
  const [password,  setPassword]  = useState('')
  const [name,      setName]      = useState('')
  const [email,     setEmail]     = useState('')
  const [batch,     setBatch]     = useState('PGDFT 2024-26')
  const [adminCode, setAdminCode] = useState('')
  const [showAdminField, setShowAdminField] = useState(false)
  const [msg,       setMsg]       = useState('')

  const { login, register, loading, error } = useAuthStore()
  const syncFromServer = usePortfolioStore(s => s.syncFromServer)

  async function handleLogin(e) {
    e.preventDefault()
    setMsg('')
    const result = await login(username, password)
    if (result.ok) {
      const token = useAuthStore.getState().token
      await syncFromServer(token)
    }
  }

  async function handleRegister(e) {
    e.preventDefault()
    setMsg('')
    if (password.length < 6) { setMsg('Password must be at least 6 characters'); return }
    const result = await register({ username, password, name, email, batch, adminCode: adminCode || undefined })
    if (result.ok) {
      const token = useAuthStore.getState().token
      await syncFromServer(token)
    } else {
      setMsg(result.error)
    }
  }

  return (
    <div style={{ minHeight: '100vh', background: K.bg, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: "'Inter', system-ui, sans-serif", padding: 16 }}>
      {/* Background grid */}
      <div style={{ position:'fixed', inset:0, backgroundImage:'linear-gradient(#1a2236 1px,transparent 1px),linear-gradient(90deg,#1a2236 1px,transparent 1px)', backgroundSize:'40px 40px', opacity:0.3, pointerEvents:'none' }} />

      <div style={{ position: 'relative', width: '100%', maxWidth: 440 }}>
        {/* Logo */}
        <div style={{ textAlign: 'center', marginBottom: 32 }}>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
            <div style={{ width: 36, height: 36, background: `linear-gradient(135deg, ${K.green}, ${K.blue})`, borderRadius: 8, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 18 }}>📊</div>
            <span style={{ fontSize: 22, fontWeight: 800, color: K.text, letterSpacing: '-0.02em' }}>AlgoLearn <span style={{ color: K.green }}>India</span></span>
          </div>
          <p style={{ color: K.dim, fontSize: 13, margin: 0 }}>BSE Institute · PGDFT 2024-26 · Algorithmic Trading Lab</p>
        </div>

        {/* Card */}
        <div style={{ background: K.panel, border: `1px solid ${K.border}`, borderRadius: 12, overflow: 'hidden', boxShadow: '0 24px 48px rgba(0,0,0,0.5)' }}>
          {/* Tabs */}
          <div style={{ display: 'flex', borderBottom: `1px solid ${K.border}` }}>
            {[['login','Login'],['register','Register']].map(([t,l]) => (
              <button key={t} onClick={() => { setTab(t); setMsg('') }}
                style={{ flex:1, padding:'14px 0', background:'transparent', border:'none', cursor:'pointer', fontSize:14, fontWeight:600,
                  color: tab===t ? K.blue : K.dim,
                  borderBottom: tab===t ? `2px solid ${K.blue}` : '2px solid transparent' }}>
                {l}
              </button>
            ))}
          </div>

          <div style={{ padding: 28 }}>
            {/* Error banner */}
            {(error || msg) && (
              <div style={{ background:'#2a0d0d', border:`1px solid ${K.red}40`, borderRadius:6, padding:'10px 14px', marginBottom:20, fontSize:13, color:K.red }}>
                ⚠ {error || msg}
              </div>
            )}

            {tab === 'login' ? (
              <form onSubmit={handleLogin}>
                <div style={{ marginBottom: 16 }}>
                  <label style={{ display:'block', color:K.dim, fontSize:12, marginBottom:6, textTransform:'uppercase', letterSpacing:'0.06em' }}>Username / Email</label>
                  <input style={inp} placeholder="Enter your username" value={username} onChange={e=>setUsername(e.target.value)} required autoFocus />
                </div>
                <div style={{ marginBottom: 24 }}>
                  <label style={{ display:'block', color:K.dim, fontSize:12, marginBottom:6, textTransform:'uppercase', letterSpacing:'0.06em' }}>Password</label>
                  <input style={inp} type="password" placeholder="Enter your password" value={password} onChange={e=>setPassword(e.target.value)} required />
                </div>
                <button type="submit" disabled={loading}
                  style={{ width:'100%', padding:'12px 0', background:loading ? K.border : `linear-gradient(135deg, ${K.green}, #1a8a80)`, border:'none', borderRadius:8, color:'#fff', fontSize:15, fontWeight:700, cursor:loading?'not-allowed':'pointer', letterSpacing:'0.02em' }}>
                  {loading ? '⏳ Logging in…' : '🚀 Login to Platform'}
                </button>
                <div style={{ marginTop:16, padding:12, background:K.card, borderRadius:6, fontSize:12, color:K.dim, lineHeight:1.7 }}>
                  <strong style={{ color:K.amber }}>ℹ Default Admin:</strong> username: <code style={{color:K.text}}>admin</code> | password: <code style={{color:K.text}}>admin123</code><br/>
                  Students: ask your professor for login credentials.
                </div>
              </form>
            ) : (
              <form onSubmit={handleRegister}>
                <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:12, marginBottom:12 }}>
                  <div>
                    <label style={{ display:'block', color:K.dim, fontSize:12, marginBottom:6, textTransform:'uppercase', letterSpacing:'0.06em' }}>Full Name *</label>
                    <input style={inp} placeholder="Your name" value={name} onChange={e=>setName(e.target.value)} required />
                  </div>
                  <div>
                    <label style={{ display:'block', color:K.dim, fontSize:12, marginBottom:6, textTransform:'uppercase', letterSpacing:'0.06em' }}>Username *</label>
                    <input style={inp} placeholder="Choose username" value={username} onChange={e=>setUsername(e.target.value)} required />
                  </div>
                </div>
                <div style={{ marginBottom:12 }}>
                  <label style={{ display:'block', color:K.dim, fontSize:12, marginBottom:6, textTransform:'uppercase', letterSpacing:'0.06em' }}>Email (optional)</label>
                  <input style={inp} type="email" placeholder="your@email.com" value={email} onChange={e=>setEmail(e.target.value)} />
                </div>
                <div style={{ marginBottom:12 }}>
                  <label style={{ display:'block', color:K.dim, fontSize:12, marginBottom:6, textTransform:'uppercase', letterSpacing:'0.06em' }}>Batch</label>
                  <select style={{...inp, cursor:'pointer'}} value={batch} onChange={e=>setBatch(e.target.value)}>
                    {['PGDFT 2024-26','PGDFT 2023-25','PGDFT 2025-27','Other'].map(b => <option key={b}>{b}</option>)}
                  </select>
                </div>
                <div style={{ marginBottom:12 }}>
                  <label style={{ display:'block', color:K.dim, fontSize:12, marginBottom:6, textTransform:'uppercase', letterSpacing:'0.06em' }}>Password *</label>
                  <input style={inp} type="password" placeholder="Min 6 characters" value={password} onChange={e=>setPassword(e.target.value)} required />
                </div>
                <div style={{ marginBottom:20 }}>
                  <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:6 }}>
                    <label style={{ color:K.dim, fontSize:12, textTransform:'uppercase', letterSpacing:'0.06em' }}>Admin Code (optional)</label>
                    <button type="button" onClick={()=>setShowAdminField(!showAdminField)} style={{background:'none',border:'none',color:K.blue,fontSize:11,cursor:'pointer'}}>
                      {showAdminField ? 'Hide' : 'I am a professor →'}
                    </button>
                  </div>
                  {showAdminField && (
                    <input style={inp} type="password" placeholder="Enter admin code for professor access" value={adminCode} onChange={e=>setAdminCode(e.target.value)} />
                  )}
                </div>
                <button type="submit" disabled={loading}
                  style={{ width:'100%', padding:'12px 0', background:loading ? K.border : `linear-gradient(135deg, ${K.blue}, #3a5fc4)`, border:'none', borderRadius:8, color:'#fff', fontSize:15, fontWeight:700, cursor:loading?'not-allowed':'pointer' }}>
                  {loading ? '⏳ Creating account…' : '✨ Create Account'}
                </button>
                <p style={{ textAlign:'center', color:K.dim, fontSize:12, marginTop:12 }}>
                  You'll receive <strong style={{color:K.green}}>₹10,00,000 virtual capital</strong> to practice trading.
                </p>
              </form>
            )}
          </div>
        </div>

        {/* Footer */}
        <p style={{ textAlign:'center', color:K.dim, fontSize:11, marginTop:16 }}>
          BSE Institute · AlgoLearn India v2.0 · Market data via Yahoo Finance
        </p>
      </div>
    </div>
  )
}
