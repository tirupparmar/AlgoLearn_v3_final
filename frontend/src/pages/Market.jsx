import { useState, useEffect, useRef } from 'react'
import { useMarketStore } from '../store/marketStore'

function Section({ id, title, subtitle, badge, children }) {
  return (
    <div id={id} className="card overflow-hidden">
      <div className="card-header flex items-center justify-between">
        <div>
          <span className="font-semibold text-gray-800">{title}</span>
          {subtitle && <span className="text-xs text-gray-400 ml-2">{subtitle}</span>}
        </div>
        {badge && <span className="text-xs bg-blue-50 text-blue-700 px-2 py-1 rounded font-medium">{badge}</span>}
      </div>
      <div className="p-5">{children}</div>
    </div>
  )
}

function LiveMarketFeed() {
  const { stocks, prices, changes } = useMarketStore()
  const [filter, setFilter] = useState('All')
  const [sort, setSort] = useState('changePct')
  const [search, setSearch] = useState('')
  const sectors = ['All', ...new Set(stocks.map(s => s.sector))]
  const filtered = stocks
    .filter(s => filter === 'All' || s.sector === filter)
    .filter(s => s.name.toLowerCase().includes(search.toLowerCase()) || s.symbol.toLowerCase().includes(search.toLowerCase()))
    .map(s => ({ ...s, ltp: prices[s.symbol] || s.price, change: changes[s.symbol]?.change || 0, changePct: changes[s.symbol]?.changePct || 0 }))
    .sort((a, b) => sort === 'changePct' ? b.changePct - a.changePct : sort === 'price' ? b.ltp - a.ltp : a.name.localeCompare(b.name))
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        <input className="border border-gray-200 rounded-lg px-3 py-1.5 text-sm w-48 focus:outline-none focus:ring-2 focus:ring-blue-200" placeholder="Search stock..." value={search} onChange={e => setSearch(e.target.value)} />
        <select className="border border-gray-200 rounded-lg px-3 py-1.5 text-sm" value={sort} onChange={e => setSort(e.target.value)}>
          <option value="changePct">Sort: % Change</option>
          <option value="price">Sort: Price</option>
          <option value="name">Sort: Name</option>
        </select>
        <div className="flex flex-wrap gap-1">
          {sectors.map(s => (
            <button key={s} onClick={() => setFilter(s)} className={`px-2 py-1 rounded text-xs font-medium transition-colors ${filter === s ? 'bg-[#0C447C] text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}>{s}</button>
          ))}
        </div>
      </div>
      <div className="overflow-x-auto rounded-lg border border-gray-100">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 text-xs text-gray-500">
            <tr>
              <th className="py-2 px-3 text-left">Symbol</th>
              <th className="py-2 px-3 text-left">Company</th>
              <th className="py-2 px-3 text-left">Sector</th>
              <th className="py-2 px-3 text-right">LTP (Rs)</th>
              <th className="py-2 px-3 text-right">Change</th>
              <th className="py-2 px-3 text-right">% Change</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map(s => {
              const up = s.changePct >= 0
              return (
                <tr key={s.symbol} className="border-t border-gray-50 hover:bg-gray-50 transition-colors">
                  <td className="py-2 px-3 font-medium font-mono text-xs text-blue-800">{s.symbol.replace('.NS','')}</td>
                  <td className="py-2 px-3 text-gray-700 max-w-xs truncate">{s.name}</td>
                  <td className="py-2 px-3"><span className="tag-neutral">{s.sector}</span></td>
                  <td className="py-2 px-3 text-right font-price font-medium">{s.ltp.toFixed(2)}</td>
                  <td className={`py-2 px-3 text-right font-price text-xs ${up?'text-green-600':'text-red-600'}`}>{up?'+':''}{s.change.toFixed(2)}</td>
                  <td className={`py-2 px-3 text-right font-price font-medium ${up?'text-green-600':'text-red-600'}`}>
                    <span className={`px-1.5 py-0.5 rounded text-xs ${up?'bg-green-50':'bg-red-50'}`}>{up?'+':''}{s.changePct.toFixed(2)}%</span>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-gray-400">Showing {filtered.length} of {stocks.length} stocks · Prices update every 1.5s (simulated ticks)</p>
    </div>
  )
}

const ALGO_TYPES = [
  { name: 'High Frequency Trading (HFT)', freq: 'Microseconds to Milliseconds', examples: 'Market making, latency arbitrage, statistical arbitrage', firms: 'Jump Trading, Virtu Financial, Tower Research', india: 'Allowed via co-location at NSE/BSE. SEBI regulated since 2012.', color: 'border-red-200 bg-red-50', badge: 'bg-red-100 text-red-700', speed: 100 },
  { name: 'Medium Frequency Trading', freq: 'Seconds to Minutes', examples: 'Momentum, mean reversion, pairs trading, scalping', firms: 'Most prop desks, quant hedge funds', india: 'Most common in India for retail algo traders with broker APIs.', color: 'border-amber-200 bg-amber-50', badge: 'bg-amber-100 text-amber-700', speed: 65 },
  { name: 'Low Frequency / Systematic', freq: 'Hours to Days', examples: 'Trend following, factor investing, smart beta', firms: 'AQR Capital, Renaissance Technologies', india: 'Accessible to retail. No special approval needed. Most learner-friendly.', color: 'border-green-200 bg-green-50', badge: 'bg-green-100 text-green-700', speed: 30 },
  { name: 'Event Driven', freq: 'Triggered by events', examples: 'Earnings plays, corporate actions, news-based algos', firms: 'Hedge funds with NLP/AI capabilities', india: 'Growing in India with AI/NLP tools. F&O chain analysis common.', color: 'border-purple-200 bg-purple-50', badge: 'bg-purple-100 text-purple-700', speed: 45 },
]

function AlgoTypes() {
  const [active, setActive] = useState(0)
  const t = ALGO_TYPES[active]
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {ALGO_TYPES.map((a, i) => (
          <button key={i} onClick={() => setActive(i)} className={`p-3 rounded-xl border-2 text-left transition-all ${active === i ? a.color : 'border-gray-100 hover:border-gray-200 bg-white'}`}>
            <p className={`text-xs font-bold px-2 py-0.5 rounded inline-block mb-2 ${a.badge}`}>{['HFT','MFT','LFT','Event'][i]}</p>
            <p className="text-sm font-semibold text-gray-800 leading-tight">{a.name}</p>
            <div className="mt-2 h-1.5 bg-gray-200 rounded-full"><div className="h-1.5 rounded-full bg-[#0C447C]" style={{ width: `${a.speed}%` }} /></div>
            <p className="text-xs text-gray-500 mt-1">{a.freq}</p>
          </button>
        ))}
      </div>
      <div className={`rounded-xl border-2 p-5 ${t.color}`}>
        <h3 className="font-bold text-gray-800 text-lg mb-3">{t.name}</h3>
        <div className="grid md:grid-cols-2 gap-4 text-sm">
          <div><p className="text-xs text-gray-500 uppercase font-medium mb-1">Frequency</p><p>{t.freq}</p></div>
          <div><p className="text-xs text-gray-500 uppercase font-medium mb-1">Examples</p><p>{t.examples}</p></div>
          <div><p className="text-xs text-gray-500 uppercase font-medium mb-1">Known Firms</p><p>{t.firms}</p></div>
          <div><p className="text-xs text-gray-500 uppercase font-medium mb-1">India Context</p><p>{t.india}</p></div>
        </div>
      </div>
    </div>
  )
}

function generateBook(mid) {
  const bids = [], asks = []
  for (let i = 0; i < 10; i++) {
    bids.push({ price: +(mid - 0.05*(i+1)*1.2).toFixed(2), qty: Math.floor(200 + Math.random()*5000) })
    asks.push({ price: +(mid + 0.05*(i+1)*1.2).toFixed(2), qty: Math.floor(200 + Math.random()*5000) })
  }
  bids.sort((a,b) => b.price - a.price)
  asks.sort((a,b) => a.price - b.price)
  return { bids, asks }
}

function OrderBook() {
  const { stocks, prices } = useMarketStore()
  const [sel, setSel] = useState('RELIANCE.NS')
  const [book, setBook] = useState(null)
  const [flash, setFlash] = useState({})
  const mid = prices[sel] || stocks.find(s=>s.symbol===sel)?.price || 2987
  useEffect(() => {
    setBook(generateBook(mid))
    const iv = setInterval(() => {
      setBook(prev => {
        if (!prev) return generateBook(mid)
        const nb = { bids: [...prev.bids], asks: [...prev.asks] }
        const nf = {}
        for (let i=0;i<3;i++) {
          const bi=Math.floor(Math.random()*10), ai=Math.floor(Math.random()*10)
          nb.bids[bi]={...nb.bids[bi],qty:Math.floor(200+Math.random()*5000)}
          nb.asks[ai]={...nb.asks[ai],qty:Math.floor(200+Math.random()*5000)}
          nf[`b${bi}`]=true; nf[`a${ai}`]=true
        }
        setFlash(nf); setTimeout(()=>setFlash({}),300)
        return nb
      })
    }, 1200)
    return () => clearInterval(iv)
  }, [sel])
  if (!book) return <div className="py-8 text-center text-gray-400">Loading...</div>
  const maxB = Math.max(...book.bids.map(b=>b.qty))
  const maxA = Math.max(...book.asks.map(a=>a.qty))
  const spread = (book.asks[0].price - book.bids[0].price).toFixed(2)
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-4 flex-wrap">
        <select className="border border-gray-200 rounded-lg px-3 py-1.5 text-sm" value={sel} onChange={e=>setSel(e.target.value)}>
          {stocks.map(s=><option key={s.symbol} value={s.symbol}>{s.symbol.replace('.NS','')} — {s.name}</option>)}
        </select>
        <span className="text-sm"><span className="text-gray-500">LTP: </span><span className="font-price font-bold">Rs {mid.toFixed(2)}</span></span>
        <span className="text-sm"><span className="text-gray-500">Spread: </span><span className="font-price text-amber-700">Rs {spread}</span></span>
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div>
          <div className="grid grid-cols-2 text-xs text-gray-400 font-medium pb-1 border-b border-gray-100"><span>Bid Qty</span><span className="text-right">Price (Rs)</span></div>
          {book.bids.map((b,i) => (
            <div key={i} className={`grid grid-cols-2 py-1 text-sm relative ${flash[`b${i}`]?'bg-green-50':''} ${i===0?'font-bold':''}`}>
              <div className="absolute inset-0 opacity-10 bg-green-400 rounded" style={{width:`${(b.qty/maxB)*100}%`}} />
              <span className="font-price text-green-700 relative z-10">{b.qty.toLocaleString('en-IN')}</span>
              <span className="font-price text-right text-green-800 relative z-10">{b.price.toFixed(2)}</span>
            </div>
          ))}
        </div>
        <div>
          <div className="grid grid-cols-2 text-xs text-gray-400 font-medium pb-1 border-b border-gray-100"><span>Price (Rs)</span><span className="text-right">Ask Qty</span></div>
          {book.asks.map((a,i) => (
            <div key={i} className={`grid grid-cols-2 py-1 text-sm relative ${flash[`a${i}`]?'bg-red-50':''} ${i===0?'font-bold':''}`}>
              <div className="absolute right-0 inset-y-0 opacity-10 bg-red-400 rounded" style={{width:`${(a.qty/maxA)*100}%`}} />
              <span className="font-price text-red-800 relative z-10">{a.price.toFixed(2)}</span>
              <span className="font-price text-right text-red-700 relative z-10">{a.qty.toLocaleString('en-IN')}</span>
            </div>
          ))}
        </div>
      </div>
      <div className="bg-blue-50 rounded-lg p-3 text-xs text-blue-800">
        <strong>Green = Buyers (Bids)</strong> willing to buy at that price. <strong>Red = Sellers (Asks)</strong> willing to sell. The gap between best bid and best ask is the <strong>spread (Rs {spread})</strong>. Your market order fills at the best available price immediately.
      </div>
    </div>
  )
}

const STEPS = [
  { step:1, title:'Order Placement', icon:'1', what:'Investor places BUY/SELL order via broker platform or API.', detail:'Order types: Market (instant fill), Limit (specific price), SL (stop-loss), SL-M (stop-loss market). Bracket and Cover orders also available on most platforms.', india:'NSE/BSE accept orders from 9:00 AM. Pre-open collection 9:00-9:15 AM. After-market orders (AMO) accepted 3:45 PM - 9:00 AM.', color:'border-blue-200 bg-blue-50', hc:'bg-blue-600' },
  { step:2, title:'Risk Validation (RMS)', icon:'2', what:'Broker Risk Management System validates the order before exchange submission.', detail:'Checks: Available margin and funds, position limits, price bands (upper/lower circuit filters), daily exposure limits. Failed checks = REJECTED before reaching exchange.', india:'SEBI mandates RMS for all brokers. Peak margin reporting since Dec 2021. Margin pledging rules apply for F&O.', color:'border-purple-200 bg-purple-50', hc:'bg-purple-600' },
  { step:3, title:'Order Routing (OMS)', icon:'3', what:'Order Management System routes the validated order to the correct exchange and segment.', detail:'Routes to: NSE/BSE Equity (EQ), Futures & Options (FO), Currency Derivatives (CDS), Commodity (MCX). Smart order routing picks best price across exchanges.', india:'NSE uses NEAT system. Colocation facility in NSE Mahape data center gives sub-ms access to HFT firms.', color:'border-teal-200 bg-teal-50', hc:'bg-teal-600' },
  { step:4, title:'Matching Engine', icon:'4', what:'Exchange matching engine pairs buy and sell orders using Price-Time priority algorithm.', detail:'Price Priority: Best price matched first (highest bid, lowest ask). Time Priority: Among same-price orders, earliest order wins. Partial fills are possible and common.', india:'NSE matching engine handles over 1 million orders per second. Pre-open uses special equilibrium price discovery (see Pre-Open tab).', color:'border-amber-200 bg-amber-50', hc:'bg-amber-600' },
  { step:5, title:'Trade Confirmation', icon:'5', what:'Matched trade confirmed. Both buyer and seller receive real-time confirmation.', detail:'Confirmation includes: traded price, quantity, exchange timestamp, unique trade ID. Broker sends via app or API instantly. Contract note generated by end of day.', india:'SEBI mandates contract note delivery by 24 hours. NSE trade confirmations are real-time. Tax (STT, GST, stamp duty) auto-calculated.', color:'border-green-200 bg-green-50', hc:'bg-green-600' },
  { step:6, title:'Settlement (T+1)', icon:'6', what:'Funds and securities exchanged between buyer and seller via clearing corporation.', detail:'India T+1 settlement since 2023 (among fastest globally). NSCCL (NSE) and ICCL (BSE) act as central counterparties. Demat accounts credited/debited automatically.', india:'India moved from T+2 to T+1 in Jan 2023. Shares in demat next trading day. Cash settled by 3:30 PM next day. F&O settles daily (MTM) and at expiry.', color:'border-emerald-200 bg-emerald-50', hc:'bg-emerald-600' },
]

function TradeLifecycle() {
  const [active, setActive] = useState(0)
  const [playing, setPlaying] = useState(false)
  const ivRef = useRef(null)
  const s = STEPS[active]
  const startAuto = () => {
    setPlaying(true)
    ivRef.current = setInterval(() => {
      setActive(prev => {
        if (prev >= STEPS.length-1) { clearInterval(ivRef.current); setPlaying(false); return prev }
        return prev+1
      })
    }, 2000)
  }
  useEffect(() => () => clearInterval(ivRef.current), [])
  return (
    <div className="space-y-4">
      <div className="flex gap-2 flex-wrap">
        {STEPS.map((st,i) => (
          <button key={i} onClick={() => { setActive(i); setPlaying(false); clearInterval(ivRef.current) }}
            className={`px-3 py-1.5 rounded-full text-xs font-semibold border-2 transition-all ${active===i ? `${st.hc} text-white border-transparent` : i<active ? 'bg-gray-100 text-gray-400 border-gray-200' : 'bg-white text-gray-600 border-gray-200 hover:border-gray-300'}`}>
            {st.step}. {st.title}
          </button>
        ))}
      </div>
      <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
        <div className="h-2 bg-[#0C447C] rounded-full transition-all duration-500" style={{width:`${((active+1)/STEPS.length)*100}%`}} />
      </div>
      <div className={`rounded-xl border-2 p-5 ${s.color}`}>
        <span className={`text-xs font-bold px-2 py-0.5 rounded text-white ${s.hc}`}>Step {s.step} of {STEPS.length}</span>
        <h3 className="font-bold text-gray-800 text-lg mt-2 mb-3">{s.title}</h3>
        <p className="text-gray-700 mb-3">{s.what}</p>
        <div className="grid md:grid-cols-2 gap-3 text-sm">
          <div className="bg-white bg-opacity-70 rounded-lg p-3"><p className="text-xs font-semibold text-gray-500 mb-1">HOW IT WORKS</p><p>{s.detail}</p></div>
          <div className="bg-white bg-opacity-70 rounded-lg p-3"><p className="text-xs font-semibold text-gray-500 mb-1">INDIA SPECIFIC</p><p>{s.india}</p></div>
        </div>
      </div>
      <div className="flex gap-2">
        <button onClick={() => setActive(a=>Math.max(0,a-1))} className="btn-secondary" disabled={active===0}>Prev</button>
        <button onClick={() => { setActive(0); setPlaying(false); clearInterval(ivRef.current) }} className="btn-secondary">Reset</button>
        <button onClick={playing ? ()=>{setPlaying(false);clearInterval(ivRef.current)} : startAuto} className={playing?'btn-danger':'btn-primary'}>
          {playing ? 'Pause' : 'Auto Play'}
        </button>
        <button onClick={() => setActive(a=>Math.min(STEPS.length-1,a+1))} className="btn-secondary" disabled={active===STEPS.length-1}>Next</button>
      </div>
    </div>
  )
}

function PreOpenAuction() {
  const [orders, setOrders] = useState([
    {type:'BUY',qty:500,price:2980},{type:'BUY',qty:1000,price:2985},{type:'BUY',qty:800,price:2990},{type:'BUY',qty:600,price:2995},
    {type:'SELL',qty:400,price:2975},{type:'SELL',qty:700,price:2980},{type:'SELL',qty:900,price:2985},{type:'SELL',qty:500,price:2990},
  ])
  const [no, setNo] = useState({type:'BUY',qty:100,price:2985})
  const calc = () => {
    const prices = [...new Set(orders.map(o=>o.price))].sort((a,b)=>a-b)
    let bestT=0
    const rows = prices.map(p => {
      const d=orders.filter(o=>o.type==='BUY'&&o.price>=p).reduce((s,o)=>s+o.qty,0)
      const su=orders.filter(o=>o.type==='SELL'&&o.price<=p).reduce((s,o)=>s+o.qty,0)
      const t=Math.min(d,su)
      if(t>bestT) bestT=t
      return {price:p,demand:d,supply:su,tradable:t}
    })
    return rows.map(r=>({...r,isEquil:r.tradable===bestT&&bestT>0}))
  }
  const result = calc()
  const equil  = result.find(r=>r.isEquil)
  return (
    <div className="space-y-4">
      <div className="bg-blue-50 rounded-lg p-3 text-sm text-blue-800">
        <strong>Pre-open (9:00-9:15 AM):</strong> Orders are collected. Exchange finds the price where maximum quantity can trade. That becomes the opening price.
      </div>
      <div className="flex gap-2 flex-wrap items-end">
        <div><label className="text-xs text-gray-500 block mb-1">Type</label>
          <select className="border border-gray-200 rounded-lg px-3 py-1.5 text-sm" value={no.type} onChange={e=>setNo(p=>({...p,type:e.target.value}))}>
            <option>BUY</option><option>SELL</option>
          </select>
        </div>
        <div><label className="text-xs text-gray-500 block mb-1">Qty</label>
          <input type="number" className="border border-gray-200 rounded-lg px-3 py-1.5 text-sm w-24" value={no.qty} onChange={e=>setNo(p=>({...p,qty:+e.target.value}))} />
        </div>
        <div><label className="text-xs text-gray-500 block mb-1">Price (Rs)</label>
          <input type="number" className="border border-gray-200 rounded-lg px-3 py-1.5 text-sm w-28" value={no.price} onChange={e=>setNo(p=>({...p,price:+e.target.value}))} />
        </div>
        <button onClick={()=>no.qty>0&&no.price>0&&setOrders(p=>[...p,{...no}])} className="btn-primary">Add Order</button>
        <button onClick={()=>setOrders(orders.slice(0,8))} className="btn-secondary">Reset</button>
      </div>
      <div className="grid md:grid-cols-2 gap-4">
        <div>
          <p className="text-xs font-semibold text-gray-500 mb-2">ORDERS ({orders.length})</p>
          <div className="max-h-52 overflow-y-auto space-y-1">
            {orders.map((o,i)=>(
              <div key={i} className={`flex justify-between text-sm px-3 py-1.5 rounded ${o.type==='BUY'?'bg-green-50 text-green-800':'bg-red-50 text-red-800'}`}>
                <span className="font-medium">{o.type}</span>
                <span className="font-price">{o.qty} @ Rs {o.price}</span>
              </div>
            ))}
          </div>
        </div>
        <div>
          <p className="text-xs font-semibold text-gray-500 mb-2">EQUILIBRIUM CALCULATION</p>
          <table className="w-full text-xs">
            <thead className="bg-gray-50"><tr><th className="py-1 px-2 text-left">Price</th><th className="py-1 px-2 text-right text-green-700">Demand</th><th className="py-1 px-2 text-right text-red-700">Supply</th><th className="py-1 px-2 text-right">Tradable</th></tr></thead>
            <tbody>
              {result.map((r,i)=>(
                <tr key={i} className={`border-t ${r.isEquil?'bg-yellow-50 font-bold':''}`}>
                  <td className="py-1 px-2 font-price">{r.isEquil&&<span className="text-yellow-600 mr-1">*</span>}Rs {r.price}</td>
                  <td className="py-1 px-2 text-right text-green-700 font-price">{r.demand.toLocaleString()}</td>
                  <td className="py-1 px-2 text-right text-red-700 font-price">{r.supply.toLocaleString()}</td>
                  <td className="py-1 px-2 text-right font-price">{r.tradable.toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      {equil && (
        <div className="bg-yellow-50 border-2 border-yellow-300 rounded-xl p-4 text-sm">
          <p className="font-bold text-yellow-800">Opening Price = Rs {equil.price} — Max tradable: {equil.tradable.toLocaleString()} shares</p>
          <p className="text-yellow-700 mt-1">At Rs {equil.price}: {equil.demand.toLocaleString()} demanded, {equil.supply.toLocaleString()} supplied. Min = {equil.tradable.toLocaleString()} traded.</p>
        </div>
      )}
    </div>
  )
}

const CB_LEVELS = [
  {trigger:10,duration:'45 minutes trading halt',color:'text-amber-700 bg-amber-50 border-amber-200'},
  {trigger:15,duration:'1hr 45min halt (or closes if after 1 PM)',color:'text-orange-700 bg-orange-50 border-orange-200'},
  {trigger:20,duration:'Market closes for rest of day',color:'text-red-700 bg-red-50 border-red-200'},
]
const TICKS = [
  {inst:'NSE Equity (price >= Rs 1)',tick:'Rs 0.05',ex:'Rs 2987.05 to Rs 2987.10'},
  {inst:'NSE Equity (price < Rs 1)', tick:'Rs 0.01',ex:'Rs 0.85 to Rs 0.86'},
  {inst:'Nifty 50 Futures',          tick:'Rs 0.05',ex:'24312.10 to 24312.15'},
  {inst:'Bank Nifty Futures',         tick:'Rs 0.05',ex:'52341.75 to 52341.80'},
  {inst:'Nifty/BN Options',           tick:'Rs 0.05',ex:'Rs 145.25 to Rs 145.30'},
  {inst:'Currency USDINR',            tick:'Rs 0.0025',ex:'83.4225 to 83.4250'},
]

function CircuitBreakers() {
  const [val, setVal] = useState(24312)
  const base = 24312
  const pct  = ((val-base)/base*100)
  const abs  = Math.abs(pct)
  const triggered = CB_LEVELS.filter(c=>abs>=c.trigger)
  const current   = triggered[triggered.length-1]
  return (
    <div className="space-y-5">
      <div className="bg-gray-50 rounded-xl p-4">
        <p className="text-sm font-semibold text-gray-700 mb-3">Circuit Breaker Simulator — drag to simulate Nifty movement</p>
        <div className="flex items-center gap-6 flex-wrap">
          <div className="flex-1 min-w-48">
            <input type="range" min="18000" max="32000" step="50" value={val} onChange={e=>setVal(+e.target.value)} className="w-full" />
            <div className="flex justify-between text-xs text-gray-400 mt-1"><span>18,000</span><span>Base: {base.toLocaleString()}</span><span>32,000</span></div>
          </div>
          <div>
            <p className="text-3xl font-price font-bold">{val.toLocaleString('en-IN')}</p>
            <p className={`text-sm font-semibold ${pct>=0?'text-green-600':'text-red-600'}`}>{pct>=0?'+':''}{pct.toFixed(2)}%</p>
          </div>
          {current ? (
            <div className={`px-4 py-3 rounded-xl border-2 ${current.color}`}>
              <p className="font-bold text-sm">CIRCUIT BREAKER TRIGGERED</p>
              <p className="text-xs mt-0.5">{current.trigger}% level — {current.duration}</p>
            </div>
          ) : (
            <div className="px-4 py-3 rounded-xl border-2 border-green-200 bg-green-50 text-green-700">
              <p className="font-bold text-sm">Market Normal</p>
              <p className="text-xs mt-0.5">No circuit breakers triggered</p>
            </div>
          )}
        </div>
      </div>
      <div className="space-y-2">
        {CB_LEVELS.map((c,i)=>(
          <div key={i} className={`flex items-center gap-4 p-3 rounded-lg border-2 ${c.color} ${current?.trigger===c.trigger?'ring-2 ring-red-400':''}`}>
            <span className="text-2xl font-bold w-14 shrink-0">{c.trigger}%</span>
            <p className="text-sm">{c.duration}</p>
          </div>
        ))}
      </div>
      <div>
        <p className="text-sm font-semibold text-gray-700 mb-2">Tick Sizes by Instrument</p>
        <div className="overflow-x-auto rounded-lg border border-gray-100">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 text-xs text-gray-500"><tr><th className="py-2 px-3 text-left">Instrument</th><th className="py-2 px-3 text-center">Tick Size</th><th className="py-2 px-3 text-left">Example</th></tr></thead>
            <tbody>{TICKS.map((t,i)=><tr key={i} className="border-t border-gray-50"><td className="py-2 px-3">{t.inst}</td><td className="py-2 px-3 text-center font-price font-bold text-blue-700">{t.tick}</td><td className="py-2 px-3 text-gray-500 font-price text-xs">{t.ex}</td></tr>)}</tbody>
          </table>
        </div>
      </div>
    </div>
  )
}

function MarketClock() {
  const [now, setNow] = useState(new Date())
  useEffect(() => { const iv=setInterval(()=>setNow(new Date()),1000); return ()=>clearInterval(iv) }, [])
  const ist = new Date(now.toLocaleString('en-US',{timeZone:'Asia/Kolkata'}))
  const h=ist.getHours(), m=ist.getMinutes(), s=ist.getSeconds(), day=ist.getDay()
  const weekend = day===0||day===6
  const getStatus = () => {
    if (weekend) return {label:'Weekend — Market Closed',color:'text-gray-500',bg:'bg-gray-50'}
    if (h===9&&m<15) return {label:'Pre-Open Session',color:'text-amber-700',bg:'bg-amber-50'}
    if (h>=9&&(h<15||(h===15&&m<=30))) return {label:'Normal Market Hours — OPEN',color:'text-green-700',bg:'bg-green-50'}
    return {label:'After Hours — Market Closed',color:'text-gray-500',bg:'bg-gray-50'}
  }
  const st = getStatus()
  const ts = `${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`
  const sessions = [
    {name:'Pre-open order collection',start:'9:00',end:'9:07',active:h===9&&m<7},
    {name:'Pre-open order matching',  start:'9:07',end:'9:15',active:h===9&&m>=7&&m<15},
    {name:'Normal market hours',       start:'9:15',end:'15:30',active:h>=9&&(h<15||(h===15&&m<=30))&&!(h===9&&m<15)},
    {name:'Closing session',           start:'15:30',end:'15:40',active:h===15&&m>30&&m<=40},
    {name:'Post-close / AMO window',   start:'15:40',end:'16:00',active:(h===15&&m>40)||h===16},
  ]
  return (
    <div className="space-y-4">
      <div className={`rounded-xl p-5 ${st.bg} flex items-center justify-between flex-wrap gap-4`}>
        <div>
          <p className="text-xs text-gray-500 mb-1">IST (Asia/Kolkata)</p>
          <p className="text-5xl font-price font-bold">{ts}</p>
          <p className={`text-sm font-semibold mt-1 ${st.color}`}>{st.label}</p>
        </div>
        <p className="text-sm text-gray-500">{ist.toLocaleDateString('en-IN',{weekday:'long',day:'numeric',month:'long',year:'numeric'})}</p>
      </div>
      <div className="space-y-2">
        {sessions.map((s,i)=>(
          <div key={i} className={`flex items-center gap-3 px-4 py-2.5 rounded-lg ${s.active?'bg-green-50 border-2 border-green-300':'bg-gray-50 border border-gray-100'}`}>
            <div className={`w-2.5 h-2.5 rounded-full shrink-0 ${s.active?'bg-green-500':'bg-gray-300'}`} />
            <span className={`flex-1 text-sm ${s.active?'font-semibold text-green-800':'text-gray-600'}`}>{s.name}</span>
            <span className="font-price text-sm text-gray-500">{s.start} – {s.end}</span>
            {s.active && <span className="text-xs bg-green-500 text-white px-2 py-0.5 rounded-full font-medium">ACTIVE</span>}
          </div>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-3 text-sm">
        <div className="bg-blue-50 rounded-lg p-3">
          <p className="font-semibold text-blue-800 mb-2">Order Types by Session</p>
          <ul className="text-blue-700 space-y-1 text-xs list-disc list-inside">
            <li>Pre-open: Limit orders only</li>
            <li>Normal hours: All order types</li>
            <li>AMO: After-market orders (next day open)</li>
            <li>F&O expiry: Last Thursday of month</li>
          </ul>
        </div>
        <div className="bg-purple-50 rounded-lg p-3">
          <p className="font-semibold text-purple-800 mb-2">Key Indian Market Facts</p>
          <ul className="text-purple-700 space-y-1 text-xs list-disc list-inside">
            <li>Settlement: T+1 (shares next trading day)</li>
            <li>Nifty 50 lot size: 25 units</li>
            <li>STT on equity sell: 0.025%</li>
            <li>India VIX: volatility fear index</li>
          </ul>
        </div>
      </div>
    </div>
  )
}

const TABS = [
  {id:'feed',      label:'Live Market Feed',   badge:'AT1'},
  {id:'algotypes', label:'Algo Types',          badge:'AT1-2'},
  {id:'orderbook', label:'Order Book',          badge:'AT3'},
  {id:'lifecycle', label:'Trade Lifecycle',     badge:'AT3'},
  {id:'preopen',   label:'Pre-Open Auction',    badge:'AT3'},
  {id:'circuit',   label:'Circuit Breakers',    badge:'AT4'},
  {id:'clock',     label:'Market Timing',       badge:'AT4-5'},
]

export default function Market() {
  const [tab, setTab] = useState('feed')
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Market Fundamentals</h1>
          <p className="text-sm text-gray-500">Sessions AT1 to AT5 — NSE/BSE market mechanics</p>
        </div>
        <span className="text-xs bg-blue-50 text-blue-700 px-3 py-1.5 rounded-full font-medium">Simulated prices · Real NSE structure</span>
      </div>
      <div className="flex gap-1 flex-wrap border-b border-gray-200">
        {TABS.map(t => (
          <button key={t.id} onClick={() => setTab(t.id)}
            className={`flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium rounded-t-lg border-b-2 transition-colors ${tab===t.id ? 'border-[#0C447C] text-[#0C447C] bg-blue-50' : 'border-transparent text-gray-500 hover:text-gray-700 hover:bg-gray-50'}`}>
            {t.label}
            <span className={`text-xs px-1.5 py-0.5 rounded ${tab===t.id?'bg-blue-100 text-blue-700':'bg-gray-100 text-gray-500'}`}>{t.badge}</span>
          </button>
        ))}
      </div>
      <div className="min-h-96">
        {tab==='feed'      && <Section id="feed"      title="Live Nifty 50 Market Feed"     subtitle="All 50 stocks, updates every 1.5s" badge="AT1"><LiveMarketFeed /></Section>}
        {tab==='algotypes' && <Section id="algotypes" title="Types of Algorithmic Trading"  subtitle="Frequency, examples, India context" badge="AT1-2"><AlgoTypes /></Section>}
        {tab==='orderbook' && <Section id="orderbook" title="Live Order Book — Bid & Ask"   subtitle="10 levels depth, animates on each tick" badge="AT3"><OrderBook /></Section>}
        {tab==='lifecycle' && <Section id="lifecycle" title="Trade Lifecycle — 6 Steps"     subtitle="Order to settlement" badge="AT3"><TradeLifecycle /></Section>}
        {tab==='preopen'   && <Section id="preopen"   title="Pre-Open Auction Calculator"   subtitle="Equilibrium price discovery" badge="AT3"><PreOpenAuction /></Section>}
        {tab==='circuit'   && <Section id="circuit"   title="Circuit Breakers and Tick Sizes" subtitle="NSE index-level halts" badge="AT4"><CircuitBreakers /></Section>}
        {tab==='clock'     && <Section id="clock"     title="Market Timing — Live IST Clock" subtitle="All NSE session windows" badge="AT4-5"><MarketClock /></Section>}
      </div>
    </div>
  )
}
