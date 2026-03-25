import { useMarketStore } from '../store/marketStore'

const K = { green:'#26a69a', greenBg:'#0d2a28', amber:'#f59e0b', amberBg:'#1a1200', red:'#ef5350', redBg:'#2a0d0d', dim:'#6b7a99', border:'#2a3347', text:'#d1d8e8' }

export default function MarketStatusBanner() {
  const marketStatus   = useMarketStore(s => s.marketStatus)
  const lastDataSource = useMarketStore(s => s.lastDataSource)
  const dataNote       = useMarketStore(s => s.dataNote)
  const lastRefresh    = useMarketStore(s => s.lastRefresh)

  if (marketStatus === 'open') return null  // no banner needed when live

  const config = {
    'pre-open': { bg: K.amberBg, border: K.amber, color: K.amber, icon: '◎', label: 'PRE-OPEN SESSION', note: 'Pre-market call auction in progress · 9:00–9:15 AM IST' },
    'closed':   { bg: K.redBg,   border: K.red,   color: K.dim,   icon: '○', label: 'MARKET CLOSED',    note: 'NSE closes at 3:30 PM IST · Mon–Fri' },
  }[marketStatus] || { bg: K.redBg, border: K.red, color: K.dim, icon: '○', label: 'MARKET CLOSED', note: '' }

  return (
    <div style={{ background: config.bg, border: `1px solid ${config.border}30`, borderRadius: 8, padding: '10px 16px', marginBottom: 16, display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <span style={{ color: config.color, fontWeight: 700, fontSize: 13 }}>{config.icon} {config.label}</span>
        <span style={{ color: K.dim, fontSize: 12 }}>{config.note}</span>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, fontSize: 12 }}>
        {lastDataSource === 'synthetic' ? (
          <span style={{ color: K.amber, background: '#2a2000', padding: '2px 8px', borderRadius: 10, fontWeight: 600 }}>⚡ Simulation Mode (backend offline)</span>
        ) : (
          <span style={{ color: K.dim }}>
            📊 {dataNote} {lastRefresh && `· Last: ${new Date(lastRefresh).toLocaleTimeString('en-IN',{hour:'2-digit',minute:'2-digit'})}`}
          </span>
        )}
      </div>
    </div>
  )
}
