import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { createChart, LineStyle } from 'lightweight-charts'
import { usePortfolioStore }   from '../store/portfolioStore'
import { useMarketStore }      from '../store/marketStore'
import { useLeaderboardStore } from '../store/leaderboardStore'
import { useAuthStore }        from '../store/authStore'
import MarketStatusBanner      from '../components/MarketStatusBanner'

const K = { bg:'#0e1117', panel:'#161b27', card:'#1c2333', hover:'#222d42', border:'#2a3347', text:'#d1d8e8', dim:'#6b7a99', muted:'#3a4560', green:'#26a69a', greenBg:'#0d2a28', red:'#ef5350', redBg:'#2a0d0d', blue:'#5b8af5', amber:'#f59e0b', navy:'#0C447C' }
const fmt  = (n, d=0) => n == null ? '—' : Number(n).toLocaleString('en-IN', { minimumFractionDigits: d, maximumFractionDigits: d })
const fmtC = (n, d=2) => `₹${fmt(n, d)}`

// ── Nifty sparkline ──────────────────────────────────────────────
function NiftyChart() {
  const el = useRef(null)
  const cr = useRef(null)
  const history     = useMarketStore(s => s.history)
  const fetchHistory = useMarketStore(s => s.fetchHistory)

  useEffect(() => { fetchHistory('^NSEI', '1mo') }, [])

  useEffect(() => {
    const data = history['^NSEI']
    if (!data?.length || !el.current) return
    cr.current?.remove(); cr.current = null
    const chart = createChart(el.current, {
      width: el.current.clientWidth, height: 200,
      layout: { background: { color: 'transparent' }, textColor: K.dim, fontSize: 11 },
      grid:   { vertLines: { color: '#1a2236', style: LineStyle.Dotted }, horzLines: { color: '#1a2236', style: LineStyle.Dotted } },
      rightPriceScale: { borderColor: K.border },
      timeScale: { borderColor: K.border, timeVisible: true },
      crosshair: { mode: 1 },
    })
    cr.current = chart
    const last  = data[data.length - 1]?.close || 24000
    const first = data[0]?.close || 24000
    const isUp  = last >= first
    chart.addAreaSeries({
      lineColor: isUp ? K.green : K.red,
      topColor:  isUp ? K.green + '33' : K.red + '33',
      bottomColor: 'transparent', lineWidth: 2,
    }).setData(data.map(d => ({ time: d.time, value: d.close })))
    chart.timeScale().fitContent()
    const ro = new ResizeObserver(() => { if (el.current && cr.current) cr.current.applyOptions({ width: el.current.clientWidth }) })
    ro.observe(el.current)
    return () => { ro.disconnect(); cr.current?.remove(); cr.current = null }
  }, [history['^NSEI']])

  return <div ref={el} style={{ width: '100%', background: 'transparent' }} />
}

// ── Stat card ─────────────────────────────────────────────────────
function StatCard({ label, value, sub, valueColor, icon }) {
  return (
    <div style={{ background: K.card, border: `1px solid ${K.border}`, borderRadius: 8, padding: '16px 18px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div>
          <div style={{ fontSize: 11, color: K.dim, marginBottom: 6, fontWeight: 600, letterSpacing: '0.05em' }}>{label}</div>
          <div style={{ fontSize: 22, fontFamily: 'monospace', fontWeight: 800, color: valueColor || K.text }}>{value}</div>
          {sub && <div style={{ fontSize: 11, color: K.muted, marginTop: 4 }}>{sub}</div>}
        </div>
        {icon && <span style={{ fontSize: 22, opacity: 0.5 }}>{icon}</span>}
      </div>
    </div>
  )
}

export default function Dashboard() {
  const navigate  = useNavigate()
  const { cash, holdings, trades, resetPortfolio } = usePortfolioStore()
  const { prices, indices }    = useMarketStore()
  const { myName, setMyName, getMyRank } = useLeaderboardStore()
  const { user } = useAuthStore()
  const [nameInput, setNameInput] = useState('')

  const invested = Object.entries(holdings).reduce((sum, [sym, h]) => sum + h.qty * (prices[sym] || h.avgPrice), 0)
  const total    = cash + invested
  const pnl      = total - 1_000_000
  const pnlPct   = (pnl / 1_000_000 * 100)
  const pnlUp    = pnl >= 0
  const myRank   = getMyRank()
  const realisedPnL = trades.filter(t => t.type === 'SELL' && t.pnl != null).reduce((s, t) => s + t.pnl, 0)
  const holdingEntries = Object.entries(holdings)

  const QUICK_ACTIONS = [
    { label: '📊 Open Market Feed',   to: '/market',      primary: true  },
    { label: '📈 Indicators Lab',      to: '/indicators',  primary: false },
    { label: '⚙️ Build a Strategy',    to: '/strategy',    primary: false },
    { label: '💹 Paper Trade Now',     to: '/trading',     green: true    },
    { label: '⚡ Arbitrage & HFT Lab', to: '/arbitrage',   primary: false },
    { label: '🏆 View Leaderboard',    to: '/leaderboard', primary: false },
  ]

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>

      <MarketStatusBanner />

      {/* Banner */}
      <div style={{ background: 'linear-gradient(135deg, #0C447C 0%, #1a6ec4 100%)', borderRadius: 10, padding: '16px 20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <div style={{ fontSize: 18, fontWeight: 800, color: 'white' }}>AlgoLearn India</div>
          <div style={{ fontSize: 12, color: '#a0c4f8', marginTop: 3 }}>Welcome back, {user?.name || 'Trader'} · {user?.batch || 'PGDFT 2024-26'}</div>
        </div>
        <div style={{ textAlign: 'right' }}>
          {myName ? (
            <div>
              <div style={{ fontSize: 11, color: '#a0c4f8' }}>Trading as</div>
              <div style={{ fontSize: 16, fontWeight: 800, color: 'white' }}>{myName}</div>
              {myRank && <div style={{ fontSize: 11, color: '#a0c4f8' }}>Rank #{myRank}</div>}
            </div>
          ) : (
            <div style={{ display: 'flex', gap: 8 }}>
              <input value={nameInput} onChange={e => setNameInput(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && nameInput && setMyName(nameInput)}
                placeholder="Enter your name…"
                style={{ padding: '7px 12px', borderRadius: 5, border: 'none', fontSize: 13, background: 'rgba(255,255,255,0.15)', color: 'white', outline: 'none', width: 160 }} />
              <button onClick={() => nameInput && setMyName(nameInput)}
                style={{ padding: '7px 14px', borderRadius: 5, background: 'white', color: K.navy, fontSize: 13, fontWeight: 700, border: 'none', cursor: 'pointer' }}>
                Save
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Portfolio KPIs */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 10 }}>
        <StatCard label="PORTFOLIO VALUE" value={`₹${fmt(total)}`} sub="Started with ₹10,00,000" icon="💼" />
        <StatCard label="TOTAL P&L" value={`${pnlUp?'+':''}₹${fmt(Math.abs(pnl))}`} sub={`${pnlUp?'+':''}${pnlPct.toFixed(2)}% return`} valueColor={pnlUp ? K.green : K.red} icon={pnlUp?'📈':'📉'} />
        <StatCard label="AVAILABLE CASH" value={`₹${fmt(cash)}`} sub={`${holdingEntries.length} open positions`} icon="💰" />
        <StatCard label="REALISED P&L" value={`${realisedPnL>=0?'+':''}₹${fmt(Math.abs(realisedPnL))}`} sub={`${trades.filter(t=>t.type==='SELL').length} closed trades`} valueColor={realisedPnL >= 0 ? K.green : K.red} icon="✅" />
      </div>

      {/* Index cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 10 }}>
        {Object.values(indices).map(idx => (
          <div key={idx.name} style={{ background: K.card, border: `1px solid ${K.border}`, borderRadius: 8, padding: '12px 16px' }}>
            <div style={{ fontSize: 10, color: K.dim, marginBottom: 4, fontWeight: 600 }}>{idx.name}</div>
            <div style={{ fontSize: 18, fontFamily: 'monospace', fontWeight: 800, color: K.text }}>
              {idx.value.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
            </div>
            <div style={{ fontSize: 12, fontFamily: 'monospace', color: idx.changePct >= 0 ? K.green : K.red, marginTop: 3 }}>
              {idx.changePct >= 0 ? '+' : ''}{idx.change.toFixed(2)} ({idx.changePct.toFixed(2)}%)
            </div>
          </div>
        ))}
      </div>

      {/* Chart + Quick Actions */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 280px', gap: 12 }}>
        <div style={{ background: K.card, border: `1px solid ${K.border}`, borderRadius: 8, overflow: 'hidden' }}>
          <div style={{ padding: '10px 16px', borderBottom: `1px solid ${K.border}`, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: 11, fontWeight: 800, color: K.dim, letterSpacing: '0.08em' }}>NIFTY 50 — 1 MONTH</span>
            <span style={{ fontSize: 10, color: K.muted }}>Synthetic + real historical</span>
          </div>
          <div style={{ padding: '8px 0', background: K.bg }}>
            <NiftyChart />
          </div>
        </div>

        <div style={{ background: K.card, border: `1px solid ${K.border}`, borderRadius: 8 }}>
          <div style={{ padding: '10px 16px', borderBottom: `1px solid ${K.border}` }}>
            <span style={{ fontSize: 11, fontWeight: 800, color: K.dim, letterSpacing: '0.08em' }}>QUICK ACTIONS</span>
          </div>
          <div style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 6 }}>
            {QUICK_ACTIONS.map(({ label, to, primary, green }) => (
              <button key={to} onClick={() => navigate(to)}
                style={{ width: '100%', padding: '9px 14px', borderRadius: 5, fontSize: 12, fontWeight: 600, cursor: 'pointer', textAlign: 'left', transition: 'all 0.15s', border: `1px solid ${primary ? K.navy : green ? K.green : K.border}`, background: primary ? K.navy : green ? K.greenBg : K.panel, color: primary ? 'white' : green ? K.green : K.text }}>
                {label}
              </button>
            ))}
            <div style={{ height: 1, background: K.border, margin: '4px 0' }} />
            {user?.role === 'admin' && (
              <button onClick={() => { if (window.confirm('Reset portfolio to ₹10,00,000?')) resetPortfolio() }}
                style={{ width: '100%', padding: '8px 14px', borderRadius: 5, fontSize: 12, fontWeight: 600, cursor: 'pointer', background: K.redBg, color: K.red, border: `1px solid ${K.red}` }}>
                🔄 Reset Portfolio (₹10,00,000)
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Holdings table */}
      {holdingEntries.length > 0 && (
        <div style={{ background: K.card, border: `1px solid ${K.border}`, borderRadius: 8, overflow: 'hidden' }}>
          <div style={{ padding: '10px 16px', borderBottom: `1px solid ${K.border}` }}>
            <span style={{ fontSize: 11, fontWeight: 800, color: K.dim, letterSpacing: '0.08em' }}>OPEN POSITIONS ({holdingEntries.length})</span>
          </div>
          <table className="k-table">
            <thead><tr>
              {['SYMBOL','COMPANY','QTY','AVG COST','LTP','P&L','P&L %'].map(h => <th key={h}>{h}</th>)}
            </tr></thead>
            <tbody>
              {holdingEntries.map(([sym, h]) => {
                const cur  = prices[sym] || h.avgPrice
                const pnl  = (cur - h.avgPrice) * h.qty
                const pct  = ((cur - h.avgPrice) / h.avgPrice * 100)
                const up   = pnl >= 0
                return (
                  <tr key={sym}>
                    <td style={{ fontFamily: 'monospace', fontWeight: 700, color: K.blue }}>{sym.replace('.NS','')}</td>
                    <td style={{ color: K.dim }}>{h.name}</td>
                    <td style={{ fontFamily: 'monospace' }}>{h.qty}</td>
                    <td style={{ fontFamily: 'monospace' }}>₹{h.avgPrice.toFixed(2)}</td>
                    <td style={{ fontFamily: 'monospace' }}>₹{cur.toFixed(2)}</td>
                    <td style={{ fontFamily: 'monospace', fontWeight: 700, color: up ? K.green : K.red }}>{up?'+':''}₹{Math.round(pnl).toLocaleString('en-IN')}</td>
                    <td style={{ fontFamily: 'monospace', color: up ? K.green : K.red }}>{up?'+':''}{pct.toFixed(2)}%</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Recent trades */}
      {trades.length > 0 && (
        <div style={{ background: K.card, border: `1px solid ${K.border}`, borderRadius: 8, overflow: 'hidden' }}>
          <div style={{ padding: '10px 16px', borderBottom: `1px solid ${K.border}` }}>
            <span style={{ fontSize: 11, fontWeight: 800, color: K.dim, letterSpacing: '0.08em' }}>RECENT TRADES</span>
          </div>
          <table className="k-table">
            <thead><tr>
              {['DATE','SYMBOL','TYPE','QTY','PRICE','P&L'].map(h => <th key={h}>{h}</th>)}
            </tr></thead>
            <tbody>
              {[...trades].reverse().slice(0, 15).map(t => (
                <tr key={t.id}>
                  <td style={{ color: K.dim }}>{new Date(t.time).toLocaleDateString('en-IN')}</td>
                  <td style={{ fontFamily: 'monospace', fontWeight: 700, color: K.blue }}>{t.symbol.replace('.NS','')}</td>
                  <td><span className={t.type === 'BUY' ? 'tag-buy' : 'tag-sell'}>{t.type}</span></td>
                  <td style={{ fontFamily: 'monospace' }}>{t.qty}</td>
                  <td style={{ fontFamily: 'monospace' }}>₹{t.price.toFixed(2)}</td>
                  <td style={{ fontFamily: 'monospace', fontWeight: 700, color: t.pnl == null ? K.dim : t.pnl >= 0 ? K.green : K.red }}>
                    {t.pnl == null ? '—' : `${t.pnl>=0?'+':''}₹${Math.abs(t.pnl).toLocaleString('en-IN')}`}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Empty state */}
      {holdingEntries.length === 0 && trades.length === 0 && (
        <div style={{ background: K.card, border: `1px solid ${K.border}`, borderRadius: 8, padding: '48px 24px', textAlign: 'center' }}>
          <div style={{ fontSize: 48, marginBottom: 12 }}>📊</div>
          <div style={{ fontSize: 16, fontWeight: 700, color: K.text, marginBottom: 6 }}>Your portfolio is empty</div>
          <div style={{ fontSize: 13, color: K.dim }}>Go to <button onClick={() => navigate('/trading')} style={{ color: K.blue, background: 'none', border: 'none', cursor: 'pointer', textDecoration: 'underline', fontSize: 13 }}>Trading</button> to place your first order</div>
        </div>
      )}
    </div>
  )
}
