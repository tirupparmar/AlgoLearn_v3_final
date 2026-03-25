import { useState, useEffect, useRef } from 'react'
import { createChart, LineStyle } from 'lightweight-charts'
import { useAuthStore }      from '../store/authStore'
import { useMarketStore }    from '../store/marketStore'
import { usePortfolioStore } from '../store/portfolioStore'

const K = { bg:'#0e1117', panel:'#161b27', card:'#1c2333', hover:'#222d42', border:'#2a3347', text:'#d1d8e8', dim:'#6b7a99', muted:'#3a4560', green:'#26a69a', greenBg:'#0d2a28', red:'#ef5350', redBg:'#2a0d0d', blue:'#5b8af5', amber:'#f59e0b' }
const BACKEND = import.meta.env.VITE_BACKEND_URL || 'http://localhost:4000'
const fmt  = (n,d=2) => n==null?'—':Number(n).toLocaleString('en-IN',{minimumFractionDigits:d,maximumFractionDigits:d})
const fmtC = (n,d=2) => `₹${fmt(n,d)}`

function StatCard({ label, value, sub, color, icon }) {
  return (
    <div style={{ background:K.card, border:`1px solid ${K.border}`, borderRadius:10, padding:'16px 18px', flex:1, minWidth:140 }}>
      <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start' }}>
        <div>
          <div style={{ fontSize:11, color:K.dim, marginBottom:6, fontWeight:600, letterSpacing:'0.05em', textTransform:'uppercase' }}>{label}</div>
          <div style={{ fontSize:22, fontFamily:'monospace', fontWeight:800, color:color||K.text }}>{value}</div>
          {sub && <div style={{ fontSize:11, color:K.muted, marginTop:4 }}>{sub}</div>}
        </div>
        {icon && <span style={{ fontSize:24, opacity:0.5 }}>{icon}</span>}
      </div>
    </div>
  )
}

// P&L Calendar Heatmap
function PnLCalendar({ pnlByDay }) {
  const days = Object.entries(pnlByDay).sort(([a],[b])=>a.localeCompare(b)).slice(-60)
  if (!days.length) return <div style={{ color:K.dim, fontSize:13, padding:16 }}>No trading history yet.</div>
  const maxAbs = Math.max(...days.map(([,v])=>Math.abs(v)), 1)
  return (
    <div style={{ display:'flex', flexWrap:'wrap', gap:3, padding:8 }}>
      {days.map(([day, pnl]) => {
        const intensity = Math.min(1, Math.abs(pnl)/maxAbs)
        const bg = pnl > 0
          ? `rgba(38,166,154,${0.15+intensity*0.7})`
          : `rgba(239,83,80,${0.15+intensity*0.7})`
        return (
          <div key={day} title={`${day}: ${fmtC(pnl)}`} style={{ width:22, height:22, borderRadius:3, background:bg, cursor:'default', border:`1px solid ${pnl>0?K.green:K.red}33`, fontSize:9, display:'flex', alignItems:'center', justifyContent:'center', color:'transparent' }}>
            ·
          </div>
        )
      })}
      <div style={{ width:'100%', display:'flex', gap:16, marginTop:8, fontSize:11, color:K.dim }}>
        <span>🟢 Profit days</span><span>🔴 Loss days</span>
        <span style={{marginLeft:'auto'}}>Last 60 trading days</span>
      </div>
    </div>
  )
}

// Portfolio Pie Chart (SVG)
function AllocationPie({ holdings, cash, prices }) {
  const entries = Object.entries(holdings).map(([sym,h])=>({ label:sym.replace('.NS',''), value:h.qty*(prices[sym]||h.avgPrice), color:'' }))
  entries.push({ label:'Cash', value:cash, color:'#5b8af5' })
  const total = entries.reduce((s,e)=>s+e.value, 0)
  if (!total) return <div style={{ color:K.dim, padding:16 }}>No holdings yet.</div>
  const COLORS = ['#26a69a','#5b8af5','#f59e0b','#ef5350','#8b5cf6','#06b6d4','#84cc16','#f97316','#ec4899','#14b8a6']
  entries.forEach((e,i) => { if(!e.color) e.color=COLORS[i%COLORS.length] })
  
  let cumAngle = 0
  const cx=80, cy=80, r=70, ir=40
  const slices = entries.map((e,i) => {
    const angle = (e.value/total)*2*Math.PI
    const startAngle = cumAngle; cumAngle += angle
    const x1=cx+r*Math.sin(startAngle), y1=cy-r*Math.cos(startAngle)
    const x2=cx+r*Math.sin(cumAngle),   y2=cy-r*Math.cos(cumAngle)
    const xi1=cx+ir*Math.sin(startAngle), yi1=cy-ir*Math.cos(startAngle)
    const xi2=cx+ir*Math.sin(cumAngle),   yi2=cy-ir*Math.cos(cumAngle)
    const lg = angle > Math.PI ? 1 : 0
    return { ...e, path:`M${xi1},${yi1} L${x1},${y1} A${r},${r} 0 ${lg},1 ${x2},${y2} L${xi2},${yi2} A${ir},${ir} 0 ${lg},0 ${xi1},${yi1} Z`, pct:(e.value/total*100).toFixed(1) }
  })
  return (
    <div style={{ display:'flex', gap:24, alignItems:'center', flexWrap:'wrap' }}>
      <svg width={160} height={160} viewBox="0 0 160 160">
        {slices.map((s,i)=><path key={i} d={s.path} fill={s.color} stroke={K.bg} strokeWidth={2} />)}
        <text x={cx} y={cy-6} textAnchor="middle" fill={K.dim} fontSize={10}>Total</text>
        <text x={cx} y={cy+10} textAnchor="middle" fill={K.text} fontSize={11} fontWeight="bold">₹{(total/100000).toFixed(1)}L</text>
      </svg>
      <div style={{ flex:1, display:'flex', flexDirection:'column', gap:6 }}>
        {slices.slice(0,8).map((s,i)=>(
          <div key={i} style={{ display:'flex', alignItems:'center', gap:8, fontSize:12 }}>
            <div style={{ width:10, height:10, borderRadius:2, background:s.color, flexShrink:0 }} />
            <span style={{ color:K.text, flex:1, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{s.label}</span>
            <span style={{ color:K.dim, fontFamily:'monospace' }}>{s.pct}%</span>
          </div>
        ))}
        {slices.length > 8 && <div style={{ fontSize:11, color:K.dim }}>+{slices.length-8} more</div>}
      </div>
    </div>
  )
}

// P&L Line chart
function PnLChart({ pnlByDay }) {
  const el = useRef(null); const cr = useRef(null)
  const entries = Object.entries(pnlByDay).sort(([a],[b])=>a.localeCompare(b))
  
  useEffect(() => {
    if (!el.current || !entries.length) return
    cr.current?.remove()
    const chart = createChart(el.current, {
      width: el.current.clientWidth, height: 200,
      layout: { background:{ color:'transparent' }, textColor:K.dim, fontSize:11 },
      grid:   { vertLines:{ color:'#1a2236', style:LineStyle.Dotted }, horzLines:{ color:'#1a2236', style:LineStyle.Dotted } },
      rightPriceScale: { borderColor:K.border },
      timeScale: { borderColor:K.border, timeVisible:true },
      crosshair: { mode:1 },
    })
    cr.current = chart
    let cum = 0
    const data = entries.map(([day,pnl])=>{ cum+=pnl; return { time:day, value:+cum.toFixed(2) } })
    const isUp = data[data.length-1]?.value >= 0
    chart.addAreaSeries({ lineColor:isUp?K.green:K.red, topColor:(isUp?K.green:K.red)+'33', bottomColor:'transparent', lineWidth:2 }).setData(data)
    chart.timeScale().fitContent()
    const ro = new ResizeObserver(()=>{ if(el.current&&cr.current) cr.current.applyOptions({width:el.current.clientWidth}) })
    ro.observe(el.current)
    return ()=>{ ro.disconnect(); cr.current?.remove(); cr.current=null }
  }, [pnlByDay])
  
  if (!entries.length) return <div style={{ color:K.dim, fontSize:13, padding:16 }}>No data yet.</div>
  return <div ref={el} style={{ width:'100%' }} />
}

export default function Profile() {
  const { user, token } = useAuthStore()
  const { prices }      = useMarketStore()
  const { cash, holdings, trades } = usePortfolioStore()
  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!token) return
    fetch(`${BACKEND}/portfolio/profile`, { headers:{Authorization:`Bearer ${token}`} })
      .then(r=>r.json()).then(d=>{ setProfile(d); setLoading(false) }).catch(()=>setLoading(false))
  }, [token])

  // Use local data as fallback
  const sells = trades.filter(t=>t.side==='SELL'&&t.pnl!=null)
  const wins  = sells.filter(t=>t.pnl>0)
  const winRate = sells.length ? Math.round(wins.length/sells.length*100) : 0
  const invested = Object.entries(holdings).reduce((s,[sym,h])=>s+h.qty*(prices[sym]||h.avgPrice),0)
  const totalValue = cash + invested
  const totalPnL = sells.reduce((s,t)=>s+t.pnl,0)
  const pnlByDay = profile?.pnlByDay || {}

  const data = profile || {
    name: user?.name, batch: user?.batch, username: user?.username,
    totalValue, cash, invested, pnl: totalPnL, winRate,
    avgWin: wins.length ? wins.reduce((s,t)=>s+t.pnl,0)/wins.length : 0,
    avgLoss: 0, bestTrade: null, worstTrade: null, avgHoldHours: 0,
    tradesCount: trades.length, sellsCount: sells.length, pnlByDay: {}
  }

  const pnlUp = data.pnl >= 0

  return (
    <div style={{ display:'flex', flexDirection:'column', gap:20, maxWidth:1200 }}>

      {/* Header */}
      <div style={{ background:`linear-gradient(135deg, #0c1a2e 0%, #1e3a5f 100%)`, borderRadius:12, border:`1px solid ${K.border}`, padding:28, display:'flex', alignItems:'center', gap:20, flexWrap:'wrap' }}>
        <div style={{ width:72, height:72, borderRadius:'50%', background:`linear-gradient(135deg,#5b8af5,#26a69a)`, display:'flex', alignItems:'center', justifyContent:'center', fontSize:32, fontWeight:800, color:'#fff', flexShrink:0 }}>
          {(data.name||'U')[0].toUpperCase()}
        </div>
        <div style={{ flex:1 }}>
          <h1 style={{ margin:0, fontSize:24, fontWeight:800, color:K.text }}>{data.name}</h1>
          <div style={{ fontSize:13, color:K.dim, marginTop:4 }}>@{data.username} · {data.batch}</div>
          <div style={{ fontSize:12, color:K.amber, marginTop:4, fontWeight:600 }}>BSE Institute — PGDFT 2024-26</div>
        </div>
        <div style={{ textAlign:'right' }}>
          <div style={{ fontSize:28, fontFamily:'monospace', fontWeight:900, color:K.text }}>{fmtC(data.totalValue,0)}</div>
          <div style={{ fontSize:15, color:pnlUp?K.green:K.red, fontWeight:700 }}>
            {pnlUp?'▲':'▼'} {pnlUp?'+':''}{fmtC(data.pnl,0)} ({pnlUp?'+':''}{((data.pnl/1000000)*100).toFixed(2)}%)
          </div>
          <div style={{ fontSize:11, color:K.dim, marginTop:2 }}>vs ₹10,00,000 initial</div>
        </div>
      </div>

      {/* Stats grid */}
      <div style={{ display:'flex', gap:12, flexWrap:'wrap' }}>
        <StatCard label="Win Rate"      value={`${data.winRate}%`}              sub={`${wins.length}W / ${sells.length-wins.length}L`} color={data.winRate>=50?K.green:K.red} icon="🎯" />
        <StatCard label="Total Trades"  value={data.tradesCount}                sub={`${data.sellsCount} completed`} icon="📋" />
        <StatCard label="Avg Win"       value={fmtC(data.avgWin,0)}             sub="per trade" color={K.green} icon="📈" />
        <StatCard label="Avg Loss"      value={fmtC(Math.abs(data.avgLoss||0),0)} sub="per trade" color={K.red} icon="📉" />
        <StatCard label="Avg Hold Time" value={data.avgHoldHours<1 ? `${Math.round((data.avgHoldHours||0)*60)}m` : `${(data.avgHoldHours||0).toFixed(1)}h`} sub="per position" icon="⏱" />
        <StatCard label="Cash Balance"  value={fmtC(data.cash,0)} sub={`${((data.cash/data.totalValue)*100).toFixed(1)}% of portfolio`} icon="💰" />
      </div>

      {/* Best / Worst trade */}
      <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:16 }}>
        <div style={{ background:K.card, border:`1px solid ${K.green}44`, borderRadius:10, padding:16 }}>
          <div style={{ fontSize:12, color:K.green, fontWeight:700, marginBottom:10 }}>🏆 Best Trade</div>
          {data.bestTrade ? <>
            <div style={{ fontSize:18, fontFamily:'monospace', fontWeight:800, color:K.green }}>+{fmtC(data.bestTrade.pnl,0)}</div>
            <div style={{ fontSize:13, color:K.text, marginTop:4 }}>{data.bestTrade.symbol?.replace('.NS','')} — {data.bestTrade.qty} shares @ ₹{fmt(data.bestTrade.price,0)}</div>
            <div style={{ fontSize:11, color:K.dim, marginTop:2 }}>{new Date(data.bestTrade.time).toLocaleDateString('en-IN')}</div>
          </> : <div style={{ color:K.dim, fontSize:13 }}>No completed trades yet</div>}
        </div>
        <div style={{ background:K.card, border:`1px solid ${K.red}44`, borderRadius:10, padding:16 }}>
          <div style={{ fontSize:12, color:K.red, fontWeight:700, marginBottom:10 }}>⚠️ Worst Trade</div>
          {data.worstTrade ? <>
            <div style={{ fontSize:18, fontFamily:'monospace', fontWeight:800, color:K.red }}>{fmtC(data.worstTrade.pnl,0)}</div>
            <div style={{ fontSize:13, color:K.text, marginTop:4 }}>{data.worstTrade.symbol?.replace('.NS','')} — {data.worstTrade.qty} shares @ ₹{fmt(data.worstTrade.price,0)}</div>
            <div style={{ fontSize:11, color:K.dim, marginTop:2 }}>{new Date(data.worstTrade.time).toLocaleDateString('en-IN')}</div>
          </> : <div style={{ color:K.dim, fontSize:13 }}>No completed trades yet</div>}
        </div>
      </div>

      {/* P&L Cumulative Chart */}
      <div style={{ background:K.panel, border:`1px solid ${K.border}`, borderRadius:10, padding:20 }}>
        <div style={{ fontSize:14, fontWeight:700, color:K.text, marginBottom:16 }}>📊 Cumulative P&L Curve</div>
        <PnLChart pnlByDay={pnlByDay} />
      </div>

      {/* P&L Calendar */}
      <div style={{ background:K.panel, border:`1px solid ${K.border}`, borderRadius:10, padding:20 }}>
        <div style={{ fontSize:14, fontWeight:700, color:K.text, marginBottom:12 }}>📅 P&L Calendar Heatmap</div>
        <PnLCalendar pnlByDay={pnlByDay} />
      </div>

      {/* Portfolio Allocation */}
      <div style={{ background:K.panel, border:`1px solid ${K.border}`, borderRadius:10, padding:20 }}>
        <div style={{ fontSize:14, fontWeight:700, color:K.text, marginBottom:16 }}>🥧 Portfolio Allocation</div>
        <AllocationPie holdings={holdings} cash={cash} prices={prices} />
      </div>

      {/* Recent Trades */}
      <div style={{ background:K.panel, border:`1px solid ${K.border}`, borderRadius:10, padding:20 }}>
        <div style={{ fontSize:14, fontWeight:700, color:K.text, marginBottom:12 }}>📋 Recent Trades</div>
        <div style={{ overflowX:'auto' }}>
          <table style={{ width:'100%', borderCollapse:'collapse', fontSize:12 }}>
            <thead>
              <tr style={{ borderBottom:`1px solid ${K.border}` }}>
                {['Date','Symbol','Side','Qty','Price','P&L'].map(h=>(
                  <th key={h} style={{ padding:'8px 10px', textAlign:h==='P&L'||h==='Price'||h==='Qty'?'right':'left', color:K.dim, fontWeight:600, fontSize:11, textTransform:'uppercase' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {[...trades].reverse().slice(0,20).map((t,i)=>(
                <tr key={t.id||i} style={{ borderBottom:`1px solid ${K.border}22` }}>
                  <td style={{ padding:'8px 10px', color:K.dim }}>{new Date(t.time).toLocaleDateString('en-IN')}</td>
                  <td style={{ padding:'8px 10px', color:K.blue, fontFamily:'monospace', fontWeight:700 }}>{t.symbol?.replace('.NS','')}</td>
                  <td style={{ padding:'8px 10px' }}>
                    <span style={{ padding:'2px 8px', borderRadius:4, fontSize:11, fontWeight:700, background:t.side==='BUY'?K.greenBg:K.redBg, color:t.side==='BUY'?K.green:K.red }}>{t.side}</span>
                  </td>
                  <td style={{ padding:'8px 10px', textAlign:'right', fontFamily:'monospace', color:K.text }}>{t.qty}</td>
                  <td style={{ padding:'8px 10px', textAlign:'right', fontFamily:'monospace', color:K.text }}>₹{fmt(t.price,2)}</td>
                  <td style={{ padding:'8px 10px', textAlign:'right', fontFamily:'monospace', fontWeight:700, color:t.pnl==null?K.dim:t.pnl>=0?K.green:K.red }}>
                    {t.pnl==null?'—':`${t.pnl>=0?'+':''}${fmtC(t.pnl,0)}`}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!trades.length && <div style={{ color:K.dim, fontSize:13, textAlign:'center', padding:24 }}>No trades yet. Start trading to see your history here.</div>}
        </div>
      </div>

    </div>
  )
}
