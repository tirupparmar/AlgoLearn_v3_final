import { useState, useEffect, useCallback } from 'react'
import { useAuthStore } from '../store/authStore'

const BACKEND = import.meta.env.VITE_BACKEND_URL || 'http://localhost:4000'
const K = { bg:'#0e1117', panel:'#161b27', card:'#1c2333', border:'#2a3347', text:'#d1d8e8', dim:'#6b7a99', green:'#26a69a', greenBg:'#0d2a28', red:'#ef5350', redBg:'#2a0d0d', blue:'#5b8af5', amber:'#f59e0b' }
const fmt = (n) => n == null ? '—' : Number(n).toLocaleString('en-IN', { maximumFractionDigits: 0 })
const fmtC = (n) => `₹${fmt(n)}`
const INITIAL = 1_000_000

function api(path, method = 'GET', body, token) {
  return fetch(`${BACKEND}${path}`, {
    method,
    headers: { 'Content-Type':'application/json', Authorization:`Bearer ${token}` },
    ...(body ? { body: JSON.stringify(body) } : {})
  }).then(r => r.json())
}

export default function Admin() {
  const { user, token } = useAuthStore()
  const [tab,    setTab]    = useState('overview')
  const [users,  setUsers]  = useState([])
  const [board,  setBoard]  = useState([])
  const [health, setHealth] = useState(null)
  const [msg,    setMsg]    = useState('')
  const [loading,setLoading]= useState(false)

  // Create student form
  const [newUsername, setNewUsername] = useState('')
  const [newName,     setNewName]     = useState('')
  const [newEmail,    setNewEmail]    = useState('')
  const [newPassword, setNewPassword] = useState('bse2024')
  const [newBatch,    setNewBatch]    = useState('PGDFT 2024-26')

  // Bulk create
  const [bulkCSV,     setBulkCSV]    = useState('')

  // Announce
  const [announcement, setAnnouncement] = useState('')

  // Reset dialog
  const [resetTarget, setResetTarget] = useState(null)
  const [resetAmount, setResetAmount] = useState(INITIAL)

  // Session management state
  const [sessions,        setSessions]        = useState([])
  const [activeSession,   setActiveSession]   = useState(null)
  const [sessionName,     setSessionName]     = useState('Live Trading Session')
  const [sessionDuration, setSessionDuration] = useState(60)
  const [sessionCountdown,setSessionCountdown]= useState(null)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [uRes, lRes, hRes, sRes] = await Promise.all([
        api('/admin/students',    'GET', null, token),
        api('/admin/leaderboard', 'GET', null, token),
        api('/health',            'GET', null, token),
        api('/admin/sessions',    'GET', null, token),
      ])
      setUsers(uRes.students || uRes.users || [])
      setBoard(lRes.board || [])
      setHealth(hRes)
      setSessions(sRes.sessions || [])
      setActiveSession(sRes.active || null)
    } catch(e) { setMsg('Failed to load data') }
    setLoading(false)
  }, [token])

  useEffect(() => { load() }, [load])

  // Session countdown timer
  useEffect(() => {
    if (!activeSession?.endsAt || activeSession.ended) { setSessionCountdown(null); return }
    const tick = () => {
      const diff = new Date(activeSession.endsAt) - new Date()
      if (diff <= 0) { setSessionCountdown('00:00'); return }
      const m = Math.floor(diff/60000), s = Math.floor((diff%60000)/1000)
      setSessionCountdown(`${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`)
    }
    tick(); const iv = setInterval(tick, 1000); return () => clearInterval(iv)
  }, [activeSession])

  function flash(text, ok=true) {
    setMsg(text)
    setTimeout(()=>setMsg(''), 4000)
  }

  async function createStudent(e) {
    e.preventDefault()
    const res = await api('/admin/student','POST',{ username:newUsername, name:newName, email:newEmail, password:newPassword, batch:newBatch }, token)
    if (res.ok) { flash(`✅ Student ${newName} created (login: ${newUsername} / ${newPassword})`); setNewUsername(''); setNewName(''); setNewEmail(''); load() }
    else flash(`❌ ${res.error}`, false)
  }

  async function resetPortfolio(userId, cash) {
    const res = await api(`/admin/reset-portfolio/${userId}`,'POST',{ cash }, token)
    if (res.ok) { flash(`✅ Portfolio reset`); setResetTarget(null); load() }
    else flash(`❌ ${res.error}`, false)
  }

  async function toggleUser(userId) {
    const user = users.find(u=>u.id===userId)
    const res = await api(`/admin/student/${userId}`,'PUT',{ isActive: !user?.isActive }, token)
    if (res.ok) { flash(`✅ User updated`); load() }
  }

  async function deleteUser(userId, name) {
    if (!window.confirm(`Delete ${name}? This cannot be undone.`)) return
    const res = await api(`/admin/student/${userId}`,'DELETE',null,token)
    if (res.ok) { flash(`✅ User deleted`); load() }
    else flash(`❌ ${res.error}`, false)
  }

  // Session management functions
  async function createSession() {
    const res = await api('/admin/sessions/create','POST',{ name:sessionName, durationMinutes:sessionDuration }, token)
    if (res.ok) { flash('✅ Session created'); load() }
    else flash(`❌ ${res.error}`, false)
  }
  async function lockSession(id) {
    const res = await api(`/admin/sessions/${id}/lock`,'POST',null,token)
    if (res.ok) { flash('🔒 Session locked — no trading allowed'); load() }
  }
  async function unlockSession(id) {
    const res = await api(`/admin/sessions/${id}/unlock`,'POST',null,token)
    if (res.ok) { flash('🔓 Session unlocked — trading allowed'); load() }
  }
  async function endSession(id) {
    if (!window.confirm('End session and take portfolio snapshot?')) return
    const res = await api(`/admin/sessions/${id}/end`,'POST',null,token)
    if (res.ok) { flash(`✅ Session ended. Snapshot taken for ${res.snapshots?.length||0} students.`); load() }
  }

  async function resetAll() {
    if (!window.confirm(`Reset ALL student portfolios to ₹10,00,000?`)) return
    const res = await api('/admin/reset-all','POST',{ cash: INITIAL }, token)
    if (res.ok) { flash(`✅ Reset ${res.reset} student portfolios`); load() }
  }

  async function sendAnnouncement() {
    if (!announcement.trim()) return
    const res = await api('/admin/announce','POST',{ text:announcement }, token)
    if (res.ok) { flash('✅ Announcement sent'); setAnnouncement('') }
  }

  async function bulkCreate() {
    const lines = bulkCSV.trim().split('\n').filter(Boolean)
    const students = lines.map(line => {
      const parts = line.split(',').map(s=>s.trim())
      return { username:parts[0], name:parts[1]||parts[0], email:parts[2]||'' }
    }).filter(s=>s.username)
    if (!students.length) { flash('❌ No valid students found'); return }
    const res = await api('/admin/bulk-create','POST',{ students, defaultPassword:'bse2024', batch:newBatch }, token)
    if (res.ok) { flash(`✅ Created ${res.created}, skipped ${res.skipped}`); setBulkCSV(''); load() }
    else flash(`❌ ${res.error}`, false)
  }

  const students = users.filter(u => u.role==='student')
  const totalValue = students.reduce((s,u) => s+(u.totalValue||1000000), 0)
  const activeStudents = students.filter(u=>u.isActive).length

  const tabStyle = (t) => ({
    padding:'8px 16px', border:'none', cursor:'pointer', fontSize:13, fontWeight:600,
    borderRadius:6, background: tab===t ? K.blue+'22' : 'transparent',
    color: tab===t ? K.blue : K.dim
  })

  const inp = { width:'100%', padding:'8px 12px', background:K.card, border:`1px solid ${K.border}`, borderRadius:6, color:K.text, fontSize:13, fontFamily:'inherit', outline:'none', boxSizing:'border-box' }

  return (
    <div style={{ fontFamily:"'Inter',system-ui,sans-serif" }}>
      {/* Header */}
      <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:20, padding:'16px 20px', background:K.panel, borderRadius:10, border:`1px solid ${K.border}` }}>
        <div>
          <h1 style={{ margin:0, fontSize:20, fontWeight:800, color:K.text }}>🎓 Admin Dashboard</h1>
          <p style={{ margin:'4px 0 0', color:K.dim, fontSize:13 }}>Welcome, {user?.name} · BSE AlgoLearn Platform</p>
        </div>
        <div style={{ display:'flex', gap:8 }}>
          <button onClick={load} style={{ padding:'8px 16px', background:K.card, border:`1px solid ${K.border}`, borderRadius:6, color:K.text, cursor:'pointer', fontSize:13 }}>↻ Refresh</button>
        </div>
      </div>

      {/* Flash message */}
      {msg && <div style={{ marginBottom:16, padding:'10px 16px', background:msg.startsWith('✅')?K.greenBg:K.redBg, border:`1px solid ${msg.startsWith('✅')?K.green:K.red}40`, borderRadius:6, fontSize:13, color:msg.startsWith('✅')?K.green:K.red }}>{msg}</div>}

      {/* Stats row */}
      <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit, minmax(160px,1fr))', gap:12, marginBottom:20 }}>
        {[
          { label:'Total Students', value: students.length, color: K.blue },
          { label:'Active Now',     value: activeStudents, color: K.green },
          { label:'Total Trades',   value: fmt(students.reduce((s,u)=>s+(u.tradesCount||0),0)), color: K.amber },
          { label:'Market Status',  value: health?.market?.toUpperCase()||'—', color: health?.market==='open'?K.green:K.red },
          { label:'Platform Capital', value: fmtC(totalValue), color: K.text },
        ].map(s => (
          <div key={s.label} style={{ background:K.panel, border:`1px solid ${K.border}`, borderRadius:8, padding:'14px 16px' }}>
            <div style={{ color:K.dim, fontSize:11, textTransform:'uppercase', letterSpacing:'0.06em', marginBottom:6 }}>{s.label}</div>
            <div style={{ fontFamily:'monospace', fontSize:18, fontWeight:800, color:s.color }}>{s.value}</div>
          </div>
        ))}
      </div>

      {/* Tab nav */}
      <div style={{ display:'flex', gap:4, marginBottom:20, background:K.panel, padding:6, borderRadius:8, border:`1px solid ${K.border}` }}>
        {[['overview','📊 Overview'],['students','👥 Students'],['create','➕ Add Students'],['sessions','⏱ Sessions'],['announce','📢 Announcements'],['leaderboard','🏆 Leaderboard']].map(([t,l]) => (
          <button key={t} onClick={()=>setTab(t)} style={tabStyle(t)}>{l}</button>
        ))}
      </div>

      {/* ── Overview ─────────────────────────────────────────────────────── */}
      {tab==='overview' && (
        <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:16 }}>
          <div style={{ background:K.panel, border:`1px solid ${K.border}`, borderRadius:10, padding:20 }}>
            <h3 style={{ margin:'0 0 16px', color:K.text, fontSize:15 }}>📡 Backend Health</h3>
            {health ? (
              <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
                {[
                  ['Status',       health.status==='ok'?'✅ Running':'❌ Error'],
                  ['Market',       health.market?.toUpperCase()||'—'],
                  ['Price Cache',  `${health.cache} symbols loaded`],
                  ['Last Refresh', health.lastRefresh ? new Date(health.lastRefresh).toLocaleTimeString('en-IN') : '—'],
                  ['Uptime',       health.uptime ? `${Math.floor(health.uptime/60)}m ${Math.floor(health.uptime%60)}s` : '—'],
                ].map(([k,v]) => (
                  <div key={k} style={{ display:'flex', justifyContent:'space-between', padding:'6px 0', borderBottom:`1px solid ${K.border}` }}>
                    <span style={{ color:K.dim, fontSize:13 }}>{k}</span>
                    <span style={{ color:K.text, fontSize:13, fontFamily:'monospace' }}>{v}</span>
                  </div>
                ))}
              </div>
            ) : <p style={{ color:K.dim }}>Loading…</p>}
          </div>

          <div style={{ background:K.panel, border:`1px solid ${K.border}`, borderRadius:10, padding:20 }}>
            <h3 style={{ margin:'0 0 16px', color:K.text, fontSize:15 }}>⚡ Quick Actions</h3>
            <div style={{ display:'flex', flexDirection:'column', gap:10 }}>
              <button onClick={resetAll} style={{ padding:'10px 16px', background:K.redBg, border:`1px solid ${K.red}40`, borderRadius:6, color:K.red, cursor:'pointer', fontSize:13, fontWeight:600, textAlign:'left' }}>
                🔄 Reset ALL Student Portfolios → ₹10,00,000
              </button>
              <button onClick={()=>setTab('create')} style={{ padding:'10px 16px', background:K.greenBg, border:`1px solid ${K.green}40`, borderRadius:6, color:K.green, cursor:'pointer', fontSize:13, fontWeight:600, textAlign:'left' }}>
                ➕ Add New Student
              </button>
              <button onClick={()=>setTab('announce')} style={{ padding:'10px 16px', background:'#1a1f35', border:`1px solid ${K.blue}40`, borderRadius:6, color:K.blue, cursor:'pointer', fontSize:13, fontWeight:600, textAlign:'left' }}>
                📢 Send Announcement to All Students
              </button>
              <button onClick={()=>setTab('leaderboard')} style={{ padding:'10px 16px', background:'#1a1a0d', border:`1px solid ${K.amber}40`, borderRadius:6, color:K.amber, cursor:'pointer', fontSize:13, fontWeight:600, textAlign:'left' }}>
                🏆 View Live Leaderboard
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Students Table ─────────────────────────────────────────────── */}
      {tab==='students' && (
        <div style={{ background:K.panel, border:`1px solid ${K.border}`, borderRadius:10, overflow:'hidden' }}>
          <div style={{ padding:'16px 20px', borderBottom:`1px solid ${K.border}`, display:'flex', justifyContent:'space-between', alignItems:'center' }}>
            <h3 style={{ margin:0, color:K.text, fontSize:15 }}>👥 All Students ({students.length})</h3>
            <span style={{ color:K.dim, fontSize:12 }}>{activeStudents} active</span>
          </div>
          <div style={{ overflowX:'auto' }}>
            <table style={{ width:'100%', borderCollapse:'collapse', fontSize:13 }}>
              <thead>
                <tr style={{ background:K.card }}>
                  {['Name','Username','Batch','Portfolio Value','P&L','Trades','Last Login','Status','Actions'].map(h => (
                    <th key={h} style={{ padding:'10px 14px', textAlign:'left', color:K.dim, fontWeight:600, fontSize:11, textTransform:'uppercase', letterSpacing:'0.04em', whiteSpace:'nowrap' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {students.map((u,i) => {
                  const pnl = (u.totalValue||INITIAL) - INITIAL
                  return (
                    <tr key={u.id} style={{ borderBottom:`1px solid ${K.border}`, background: i%2===0?'transparent':K.card+'44', opacity:u.isActive?1:0.5 }}>
                      <td style={{ padding:'10px 14px', color:K.text, fontWeight:600 }}>{u.name}</td>
                      <td style={{ padding:'10px 14px', color:K.dim, fontFamily:'monospace' }}>{u.username}</td>
                      <td style={{ padding:'10px 14px', color:K.dim }}>{u.batch}</td>
                      <td style={{ padding:'10px 14px', fontFamily:'monospace', color:K.text }}>{fmtC(u.totalValue||INITIAL)}</td>
                      <td style={{ padding:'10px 14px', fontFamily:'monospace', color:pnl>=0?K.green:K.red, fontWeight:700 }}>{pnl>=0?'+':''}{fmtC(pnl)}</td>
                      <td style={{ padding:'10px 14px', color:K.text, fontFamily:'monospace' }}>{u.tradesCount||0}</td>
                      <td style={{ padding:'10px 14px', color:K.dim, fontSize:11 }}>{u.lastLogin ? new Date(u.lastLogin).toLocaleString('en-IN',{day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit'}) : 'Never'}</td>
                      <td style={{ padding:'10px 14px' }}>
                        <span style={{ padding:'2px 8px', borderRadius:10, fontSize:11, fontWeight:600, background:u.isActive?K.greenBg:K.redBg, color:u.isActive?K.green:K.red }}>{u.isActive?'Active':'Inactive'}</span>
                      </td>
                      <td style={{ padding:'10px 14px' }}>
                        <div style={{ display:'flex', gap:4 }}>
                          <button onClick={()=>{ setResetTarget(u); setResetAmount(INITIAL) }} style={{ padding:'3px 8px', background:K.card, border:`1px solid ${K.border}`, borderRadius:4, color:K.amber, cursor:'pointer', fontSize:11 }}>Reset ₹</button>
                          <button onClick={()=>toggleUser(u.id)} style={{ padding:'3px 8px', background:K.card, border:`1px solid ${K.border}`, borderRadius:4, color:u.isActive?K.red:K.green, cursor:'pointer', fontSize:11 }}>{u.isActive?'Block':'Unlock'}</button>
                          <button onClick={()=>deleteUser(u.id,u.name)} style={{ padding:'3px 8px', background:K.redBg, border:`1px solid ${K.red}40`, borderRadius:4, color:K.red, cursor:'pointer', fontSize:11 }}>Del</button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ── Create Students ─────────────────────────────────────────────── */}
      {tab==='create' && (
        <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:16 }}>
          {/* Single */}
          <div style={{ background:K.panel, border:`1px solid ${K.border}`, borderRadius:10, padding:20 }}>
            <h3 style={{ margin:'0 0 16px', color:K.text, fontSize:15 }}>➕ Add Single Student</h3>
            <form onSubmit={createStudent} style={{ display:'flex', flexDirection:'column', gap:12 }}>
              {[
                ['Full Name *', newName, setNewName, 'text', 'Rahul Sharma'],
                ['Username *', newUsername, setNewUsername, 'text', 'rahul123'],
                ['Email', newEmail, setNewEmail, 'email', 'rahul@bse.edu'],
                ['Default Password', newPassword, setNewPassword, 'text', 'bse2024'],
              ].map(([label, val, setter, type, ph]) => (
                <div key={label}>
                  <label style={{ display:'block', color:K.dim, fontSize:11, marginBottom:4, textTransform:'uppercase' }}>{label}</label>
                  <input style={inp} type={type} placeholder={ph} value={val} onChange={e=>setter(e.target.value)} required={label.includes('*')} />
                </div>
              ))}
              <div>
                <label style={{ display:'block', color:K.dim, fontSize:11, marginBottom:4, textTransform:'uppercase' }}>Batch</label>
                <select style={{...inp,cursor:'pointer'}} value={newBatch} onChange={e=>setNewBatch(e.target.value)}>
                  {['PGDFT 2024-26','PGDFT 2023-25','PGDFT 2025-27'].map(b=><option key={b}>{b}</option>)}
                </select>
              </div>
              <button type="submit" style={{ padding:'10px 0', background:`linear-gradient(135deg,${K.green},#1a8a80)`, border:'none', borderRadius:6, color:'#fff', fontWeight:700, cursor:'pointer', fontSize:14 }}>
                Create Student Account
              </button>
              <p style={{ color:K.dim, fontSize:12, margin:0 }}>Student gets ₹10,00,000 virtual capital automatically.</p>
            </form>
          </div>

          {/* Bulk */}
          <div style={{ background:K.panel, border:`1px solid ${K.border}`, borderRadius:10, padding:20 }}>
            <h3 style={{ margin:'0 0 16px', color:K.text, fontSize:15 }}>📋 Bulk Import (CSV)</h3>
            <p style={{ color:K.dim, fontSize:12, marginBottom:12, lineHeight:1.6 }}>
              One student per line:<br/>
              <code style={{ color:K.amber }}>username, Full Name, email@bse.edu</code>
            </p>
            <textarea
              value={bulkCSV} onChange={e=>setBulkCSV(e.target.value)}
              placeholder="rahul123, Rahul Sharma, rahul@bse.edu&#10;priya456, Priya Patel, priya@bse.edu&#10;amit789, Amit Kumar"
              style={{ ...inp, height:160, resize:'vertical', fontFamily:'monospace', fontSize:12 }} />
            <div style={{ marginTop:12, display:'flex', gap:8 }}>
              <select style={{...inp,width:'auto',flex:1,cursor:'pointer'}} value={newBatch} onChange={e=>setNewBatch(e.target.value)}>
                {['PGDFT 2024-26','PGDFT 2023-25','PGDFT 2025-27'].map(b=><option key={b}>{b}</option>)}
              </select>
              <button onClick={bulkCreate} style={{ padding:'8px 20px', background:K.blue, border:'none', borderRadius:6, color:'#fff', fontWeight:700, cursor:'pointer', fontSize:13, whiteSpace:'nowrap' }}>
                Import All
              </button>
            </div>
            <p style={{ color:K.dim, fontSize:12, marginTop:8 }}>Default password: <code style={{color:K.text}}>bse2024</code>. Students can change after login.</p>
          </div>
        </div>
      )}


      {/* ── Session Management ──────────────────────────────────────────── */}
      {tab==='sessions' && (
        <div style={{ display:'flex', flexDirection:'column', gap:16 }}>
          {/* Active session panel */}
          <div style={{ background:K.panel, border:`1px solid ${activeSession&&!activeSession.ended?K.green:K.border}`, borderRadius:10, padding:20 }}>
            <h3 style={{ margin:'0 0 16px', color:K.text, fontSize:15 }}>⏱ Active Session</h3>
            {activeSession && !activeSession.ended ? (
              <div>
                <div style={{ display:'flex', alignItems:'center', gap:16, flexWrap:'wrap', marginBottom:16 }}>
                  <div>
                    <div style={{ fontSize:22, fontWeight:800, color:K.text }}>{activeSession.name}</div>
                    <div style={{ fontSize:12, color:K.dim, marginTop:2 }}>Created by {activeSession.createdBy} · {new Date(activeSession.createdAt).toLocaleString('en-IN')}</div>
                  </div>
                  <div style={{ marginLeft:'auto', textAlign:'center' }}>
                    <div style={{ fontSize:32, fontFamily:'monospace', fontWeight:900, color:sessionCountdown==='00:00'?K.red:K.amber }}>{sessionCountdown||'--:--'}</div>
                    <div style={{ fontSize:11, color:K.dim }}>Time Remaining</div>
                  </div>
                  <div style={{ padding:'8px 16px', borderRadius:8, background:activeSession.locked?K.redBg:K.greenBg, border:`1px solid ${activeSession.locked?K.red:K.green}44` }}>
                    <div style={{ fontSize:14, fontWeight:700, color:activeSession.locked?K.red:K.green }}>{activeSession.locked?'🔒 LOCKED':'🔓 OPEN'}</div>
                    <div style={{ fontSize:11, color:K.dim }}>{activeSession.locked?'Trading paused':'Trading active'}</div>
                  </div>
                </div>
                <div style={{ display:'flex', gap:10, flexWrap:'wrap' }}>
                  {!activeSession.locked
                    ? <button onClick={()=>lockSession(activeSession.id)} style={{ padding:'10px 20px', background:K.redBg, border:`1px solid ${K.red}44`, borderRadius:6, color:K.red, cursor:'pointer', fontWeight:700, fontSize:13 }}>🔒 Lock Trading</button>
                    : <button onClick={()=>unlockSession(activeSession.id)} style={{ padding:'10px 20px', background:K.greenBg, border:`1px solid ${K.green}44`, borderRadius:6, color:K.green, cursor:'pointer', fontWeight:700, fontSize:13 }}>🔓 Unlock Trading</button>
                  }
                  <button onClick={()=>endSession(activeSession.id)} style={{ padding:'10px 20px', background:'#1a0f20', border:`1px solid #8b5cf644`, borderRadius:6, color:'#8b5cf6', cursor:'pointer', fontWeight:700, fontSize:13 }}>🏁 End Session & Snapshot</button>
                </div>
              </div>
            ) : (
              <div style={{ color:K.dim, fontSize:13 }}>No active session. Create one below to start a trading session.</div>
            )}
          </div>

          {/* Create new session */}
          <div style={{ background:K.panel, border:`1px solid ${K.border}`, borderRadius:10, padding:20 }}>
            <h3 style={{ margin:'0 0 16px', color:K.text, fontSize:15 }}>➕ Create New Session</h3>
            <div style={{ display:'flex', gap:12, flexWrap:'wrap', alignItems:'flex-end' }}>
              <div style={{ flex:1, minWidth:200 }}>
                <label style={{ display:'block', color:K.dim, fontSize:12, marginBottom:6 }}>Session Name</label>
                <input value={sessionName} onChange={e=>setSessionName(e.target.value)}
                  style={{ width:'100%', background:K.card, border:`1px solid ${K.border}`, color:K.text, padding:'8px 12px', borderRadius:6, fontSize:13, boxSizing:'border-box' }} />
              </div>
              <div>
                <label style={{ display:'block', color:K.dim, fontSize:12, marginBottom:6 }}>Duration (min)</label>
                <select value={sessionDuration} onChange={e=>setSessionDuration(+e.target.value)}
                  style={{ background:K.card, border:`1px solid ${K.border}`, color:K.text, padding:'8px 12px', borderRadius:6, fontSize:13 }}>
                  {[15,30,45,60,90,120].map(d=><option key={d} value={d}>{d} min</option>)}
                </select>
              </div>
              <button onClick={createSession}
                style={{ padding:'9px 20px', background:K.blue, border:'none', borderRadius:6, color:'#fff', fontWeight:700, cursor:'pointer', fontSize:13 }}>
                🚀 Start Session
              </button>
            </div>
          </div>

          {/* Session history */}
          <div style={{ background:K.panel, border:`1px solid ${K.border}`, borderRadius:10, overflow:'hidden' }}>
            <div style={{ padding:'14px 20px', borderBottom:`1px solid ${K.border}` }}>
              <h3 style={{ margin:0, color:K.text, fontSize:15 }}>📋 Session History</h3>
            </div>
            {sessions.length === 0 ? (
              <div style={{ padding:24, color:K.dim, fontSize:13 }}>No sessions yet.</div>
            ) : (
              sessions.slice().reverse().map(s => (
                <div key={s.id} style={{ padding:'14px 20px', borderBottom:`1px solid ${K.border}22`, display:'flex', alignItems:'center', gap:12, flexWrap:'wrap' }}>
                  <div style={{ flex:1 }}>
                    <div style={{ fontWeight:700, color:K.text, fontSize:13 }}>{s.name}</div>
                    <div style={{ fontSize:11, color:K.dim, marginTop:2 }}>
                      {new Date(s.createdAt).toLocaleString('en-IN')} · {s.durationMinutes} min · by {s.createdBy}
                    </div>
                  </div>
                  <span style={{ padding:'3px 10px', borderRadius:12, fontSize:11, fontWeight:700,
                    background:s.ended?'#1a0a20':s.locked?K.redBg:K.greenBg,
                    color:s.ended?'#8b5cf6':s.locked?K.red:K.green }}>
                    {s.ended?'ENDED':s.locked?'LOCKED':'ACTIVE'}
                  </span>
                  {s.snapshots?.length > 0 && (
                    <div style={{ fontSize:11, color:K.dim }}>📸 {s.snapshots.length} snapshots</div>
                  )}
                </div>
              ))
            )}
          </div>

          {/* Latest session snapshot */}
          {sessions.some(s=>s.ended&&s.snapshots?.length) && (() => {
            const lastEnded = sessions.slice().reverse().find(s=>s.ended&&s.snapshots?.length)
            if (!lastEnded) return null
            return (
              <div style={{ background:K.panel, border:`1px solid #8b5cf644`, borderRadius:10, overflow:'hidden' }}>
                <div style={{ padding:'14px 20px', borderBottom:`1px solid ${K.border}` }}>
                  <h3 style={{ margin:0, color:'#8b5cf6', fontSize:15 }}>📸 Last Session Snapshot — {lastEnded.name}</h3>
                </div>
                <div style={{ overflowX:'auto' }}>
                  <table style={{ width:'100%', borderCollapse:'collapse', fontSize:13 }}>
                    <thead><tr style={{ background:K.card }}>
                      {['Rank','Name','Portfolio Value','P&L','Trades'].map(h=>(
                        <th key={h} style={{ padding:'10px 16px', textAlign:'left', color:K.dim, fontSize:11, textTransform:'uppercase' }}>{h}</th>
                      ))}
                    </tr></thead>
                    <tbody>
                      {lastEnded.snapshots.map((u,i)=>(
                        <tr key={u.id} style={{ borderBottom:`1px solid ${K.border}22` }}>
                          <td style={{ padding:'10px 16px', color:i===0?K.amber:K.dim, fontWeight:800 }}>{i===0?'🥇':i===1?'🥈':i===2?'🥉':i+1}</td>
                          <td style={{ padding:'10px 16px', color:K.text, fontWeight:600 }}>{u.name}</td>
                          <td style={{ padding:'10px 16px', fontFamily:'monospace', color:K.text }}>{`₹${u.totalValue.toLocaleString('en-IN',{maximumFractionDigits:0})}`}</td>
                          <td style={{ padding:'10px 16px', fontFamily:'monospace', color:u.pnl>=0?K.green:K.red, fontWeight:700 }}>{u.pnl>=0?'+':''}{`₹${u.pnl.toLocaleString('en-IN',{maximumFractionDigits:0})}`}</td>
                          <td style={{ padding:'10px 16px', color:K.dim }}>{u.tradesCount}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )
          })()}
        </div>
      )}

      {/* ── Announcements ───────────────────────────────────────────────── */}
      {tab==='announce' && (
        <div style={{ background:K.panel, border:`1px solid ${K.border}`, borderRadius:10, padding:20, maxWidth:600 }}>
          <h3 style={{ margin:'0 0 16px', color:K.text, fontSize:15 }}>📢 Send Announcement</h3>
          <p style={{ color:K.dim, fontSize:13, marginBottom:12 }}>Students will see this message when they log in or click the bell icon.</p>
          <textarea
            value={announcement} onChange={e=>setAnnouncement(e.target.value)}
            placeholder="e.g. 'Trading session for AT-07 starts tomorrow 10 AM. Please review momentum strategies before class.'"
            style={{ ...inp, height:100, resize:'vertical', marginBottom:12 }} />
          <button onClick={sendAnnouncement} disabled={!announcement.trim()}
            style={{ padding:'10px 24px', background:announcement.trim()?K.blue:K.border, border:'none', borderRadius:6, color:'#fff', fontWeight:700, cursor:'pointer', fontSize:14 }}>
            📤 Send to All Students
          </button>
        </div>
      )}

      {/* ── Leaderboard ─────────────────────────────────────────────────── */}
      {tab==='leaderboard' && (
        <div style={{ background:K.panel, border:`1px solid ${K.border}`, borderRadius:10, overflow:'hidden' }}>
          <div style={{ padding:'16px 20px', borderBottom:`1px solid ${K.border}` }}>
            <h3 style={{ margin:0, color:K.text, fontSize:15 }}>🏆 Live Leaderboard</h3>
          </div>
          <table style={{ width:'100%', borderCollapse:'collapse', fontSize:13 }}>
            <thead>
              <tr style={{ background:K.card }}>
                {['Rank','Name','Batch','Portfolio Value','P&L','Trades','Last Active'].map(h => (
                  <th key={h} style={{ padding:'10px 16px', textAlign:'left', color:K.dim, fontSize:11, textTransform:'uppercase', letterSpacing:'0.04em' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {board.map((u,i) => (
                <tr key={u.id} style={{ borderBottom:`1px solid ${K.border}` }}>
                  <td style={{ padding:'12px 16px', color: i===0?K.amber:i===1?K.dim:K.dim, fontWeight:800, fontSize:16 }}>{i===0?'🥇':i===1?'🥈':i===2?'🥉':i+1}</td>
                  <td style={{ padding:'12px 16px', color:K.text, fontWeight:600 }}>{u.name}</td>
                  <td style={{ padding:'12px 16px', color:K.dim, fontSize:12 }}>{u.batch}</td>
                  <td style={{ padding:'12px 16px', fontFamily:'monospace', color:K.text, fontWeight:700 }}>{fmtC(u.totalValue)}</td>
                  <td style={{ padding:'12px 16px', fontFamily:'monospace', color:u.pnl>=0?K.green:K.red, fontWeight:700 }}>{u.pnl>=0?'+':''}{fmtC(u.pnl)}</td>
                  <td style={{ padding:'12px 16px', color:K.text, fontFamily:'monospace' }}>{u.tradesCount}</td>
                  <td style={{ padding:'12px 16px', color:K.dim, fontSize:12 }}>{u.lastLogin ? new Date(u.lastLogin).toLocaleString('en-IN',{day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit'}) : 'Never'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* ── Reset Dialog ────────────────────────────────────────────────── */}
      {resetTarget && (
        <div style={{ position:'fixed', inset:0, background:'rgba(0,0,0,0.7)', display:'flex', alignItems:'center', justifyContent:'center', zIndex:1000 }}>
          <div style={{ background:K.panel, border:`1px solid ${K.border}`, borderRadius:12, padding:28, width:380, boxShadow:'0 24px 48px rgba(0,0,0,0.5)' }}>
            <h3 style={{ margin:'0 0 8px', color:K.text }}>Reset Portfolio</h3>
            <p style={{ color:K.dim, fontSize:13, marginBottom:16 }}>Reset <strong style={{color:K.text}}>{resetTarget.name}</strong>'s portfolio. All holdings and trades will be cleared.</p>
            <label style={{ display:'block', color:K.dim, fontSize:12, marginBottom:6 }}>New Balance (₹)</label>
            <input style={{...inp,marginBottom:16}} type="number" value={resetAmount} onChange={e=>setResetAmount(+e.target.value)} min="10000" max="10000000" step="100000" />
            <div style={{ display:'flex', gap:10 }}>
              <button onClick={()=>resetPortfolio(resetTarget.id, resetAmount)}
                style={{ flex:1, padding:'10px 0', background:K.green, border:'none', borderRadius:6, color:'#fff', fontWeight:700, cursor:'pointer' }}>
                ✅ Confirm Reset
              </button>
              <button onClick={()=>setResetTarget(null)}
                style={{ flex:1, padding:'10px 0', background:K.card, border:`1px solid ${K.border}`, borderRadius:6, color:K.dim, cursor:'pointer' }}>
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
