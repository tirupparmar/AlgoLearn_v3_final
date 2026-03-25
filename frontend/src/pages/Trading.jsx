// ─────────────────────────────────────────────────────────────────────────────
// AlgoLearn India — Paper Trading Engine (Phase 4)
// Sessions AT11 · AT12 — Market/Limit/SL/Bracket/Basket orders
// ─────────────────────────────────────────────────────────────────────────────
import { useState, useMemo, useEffect, useRef } from 'react'
import { createChart, LineStyle } from 'lightweight-charts'
import { usePortfolioStore } from '../store/portfolioStore'
import { useMarketStore }    from '../store/marketStore'
import { useAuthStore }      from '../store/authStore'
import MarketStatusBanner    from '../components/MarketStatusBanner'
import niftyData from '../data/nifty50.json'

const K = { bg:'#0e1117', panel:'#161b27', card:'#1c2333', hover:'#222d42', border:'#2a3347', borderH:'#3d4f6e', text:'#d1d8e8', dim:'#6b7a99', muted:'#3a4560', green:'#26a69a', greenBg:'#0d2a28', red:'#ef5350', redBg:'#2a0d0d', blue:'#5b8af5', amber:'#f59e0b', navy:'#0C447C' }
const fmt  = (n, d=2) => n == null ? '—' : Number(n).toLocaleString('en-IN', { minimumFractionDigits:d, maximumFractionDigits:d })
const fmtC = n => `₹${fmt(n)}`

// ── Advanced Candlestick Chart ──────────────────────────────
function BigChart({ symbol }) {
  const el = useRef(null); const cr = useRef(null)
  const history = useMarketStore(s => s.history)
  const fetchHistory = useMarketStore(s => s.fetchHistory)
  const bars = history[symbol] || []
  
  useEffect(() => { fetchHistory(symbol, '3mo') }, [symbol])

  useEffect(() => {
    if (!el.current || bars.length < 5) return
    cr.current?.remove(); cr.current = null
    const chart = createChart(el.current, {
      width: el.current.clientWidth, height: 400,
      layout: { background: { color: K.panel }, textColor: K.dim, fontSize: 11 },
      grid:   { vertLines: { color: '#1a2236', style: LineStyle.Dotted }, horzLines: { color: '#1a2236', style: LineStyle.Dotted } },
      rightPriceScale: { borderColor: K.border },
      timeScale: { borderColor: K.border, timeVisible: true },
      crosshair: { mode: 1 },
    })
    cr.current = chart
    const series = chart.addCandlestickSeries({ upColor: K.green, downColor: K.red, borderVisible: false, wickUpColor: K.green, wickDownColor: K.red })
    series.setData(bars.map(d => ({ time: d.time, open: d.open, high: d.high, low: d.low, close: d.close })))
    chart.timeScale().fitContent()
    const ro = new ResizeObserver(() => { if (el.current && cr.current) cr.current.applyOptions({ width: el.current.clientWidth }) })
    ro.observe(el.current)
    return () => { ro.disconnect(); cr.current?.remove(); cr.current = null }
  }, [bars, symbol])
  
  return (
    <div style={{ background: K.panel, border: `1px solid ${K.border}`, borderRadius: 8, overflow: 'hidden' }}>
      <div style={{ padding: '10px 14px', borderBottom: `1px solid ${K.border}`, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span style={{ fontSize: 11, fontWeight: 800, color: K.blue, letterSpacing: '0.08em' }}>{symbol.replace('.NS','')} — 3 MONTHS</span>
      </div>
      <div ref={el} style={{ width: '100%', height: '400px' }} />
    </div>
  )
}

// ── Watchlist Sidebar ────────────────────────────────────────────
function WatchlistSidebar({ symbol, setSymbol }) {
  const { stocks, prices, changes } = useMarketStore()
  const [search, setSearch] = useState('')
  const filtered = useMemo(() => stocks.filter(s => s.symbol.toLowerCase().includes(search.toLowerCase()) || s.name.toLowerCase().includes(search.toLowerCase())), [search, stocks])
  
  return (
    <div style={{ display: 'flex', flexDirection: 'column', background: K.panel, border: `1px solid ${K.border}`, borderRadius: 8, height: '100%', overflow: 'hidden', minWidth: 280 }}>
      <div style={{ padding: '10px 14px', borderBottom: `1px solid ${K.border}` }}>
        <input placeholder="Search stocks (eg. RELIANCE)..." value={search} onChange={e=>setSearch(e.target.value)} style={{ width: '100%', background: K.card, border: `1px solid ${K.border}`, borderRadius: 4, padding: '8px 10px', color: K.text, fontSize: 12, outline: 'none' }} />
      </div>
      <div style={{ flex: 1, overflowY: 'auto' }}>
        {filtered.map(s => {
          const ltp = prices[s.symbol] || s.price
          const chg = changes[s.symbol]?.changePct || 0
          const up = chg >= 0
          const active = symbol === s.symbol
          return (
            <div key={s.symbol} onClick={() => setSymbol(s.symbol)} style={{ display: 'flex', justifyContent: 'space-between', padding: '12px 14px', cursor: 'pointer', borderBottom: `1px solid ${K.border}44`, background: active ? K.hover : 'transparent', transition: 'all 0.1s' }} onMouseEnter={e => !active && (e.currentTarget.style.background = K.card)} onMouseLeave={e => !active && (e.currentTarget.style.background = 'transparent')}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                <span style={{ fontSize: 13, fontWeight: 700, fontFamily: 'monospace', color: active ? K.blue : K.text }}>{s.symbol.replace('.NS','')}</span>
                <span style={{ fontSize: 10, color: K.dim }}>{s.sector || 'Equities'}</span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 2 }}>
                <span style={{ fontSize: 13, fontFamily: 'monospace', fontWeight: 600, color: up ? K.green : K.red }}>₹{ltp.toFixed(2)}</span>
                <span style={{ fontSize: 10, fontFamily: 'monospace', color: up ? K.green : K.red }}>{up?'+':''}{chg.toFixed(2)}%</span>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

// ── Order entry panel ────────────────────────────────────────────
function OrderPanel({ symbol, setSymbol }) {
  const [orderType,  setOrderType]  = useState('MARKET')
  const [side,       setSide]       = useState('BUY')
  const [qty,        setQty]        = useState(1)
  const [limitPrice, setLimitPrice] = useState('')
  const [slPrice,    setSlPrice]    = useState('')
  const [targetPrice,setTargetPrice]= useState('')
  const [msg,        setMsg]        = useState(null)
  const [searchQ,    setSearchQ]    = useState('')
  const [showSearch, setShowSearch] = useState(false)

  const placeOrder = usePortfolioStore(s => s.placeOrder)
  const prices     = useMarketStore(s => s.prices)
  const changes    = useMarketStore(s => s.changes)
  const history    = useMarketStore(s => s.history)
  const token      = useAuthStore(s => s.token)

  const stockInfo = niftyData.stocks.find(s => s.symbol === symbol)
  const livePrice = prices[symbol] || stockInfo?.price || 0
  const chg       = changes[symbol]?.changePct || 0
  const execPrice = orderType === 'MARKET' ? livePrice : parseFloat(limitPrice) || livePrice

  const cost     = qty * execPrice
  const brok     = Math.round(cost * 0.0003)
  const total    = cost + brok

  const filtered = useMemo(() => niftyData.stocks.filter(s =>
    s.symbol.toLowerCase().includes(searchQ.toLowerCase()) ||
    s.name.toLowerCase().includes(searchQ.toLowerCase())
  ).slice(0, 15), [searchQ])

  const handleSubmit = async () => {
    const result = await placeOrder({ symbol, name: stockInfo?.name || symbol, side: side, qty: parseInt(qty), price: execPrice, slPrice: slPrice ? parseFloat(slPrice) : null, targetPrice: targetPrice ? parseFloat(targetPrice) : null }, token)
    if (result) {
      setMsg({ ok: result.ok, text: result.msg })
      setTimeout(() => setMsg(null), 4000)
    }
  }

  return (
    <div style={{ background: K.card, border: `1px solid ${K.border}`, borderRadius: 8, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
      {/* Header */}
      <div style={{ padding: '10px 14px', borderBottom: `1px solid ${K.border}` }}>
        <div style={{ fontSize: 10, fontWeight: 800, color: K.dim, letterSpacing: '0.08em', marginBottom: 8 }}>ORDER TICKET — {symbol.replace('.NS','')}</div>
        {/* Price */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginTop: 8 }}>
          <span style={{ fontFamily: 'monospace', fontSize: 20, fontWeight: 800, color: K.text }}>₹{fmt(livePrice)}</span>
          <span style={{ fontFamily: 'monospace', fontSize: 12, color: chg >= 0 ? K.green : K.red }}>{chg >= 0 ? '▲' : '▼'} {Math.abs(chg).toFixed(2)}%</span>
        </div>
      </div>

      {/* Order form */}
      <div style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 10, flex: 1 }}>
        {/* Buy / Sell toggle */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 0, background: K.panel, borderRadius: 5, padding: 3, border: `1px solid ${K.border}` }}>
          {['BUY','SELL'].map(s => (
            <button key={s} onClick={() => setSide(s)}
              style={{ padding: '7px', borderRadius: 3, border: 'none', cursor: 'pointer', fontWeight: 700, fontSize: 13, background: side === s ? (s==='BUY' ? K.green : K.red) : 'transparent', color: side === s ? 'white' : K.dim, transition: 'all 0.15s' }}>
              {s}
            </button>
          ))}
        </div>

        {/* Order type */}
        <div>
          <div style={{ fontSize: 10, color: K.dim, marginBottom: 5, fontWeight: 600 }}>ORDER TYPE</div>
          <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
            {['MARKET','LIMIT','SL','BRACKET'].map(t => (
              <button key={t} onClick={() => setOrderType(t)}
                style={{ padding: '4px 10px', borderRadius: 4, border: `1px solid ${orderType===t ? K.blue : K.border}`, background: orderType===t ? K.blue+'22' : 'transparent', color: orderType===t ? K.blue : K.dim, fontSize: 11, fontWeight: 600, cursor: 'pointer' }}>
                {t}
              </button>
            ))}
          </div>
        </div>

        {/* Order type education */}
        <div style={{ background: K.panel, borderRadius: 5, padding: '8px 10px', fontSize: 11, color: K.dim, borderLeft: `3px solid ${K.blue}` }}>
          {orderType==='MARKET' && '📌 Market Order: Executes immediately at current market price. No price guarantee.'}
          {orderType==='LIMIT'  && '📌 Limit Order: Executes only at your specified price or better. May not fill if price isn\'t reached.'}
          {orderType==='SL'     && '📌 Stop-Loss Order: Triggers a market order when price hits your stop trigger. Protects against losses.'}
          {orderType==='BRACKET'&& '📌 Bracket Order: Entry + automatic Stop-Loss + automatic Target. Complete risk management in one order.'}
        </div>

        {/* Qty */}
        <div>
          <div style={{ fontSize: 10, color: K.dim, marginBottom: 5, fontWeight: 600 }}>QUANTITY</div>
          <input type="number" min="1" value={qty} onChange={e => setQty(Math.max(1, parseInt(e.target.value)||1))}
            className="k-input" style={{ textAlign: 'right', fontFamily: 'monospace' }} />
        </div>

        {/* Limit price */}
        {(orderType==='LIMIT'||orderType==='SL'||orderType==='BRACKET') && (
          <div>
            <div style={{ fontSize: 10, color: K.dim, marginBottom: 5, fontWeight: 600 }}>
              {orderType==='SL' ? 'TRIGGER PRICE' : 'LIMIT PRICE'}
            </div>
            <input type="number" step="0.05" value={limitPrice} onChange={e => setLimitPrice(e.target.value)}
              placeholder={`₹${fmt(livePrice)}`} className="k-input" style={{ textAlign: 'right', fontFamily: 'monospace' }} />
          </div>
        )}

        {/* SL + Target for bracket */}
        {orderType==='BRACKET' && (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            <div>
              <div style={{ fontSize: 10, color: K.red, marginBottom: 5, fontWeight: 600 }}>STOP LOSS</div>
              <input type="number" step="0.05" value={slPrice} onChange={e => setSlPrice(e.target.value)}
                placeholder={`₹${fmt(livePrice * 0.98)}`} className="k-input" style={{ textAlign: 'right', fontFamily: 'monospace', fontSize: 12 }} />
            </div>
            <div>
              <div style={{ fontSize: 10, color: K.green, marginBottom: 5, fontWeight: 600 }}>TARGET</div>
              <input type="number" step="0.05" value={targetPrice} onChange={e => setTargetPrice(e.target.value)}
                placeholder={`₹${fmt(livePrice * 1.04)}`} className="k-input" style={{ textAlign: 'right', fontFamily: 'monospace', fontSize: 12 }} />
            </div>
          </div>
        )}

        {/* Summary */}
        <div style={{ background: K.panel, borderRadius: 5, padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: 4 }}>
          {[
            ['Exec Price', `₹${fmt(execPrice)}`],
            ['Qty', qty],
            ['Value', `₹${fmt(cost)}`],
            ['Brokerage (~)', `₹${fmt(brok)}`],
            ['Total', `₹${fmt(total)}`],
          ].map(([k, v]) => (
            <div key={k} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12 }}>
              <span style={{ color: K.dim }}>{k}</span>
              <span style={{ fontFamily: 'monospace', fontWeight: 600, color: K.text }}>{v}</span>
            </div>
          ))}
        </div>

        {/* Submit */}
        <button onClick={handleSubmit}
          style={{ width: '100%', padding: '11px', borderRadius: 6, border: 'none', cursor: 'pointer', fontWeight: 800, fontSize: 14, background: side==='BUY' ? K.green : K.red, color: 'white', transition: 'opacity 0.15s' }}
          onMouseEnter={e => e.currentTarget.style.opacity='0.85'}
          onMouseLeave={e => e.currentTarget.style.opacity='1'}>
          {side} {qty} × {symbol.replace('.NS','')}
        </button>

        {/* Message */}
        {msg && (
          <div style={{ padding: '9px 12px', borderRadius: 5, background: msg.ok ? K.greenBg : K.redBg, border: `1px solid ${msg.ok ? K.green : K.red}`, fontSize: 12, color: msg.ok ? K.green : K.red }}>
            {msg.text}
          </div>
        )}
      </div>
    </div>
  )
}

// ── Market depth (simulated) ─────────────────────────────────────
function OrderBook({ symbol }) {
  const prices = useMarketStore(s => s.prices)
  const ltp    = prices[symbol] || niftyData.stocks.find(s => s.symbol === symbol)?.price || 1000
  const spread = ltp * 0.0002

  const bids = Array.from({ length: 5 }, (_, i) => ({
    price: +(ltp - spread * (i + 1)).toFixed(2),
    qty:   Math.floor(Math.random() * 800 + 200),
    orders: Math.floor(Math.random() * 15 + 1),
  }))
  const asks = Array.from({ length: 5 }, (_, i) => ({
    price: +(ltp + spread * (i + 1)).toFixed(2),
    qty:   Math.floor(Math.random() * 800 + 200),
    orders: Math.floor(Math.random() * 15 + 1),
  }))
  const maxQty = Math.max(...bids.map(b => b.qty), ...asks.map(a => a.qty))

  return (
    <div style={{ background: K.card, border: `1px solid ${K.border}`, borderRadius: 8, overflow: 'hidden' }}>
      <div style={{ padding: '10px 14px', borderBottom: `1px solid ${K.border}` }}>
        <span style={{ fontSize: 10, fontWeight: 800, color: K.dim, letterSpacing: '0.08em' }}>MARKET DEPTH (L2) — AT11</span>
      </div>
      <div style={{ padding: '0 0 8px' }}>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1 }}>
          {/* Bids */}
          <div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', padding: '6px 12px', fontSize: 10, fontWeight: 700, color: K.dim, borderBottom: `1px solid ${K.border}` }}>
              <span>ORDERS</span><span style={{ textAlign: 'right' }}>QTY</span><span style={{ textAlign: 'right' }}>BID</span>
            </div>
            {bids.map((b, i) => (
              <div key={i} style={{ position: 'relative', display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', padding: '5px 12px', fontSize: 12 }}>
                <div style={{ position: 'absolute', right: 0, top: 0, bottom: 0, background: K.green+'18', width: `${(b.qty/maxQty)*80}%` }} />
                <span style={{ color: K.dim, position: 'relative' }}>{b.orders}</span>
                <span style={{ textAlign: 'right', fontFamily: 'monospace', color: K.dim, position: 'relative' }}>{b.qty}</span>
                <span style={{ textAlign: 'right', fontFamily: 'monospace', fontWeight: 700, color: K.green, position: 'relative' }}>{b.price.toFixed(2)}</span>
              </div>
            ))}
          </div>
          {/* Asks */}
          <div style={{ borderLeft: `1px solid ${K.border}` }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', padding: '6px 12px', fontSize: 10, fontWeight: 700, color: K.dim, borderBottom: `1px solid ${K.border}` }}>
              <span>ASK</span><span style={{ textAlign: 'right' }}>QTY</span><span style={{ textAlign: 'right' }}>ORDERS</span>
            </div>
            {asks.map((a, i) => (
              <div key={i} style={{ position: 'relative', display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', padding: '5px 12px', fontSize: 12 }}>
                <div style={{ position: 'absolute', left: 0, top: 0, bottom: 0, background: K.red+'18', width: `${(a.qty/maxQty)*80}%` }} />
                <span style={{ fontFamily: 'monospace', fontWeight: 700, color: K.red, position: 'relative' }}>{a.price.toFixed(2)}</span>
                <span style={{ textAlign: 'right', fontFamily: 'monospace', color: K.dim, position: 'relative' }}>{a.qty}</span>
                <span style={{ textAlign: 'right', color: K.dim, position: 'relative' }}>{a.orders}</span>
              </div>
            ))}
          </div>
        </div>

        {/* LTP row */}
        <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', padding: '8px', background: K.panel, margin: '4px 0', gap: 8 }}>
          <span style={{ fontSize: 11, color: K.dim }}>LTP</span>
          <span style={{ fontFamily: 'monospace', fontWeight: 800, fontSize: 16, color: K.text }}>₹{fmt(ltp)}</span>
        </div>

        {/* Total row */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', padding: '0 12px', marginTop: 4 }}>
          <div style={{ fontSize: 11 }}>
            <span style={{ color: K.dim }}>Total Bid: </span>
            <span style={{ fontFamily: 'monospace', color: K.green }}>{bids.reduce((s,b) => s+b.qty, 0).toLocaleString('en-IN')}</span>
          </div>
          <div style={{ fontSize: 11, textAlign: 'right' }}>
            <span style={{ color: K.dim }}>Total Ask: </span>
            <span style={{ fontFamily: 'monospace', color: K.red }}>{asks.reduce((s,a) => s+a.qty, 0).toLocaleString('en-IN')}</span>
          </div>
        </div>
      </div>
    </div>
  )
}

// ── Portfolio holdings ───────────────────────────────────────────
function Holdings() {
  const { holdings, trades, placeOrder, cash } = usePortfolioStore()
  const prices  = useMarketStore(s => s.prices)

  const invested = Object.entries(holdings).reduce((sum, [sym, h]) => sum + h.qty * (prices[sym] || h.avgPrice), 0)
  const total    = cash + invested
  const pnl      = total - 1_000_000

  return (
    <div style={{ background: K.card, border: `1px solid ${K.border}`, borderRadius: 8, overflow: 'hidden' }}>
      <div style={{ padding: '10px 14px', borderBottom: `1px solid ${K.border}`, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span style={{ fontSize: 10, fontWeight: 800, color: K.dim, letterSpacing: '0.08em' }}>POSITIONS ({Object.keys(holdings).length})</span>
        <div style={{ display: 'flex', gap: 16 }}>
          <span style={{ fontSize: 11, color: K.dim }}>Cash: <span style={{ fontFamily: 'monospace', color: K.text }}>₹{fmt(cash)}</span></span>
          <span style={{ fontSize: 11, color: K.dim }}>P&L: <span style={{ fontFamily: 'monospace', fontWeight: 700, color: pnl >= 0 ? K.green : K.red }}>{pnl>=0?'+':''}₹{fmt(Math.abs(pnl))}</span></span>
        </div>
      </div>
      {Object.keys(holdings).length === 0 ? (
        <div style={{ padding: 32, textAlign: 'center', color: K.dim, fontSize: 13 }}>No open positions. Place an order to begin.</div>
      ) : (
        <table className="k-table">
          <thead><tr>{['SYMBOL','QTY','AVG','LTP','P&L','P&L %','ACTION'].map(h => <th key={h}>{h}</th>)}</tr></thead>
          <tbody>
            {Object.entries(holdings).map(([sym, h]) => {
              const cur = prices[sym] || h.avgPrice
              const p   = (cur - h.avgPrice) * h.qty
              const pct = ((cur - h.avgPrice) / h.avgPrice * 100)
              const up  = p >= 0
              return (
                <tr key={sym}>
                  <td style={{ fontFamily: 'monospace', fontWeight: 700, color: K.blue }}>{sym.replace('.NS','')}</td>
                  <td style={{ fontFamily: 'monospace' }}>{h.qty}</td>
                  <td style={{ fontFamily: 'monospace' }}>₹{h.avgPrice.toFixed(2)}</td>
                  <td style={{ fontFamily: 'monospace', fontWeight: 700, color: K.text }}>₹{cur.toFixed(2)}</td>
                  <td style={{ fontFamily: 'monospace', fontWeight: 700, color: up ? K.green : K.red }}>{up?'+':''}₹{Math.round(p).toLocaleString('en-IN')}</td>
                  <td style={{ fontFamily: 'monospace', color: up ? K.green : K.red }}>{up?'+':''}{pct.toFixed(2)}%</td>
                  <td>
                    <button onClick={() => { const r = placeOrder({ symbol: sym, name: h.name, side: 'SELL', qty: h.qty, price: cur }); alert(r?.msg || 'Error') }}
                      style={{ padding: '3px 10px', borderRadius: 3, background: K.redBg, color: K.red, border: `1px solid ${K.red}`, fontSize: 11, fontWeight: 700, cursor: 'pointer' }}>
                      EXIT
                    </button>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      )}
    </div>
  )
}

// ── Trade history ────────────────────────────────────────────────
function TradeHistory() {
  const trades = usePortfolioStore(s => s.trades)
  const [filter, setFilter] = useState('ALL')

  const filtered = [...trades].reverse().filter(t => filter === 'ALL' || t.type === filter).slice(0, 30)

  return (
    <div style={{ background: K.card, border: `1px solid ${K.border}`, borderRadius: 8, overflow: 'hidden' }}>
      <div style={{ padding: '10px 14px', borderBottom: `1px solid ${K.border}`, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span style={{ fontSize: 10, fontWeight: 800, color: K.dim, letterSpacing: '0.08em' }}>TRADE HISTORY ({trades.length})</span>
        <div style={{ display: 'flex', gap: 4 }}>
          {['ALL','BUY','SELL'].map(f => (
            <button key={f} onClick={() => setFilter(f)}
              style={{ padding: '3px 9px', borderRadius: 3, border: `1px solid ${filter===f ? K.blue : K.border}`, background: filter===f ? K.blue+'22' : 'transparent', color: filter===f ? K.blue : K.dim, fontSize: 11, fontWeight: 600, cursor: 'pointer' }}>
              {f}
            </button>
          ))}
        </div>
      </div>
      {filtered.length === 0 ? (
        <div style={{ padding: 32, textAlign: 'center', color: K.dim, fontSize: 13 }}>No trades yet.</div>
      ) : (
        <div style={{ maxHeight: 300, overflowY: 'auto' }}>
          <table className="k-table">
            <thead><tr>{['DATE','SYMBOL','TYPE','QTY','PRICE','VALUE','P&L'].map(h => <th key={h}>{h}</th>)}</tr></thead>
            <tbody>
              {filtered.map(t => (
                <tr key={t.id}>
                  <td style={{ color: K.dim, fontSize: 11 }}>{new Date(t.time).toLocaleString('en-IN', { dateStyle:'short', timeStyle:'short' })}</td>
                  <td style={{ fontFamily: 'monospace', fontWeight: 700, color: K.blue }}>{t.symbol.replace('.NS','')}</td>
                  <td><span className={(t.side||t.type)==='BUY'?'tag-buy':'tag-sell'}>{t.side||t.type}</span></td>
                  <td style={{ fontFamily: 'monospace' }}>{t.qty}</td>
                  <td style={{ fontFamily: 'monospace' }}>₹{t.price.toFixed(2)}</td>
                  <td style={{ fontFamily: 'monospace', color: K.dim }}>₹{fmt(t.qty * t.price)}</td>
                  <td style={{ fontFamily: 'monospace', fontWeight: 700, color: t.pnl==null ? K.dim : t.pnl>=0 ? K.green : K.red }}>
                    {t.pnl==null ? '—' : `${t.pnl>=0?'+':''}₹${Math.abs(t.pnl).toLocaleString('en-IN')}`}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

// ── AT12 — Order types education panel ──────────────────────────
function OrderTypesEdu() {
  return (
    <div style={{ background: K.card, border: `1px solid ${K.border}`, borderRadius: 8 }}>
      <div style={{ padding: '10px 14px', borderBottom: `1px solid ${K.border}` }}>
        <span style={{ fontSize: 10, fontWeight: 800, color: K.dim, letterSpacing: '0.08em' }}>ORDER TYPES — AT12 REFERENCE</span>
      </div>
      <div style={{ padding: 14, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
        {[
          { type:'Market',  color:K.blue, icon:'⚡', desc:'Executes immediately at best available price. Fast but no price certainty. Use in liquid stocks.', when:'Breaking news, momentum trades, urgent exits.' },
          { type:'Limit',   color:K.green,icon:'🎯', desc:'Executes only at your specified price or better. Price certainty but may not fill.', when:'Range trading, accumulation, precise entries.' },
          { type:'Stop-Loss',color:K.red, icon:'🛡', desc:'Triggers when price hits stop price, then executes as market order. Protects downside.', when:'Exit losing trades automatically. Mandatory for all algo systems.' },
          { type:'Bracket', color:K.amber,icon:'📦', desc:'3-in-1: Entry + Stop-Loss + Target. Auto-exits on either condition. Best risk management.', when:'Intraday trades, options, any trade with defined R:R.' },
          { type:'GTT',     color:K.purple||'#a78bfa',icon:'⏰', desc:'Good Till Triggered — order stays open until price condition met. NSE supports 1 year.', when:'Long-term accumulation, swing trade entries at target levels.' },
          { type:'AMO',     color:K.dim,  icon:'🌙', desc:'After Market Order — placed after market hours, executed at next session open.', when:'When you can\'t watch the market during trading hours.' },
        ].map(item => (
          <div key={item.type} style={{ background: K.panel, border: `1px solid ${K.border}`, borderRadius: 6, padding: '10px 12px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 7, marginBottom: 6 }}>
              <span style={{ fontSize: 16 }}>{item.icon}</span>
              <span style={{ fontWeight: 700, fontSize: 13, color: item.color }}>{item.type}</span>
            </div>
            <p style={{ margin: 0, fontSize: 11, color: K.dim, lineHeight: 1.5, marginBottom: 6 }}>{item.desc}</p>
            <p style={{ margin: 0, fontSize: 10, color: K.muted }}><strong style={{ color: K.dim }}>When to use:</strong> {item.when}</p>
          </div>
        ))}
      </div>
      <div style={{ margin: '0 14px 14px', background: '#0e1a30', border: '1px solid #1a3a6e', borderRadius: 6, padding: '10px 14px', fontSize: 11, color: '#6b8fc7' }}>
        <strong style={{ color: K.blue }}>SEBI Rule: </strong>All algorithmic trading systems must have order-level risk controls. Stop-loss orders are mandatory in NSE-approved algo systems. Bracket orders help implement this automatically.
      </div>
    </div>
  )
}

// ── Basket order ─────────────────────────────────────────────────
function BasketOrder() {
  const prices     = useMarketStore(s => s.prices)
  const placeBasket = usePortfolioStore(s => s.placeBasket)
  const [items, setItems] = useState([
    { symbol: 'RELIANCE.NS', type: 'BUY', qty: 1, weight: 25 },
    { symbol: 'TCS.NS',      type: 'BUY', qty: 1, weight: 25 },
    { symbol: 'HDFCBANK.NS', type: 'BUY', qty: 2, weight: 25 },
    { symbol: 'INFY.NS',     type: 'BUY', qty: 2, weight: 25 },
  ])
  const [msg, setMsg] = useState(null)

  const totalValue = items.reduce((sum, it) => sum + it.qty * (prices[it.symbol] || niftyData.stocks.find(s => s.symbol===it.symbol)?.price || 0), 0)

  const execute = () => {
    const orders = items.map(it => ({
      symbol: it.symbol, name: niftyData.stocks.find(s=>s.symbol===it.symbol)?.name || it.symbol,
      side: it.type, qty: it.qty, price: prices[it.symbol] || niftyData.stocks.find(s=>s.symbol===it.symbol)?.price || 0
    }))
    const results = placeBasket(orders)
    const ok = results.filter(r => r?.ok).length
    setMsg({ ok: ok > 0, text: `${ok}/${results.length} orders executed successfully.` })
    setTimeout(() => setMsg(null), 4000)
  }

  return (
    <div style={{ background: K.card, border: `1px solid ${K.border}`, borderRadius: 8 }}>
      <div style={{ padding: '10px 14px', borderBottom: `1px solid ${K.border}`, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span style={{ fontSize: 10, fontWeight: 800, color: K.dim, letterSpacing: '0.08em' }}>BASKET ORDER — AT12</span>
        <span style={{ fontSize: 11, color: K.dim }}>Total: <span style={{ fontFamily: 'monospace', color: K.text }}>₹{fmt(totalValue)}</span></span>
      </div>
      <div style={{ padding: 12 }}>
        <table className="k-table" style={{ marginBottom: 12 }}>
          <thead><tr>{['SYMBOL','SIDE','QTY','PRICE','VALUE'].map(h=><th key={h}>{h}</th>)}</tr></thead>
          <tbody>
            {items.map((it, i) => {
              const p = prices[it.symbol] || niftyData.stocks.find(s=>s.symbol===it.symbol)?.price || 0
              return (
                <tr key={i}>
                  <td style={{ fontFamily: 'monospace', fontWeight: 700, color: K.blue }}>{it.symbol.replace('.NS','')}</td>
                  <td>
                    <select value={it.type} onChange={e => setItems(items.map((x,j) => j===i ? {...x, type: e.target.value} : x))} className="k-select" style={{ fontSize: 11, padding: '3px 6px' }}>
                      <option>BUY</option><option>SELL</option>
                    </select>
                  </td>
                  <td>
                    <input type="number" min="1" value={it.qty} onChange={e => setItems(items.map((x,j) => j===i ? {...x, qty: parseInt(e.target.value)||1} : x))}
                      style={{ width: 60, background: K.panel, border: `1px solid ${K.border}`, borderRadius: 4, color: K.text, padding: '3px 6px', fontSize: 12, fontFamily: 'monospace', outline: 'none' }} />
                  </td>
                  <td style={{ fontFamily: 'monospace', color: K.dim }}>₹{fmt(p)}</td>
                  <td style={{ fontFamily: 'monospace' }}>₹{fmt(it.qty * p)}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <button onClick={execute}
            style={{ padding: '9px 20px', background: K.navy, border: 'none', borderRadius: 5, color: 'white', fontSize: 13, fontWeight: 700, cursor: 'pointer' }}>
            Execute Basket
          </button>
          {msg && <span style={{ fontSize: 12, color: msg.ok ? K.green : K.red }}>{msg.text}</span>}
        </div>
      </div>
    </div>
  )
}

// ── Main Trading page ────────────────────────────────────────────
export default function Trading() {
  const [symbol, setSymbol] = useState('RELIANCE.NS')
  const [tab,    setTab]    = useState('trade')
  const { token } = useAuthStore()

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16, height: 'calc(100vh - 100px)' }}>
      <MarketStatusBanner />
      
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
        <div>
          <h1 style={{ fontSize: 22, fontWeight: 800, color: K.text, margin: 0 }}>Advanced Terminal</h1>
          <p style={{ fontSize: 12, color: K.dim, marginTop: 3 }}>Integrated Charting, Order Book, and Portfolio Management</p>
        </div>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {[
            { id: 'trade',   label: '💹 Trade Panel' },
            { id: 'basket',  label: '🧺 Basket Orders' },
            { id: 'edu',     label: '📚 Edu: Order Types' },
          ].map(t => (
            <button key={t.id} onClick={() => setTab(t.id)}
              style={{ padding: '7px 14px', borderRadius: 5, border: `1px solid ${tab===t.id ? K.blue : K.border}`, background: tab===t.id ? K.hover : 'transparent', color: tab===t.id ? K.blue : K.dim, fontSize: 12, fontWeight: 600, cursor: 'pointer' }}>
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {tab === 'trade' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(280px, 320px) 1fr minmax(300px, 340px)', gap: 16, flex: 1, minHeight: 0 }}>
          {/* Left: Watchlist Screener */}
          <WatchlistSidebar symbol={symbol} setSymbol={setSymbol} />
          
          {/* Middle: Chart + Portfolio */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16, overflowY: 'auto' }}>
            <BigChart symbol={symbol} />
            <Holdings />
            <TradeHistory />
          </div>

          {/* Right: Quick Order + Depth */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16, overflowY: 'auto' }}>
            <OrderPanel symbol={symbol} setSymbol={setSymbol} />
            <OrderBook symbol={symbol} />
          </div>
        </div>
      )}

      {tab === 'basket' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(280px, 320px) 1fr', gap: 16, flex: 1, minHeight: 0 }}>
          <WatchlistSidebar symbol={symbol} setSymbol={setSymbol} />
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16, overflowY: 'auto' }}>
            <BasketOrder />
            <Holdings />
            <TradeHistory />
          </div>
        </div>
      )}

      {tab === 'edu' && <OrderTypesEdu />}
    </div>
  )
}
