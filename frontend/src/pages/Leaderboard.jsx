// ─────────────────────────────────────────────────────────────────────────────
// AlgoLearn India — Leaderboard (Phase 5) — Server-synced
// ─────────────────────────────────────────────────────────────────────────────
import { useState, useMemo, useEffect } from 'react'
import { useLeaderboardStore } from '../store/leaderboardStore'
import { usePortfolioStore }   from '../store/portfolioStore'
import { useMarketStore }      from '../store/marketStore'
import { useAuthStore }        from '../store/authStore'

const BACKEND = import.meta.env.VITE_BACKEND_URL || 'http://localhost:4000'
const K = { bg:'#0e1117', panel:'#161b27', card:'#1c2333', hover:'#222d42', border:'#2a3347', text:'#d1d8e8', dim:'#6b7a99', muted:'#3a4560', green:'#26a69a', greenBg:'#0d2a28', red:'#ef5350', redBg:'#2a0d0d', blue:'#5b8af5', amber:'#f59e0b', purple:'#a78bfa', navy:'#0C447C' }
const fmt  = (n, d=2) => n == null ? '—' : Number(n).toLocaleString('en-IN', { minimumFractionDigits:d, maximumFractionDigits:d })
const fmtP = n => `${n>=0?'+':''}${Number(n).toFixed(2)}%`
const MEDALS = ['🥇','🥈','🥉']

const DEMO_ENTRIES = [
  { name:'Rahul Sharma',  portfolioValue:1087450, pnl:87450,  pnlPct:8.74,  trades:23, winRate:65.2, sharpe:1.82 },
  { name:'Priya Nair',    portfolioValue:1062300, pnl:62300,  pnlPct:6.23,  trades:18, winRate:61.1, sharpe:1.54 },
  { name:'Arjun Mehta',   portfolioValue:1048900, pnl:48900,  pnlPct:4.89,  trades:31, winRate:58.1, sharpe:1.21 },
  { name:'Sneha Iyer',    portfolioValue:1034200, pnl:34200,  pnlPct:3.42,  trades:14, winRate:71.4, sharpe:1.38 },
  { name:'Vikram Singh',  portfolioValue:1028700, pnl:28700,  pnlPct:2.87,  trades:42, winRate:52.4, sharpe:0.98 },
]

export default function Leaderboard() {
  const { myName, setMyName, entries, submitScore, getMyRank } = useLeaderboardStore()
  const { cash, holdings, trades } = usePortfolioStore()
  const prices  = useMarketStore(s => s.prices)
  const [nameInput, setNameInput] = useState('')
  const [tab, setTab] = useState('board')
  const [sortBy, setSortBy] = useState('pnlPct')
  const [serverBoard, setServerBoard] = useState([])
  const [serverLoading, setServerLoading] = useState(false)
  const { token } = useAuthStore()

  // Pull server leaderboard
  useEffect(()=>{
    if(!token) return
    setServerLoading(true)
    fetch(`${BACKEND}/leaderboard`,{headers:{Authorization:`Bearer ${token}`}})
      .then(r=>r.json())
      .then(d=>{
        if(d.board) setServerBoard(d.board.map(u=>({
          name:u.name, portfolioValue:u.totalValue, pnl:u.pnl,
          pnlPct:(u.pnl/1000000)*100, trades:u.tradesCount, batch:u.batch,
          winRate:null, sharpe:null
        })))
      })
      .catch(()=>{})
      .finally(()=>setServerLoading(false))
    const iv=setInterval(()=>{
      fetch(`${BACKEND}/leaderboard`,{headers:{Authorization:`Bearer ${token}`}})
        .then(r=>r.json()).then(d=>{ if(d.board) setServerBoard(d.board.map(u=>({name:u.name,portfolioValue:u.totalValue,pnl:u.pnl,pnlPct:(u.pnl/1000000)*100,trades:u.tradesCount,batch:u.batch,winRate:null,sharpe:null}))) }).catch(()=>{})
    },30_000)
    return ()=>clearInterval(iv)
  },[token])

  const invested = Object.entries(holdings).reduce((sum, [sym, h]) => sum + h.qty * (prices[sym] || h.avgPrice), 0)
  const total    = cash + invested
  const pnl      = total - 1_000_000
  const pnlPct   = (pnl / 1_000_000 * 100)
  const myRank   = getMyRank()
  const sellTrades = trades.filter(t => t.type === 'SELL' && t.pnl != null)
  const winRate  = sellTrades.length > 0 ? (sellTrades.filter(t => t.pnl > 0).length / sellTrades.length * 100) : 0

  // Combine real entries + server entries + demo entries
  const allEntries = useMemo(() => {
    // Server data takes priority
    if(serverBoard.length>0) return [...serverBoard].sort((a,b)=>b[sortBy]-a[sortBy])
    const realNames = new Set(entries.map(e => e.name))
    const demo      = DEMO_ENTRIES.filter(d => !realNames.has(d.name))
    return [...entries, ...demo].sort((a, b) => b[sortBy] - a[sortBy])
  }, [entries, serverBoard, sortBy])

  const handleSubmit = () => {
    if (!myName) return
    submitScore({ portfolioValue: total, pnl, pnlPct, trades: trades.length, winRate, sharpe: 1.0 })
  }

  const myEntry     = allEntries.find(e => e.name === myName)
  const myFinalRank = allEntries.findIndex(e => e.name === myName) + 1

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Header */}
      <div style={{ background: 'linear-gradient(135deg, #0C447C 0%, #1a3d6e 100%)', borderRadius: 10, padding: '18px 22px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <h1 style={{ fontSize: 22, fontWeight: 800, color: 'white', margin: 0 }}>🏆 Class Leaderboard</h1>
            <p style={{ fontSize: 12, color: '#a0c4f8', marginTop: 3 }}>PGDFT 2024-26 · Sessions AT18–AT20 · Ranked by Portfolio Return %</p>
          </div>
          {myName && myFinalRank > 0 && (
            <div style={{ textAlign: 'center', background: 'rgba(255,255,255,0.1)', borderRadius: 10, padding: '12px 20px' }}>
              <div style={{ fontSize: 11, color: '#a0c4f8' }}>Your Rank</div>
              <div style={{ fontSize: 36, fontWeight: 900, color: 'white', fontFamily: 'monospace' }}>#{myFinalRank}</div>
              <div style={{ fontSize: 12, color: myEntry?.pnlPct >= 0 ? '#26a69a' : '#ef5350', fontWeight: 700 }}>
                {myEntry ? fmtP(myEntry.pnlPct) : '—'}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* My portfolio card */}
      <div style={{ background: K.card, border: `1px solid ${K.border}`, borderRadius: 8, padding: '16px 20px' }}>
        <div style={{ fontSize: 10, fontWeight: 800, color: K.dim, marginBottom: 12, letterSpacing: '0.08em' }}>YOUR PERFORMANCE</div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 12 }}>
          {[
            { l:'Portfolio Value', v:`₹${fmt(total, 0)}`, c:K.text },
            { l:'Total Return',    v:fmtP(pnlPct),        c:pnl>=0?K.green:K.red },
            { l:'Total Trades',    v:trades.length,        c:K.text },
            { l:'Win Rate',        v:`${winRate.toFixed(1)}%`, c:winRate>=55?K.green:winRate>=40?K.amber:K.red },
            { l:'P&L',             v:`${pnl>=0?'+':''}₹${fmt(Math.abs(pnl), 0)}`, c:pnl>=0?K.green:K.red },
          ].map((s, i) => (
            <div key={i} style={{ background: K.panel, borderRadius: 6, padding: '10px 12px', textAlign: 'center' }}>
              <div style={{ fontSize: 10, color: K.dim, marginBottom: 4 }}>{s.l}</div>
              <div style={{ fontFamily: 'monospace', fontWeight: 800, fontSize: 16, color: s.c }}>{s.v}</div>
            </div>
          ))}
        </div>

        <div style={{ marginTop: 14, display: 'flex', gap: 10, alignItems: 'center' }}>
          {!myName ? (
            <>
              <input value={nameInput} onChange={e => setNameInput(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && nameInput && setMyName(nameInput)}
                placeholder="Enter your name to join leaderboard…"
                style={{ background: K.panel, border: `1px solid ${K.border}`, borderRadius: 5, padding: '8px 12px', color: K.text, fontSize: 13, outline: 'none', width: 280 }} />
              <button onClick={() => nameInput && setMyName(nameInput)}
                style={{ padding: '8px 18px', background: K.navy, border: 'none', borderRadius: 5, color: 'white', fontSize: 13, fontWeight: 700, cursor: 'pointer' }}>
                Join
              </button>
            </>
          ) : (
            <>
              <span style={{ fontSize: 13, color: K.dim }}>Trading as <strong style={{ color: K.text }}>{myName}</strong></span>
              <button onClick={handleSubmit}
                style={{ padding: '8px 18px', background: K.greenBg, border: `1px solid ${K.green}`, borderRadius: 5, color: K.green, fontSize: 13, fontWeight: 700, cursor: 'pointer' }}>
                📤 Submit My Score
              </button>
            </>
          )}
        </div>
      </div>

      {/* Tab bar */}
      <div style={{ display: 'flex', gap: 6 }}>
        {[{ id:'board',label:'🏆 Rankings' },{ id:'stats',label:'📊 Class Stats' },{ id:'capstone',label:'🎓 Capstone AT18-20' }].map(t => (
          <button key={t.id} onClick={() => setTab(t.id)}
            style={{ padding: '7px 14px', borderRadius: 5, border: `1px solid ${tab===t.id?K.blue:K.border}`, background: tab===t.id?K.hover:'transparent', color: tab===t.id?K.blue:K.dim, fontSize: 12, fontWeight: 600, cursor: 'pointer' }}>
            {t.label}
          </button>
        ))}
      </div>

      {/* Rankings tab */}
      {tab === 'board' && (
        <div style={{ background: K.card, border: `1px solid ${K.border}`, borderRadius: 8, overflow: 'hidden' }}>
          <div style={{ padding: '10px 16px', borderBottom: `1px solid ${K.border}`, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: 10, fontWeight: 800, color: K.dim, letterSpacing: '0.08em' }}>RANKINGS — {allEntries.length} STUDENTS</span>
            <div style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
              <span style={{ fontSize: 11, color: K.dim }}>Sort by:</span>
              {[['pnlPct','Return%'],['portfolioValue','Portfolio'],['winRate','Win Rate'],['trades','Trades']].map(([k, l]) => (
                <button key={k} onClick={() => setSortBy(k)}
                  style={{ padding: '3px 8px', borderRadius: 3, border: `1px solid ${sortBy===k?K.blue:K.border}`, background: sortBy===k?K.blue+'22':'transparent', color: sortBy===k?K.blue:K.dim, fontSize: 10, fontWeight: 700, cursor: 'pointer' }}>
                  {l}
                </button>
              ))}
            </div>
          </div>
          <div style={{ overflowX: 'auto' }}>
            <table className="k-table">
              <thead><tr>{['RANK','TRADER','PORTFOLIO VALUE','RETURN %','P&L','TRADES','WIN RATE'].map(h=><th key={h}>{h}</th>)}</tr></thead>
              <tbody>
                {allEntries.map((e, i) => {
                  const isMe = e.name === myName
                  const rank = i + 1
                  return (
                    <tr key={e.name} style={{ background: isMe ? K.hover : 'transparent', fontWeight: isMe ? 700 : 400 }}>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          {rank <= 3 ? <span style={{ fontSize: 16 }}>{MEDALS[rank-1]}</span> : <span style={{ fontFamily:'monospace', fontWeight:700, color:K.muted }}>#{rank}</span>}
                        </div>
                      </td>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <div style={{ width: 28, height: 28, borderRadius: '50%', background: isMe ? K.blue : K.borderH, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 12, fontWeight: 800, color: 'white', flexShrink: 0 }}>
                            {e.name[0].toUpperCase()}
                          </div>
                          <span style={{ color: isMe ? K.blue : K.text }}>{e.name} {isMe && <span style={{ fontSize: 10, background: K.blue+'22', color: K.blue, padding: '1px 5px', borderRadius: 3 }}>YOU</span>}</span>
                        </div>
                      </td>
                      <td style={{ fontFamily:'monospace', fontWeight:700 }}>₹{fmt(e.portfolioValue, 0)}</td>
                      <td style={{ fontFamily:'monospace', fontWeight:800, color: e.pnlPct>=0?K.green:K.red }}>{fmtP(e.pnlPct)}</td>
                      <td style={{ fontFamily:'monospace', color: e.pnl>=0?K.green:K.red }}>{e.pnl>=0?'+':''}₹{fmt(Math.abs(e.pnl), 0)}</td>
                      <td style={{ fontFamily:'monospace', color:K.dim }}>{e.trades}</td>
                      <td style={{ fontFamily:'monospace', color: (e.winRate||0)>=55?K.green:(e.winRate||0)>=40?K.amber:K.red }}>
                        {e.winRate ? `${e.winRate.toFixed(1)}%` : '—'}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Class stats tab */}
      {tab === 'stats' && (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
          {/* Distribution */}
          <div style={{ background: K.card, border: `1px solid ${K.border}`, borderRadius: 8, padding: '16px' }}>
            <div style={{ fontSize: 10, fontWeight: 800, color: K.dim, marginBottom: 14, letterSpacing: '0.08em' }}>RETURN DISTRIBUTION</div>
            {(() => {
              const buckets = ['>10%', '5-10%', '0-5%', '-5-0%', '<-5%']
              const counts  = [allEntries.filter(e=>e.pnlPct>10).length, allEntries.filter(e=>e.pnlPct>5&&e.pnlPct<=10).length, allEntries.filter(e=>e.pnlPct>=0&&e.pnlPct<=5).length, allEntries.filter(e=>e.pnlPct>=-5&&e.pnlPct<0).length, allEntries.filter(e=>e.pnlPct<-5).length]
              const max = Math.max(...counts)
              const colors = [K.green, K.green+'aa', K.blue+'aa', K.amber+'aa', K.red]
              return buckets.map((b, i) => (
                <div key={b} style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
                  <span style={{ fontSize: 12, fontFamily:'monospace', color:colors[i], width: 60, textAlign: 'right' }}>{b}</span>
                  <div style={{ flex: 1, height: 20, background: K.panel, borderRadius: 3, overflow: 'hidden' }}>
                    <div style={{ height: '100%', width: `${max?counts[i]/max*100:0}%`, background: colors[i], borderRadius: 3, display:'flex', alignItems:'center', paddingLeft:6, transition:'width 0.5s' }}>
                      {counts[i] > 0 && <span style={{ fontSize: 11, color:'white', fontWeight:700 }}>{counts[i]}</span>}
                    </div>
                  </div>
                  <span style={{ fontSize: 12, color:K.dim, width:20 }}>{counts[i]}</span>
                </div>
              ))
            })()}
          </div>

          {/* Class summary */}
          <div style={{ background: K.card, border: `1px solid ${K.border}`, borderRadius: 8, padding: '16px' }}>
            <div style={{ fontSize: 10, fontWeight: 800, color: K.dim, marginBottom: 14, letterSpacing: '0.08em' }}>CLASS SUMMARY</div>
            {(() => {
              const returns  = allEntries.map(e => e.pnlPct)
              const avgRet   = (returns.reduce((a,b)=>a+b,0)/returns.length).toFixed(2)
              const bestRet  = Math.max(...returns).toFixed(2)
              const worstRet = Math.min(...returns).toFixed(2)
              const profitable = allEntries.filter(e => e.pnlPct >= 0).length
              const avgTrades  = Math.round(allEntries.reduce((s,e)=>s+e.trades,0)/allEntries.length)
              return [
                { l:'Total Students',  v:allEntries.length, c:K.text },
                { l:'Profitable',      v:`${profitable} (${Math.round(profitable/allEntries.length*100)}%)`, c:K.green },
                { l:'Average Return',  v:fmtP(parseFloat(avgRet)), c:parseFloat(avgRet)>=0?K.green:K.red },
                { l:'Best Return',     v:fmtP(parseFloat(bestRet)), c:K.green },
                { l:'Worst Return',    v:fmtP(parseFloat(worstRet)), c:K.red },
                { l:'Avg Trades',      v:avgTrades, c:K.dim },
              ].map((s, i) => (
                <div key={i} style={{ display:'flex', justifyContent:'space-between', padding:'7px 0', borderBottom:`1px solid ${K.border}22` }}>
                  <span style={{ fontSize:12, color:K.dim }}>{s.l}</span>
                  <span style={{ fontFamily:'monospace', fontWeight:700, color:s.c }}>{s.v}</span>
                </div>
              ))
            })()}
          </div>
        </div>
      )}

      {/* Capstone tab */}
      {tab === 'capstone' && (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
          {[
            { session:'AT18', title:'Capstone Project Brief', icon:'🎯', color:K.blue,
              content:'Build a complete algo trading system with: (1) Defined universe of 5-10 Nifty50 stocks, (2) Entry + exit rules using at least 2 indicators, (3) Risk management with stop-loss and position sizing, (4) Backtest on minimum 1 year of data, (5) Live paper trading for 2 weeks.' },
            { session:'AT19', title:'Performance Evaluation Criteria', icon:'📊', color:K.green,
              content:'Your strategy will be evaluated on: Total Return vs Nifty50 (40%), Sharpe Ratio >1.0 (20%), Maximum Drawdown <15% (20%), Win Rate >45% (10%), Documentation quality (10%). Strategies must show positive alpha over buy-and-hold Nifty50.' },
            { session:'AT20', title:'Presentation Guidelines', icon:'🎤', color:K.amber,
              content:'Final presentation (15 mins): (1) Strategy hypothesis and rationale, (2) Indicator selection justification, (3) Backtest results with equity curve, (4) Live paper trading P&L screenshot, (5) Risk analysis and improvements. SEBI compliance must be addressed.' },
            { session:'AT18-20', title:'Grading Rubric', icon:'⭐', color:K.purple,
              content:'70% — Technical: Backtest quality, live trading performance, risk metrics. 20% — Presentation: Clarity, depth of analysis, ability to defend strategy choices. 10% — Innovation: Novel indicator combinations, creative risk management, market regime detection.' },
          ].map((card, i) => (
            <div key={i} style={{ background: K.card, border: `1px solid ${K.border}`, borderRadius: 8, padding: '18px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 }}>
                <span style={{ fontSize: 24 }}>{card.icon}</span>
                <div>
                  <div style={{ fontSize: 14, fontWeight: 800, color: card.color }}>{card.title}</div>
                  <span style={{ fontSize: 10, background:'#1a2a50', color:K.blue, padding:'1px 6px', borderRadius:3, fontWeight:700 }}>{card.session}</span>
                </div>
              </div>
              <p style={{ margin: 0, fontSize: 12, color: K.dim, lineHeight: 1.7 }}>{card.content}</p>
            </div>
          ))}

          {/* Submission checklist */}
          <div style={{ gridColumn: '1/-1', background: K.card, border: `1px solid ${K.border}`, borderRadius: 8, padding: '18px' }}>
            <div style={{ fontSize: 10, fontWeight: 800, color: K.dim, marginBottom: 12, letterSpacing: '0.08em' }}>FINAL SUBMISSION CHECKLIST — AT20</div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 6 }}>
              {[
                '📄 Strategy documentation (PDF)',
                '📊 Backtest report with equity curve',
                '💹 Live P&L screenshot (2 weeks)',
                '⚙️ Strategy code / rule set exported',
                '🎯 Risk metrics (Sharpe, max DD, win rate)',
                '📈 Alpha vs Nifty50 comparison',
                '🛡 SEBI compliance checklist completed',
                '🎤 Presentation slides (max 15 slides)',
                '📝 Trade journal with at least 10 entries',
              ].map((item, i) => (
                <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 8, background: K.panel, borderRadius: 5, padding: '8px 12px' }}>
                  <span style={{ fontSize: 14 }}>{item.split(' ')[0]}</span>
                  <span style={{ fontSize: 12, color: K.dim }}>{item.split(' ').slice(1).join(' ')}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
