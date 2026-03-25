import { useState, useEffect } from 'react'
import { useMarketStore } from '../store/marketStore'
import { useAuthStore }   from '../store/authStore'

const K = { bg:'#0e1117', panel:'#161b27', card:'#1c2333', border:'#2a3347', text:'#d1d8e8', dim:'#6b7a99', muted:'#3a4560', green:'#26a69a', greenBg:'#0d2a28', red:'#ef5350', redBg:'#2a0d0d', blue:'#5b8af5', amber:'#f59e0b', atm:'#1e3a5f22' }
const BACKEND = import.meta.env.VITE_BACKEND_URL || 'http://localhost:4000'
const fmt  = (n,d=2) => n==null?'—':Number(n).toLocaleString('en-IN',{minimumFractionDigits:d,maximumFractionDigits:d})
const fmtK = n => n>=100000?`${(n/100000).toFixed(1)}L`:n>=1000?`${(n/1000).toFixed(0)}K`:String(n||0)

function GreekBadge({ value, label, color }) {
  return (
    <span title={label} style={{ fontSize:10, fontFamily:'monospace', color:color||K.dim }}>
      {Number(value||0).toFixed(label==='Γ'||label==='Vega'?4:2)}
    </span>
  )
}

export default function Options() {
  const { prices, indices } = useMarketStore()
  const { token }           = useAuthStore()
  const [symbol,     setSymbol]     = useState('NIFTY')
  const [expiry,     setExpiry]     = useState('')
  const [chain,      setChain]      = useState([])
  const [spot,       setSpot]       = useState(0)
  const [expiryList, setExpiryList] = useState([])
  const [pcr,        setPcr]        = useState(null)
  const [totalCallOI,setTotalCallOI]= useState(0)
  const [totalPutOI, setTotalPutOI] = useState(0)
  const [loading,    setLoading]    = useState(false)
  const [showGreeks, setShowGreeks] = useState(true)
  const [backendError, setBackendError] = useState(false)

  // Local spot price fallback from marketStore
  const localSpot = symbol === 'NIFTY'    ? (indices?.NIFTY50?.value   || prices['^NSEI']    || 22847)
                  : symbol === 'BANKNIFTY' ? (indices?.BANKNIFTY?.value || prices['^NSEBANK'] || 49125)
                  : (prices[`${symbol}.NS`] || 0)

  const fetchChain = async (sym, exp) => {
    setLoading(true)
    setBackendError(false)
    try {
      const url = `${BACKEND}/api/options?symbol=${sym}${exp?`&expiry=${exp}`:''}`
      const headers = token ? { Authorization:`Bearer ${token}` } : {}
      const r = await fetch(url, { headers })
      if (!r.ok) throw new Error(`HTTP ${r.status}`)
      const d = await r.json()
      setChain(d.chain||[])
      setSpot(d.spot || localSpot || 0)
      setExpiryList(d.expiryDates||[])
      setPcr(d.pcr||null)
      setTotalCallOI(d.totalCallOI||0)
      setTotalPutOI(d.totalPutOI||0)
      if (!exp && d.expiry) setExpiry(d.expiry)
    } catch(e) {
      console.error('Options fetch failed:', e.message)
      setBackendError(true)
      // Generate local synthetic chain using Black-Scholes so page isn't blank
      const s = localSpot || 22847
      setSpot(s)
      generateLocalChain(sym, s)
    }
    setLoading(false)
  }

  // Client-side Black-Scholes for offline fallback
  const generateLocalChain = (sym, s) => {
    const step = sym==='NIFTY'?50:sym==='BANKNIFTY'?100:Math.max(10,Math.round(s*0.005/10)*10)
    const strikes = Array.from({length:13},(_,i)=>Math.round((s+(i-6)*step)/step)*step)
    const now = new Date(), next = new Date(now)
    next.setDate(now.getDate() + ((4-now.getDay()+7)%7||7))
    const exp = next.toISOString().split('T')[0]
    const T = Math.max(0.001,(next-now)/(365*24*3600*1000))
    const r=0.065, bIV=0.16
    const normCDF = x => { const a1=0.254829592,a2=-0.284496736,a3=1.421413741,a4=-1.453152027,a5=1.061405429,p=0.3275911; const sign=x<0?-1:1; x=Math.abs(x)/Math.sqrt(2); const t=1/(1+p*x); const y=1-(((((a5*t+a4)*t)+a3)*t+a2)*t+a1)*t*Math.exp(-x*x); return 0.5*(1+sign*y) }
    const normPDF = x => Math.exp(-0.5*x*x)/Math.sqrt(2*Math.PI)
    const bs = (S,K,T,r,sigma,type) => { if(T<=0||sigma<=0)return{price:Math.max(0,type==='call'?S-K:K-S),delta:0,gamma:0,theta:0,vega:0}; const d1=(Math.log(S/K)+(r+0.5*sigma*sigma)*T)/(sigma*Math.sqrt(T)),d2=d1-sigma*Math.sqrt(T); let price,delta; if(type==='call'){price=S*normCDF(d1)-K*Math.exp(-r*T)*normCDF(d2);delta=normCDF(d1)}else{price=K*Math.exp(-r*T)*normCDF(-d2)-S*normCDF(-d1);delta=normCDF(d1)-1}; const gamma=normPDF(d1)/(S*sigma*Math.sqrt(T)); const theta=((-S*normPDF(d1)*sigma/(2*Math.sqrt(T)))-r*K*Math.exp(-r*T)*(type==='call'?normCDF(d2):normCDF(-d2)))/365; const vega=S*normPDF(d1)*Math.sqrt(T)/100; return{price:Math.max(0,price),delta:+delta.toFixed(4),gamma:+(gamma).toFixed(6),theta:+theta.toFixed(4),vega:+vega.toFixed(4)} }
    const localChain = strikes.map(strike => {
      const iv = bIV*(1+0.15*Math.pow((strike-s)/s,2))
      const cBS=bs(s,strike,T,r,iv,'call'), pBS=bs(s,strike,T,r,iv,'put')
      const oi=Math.floor(200000+Math.random()*800000)
      return{strike,expiry:exp,isATM:Math.abs(strike-s)<step*0.6,call:{ltp:+cBS.price.toFixed(2),iv:+(iv*100).toFixed(2),oi,volume:Math.floor(oi*0.15),bid:+(cBS.price*0.98).toFixed(2),ask:+(cBS.price*1.02).toFixed(2),...cBS},put:{ltp:+pBS.price.toFixed(2),iv:+(iv*100).toFixed(2),oi,volume:Math.floor(oi*0.12),bid:+(pBS.price*0.98).toFixed(2),ask:+(pBS.price*1.02).toFixed(2),...pBS}}
    })
    setChain(localChain)
    setExpiryList([exp])
    setExpiry(exp)
    const tco = localChain.reduce((a,r)=>a+r.call.oi,0)
    const tpo = localChain.reduce((a,r)=>a+r.put.oi,0)
    setTotalCallOI(tco); setTotalPutOI(tpo)
    setPcr(tco>0?+(tpo/tco).toFixed(3):1)
  }

  useEffect(() => { fetchChain(symbol, expiry) }, [symbol, expiry])
  // Also re-generate when local prices update (covers offline mode)
  useEffect(() => {
    if (backendError && localSpot > 0) generateLocalChain(symbol, localSpot)
  }, [localSpot, backendError])
  useEffect(() => { const iv = setInterval(()=>fetchChain(symbol,expiry), 60000); return ()=>clearInterval(iv) }, [symbol, expiry])

  const totalCallVol = chain.reduce((s,r)=>s+(r.call.volume||0),0)
  const totalPutVol  = chain.reduce((s,r)=>s+(r.put.volume||0),0)
  const atmStrike    = chain.find(r=>r.isATM)?.strike || (chain.length ? chain[Math.floor(chain.length/2)]?.strike : 0)
  const pcrColor     = pcr>1.2?K.green:pcr<0.8?K.red:K.amber

  return (
    <div style={{ display:'flex', flexDirection:'column', gap:16 }}>
      {/* Header */}
      <div style={{ background:`linear-gradient(135deg,#0c1a2e,#1e3a5f)`, borderRadius:10, border:`1px solid ${K.border}`, padding:20 }}>
        <div style={{ display:'flex', alignItems:'center', gap:16, flexWrap:'wrap' }}>
          <div>
            <h2 style={{ margin:0, fontSize:20, fontWeight:800, color:K.text }}>📊 Options Chain</h2>
            <div style={{ fontSize:11, color:K.dim, marginTop:2 }}>Real-time Greeks • Black-Scholes • Powered by Yahoo Finance</div>
          </div>
          
          {/* Symbol selector */}
          <div style={{ display:'flex', gap:8 }}>
            {['NIFTY','BANKNIFTY','RELIANCE','TCS','INFY','HDFCBANK'].map(s=>(
              <button key={s} onClick={()=>{setSymbol(s);setExpiry('')}} style={{ padding:'6px 12px', borderRadius:6, fontSize:12, fontWeight:700, cursor:'pointer', border:'none', background:symbol===s?K.blue:'#1a2a3a', color:symbol===s?'#fff':K.dim, transition:'all 0.15s' }}>
                {s}
              </button>
            ))}
          </div>

          {/* Expiry selector */}
          {expiryList.length > 0 && (
            <select value={expiry} onChange={e=>setExpiry(e.target.value)} style={{ background:K.card, border:`1px solid ${K.border}`, color:K.text, padding:'6px 12px', borderRadius:6, fontSize:12 }}>
              {expiryList.map(e=><option key={e} value={e}>{e}</option>)}
            </select>
          )}

          <button onClick={()=>setShowGreeks(!showGreeks)} style={{ background:showGreeks?K.blue+'22':'#1a2a3a', border:`1px solid ${showGreeks?K.blue:K.border}`, color:showGreeks?K.blue:K.dim, padding:'6px 12px', borderRadius:6, fontSize:12, cursor:'pointer', fontWeight:600 }}>
            {showGreeks?'Hide':'Show'} Greeks
          </button>
          <button onClick={()=>fetchChain(symbol,expiry)} style={{ background:'#1a2a3a', border:`1px solid ${K.border}`, color:K.dim, padding:'6px 12px', borderRadius:6, fontSize:12, cursor:'pointer' }}>
            ↺ Refresh
          </button>
        </div>

        {/* Spot + PCR stats */}
        <div style={{ display:'flex', gap:20, marginTop:16, flexWrap:'wrap' }}>
          <div><span style={{ color:K.dim, fontSize:11 }}>SPOT </span><span style={{ color:K.text, fontFamily:'monospace', fontWeight:800, fontSize:18 }}>₹{fmt(spot||localSpot,0)}</span></div>
          <div><span style={{ color:K.dim, fontSize:11 }}>PCR </span><span style={{ color:pcrColor, fontFamily:'monospace', fontWeight:800, fontSize:18 }}>{pcr?.toFixed(2)||'—'}</span><span style={{ color:K.dim, fontSize:10, marginLeft:4 }}>{pcr>1.2?'BEARISH OI':pcr<0.8?'BULLISH OI':'NEUTRAL'}</span></div>
          <div><span style={{ color:K.dim, fontSize:11 }}>CALL OI </span><span style={{ color:K.red, fontFamily:'monospace', fontWeight:700 }}>{fmtK(totalCallOI)}</span></div>
          <div><span style={{ color:K.dim, fontSize:11 }}>PUT OI </span><span style={{ color:K.green, fontFamily:'monospace', fontWeight:700 }}>{fmtK(totalPutOI)}</span></div>
          <div><span style={{ color:K.dim, fontSize:11 }}>CALL VOL </span><span style={{ color:K.dim, fontFamily:'monospace' }}>{fmtK(totalCallVol)}</span></div>
          <div><span style={{ color:K.dim, fontSize:11 }}>PUT VOL </span><span style={{ color:K.dim, fontFamily:'monospace' }}>{fmtK(totalPutVol)}</span></div>
          {loading && <div style={{ color:K.amber, fontSize:12 }}>⟳ Fetching...</div>}
          {backendError && !loading && <div style={{ color:K.amber, fontSize:11, padding:'3px 10px', background:'#2a1a0022', borderRadius:4, border:`1px solid ${K.amber}44` }}>⚠ Backend offline — showing Black-Scholes synthetic chain</div>}
        </div>

        {/* Greeks legend */}
        {showGreeks && (
          <div style={{ marginTop:12, display:'flex', gap:16, flexWrap:'wrap', fontSize:11, color:K.dim }}>
            <span>Δ Delta — price sensitivity</span>
            <span>Γ Gamma — delta change rate</span>
            <span>Θ Theta — time decay / day</span>
            <span>V Vega — IV sensitivity per 1%</span>
            <span>IV — Implied Volatility %</span>
          </div>
        )}
      </div>

      {/* Options Chain Table */}
      <div style={{ background:K.panel, border:`1px solid ${K.border}`, borderRadius:10, overflowX:'auto' }}>
        <table style={{ width:'100%', borderCollapse:'collapse', fontSize:12, minWidth:800 }}>
          <thead>
            <tr style={{ borderBottom:`2px solid ${K.border}` }}>
              {/* CALLS */}
              <th colSpan={showGreeks?8:5} style={{ padding:'10px 8px', textAlign:'center', color:K.red, fontWeight:700, background:'#2a0d0d33', fontSize:11 }}>CALLS</th>
              <th style={{ padding:'10px 8px', textAlign:'center', color:K.amber, fontWeight:700, background:K.atm, fontSize:12, minWidth:80 }}>STRIKE</th>
              {/* PUTS */}
              <th colSpan={showGreeks?8:5} style={{ padding:'10px 8px', textAlign:'center', color:K.green, fontWeight:700, background:'#0d2a2833', fontSize:11 }}>PUTS</th>
            </tr>
            <tr style={{ borderBottom:`1px solid ${K.border}`, fontSize:10, color:K.dim }}>
              {showGreeks && <><th style={{ padding:'6px 8px', textAlign:'right' }}>Δ</th><th style={{ padding:'6px 8px', textAlign:'right' }}>Γ</th><th style={{ padding:'6px 8px', textAlign:'right' }}>Θ</th><th style={{ padding:'6px 8px', textAlign:'right' }}>V</th></>}
              <th style={{ padding:'6px 8px', textAlign:'right' }}>IV%</th>
              <th style={{ padding:'6px 8px', textAlign:'right' }}>OI</th>
              <th style={{ padding:'6px 8px', textAlign:'right' }}>Vol</th>
              <th style={{ padding:'6px 8px', textAlign:'right', color:K.red, fontWeight:700 }}>LTP</th>
              <th style={{ padding:'6px 8px', textAlign:'center', color:K.amber, fontWeight:700, background:K.atm }}>STRIKE</th>
              <th style={{ padding:'6px 8px', textAlign:'left', color:K.green, fontWeight:700 }}>LTP</th>
              <th style={{ padding:'6px 8px', textAlign:'left' }}>Vol</th>
              <th style={{ padding:'6px 8px', textAlign:'left' }}>OI</th>
              <th style={{ padding:'6px 8px', textAlign:'left' }}>IV%</th>
              {showGreeks && <><th style={{ padding:'6px 8px', textAlign:'left' }}>V</th><th style={{ padding:'6px 8px', textAlign:'left' }}>Θ</th><th style={{ padding:'6px 8px', textAlign:'left' }}>Γ</th><th style={{ padding:'6px 8px', textAlign:'left' }}>Δ</th></>}
            </tr>
          </thead>
          <tbody>
            {chain.map((row,i) => {
              const isATM = row.isATM || Math.abs(row.strike - spot) < (symbol==='NIFTY'?50:100)*0.6
              const bg = isATM ? '#1e3a5f18' : i%2===0 ? 'transparent' : '#ffffff04'
              const callITM = row.strike < spot
              const putITM  = row.strike > spot
              return (
                <tr key={row.strike} style={{ background:bg, borderBottom:`1px solid ${K.border}22` }}>
                  {/* CALLS */}
                  {showGreeks && <>
                    <td style={{ padding:'7px 8px', textAlign:'right', background:callITM?'#2a0d0d22':undefined }}>
                      <GreekBadge value={row.call.delta} label="Δ" color={K.amber} />
                    </td>
                    <td style={{ padding:'7px 8px', textAlign:'right', background:callITM?'#2a0d0d22':undefined }}>
                      <GreekBadge value={row.call.gamma} label="Γ" color={K.blue} />
                    </td>
                    <td style={{ padding:'7px 8px', textAlign:'right', background:callITM?'#2a0d0d22':undefined }}>
                      <GreekBadge value={row.call.theta} label="Θ" color={K.red} />
                    </td>
                    <td style={{ padding:'7px 8px', textAlign:'right', background:callITM?'#2a0d0d22':undefined }}>
                      <GreekBadge value={row.call.vega} label="Vega" color={K.dim} />
                    </td>
                  </>}
                  <td style={{ padding:'7px 8px', textAlign:'right', color:K.dim, background:callITM?'#2a0d0d22':undefined }}>{fmt(row.call.iv,1)}</td>
                  <td style={{ padding:'7px 8px', textAlign:'right', color:K.dim, background:callITM?'#2a0d0d22':undefined }}>{fmtK(row.call.oi)}</td>
                  <td style={{ padding:'7px 8px', textAlign:'right', color:K.dim, background:callITM?'#2a0d0d22':undefined }}>{fmtK(row.call.volume)}</td>
                  <td style={{ padding:'7px 8px', textAlign:'right', fontFamily:'monospace', fontWeight:700, color:K.red, fontSize:13, background:callITM?'#2a0d0d44':undefined }}>
                    {fmt(row.call.ltp)}
                  </td>
                  {/* STRIKE */}
                  <td style={{ padding:'7px 8px', textAlign:'center', fontFamily:'monospace', fontWeight:800, fontSize:13, color:isATM?K.amber:K.text, background:K.atm, borderLeft:`1px solid ${K.border}`, borderRight:`1px solid ${K.border}` }}>
                    {row.strike.toLocaleString('en-IN')}
                    {isATM && <span style={{ display:'block', fontSize:9, color:K.amber }}>ATM</span>}
                  </td>
                  {/* PUTS */}
                  <td style={{ padding:'7px 8px', textAlign:'left', fontFamily:'monospace', fontWeight:700, color:K.green, fontSize:13, background:putITM?'#0d2a2844':undefined }}>
                    {fmt(row.put.ltp)}
                  </td>
                  <td style={{ padding:'7px 8px', textAlign:'left', color:K.dim, background:putITM?'#0d2a2822':undefined }}>{fmtK(row.put.volume)}</td>
                  <td style={{ padding:'7px 8px', textAlign:'left', color:K.dim, background:putITM?'#0d2a2822':undefined }}>{fmtK(row.put.oi)}</td>
                  <td style={{ padding:'7px 8px', textAlign:'left', color:K.dim, background:putITM?'#0d2a2822':undefined }}>{fmt(row.put.iv,1)}</td>
                  {showGreeks && <>
                    <td style={{ padding:'7px 8px', textAlign:'left', background:putITM?'#0d2a2822':undefined }}>
                      <GreekBadge value={row.put.vega} label="Vega" color={K.dim} />
                    </td>
                    <td style={{ padding:'7px 8px', textAlign:'left', background:putITM?'#0d2a2822':undefined }}>
                      <GreekBadge value={row.put.theta} label="Θ" color={K.red} />
                    </td>
                    <td style={{ padding:'7px 8px', textAlign:'left', background:putITM?'#0d2a2822':undefined }}>
                      <GreekBadge value={row.put.gamma} label="Γ" color={K.blue} />
                    </td>
                    <td style={{ padding:'7px 8px', textAlign:'left', background:putITM?'#0d2a2822':undefined }}>
                      <GreekBadge value={row.put.delta} label="Δ" color={K.amber} />
                    </td>
                  </>}
                </tr>
              )
            })}
          </tbody>
        </table>
        {!chain.length && !loading && (
          <div style={{ padding:40, textAlign:'center', color:K.dim }}>
            No options data available. Backend may need to be running.<br />
            <span style={{fontSize:11,color:K.dim}}>Synthetic chain will load automatically using local prices.</span><br />
            <button onClick={()=>fetchChain(symbol,expiry)} style={{ marginTop:12, background:K.blue, border:'none', color:'#fff', padding:'8px 20px', borderRadius:6, cursor:'pointer', fontSize:13 }}>Retry</button>
          </div>
        )}
        {loading && (
          <div style={{ padding:40, textAlign:'center', color:K.dim }}>
            <div style={{ fontSize:24, marginBottom:8 }}>⟳</div>
            Fetching options chain from Yahoo Finance...
          </div>
        )}
      </div>

      {/* Greeks explainer */}
      <div style={{ background:K.panel, border:`1px solid ${K.border}`, borderRadius:10, padding:20 }}>
        <div style={{ fontSize:14, fontWeight:700, color:K.text, marginBottom:12 }}>📖 Greeks Reference (BSE PGDFT)</div>
        <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit,minmax(200px,1fr))', gap:12 }}>
          {[
            { g:'Δ Delta', d:'Rate of change of option price per ₹1 move in underlying. Calls: 0 to 1. Puts: -1 to 0. ATM ≈ ±0.5', c:K.amber },
            { g:'Γ Gamma', d:'Rate of change of Delta. High near expiry & ATM. Measures convexity/acceleration of option price.', c:K.blue },
            { g:'Θ Theta', d:'Time decay — premium lost per day due to passage of time. Always negative. Accelerates near expiry.', c:K.red },
            { g:'V Vega', d:'Sensitivity to 1% change in Implied Volatility. Buy options = long vega. Sell options = short vega.', c:K.green },
            { g:'IV%', d:'Implied Volatility — market\'s expectation of future volatility. Derived from option price using Black-Scholes.', c:K.dim },
            { g:'PCR', d:'Put-Call Ratio = Total Put OI / Total Call OI. >1.2 = bearish sentiment, <0.8 = bullish, 0.8-1.2 = neutral.', c:K.muted },
          ].map(item=>(
            <div key={item.g} style={{ background:K.card, borderRadius:8, padding:12, borderLeft:`3px solid ${item.c}` }}>
              <div style={{ fontSize:13, fontWeight:700, color:item.c, marginBottom:4 }}>{item.g}</div>
              <div style={{ fontSize:11, color:K.dim, lineHeight:1.5 }}>{item.d}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
