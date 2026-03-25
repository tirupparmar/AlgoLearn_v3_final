// ─────────────────────────────────────────────────────────────────────────────
// AlgoLearn India — Arbitrage & HFT Lab (Phase 5)
// Sessions AT13–AT17 — Cash-Futures · Index Arb · Pairs · Triangular · HFT
// ─────────────────────────────────────────────────────────────────────────────
import { useState, useEffect, useRef, useMemo } from 'react'
import { useMarketStore } from '../store/marketStore'
import niftyData from '../data/nifty50.json'

const K = { bg:'#0e1117', panel:'#161b27', card:'#1c2333', hover:'#222d42', border:'#2a3347', borderH:'#3d4f6e', text:'#d1d8e8', dim:'#6b7a99', muted:'#3a4560', green:'#26a69a', greenBg:'#0d2a28', red:'#ef5350', redBg:'#2a0d0d', blue:'#5b8af5', amber:'#f59e0b', purple:'#a78bfa', navy:'#0C447C' }
const fmt  = (n, d=2) => n == null ? '—' : Number(n).toLocaleString('en-IN', { minimumFractionDigits:d, maximumFractionDigits:d })

// ── Cash-Futures Arbitrage Simulator ────────────────────────────
function CashFuturesArb() {
  const prices   = useMarketStore(s => s.prices)
  const [r,      setR]      = useState(6.5)   // risk-free rate %
  const [days,   setDays]   = useState(28)    // days to expiry
  const [symbol, setSymbol] = useState('RELIANCE.NS')
  const [lotSize, setLotSize] = useState(250)

  const spot     = prices[symbol] || niftyData.stocks.find(s => s.symbol===symbol)?.price || 2987
  const fairFut  = +(spot * (1 + (r/100) * days/365)).toFixed(2)
  const simFut   = +(fairFut * (1 + (Math.random() - 0.5) * 0.002)).toFixed(2)  // slight deviation
  const basis    = +(simFut - spot).toFixed(2)
  const theorBasis = +(fairFut - spot).toFixed(2)
  const mispricing = +(simFut - fairFut).toFixed(2)
  const arbProfit  = +(Math.abs(mispricing) * lotSize - 50).toFixed(2)  // minus brokerage
  const annReturn  = +((arbProfit / (spot * lotSize)) * (365/days) * 100).toFixed(2)

  return (
    <div style={{ background: K.card, border: `1px solid ${K.border}`, borderRadius: 8 }}>
      <div style={{ padding: '10px 14px', borderBottom: `1px solid ${K.border}` }}>
        <span style={{ fontSize: 10, fontWeight: 800, color: K.dim, letterSpacing: '0.08em' }}>CASH-FUTURES ARBITRAGE — AT13</span>
      </div>
      <div style={{ padding: 16, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
        {/* Controls */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div>
            <div style={{ fontSize: 10, color: K.dim, marginBottom: 5, fontWeight: 600 }}>UNDERLYING STOCK</div>
            <select value={symbol} onChange={e => { setSymbol(e.target.value); setLotSize(niftyData.stocks.find(s=>s.symbol===e.target.value)?.lot||250) }} className="k-select" style={{ width: '100%' }}>
              {niftyData.stocks.map(s => <option key={s.symbol} value={s.symbol}>{s.symbol.replace('.NS','')} — {s.name}</option>)}
            </select>
          </div>
          <div>
            <div style={{ fontSize: 10, color: K.dim, marginBottom: 5, fontWeight: 600 }}>RISK-FREE RATE (RBI Repo): {r}%</div>
            <input type="range" min="4" max="10" step="0.25" value={r} onChange={e => setR(parseFloat(e.target.value))} style={{ width: '100%', accentColor: K.blue }} />
          </div>
          <div>
            <div style={{ fontSize: 10, color: K.dim, marginBottom: 5, fontWeight: 600 }}>DAYS TO EXPIRY: {days}</div>
            <input type="range" min="1" max="90" step="1" value={days} onChange={e => setDays(parseInt(e.target.value))} style={{ width: '100%', accentColor: K.blue }} />
          </div>
          <div style={{ background: K.panel, borderRadius: 6, padding: '10px 12px', fontSize: 11, color: K.dim, borderLeft: `3px solid ${K.blue}` }}>
            <strong style={{ color: K.text }}>Fair Value Formula: </strong>
            F = S × e^(r×T) ≈ S × (1 + r × T/365)<br/>
            where S = Spot, r = risk-free rate, T = time to expiry in years.
          </div>
        </div>

        {/* Results */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {[
            { l: 'Spot Price',       v: `₹${fmt(spot)}`,         c: K.text },
            { l: 'Fair Futures',     v: `₹${fmt(fairFut)}`,      c: K.blue },
            { l: 'Market Futures',   v: `₹${fmt(simFut)}`,       c: K.text },
            { l: 'Theoretical Basis',v: `₹${fmt(theorBasis)}`,   c: K.dim },
            { l: 'Actual Basis',     v: `₹${fmt(basis)}`,        c: K.dim },
            { l: 'Mispricing',       v: `₹${fmt(mispricing)}`,   c: Math.abs(mispricing) > 1 ? K.amber : K.muted },
            { l: 'Lot Size',         v: lotSize,                  c: K.dim },
            { l: 'Arb Profit/Lot',   v: `₹${fmt(arbProfit)}`,    c: arbProfit > 0 ? K.green : K.red },
            { l: 'Annualised Return',v: `${annReturn}%`,          c: annReturn > r ? K.green : K.red },
          ].map((item, i) => (
            <div key={i} style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', borderBottom: `1px solid ${K.border}22` }}>
              <span style={{ fontSize: 12, color: K.dim }}>{item.l}</span>
              <span style={{ fontFamily: 'monospace', fontWeight: 700, color: item.c }}>{item.v}</span>
            </div>
          ))}
          <div style={{ marginTop: 4, padding: '8px 10px', borderRadius: 5, background: Math.abs(mispricing) > 2 ? K.greenBg : K.panel, border: `1px solid ${Math.abs(mispricing) > 2 ? K.green : K.border}` }}>
            <span style={{ fontSize: 12, fontWeight: 700, color: Math.abs(mispricing) > 2 ? K.green : K.dim }}>
              {Math.abs(mispricing) > 2 ? `✅ Arbitrage opportunity: ${mispricing > 0 ? 'Sell futures + Buy spot' : 'Buy futures + Sell spot'}` : '⏳ No significant mispricing — wait for opportunity'}
            </span>
          </div>
        </div>
      </div>
    </div>
  )
}

// ── Index Arbitrage ──────────────────────────────────────────────
function IndexArb() {
  const prices = useMarketStore(s => s.prices)

  const stockWeights = [
    { symbol:'RELIANCE.NS', weight:10.5 }, { symbol:'TCS.NS', weight:8.2 }, { symbol:'HDFCBANK.NS', weight:12.1 },
    { symbol:'ICICIBANK.NS', weight:7.8 }, { symbol:'INFY.NS', weight:6.3 }, { symbol:'BHARTIARTL.NS', weight:4.1 },
    { symbol:'ITC.NS', weight:3.9 }, { symbol:'KOTAKBANK.NS', weight:3.5 }, { symbol:'LT.NS', weight:3.2 }, { symbol:'AXISBANK.NS', weight:3.0 },
  ]

  const computedNifty = stockWeights.reduce((sum, s) => {
    const p = prices[s.symbol] || niftyData.stocks.find(st => st.symbol === s.symbol)?.price || 0
    const seedP = niftyData.stocks.find(st => st.symbol === s.symbol)?.price || 1
    return sum + (p / seedP) * s.weight
  }, 0) / stockWeights.reduce((s, w) => s + w.weight, 0) * 24312.45

  const niftyFutures  = computedNifty * 1.0008
  const indexFairVal  = computedNifty
  const mispricing    = +(niftyFutures - indexFairVal).toFixed(2)

  return (
    <div style={{ background: K.card, border: `1px solid ${K.border}`, borderRadius: 8 }}>
      <div style={{ padding: '10px 14px', borderBottom: `1px solid ${K.border}` }}>
        <span style={{ fontSize: 10, fontWeight: 800, color: K.dim, letterSpacing: '0.08em' }}>INDEX ARBITRAGE — AT14</span>
      </div>
      <div style={{ padding: 16 }}>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12, marginBottom: 14 }}>
          {[
            { l: 'Nifty Spot (computed)', v: fmt(computedNifty, 2), c: K.text },
            { l: 'Nifty Futures (sim)',   v: fmt(niftyFutures,  2), c: K.blue },
            { l: 'Mispricing',            v: `${mispricing > 0 ? '+' : ''}${fmt(mispricing, 2)} pts`, c: Math.abs(mispricing) > 5 ? K.amber : K.muted },
          ].map((item, i) => (
            <div key={i} style={{ background: K.panel, borderRadius: 6, padding: '12px 14px' }}>
              <div style={{ fontSize: 10, color: K.dim, marginBottom: 4 }}>{item.l}</div>
              <div style={{ fontFamily: 'monospace', fontWeight: 800, fontSize: 17, color: item.c }}>{item.v}</div>
            </div>
          ))}
        </div>

        {/* Component table */}
        <div style={{ fontSize: 10, fontWeight: 800, color: K.dim, marginBottom: 8, letterSpacing: '0.08em' }}>NIFTY 50 BASKET COMPOSITION (TOP 10)</div>
        <table className="k-table">
          <thead><tr>{['SYMBOL','WEIGHT','PRICE','CONTRIBUTION','SIGNAL'].map(h=><th key={h}>{h}</th>)}</tr></thead>
          <tbody>
            {stockWeights.map(sw => {
              const p    = prices[sw.symbol] || niftyData.stocks.find(s=>s.symbol===sw.symbol)?.price || 0
              const seed = niftyData.stocks.find(s=>s.symbol===sw.symbol)?.price || 1
              const chg  = ((p - seed) / seed * 100)
              const contrib = (chg * sw.weight / 100)
              return (
                <tr key={sw.symbol}>
                  <td style={{ fontFamily:'monospace', fontWeight:700, color:K.blue }}>{sw.symbol.replace('.NS','')}</td>
                  <td style={{ fontFamily:'monospace', color:K.dim }}>{sw.weight}%</td>
                  <td style={{ fontFamily:'monospace' }}>₹{fmt(p)}</td>
                  <td style={{ fontFamily:'monospace', color: contrib>=0?K.green:K.red }}>{contrib>=0?'+':''}{contrib.toFixed(3)} pts</td>
                  <td><span style={{ fontSize:10, fontWeight:700, color: chg>=0?K.green:K.red }}>{chg>=0?'▲':'▼'} {Math.abs(chg).toFixed(2)}%</span></td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}

// ── Pairs Trading ────────────────────────────────────────────────
function PairsTrading() {
  const prices = useMarketStore(s => s.prices)

  const PAIRS = [
    { a: 'HDFCBANK.NS', b: 'ICICIBANK.NS', sector: 'Banking',  hedgeRatio: 1.28 },
    { a: 'TCS.NS',      b: 'INFY.NS',      sector: 'IT',       hedgeRatio: 3.18 },
    { a: 'RELIANCE.NS', b: 'ONGC.NS',      sector: 'Energy',   hedgeRatio: 10.4 },
    { a: 'LT.NS',       b: 'AXISBANK.NS',  sector: 'Mixed',    hedgeRatio: 3.07 },
  ]

  return (
    <div style={{ background: K.card, border: `1px solid ${K.border}`, borderRadius: 8 }}>
      <div style={{ padding: '10px 14px', borderBottom: `1px solid ${K.border}` }}>
        <span style={{ fontSize: 10, fontWeight: 800, color: K.dim, letterSpacing: '0.08em' }}>PAIRS TRADING — AT14</span>
      </div>
      <div style={{ padding: 12 }}>
        <div style={{ background: K.panel, borderRadius: 6, padding: '8px 12px', marginBottom: 12, fontSize: 11, color: K.dim, borderLeft: `3px solid ${K.purple}` }}>
          <strong style={{ color: K.text }}>Strategy: </strong>Find two highly correlated stocks in the same sector. When spread diverges from mean, buy the underperformer and sell the outperformer. Profit when spread reverts to mean.
        </div>
        <table className="k-table">
          <thead><tr>{['PAIR','SECTOR','STOCK A','STOCK B','SPREAD','Z-SCORE','SIGNAL'].map(h=><th key={h}>{h}</th>)}</tr></thead>
          <tbody>
            {PAIRS.map(pair => {
              const pA = prices[pair.a] || niftyData.stocks.find(s=>s.symbol===pair.a)?.price || 1
              const pB = prices[pair.b] || niftyData.stocks.find(s=>s.symbol===pair.b)?.price || 1
              const seedA = niftyData.stocks.find(s=>s.symbol===pair.a)?.price || 1
              const seedB = niftyData.stocks.find(s=>s.symbol===pair.b)?.price || 1
              const spread       = +(pA - pair.hedgeRatio * pB).toFixed(2)
              const spreadSeed   = +(seedA - pair.hedgeRatio * seedB).toFixed(2)
              const zScore       = +((spread - spreadSeed) / Math.abs(spreadSeed * 0.05)).toFixed(2)
              const signal       = Math.abs(zScore) > 2 ? (zScore > 0 ? 'SELL A / BUY B' : 'BUY A / SELL B') : 'NEUTRAL'
              const sigColor     = Math.abs(zScore) > 2 ? (zScore > 0 ? K.red : K.green) : K.muted
              return (
                <tr key={pair.a}>
                  <td style={{ fontFamily:'monospace', fontWeight:700, color:K.blue }}>{pair.a.replace('.NS','')}/{pair.b.replace('.NS','')}</td>
                  <td style={{ fontSize:11 }}><span style={{ background:'#1a2a50', color:K.blue, padding:'1px 6px', borderRadius:3, fontSize:10, fontWeight:700 }}>{pair.sector}</span></td>
                  <td style={{ fontFamily:'monospace' }}>₹{fmt(pA)}</td>
                  <td style={{ fontFamily:'monospace' }}>₹{fmt(pB)}</td>
                  <td style={{ fontFamily:'monospace', color:K.dim }}>{spread.toFixed(2)}</td>
                  <td style={{ fontFamily:'monospace', fontWeight:700, color: Math.abs(zScore)>2?K.amber:K.dim }}>{zScore.toFixed(2)}σ</td>
                  <td><span style={{ fontSize:10, fontWeight:700, color:sigColor }}>{signal}</span></td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}

// ── Triangular Arbitrage (Crypto) ────────────────────────────────
function TriangularArb() {
  const [prices, setPrices] = useState({ BTCUSDT:68420, ETHUSDT:3521, ETHBTC:0.05148 })
  const [running, setRunning] = useState(false)
  const [log, setLog]         = useState([])
  const timerRef              = useRef(null)

  useEffect(() => {
    if (!running) return
    timerRef.current = setInterval(() => {
      setPrices(p => {
        const newBTC  = p.BTCUSDT * (1 + (Math.random()-0.5)*0.0008)
        const newETH  = p.ETHUSDT * (1 + (Math.random()-0.5)*0.0008)
        const newRatio= p.ETHBTC  * (1 + (Math.random()-0.5)*0.0004)
        const impliedRatio = newETH / newBTC
        const deviation    = (impliedRatio - newRatio) / newRatio * 100
        if (Math.abs(deviation) > 0.05) {
          setLog(l => [{ time: new Date().toLocaleTimeString(), btc: newBTC.toFixed(2), eth: newETH.toFixed(2), ratio: newRatio.toFixed(5), implied: impliedRatio.toFixed(5), deviation: deviation.toFixed(4), profit: (Math.abs(deviation) * 1000).toFixed(2) }, ...l].slice(0, 10))
        }
        return { BTCUSDT: +newBTC.toFixed(2), ETHUSDT: +newETH.toFixed(2), ETHBTC: +newRatio.toFixed(5) }
      })
    }, 800)
    return () => clearInterval(timerRef.current)
  }, [running])

  const impliedRatio  = +(prices.ETHUSDT / prices.BTCUSDT).toFixed(5)
  const deviation     = +((impliedRatio - prices.ETHBTC) / prices.ETHBTC * 100).toFixed(4)
  const arbExists     = Math.abs(deviation) > 0.05

  return (
    <div style={{ background: K.card, border: `1px solid ${K.border}`, borderRadius: 8 }}>
      <div style={{ padding: '10px 14px', borderBottom: `1px solid ${K.border}`, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span style={{ fontSize: 10, fontWeight: 800, color: K.dim, letterSpacing: '0.08em' }}>TRIANGULAR ARBITRAGE — CRYPTO — AT14</span>
        <button onClick={() => setRunning(!running)}
          style={{ padding: '5px 12px', borderRadius: 4, border: `1px solid ${running?K.red:K.green}`, background: running?K.redBg:K.greenBg, color: running?K.red:K.green, fontSize: 11, fontWeight: 700, cursor: 'pointer' }}>
          {running ? '⏹ Stop' : '▶ Start Live'}
        </button>
      </div>
      <div style={{ padding: 16 }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10, marginBottom: 14 }}>
          {[
            { label: 'BTC/USDT', value: `$${fmt(prices.BTCUSDT, 2)}`, color: K.amber },
            { label: 'ETH/USDT', value: `$${fmt(prices.ETHUSDT, 2)}`, color: K.purple },
            { label: 'ETH/BTC (direct)', value: prices.ETHBTC, color: K.blue },
          ].map(item => (
            <div key={item.label} style={{ background: K.panel, borderRadius: 6, padding: '10px 12px', textAlign: 'center' }}>
              <div style={{ fontSize: 10, color: K.dim, marginBottom: 4 }}>{item.label}</div>
              <div style={{ fontFamily: 'monospace', fontWeight: 800, fontSize: 16, color: item.color }}>{item.value}</div>
            </div>
          ))}
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 14 }}>
          <div style={{ background: K.panel, borderRadius: 6, padding: '10px 12px' }}>
            <div style={{ fontSize: 10, color: K.dim, marginBottom: 3 }}>Implied ETH/BTC (from USD pairs)</div>
            <div style={{ fontFamily: 'monospace', fontWeight: 700, fontSize: 15, color: K.text }}>{impliedRatio}</div>
          </div>
          <div style={{ background: arbExists ? K.greenBg : K.panel, border: `1px solid ${arbExists ? K.green : K.border}`, borderRadius: 6, padding: '10px 12px' }}>
            <div style={{ fontSize: 10, color: K.dim, marginBottom: 3 }}>Deviation</div>
            <div style={{ fontFamily: 'monospace', fontWeight: 700, fontSize: 15, color: arbExists ? K.green : K.muted }}>
              {deviation > 0 ? '+' : ''}{deviation}% {arbExists ? '← ARB!' : ''}
            </div>
          </div>
        </div>

        {/* Log */}
        {log.length > 0 && (
          <div style={{ maxHeight: 200, overflowY: 'auto' }}>
            <div style={{ fontSize: 10, color: K.muted, marginBottom: 6, fontWeight: 800, letterSpacing: '0.08em' }}>OPPORTUNITY LOG</div>
            <table className="k-table">
              <thead><tr>{['TIME','BTC','ETH','DIRECT','IMPLIED','DEV%','PROFIT/1K'].map(h=><th key={h}>{h}</th>)}</tr></thead>
              <tbody>
                {log.map((l, i) => (
                  <tr key={i}>
                    <td style={{ fontFamily:'monospace', fontSize:10, color:K.dim }}>{l.time}</td>
                    <td style={{ fontFamily:'monospace', fontSize:11 }}>${l.btc}</td>
                    <td style={{ fontFamily:'monospace', fontSize:11 }}>${l.eth}</td>
                    <td style={{ fontFamily:'monospace', fontSize:11, color:K.dim }}>{l.ratio}</td>
                    <td style={{ fontFamily:'monospace', fontSize:11, color:K.blue }}>{l.implied}</td>
                    <td style={{ fontFamily:'monospace', fontSize:11, color:K.amber, fontWeight:700 }}>{l.deviation}%</td>
                    <td style={{ fontFamily:'monospace', fontSize:11, color:K.green, fontWeight:700 }}>${l.profit}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}

// ── HFT Latency Simulator ────────────────────────────────────────
function HFTSimulator() {
  const [running, setRunning] = useState(false)
  const [orders, setOrders]   = useState([])
  const [stats,  setStats]    = useState({ sent:0, filled:0, cancelled:0, avgLatency:0, pnl:0 })
  const timerRef = useRef(null)

  const STRATEGIES = ['Market Making','Momentum Scalp','Spoofing Detection','Statistical Arb']

  useEffect(() => {
    if (!running) return
    let sent=0, filled=0, cancelled=0, totalLat=0, pnl=0
    timerRef.current = setInterval(() => {
      const latency  = Math.floor(Math.random() * 150 + 10)  // 10-160ms
      const status   = latency < 50 ? 'FILLED' : latency < 100 ? 'PARTIAL' : Math.random() > 0.3 ? 'CANCELLED' : 'FILLED'
      const profit   = status === 'FILLED' ? (Math.random() - 0.45) * 200 : 0
      sent++; totalLat += latency
      if (status === 'FILLED') { filled++; pnl += profit }
      else if (status === 'CANCELLED') cancelled++
      const newOrder = {
        id: sent, time: new Date().toLocaleTimeString(), symbol: ['RELIANCE.NS','TCS.NS','HDFCBANK.NS','SBIN.NS'][Math.floor(Math.random()*4)].replace('.NS',''),
        strategy: STRATEGIES[Math.floor(Math.random()*4)], type: Math.random()>0.5?'BUY':'SELL',
        latency, status, profit: profit.toFixed(2),
      }
      setOrders(o => [newOrder, ...o].slice(0, 20))
      setStats({ sent, filled, cancelled, avgLatency: Math.round(totalLat/sent), pnl: +pnl.toFixed(2) })
    }, 500)
    return () => clearInterval(timerRef.current)
  }, [running])

  return (
    <div style={{ background: K.card, border: `1px solid ${K.border}`, borderRadius: 8 }}>
      <div style={{ padding: '10px 14px', borderBottom: `1px solid ${K.border}`, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span style={{ fontSize: 10, fontWeight: 800, color: K.dim, letterSpacing: '0.08em' }}>HFT LATENCY SIMULATOR — AT17</span>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          {running && <span style={{ fontSize: 11, color: K.green, animation: 'pulse 1s infinite' }}>● LIVE</span>}
          <button onClick={() => { setRunning(!running); if (running) { setOrders([]); setStats({sent:0,filled:0,cancelled:0,avgLatency:0,pnl:0}) } }}
            style={{ padding: '5px 12px', borderRadius: 4, border: `1px solid ${running?K.red:K.green}`, background: running?K.redBg:K.greenBg, color: running?K.red:K.green, fontSize: 11, fontWeight: 700, cursor: 'pointer' }}>
            {running ? '⏹ Stop' : '▶ Start Simulation'}
          </button>
        </div>
      </div>
      <div style={{ padding: 14 }}>
        {/* Stats */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 8, marginBottom: 14 }}>
          {[
            { l:'Orders Sent',  v:stats.sent,           c:K.text },
            { l:'Filled',       v:stats.filled,          c:K.green },
            { l:'Cancelled',    v:stats.cancelled,       c:K.red },
            { l:'Avg Latency',  v:`${stats.avgLatency}ms`,c:stats.avgLatency<50?K.green:stats.avgLatency<100?K.amber:K.red },
            { l:'P&L',          v:`₹${fmt(stats.pnl)}`, c:stats.pnl>=0?K.green:K.red },
          ].map((s, i) => (
            <div key={i} style={{ background: K.panel, borderRadius: 5, padding: '10px 12px', textAlign: 'center' }}>
              <div style={{ fontSize: 10, color: K.dim, marginBottom: 3 }}>{s.l}</div>
              <div style={{ fontFamily: 'monospace', fontWeight: 800, fontSize: 16, color: s.c }}>{s.v}</div>
            </div>
          ))}
        </div>

        {/* Latency meter */}
        <div style={{ marginBottom: 14 }}>
          <div style={{ fontSize: 10, color: K.dim, marginBottom: 6, fontWeight: 700 }}>LATENCY BENCHMARKS</div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {[
              { label: '< 1ms — Co-location (NSE Colocation)', color: K.green },
              { label: '1–10ms — Direct Market Access (DMA)', color: K.blue },
              { label: '10–50ms — Retail API', color: K.amber },
              { label: '> 100ms — Manual trading', color: K.red },
            ].map((b, i) => (
              <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 11, color: K.dim }}>
                <div style={{ width: 8, height: 8, borderRadius: '50%', background: b.color }} />{b.label}
              </div>
            ))}
          </div>
        </div>

        {/* Order stream */}
        {orders.length > 0 && (
          <div style={{ maxHeight: 250, overflowY: 'auto' }}>
            <table className="k-table">
              <thead><tr>{['ID','TIME','SYMBOL','STRATEGY','TYPE','LATENCY','STATUS','P&L'].map(h=><th key={h}>{h}</th>)}</tr></thead>
              <tbody>
                {orders.map(o => (
                  <tr key={o.id}>
                    <td style={{ color: K.muted, fontSize: 10 }}>#{o.id}</td>
                    <td style={{ fontFamily:'monospace', fontSize:10, color:K.dim }}>{o.time}</td>
                    <td style={{ fontFamily:'monospace', fontWeight:700, color:K.blue }}>{o.symbol}</td>
                    <td style={{ fontSize:10, color:K.dim }}>{o.strategy}</td>
                    <td><span className={o.type==='BUY'?'tag-buy':'tag-sell'}>{o.type}</span></td>
                    <td style={{ fontFamily:'monospace', fontWeight:700, color:o.latency<50?K.green:o.latency<100?K.amber:K.red }}>{o.latency}ms</td>
                    <td><span style={{ fontSize:10, fontWeight:700, color:o.status==='FILLED'?K.green:o.status==='PARTIAL'?K.amber:K.red }}>{o.status}</span></td>
                    <td style={{ fontFamily:'monospace', fontWeight:700, color:parseFloat(o.profit)>=0?K.green:K.red }}>
                      {o.status==='FILLED'?`₹${o.profit}`:'—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* SEBI compliance note */}
        <div style={{ marginTop: 12, background: '#0e1a30', border: '1px solid #1a3a6e', borderRadius: 6, padding: '10px 14px' }}>
          <div style={{ fontSize: 11, color: K.blue, fontWeight: 700, marginBottom: 4 }}>⚠ SEBI HFT Regulations (AT17)</div>
          <div style={{ fontSize: 11, color: '#6b8fc7', lineHeight: 1.6 }}>
            SEBI Circular SEBI/HO/MRD2/2021 mandates: (1) Order-to-trade ratio limits, (2) Minimum resting time for orders, (3) Co-location infrastructure approval, (4) Real-time risk monitoring, (5) Kill switch implementation. All HFT systems require SEBI broker partnership and algorithm registration.
          </div>
        </div>
      </div>
    </div>
  )
}

// ── SEBI Compliance Checklist ────────────────────────────────────
function SEBICompliance() {
  const [checked, setChecked] = useState({})
  const ITEMS = [
    { id:'1', category:'Registration', text:'Algorithm registered with SEBI-approved broker', mandatory:true },
    { id:'2', category:'Registration', text:'Unique algo ID obtained from exchange (NSE/BSE)', mandatory:true },
    { id:'3', category:'Risk Controls', text:'Order-level price band checks implemented (±1% from LTP)', mandatory:true },
    { id:'4', category:'Risk Controls', text:'Quantity limits per order and per second defined', mandatory:true },
    { id:'5', category:'Risk Controls', text:'Loss limits per trade, day, and month configured', mandatory:true },
    { id:'6', category:'Kill Switch', text:'Hardware kill switch available to halt all orders instantly', mandatory:true },
    { id:'7', category:'Kill Switch', text:'Software kill switch accessible to both operator and broker', mandatory:true },
    { id:'8', category:'Audit Trail', text:'Complete order log maintained for minimum 5 years', mandatory:true },
    { id:'9', category:'Audit Trail', text:'Strategy logic documented and version-controlled', mandatory:false },
    { id:'10',category:'Testing',   text:'Paper trading completed with minimum 3 months data', mandatory:false },
    { id:'11',category:'Testing',   text:'Stress testing done on 2008, 2020 crash scenarios', mandatory:false },
    { id:'12',category:'Testing',   text:'Slippage and impact cost factored into backtest', mandatory:false },
    { id:'13',category:'Reporting', text:'Monthly P&L report submitted to broker', mandatory:false },
    { id:'14',category:'Reporting', text:'Unusual activity alerts configured', mandatory:false },
  ]

  const mandatoryDone = ITEMS.filter(i => i.mandatory).filter(i => checked[i.id]).length
  const totalMandatory = ITEMS.filter(i => i.mandatory).length
  const score = Math.round((Object.keys(checked).length / ITEMS.length) * 100)

  const categories = [...new Set(ITEMS.map(i => i.category))]

  return (
    <div style={{ background: K.card, border: `1px solid ${K.border}`, borderRadius: 8 }}>
      <div style={{ padding: '10px 14px', borderBottom: `1px solid ${K.border}`, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span style={{ fontSize: 10, fontWeight: 800, color: K.dim, letterSpacing: '0.08em' }}>SEBI COMPLIANCE CHECKLIST — AT17</span>
        <div style={{ display: 'flex', align: 'center', gap: 10 }}>
          <span style={{ fontSize: 12, color: K.dim }}>Mandatory: <span style={{ fontFamily:'monospace', fontWeight:700, color: mandatoryDone===totalMandatory?K.green:K.amber }}>{mandatoryDone}/{totalMandatory}</span></span>
          <span style={{ fontSize: 12, color: K.dim }}>Score: <span style={{ fontFamily:'monospace', fontWeight:700, color: score>80?K.green:score>50?K.amber:K.red }}>{score}%</span></span>
        </div>
      </div>
      <div style={{ padding: 14 }}>
        {/* Progress bar */}
        <div style={{ height: 6, background: K.panel, borderRadius: 3, marginBottom: 16, overflow: 'hidden' }}>
          <div style={{ height: '100%', width: `${score}%`, background: score>80?K.green:score>50?K.amber:K.red, borderRadius: 3, transition: 'width 0.3s' }} />
        </div>
        {categories.map(cat => (
          <div key={cat} style={{ marginBottom: 14 }}>
            <div style={{ fontSize: 10, fontWeight: 800, color: K.blue, marginBottom: 8, letterSpacing: '0.06em' }}>{cat.toUpperCase()}</div>
            {ITEMS.filter(i => i.category === cat).map(item => (
              <div key={item.id} onClick={() => setChecked(c => ({ ...c, [item.id]: !c[item.id] }))}
                style={{ display: 'flex', alignItems: 'flex-start', gap: 10, padding: '8px 10px', marginBottom: 3, borderRadius: 5, cursor: 'pointer', background: checked[item.id] ? K.greenBg : K.panel, border: `1px solid ${checked[item.id] ? K.green+'44' : K.border}`, transition: 'all 0.15s' }}>
                <div style={{ width: 16, height: 16, borderRadius: 3, border: `2px solid ${checked[item.id] ? K.green : K.border}`, background: checked[item.id] ? K.green : 'transparent', flexShrink: 0, display:'flex', alignItems:'center', justifyContent:'center', marginTop: 1 }}>
                  {checked[item.id] && <svg width="10" height="8" viewBox="0 0 10 8"><path d="M1 4l3 3 5-6" stroke="white" strokeWidth="2" fill="none" strokeLinecap="round"/></svg>}
                </div>
                <div style={{ flex: 1 }}>
                  <span style={{ fontSize: 12, color: checked[item.id] ? K.green : K.text }}>{item.text}</span>
                  {item.mandatory && <span style={{ marginLeft: 6, fontSize: 9, background: K.redBg, color: K.red, padding: '1px 5px', borderRadius: 3, fontWeight: 700 }}>MANDATORY</span>}
                </div>
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  )
}

// ── Main ─────────────────────────────────────────────────────────
export default function Arbitrage() {
  const [tab, setTab] = useState('cashfut')

  const TABS = [
    { id: 'cashfut',  label: '📊 Cash-Fut Arb',   session: 'AT13' },
    { id: 'index',    label: '📈 Index Arb',       session: 'AT14' },
    { id: 'pairs',    label: '🔗 Pairs Trading',   session: 'AT14' },
    { id: 'triangular',label:'⚡ Triangular Arb', session: 'AT14' },
    { id: 'hft',      label: '🚀 HFT Simulator',  session: 'AT17' },
    { id: 'sebi',     label: '⚖️ SEBI Compliance', session: 'AT17' },
  ]

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <h1 style={{ fontSize: 22, fontWeight: 800, color: K.text, margin: 0 }}>Arbitrage & HFT Lab</h1>
          <p style={{ fontSize: 12, color: K.dim, marginTop: 3 }}>Sessions AT13–AT17 — Live arb detection · HFT simulation · SEBI compliance</p>
        </div>
      </div>

      {/* Tab bar */}
      <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', background: K.panel, padding: 8, borderRadius: 8, border: `1px solid ${K.border}` }}>
        {TABS.map(t => (
          <button key={t.id} onClick={() => setTab(t.id)}
            style={{ padding: '7px 13px', borderRadius: 5, border: `1px solid ${tab===t.id?K.blue:K.border}`, background: tab===t.id?K.hover:'transparent', color: tab===t.id?K.blue:K.dim, fontSize: 12, fontWeight: 600, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 5 }}>
            {t.label}
            <span style={{ fontSize: 9, background:'#1a2a50', color:K.blue, padding:'1px 5px', borderRadius:3, fontWeight:700 }}>{t.session}</span>
          </button>
        ))}
      </div>

      {tab === 'cashfut'   && <CashFuturesArb />}
      {tab === 'index'     && <IndexArb />}
      {tab === 'pairs'     && <PairsTrading />}
      {tab === 'triangular'&& <TriangularArb />}
      {tab === 'hft'       && <HFTSimulator />}
      {tab === 'sebi'      && <SEBICompliance />}
    </div>
  )
}
