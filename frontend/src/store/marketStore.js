import { create } from 'zustand'
import niftyData from '../data/nifty50.json'

const BACKEND = import.meta.env.VITE_BACKEND_URL || 'http://localhost:4000'

function nextPrice(price, vol = 0.0005) {
  return Math.max(1, +(price * (1 + (Math.random() - 0.498) * vol)).toFixed(2))
}
function generateSyntheticHistory(seedPrice, days = 365) {
  const data = []; let price = seedPrice * 0.78
  const now  = new Date()
  for (let i = days; i >= 0; i--) {
    const date = new Date(now); date.setDate(date.getDate() - i)
    if (date.getDay() === 0 || date.getDay() === 6) continue
    const open   = price
    const change = (Math.random() - 0.49) * 0.022
    price        = Math.max(1, price * (1 + change))
    data.push({ time: date.toISOString().split('T')[0], open: +open.toFixed(2), high: +(Math.max(open,price)*(1+Math.random()*0.008)).toFixed(2), low: +(Math.min(open,price)*(1-Math.random()*0.008)).toFixed(2), close: +price.toFixed(2), volume: Math.floor(500000+Math.random()*2000000) })
  }
  return data
}
function getLocalMarketStatus() {
  const ist = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Kolkata' }))
  const h = ist.getHours(), m = ist.getMinutes(), day = ist.getDay()
  if (day === 0 || day === 6) return 'closed'
  if (h === 9 && m < 15)     return 'pre-open'
  if (h >= 9 && (h < 15 || (h === 15 && m <= 30))) return 'open'
  return 'closed'
}

export const useMarketStore = create((set, get) => ({
  prices: {}, changes: {}, indices: niftyData.indices, stocks: niftyData.stocks,
  watchlist: ['RELIANCE.NS','TCS.NS','HDFCBANK.NS','INFY.NS','SBIN.NS'],
  history: {}, loading: {}, tickInterval: null, sseSource: null,
  marketStatus: 'closed', lastDataSource: 'synthetic',
  lastRefresh: null, dataNote: 'Initialising…',

  initPrices: () => {
    const prices = {}, changes = {}, history = {}
    niftyData.stocks.forEach(s => {
      prices[s.symbol]  = s.price
      // Seed with JSON change data (realistic last-session values, not 0)
      changes[s.symbol] = {
        change:    s.change    != null ? (s.price - s.prevClose) || 0 : 0,
        changePct: s.change    != null ? s.change : 0,
        open:      s.prevClose != null ? s.prevClose : s.price,
      }
      history[s.symbol] = generateSyntheticHistory(s.price, 365)
    })
    history['^NSEI']    = generateSyntheticHistory(24000, 90)
    history['^NSEBANK'] = generateSyntheticHistory(52000, 90)
    set({ prices, changes, history, marketStatus: getLocalMarketStatus() })
    get().connectSSE()
  },

  connectSSE: () => {
    const old = get().sseSource
    if (old) { try { old.close() } catch {} }
    try {
      const es = new EventSource(`${BACKEND}/api/stream`)
      set({ sseSource: es })
      es.onmessage = (e) => {
        try {
          const msg = JSON.parse(e.data)
          if (msg.type === 'init' || msg.type === 'prices') get().applyLivePrices(msg.data, msg.marketStatus, msg.lastRefresh)
        } catch {}
      }
      es.onerror = () => {
        set({ lastDataSource: 'synthetic', dataNote: 'Backend offline — simulation mode' })
        setTimeout(() => get().connectSSE(), 15_000)
      }
    } catch {
      set({ lastDataSource: 'synthetic', dataNote: 'SSE unavailable — simulation mode' })
    }
  },

  applyLivePrices: (data, marketStatus, lastRefresh) => {
    if (!data || !Object.keys(data).length) return
    set(state => {
      const np = { ...state.prices }, nc = { ...state.changes }, ni = { ...state.indices }
      Object.entries(data).forEach(([sym, d]) => {
        if (!d.price) return
        np[sym] = d.price
        nc[sym] = { change: d.change||0, changePct: d.changePct||0, open: d.open||d.price, high: d.high||d.price, low: d.low||d.price, volume: d.volume||0 }
      })
      if (data['^NSEI'])    ni.NIFTY50   = { ...ni.NIFTY50,   value: data['^NSEI'].price,    change: data['^NSEI'].change||0,    changePct: data['^NSEI'].changePct||0 }
      if (data['^NSEBANK']) ni.BANKNIFTY = { ...ni.BANKNIFTY, value: data['^NSEBANK'].price, change: data['^NSEBANK'].change||0, changePct: data['^NSEBANK'].changePct||0 }
      const status = marketStatus || getLocalMarketStatus()
      return { prices: np, changes: nc, indices: ni, marketStatus: status, lastDataSource: 'live', lastRefresh: lastRefresh||new Date().toISOString(),
        dataNote: status==='open' ? 'Live — 15-min delayed (Yahoo Finance)' : status==='pre-open' ? 'Pre-open session (Yahoo Finance)' : 'Last session closing prices (Yahoo Finance)' }
    })
  },

  startTicks: () => {
    if (get().tickInterval) return
    const iv = setInterval(() => {
      const status = getLocalMarketStatus()
      set(s => ({ marketStatus: status }))
      if (status !== 'open') return  // no ticks when market closed
      set(state => {
        const np = { ...state.prices }, nc = { ...state.changes }
        Object.keys(np).sort(() => Math.random()-0.5).slice(0,6).forEach(sym => {
          if (sym.startsWith('^')) return
          np[sym] = nextPrice(np[sym])
          const open = nc[sym]?.open||np[sym]
          const ch = +(np[sym]-open).toFixed(2)
          nc[sym] = { ...nc[sym], change:ch, changePct:+((ch/open)*100).toFixed(2) }
        })
        return { prices: np, changes: nc }
      })
    }, 1500)
    set({ tickInterval: iv })
  },

  stopTicks: () => {
    const iv = get().tickInterval; if (iv) { clearInterval(iv); set({ tickInterval: null }) }
    const src = get().sseSource;   if (src) { try { src.close() } catch {}; set({ sseSource: null }) }
  },

  fetchHistory: async (symbol, period = '1y') => {
    set(s => ({ loading: { ...s.loading, [symbol]: true } }))
    const INTERVAL_MAP = {'1d':'1h','5d':'1h','1mo':'1d','3mo':'1d','6mo':'1d','1y':'1d','2y':'1wk'}
    const interval = INTERVAL_MAP[period] || '1d'
    try {
      const res  = await fetch(`${BACKEND}/api/history?symbol=${symbol}&period=${period}&interval=${interval}`)
      if (!res.ok) throw new Error()
      const data = await res.json()
      if (data.history?.length > 2) {
        set(s => ({ history: { ...s.history, [symbol]: data.history }, loading: { ...s.loading, [symbol]: false } }))
        return data.history
      }
    } catch {}
    set(s => ({ loading: { ...s.loading, [symbol]: false } }))
    return get().history[symbol] || []
  },

  refreshLivePrices: async () => {
    const syms = ['RELIANCE.NS','TCS.NS','HDFCBANK.NS','INFY.NS','ICICIBANK.NS','SBIN.NS','BHARTIARTL.NS','ITC.NS','KOTAKBANK.NS','LT.NS','AXISBANK.NS','MARUTI.NS','SUNPHARMA.NS','TITAN.NS','BAJFINANCE.NS','WIPRO.NS','TATAMOTORS.NS','ONGC.NS','NESTLEIND.NS','HINDUNILVR.NS','ASIANPAINT.NS','HCLTECH.NS','TATASTEEL.NS','NTPC.NS','POWERGRID.NS','^NSEI','^NSEBANK'].join(',')
    try {
      const res = await fetch(`${BACKEND}/api/quotes?symbols=${syms}`)
      if (!res.ok) return
      const data = await res.json()
      if (!data.quotes) return
      set(state => {
        const np={...state.prices}, nc={...state.changes}, ni={...state.indices}
        Object.entries(data.quotes).forEach(([sym,q])=>{
          if(!q.price) return
          np[sym]=q.price
          nc[sym]={...nc[sym],change:q.change||0,changePct:q.changePct||0}
        })
        if(np['^NSEI'])    ni.NIFTY50   ={...ni.NIFTY50,   value:np['^NSEI'],    change:nc['^NSEI']?.change||0,    changePct:nc['^NSEI']?.changePct||0}
        if(np['^NSEBANK']) ni.BANKNIFTY  ={...ni.BANKNIFTY,  value:np['^NSEBANK'], change:nc['^NSEBANK']?.change||0, changePct:nc['^NSEBANK']?.changePct||0}
        return {prices:np,changes:nc,indices:ni,lastDataSource:'live',lastRefresh:new Date().toISOString(),dataNote:'Live prices from Yahoo Finance'}
      })
    } catch(e) { console.warn('refreshLivePrices failed:',e.message) }
  },

  addToWatchlist:      sym => set(s => ({ watchlist: s.watchlist.includes(sym) ? s.watchlist : [...s.watchlist, sym] })),
  removeFromWatchlist: sym => set(s => ({ watchlist: s.watchlist.filter(x => x !== sym) })),
}))
