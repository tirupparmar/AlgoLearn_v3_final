// ─────────────────────────────────────────────────────────────────────────────
// AlgoLearn India — Indicators Lab v2 (Fixed + Bloomberg Features)
// Bug fixes: chart flicker, pane sync, 0% change, search all 141 stocks
// New: Sector Heatmap, Technical Screener, Market Breadth, Options Snapshot
// ─────────────────────────────────────────────────────────────────────────────
import { useEffect, useRef, useState, useMemo, useCallback } from 'react'
import { createChart, CrosshairMode, LineStyle } from 'lightweight-charts'
import { useMarketStore } from '../store/marketStore'
import {
  calcEMA, calcSMA, calcRSI, calcBollinger,
  calcMACD, calcATR, calcStochastic, calcOBV,
  generateSignals, runBacktest,
} from '../utils/indicators'
import niftyData from '../data/nifty50.json'

const K = {
  bg:'#0e1117', panel:'#161b27', card:'#1c2333', hover:'#222d42',
  border:'#2a3347', borderH:'#3d4f6e', text:'#d1d8e8', dim:'#6b7a99',
  muted:'#3a4560', green:'#26a69a', greenBg:'#0d2a28', red:'#ef5350',
  redBg:'#2a0d0d', blue:'#5b8af5', amber:'#f59e0b', purple:'#a78bfa',
  cyan:'#22d3ee', pink:'#f472b6', navy:'#0C447C',
}

const TIMEFRAMES = [
  { label:'1D', period:'1d',  interval:'1h',  desc:'Intraday (Hourly)' },
  { label:'1W', period:'5d',  interval:'1h',  desc:'5 Days (Hourly)'   },
  { label:'1M', period:'1mo', interval:'1d',  desc:'1 Month (Daily)'   },
  { label:'3M', period:'3mo', interval:'1d',  desc:'3 Months (Daily)'  },
  { label:'1Y', period:'1y',  interval:'1d',  desc:'1 Year (Daily)'    },
]

const OVERLAYS = [
  { id:'ema9',   label:'EMA 9',   color:'#f59e0b' },
  { id:'ema21',  label:'EMA 21',  color:'#a78bfa' },
  { id:'sma50',  label:'SMA 50',  color:'#5b8af5' },
  { id:'sma200', label:'SMA 200', color:'#ef5350' },
  { id:'bb',     label:'BB',      color:'#22d3ee' },
  { id:'vwap',   label:'VWAP',    color:'#f472b6' },
]

const PANES = [
  { id:'rsi',   label:'RSI (14)',       color:'#a78bfa', height:110 },
  { id:'macd',  label:'MACD (12,26,9)', color:'#26a69a', height:130 },
  { id:'stoch', label:'Stoch (14,3)',   color:'#fb923c', height:100 },
  { id:'atr',   label:'ATR (14)',       color:'#94a3b8', height:90  },
  { id:'obv',   label:'OBV',            color:'#4ade80', height:90  },
]

const STRATEGIES = [
  { id:'rsi_bb',    label:'RSI + BB',  desc:'Buy RSI<30 & below lower BB · Sell RSI>70 & above upper BB' },
  { id:'ema_cross', label:'EMA Cross', desc:'Buy EMA9 crosses above EMA21 · Sell EMA9 crosses below EMA21' },
  { id:'macd',      label:'MACD',      desc:'Buy histogram turns positive · Sell histogram turns negative' },
]

const WATCHLIST_SYMBOLS = [
  'RELIANCE.NS','TCS.NS','HDFCBANK.NS','ICICIBANK.NS','INFY.NS',
  'SBIN.NS','BHARTIARTL.NS','ITC.NS','KOTAKBANK.NS','LT.NS',
  'AXISBANK.NS','MARUTI.NS','TATAMOTORS.NS','WIPRO.NS','ONGC.NS',
  'TITAN.NS','BAJFINANCE.NS','NESTLEIND.NS','HINDUNILVR.NS','ASIANPAINT.NS',
]

const ALL_SECTORS = [...new Set(niftyData.stocks.filter(s=>!s.symbol.startsWith('^')).map(s=>s.sector))].sort()

const fmt  = (n, d=2) => n==null ? '—' : Number(n).toLocaleString('en-IN',{minimumFractionDigits:d,maximumFractionDigits:d})
const fmtC = n => `₹${fmt(n)}`
const fmtP = n => n==null ? '—' : `${Number(n)>=0?'+':''}${Number(n).toFixed(2)}%`

function calcVWAP(bars) {
  let vp=0,vol=0
  return bars.map(b=>{vp+=((b.high+b.low+b.close)/3)*b.volume;vol+=b.volume;return vol?+(vp/vol).toFixed(2):b.close})
}

function detectPatterns(bars) {
  const out=[]
  for(let i=2;i<bars.length;i++){
    const [c2,c1,c]=[bars[i-2],bars[i-1],bars[i]]
    const body=Math.abs(c.close-c.open),wick=c.high-c.low
    if(body<wick*0.1)   out.push({time:c.time,label:'Doji',    color:K.amber,  desc:'Indecision — reversal signal',pos:'aboveBar'})
    else if(c.close>c.open&&body>wick*0.6&&c.low===Math.min(c.open,c.close)) out.push({time:c.time,label:'Hammer',  color:K.green,  desc:'Bullish reversal pattern',pos:'belowBar'})
    else if(c.close<c.open&&body>wick*0.6&&c.high===Math.max(c.open,c.close)) out.push({time:c.time,label:'Shoot★', color:K.red,    desc:'Shooting Star — bearish reversal',pos:'aboveBar'})
    else if(c1.close<c1.open&&c.close>c.open&&c.close>c1.open&&c.open<c1.close) out.push({time:c.time,label:'Engulf▲',color:K.green,desc:'Bullish Engulfing — strong reversal',pos:'belowBar'})
    else if(c1.close>c1.open&&c.close<c.open&&c.close<c1.open&&c.open>c1.close) out.push({time:c.time,label:'Engulf▼',color:K.red,  desc:'Bearish Engulfing — strong reversal',pos:'aboveBar'})
    else if(c2.close<c2.open&&c1.close<c1.open&&c.close>c.open&&c.close>c1.high) out.push({time:c.time,label:'Morn★', color:K.green,desc:'Morning Star — bullish reversal',pos:'belowBar'})
    else if(c2.close>c2.open&&c1.close>c1.open&&c.close<c.open&&c.close<c1.low)  out.push({time:c.time,label:'Eve★',  color:K.red,  desc:'Evening Star — bearish reversal',pos:'aboveBar'})
  }
  return out
}

function chartBase(w,h,hasTf=true) {
  return {
    width:w, height:h,
    layout:{background:{color:'transparent'},textColor:K.dim,fontSize:11},
    grid:{vertLines:{color:'#1a2236',style:LineStyle.Dotted},horzLines:{color:'#1a2236',style:LineStyle.Dotted}},
    rightPriceScale:{borderColor:K.border,scaleMargins:{top:0.08,bottom:hasTf?0.18:0.04}},
    timeScale:{borderColor:K.border,timeVisible:true,secondsVisible:false},
    crosshair:{mode:CrosshairMode.Normal},
  }
}

// ── WatchlistSidebar ────────────────────────────────────────────────────────
function WatchlistSidebar({selected,onSelect}) {
  const prices  = useMarketStore(s=>s.prices)
  const changes = useMarketStore(s=>s.changes)

  return (
    <div style={{width:195,flexShrink:0,background:K.panel,borderRight:`1px solid ${K.border}`,overflowY:'auto',maxHeight:'calc(100vh - 130px)'}}>
      <div style={{padding:'8px 12px',borderBottom:`1px solid ${K.border}`,fontSize:10,fontWeight:800,color:K.muted,letterSpacing:'0.1em',position:'sticky',top:0,background:K.panel}}>WATCHLIST</div>
      {WATCHLIST_SYMBOLS.map(sym=>{
        const info  = niftyData.stocks.find(s=>s.symbol===sym)
        const price = prices[sym] || info?.price || 0
        const chg   = changes[sym]?.changePct ?? info?.change ?? 0
        const sel   = selected===sym
        return (
          <div key={sym} onClick={()=>onSelect(sym)}
            style={{display:'flex',justifyContent:'space-between',alignItems:'center',padding:'7px 11px',cursor:'pointer',background:sel?K.hover:'transparent',borderLeft:`2px solid ${sel?K.blue:'transparent'}`,transition:'background 0.1s'}}
            onMouseEnter={e=>{if(!sel)e.currentTarget.style.background=K.card}}
            onMouseLeave={e=>{if(!sel)e.currentTarget.style.background='transparent'}}>
            <div>
              <div style={{fontSize:12,fontWeight:700,color:sel?K.blue:K.text}}>{sym.replace('.NS','')}</div>
              <div style={{fontSize:9,color:K.dim,marginTop:1,maxWidth:86,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{info?.name}</div>
            </div>
            <div style={{textAlign:'right'}}>
              <div style={{fontSize:11,fontFamily:'monospace',fontWeight:600,color:K.text}}>₹{fmt(price)}</div>
              <div style={{fontSize:10,fontFamily:'monospace',color:chg>=0?K.green:K.red,fontWeight:600}}>{fmtP(chg)}</div>
            </div>
          </div>
        )
      })}
    </div>
  )
}

// ── StatsStrip ──────────────────────────────────────────────────────────────
function StatsStrip({bars}) {
  const stats = useMemo(()=>{
    if(!bars?.length||bars.length<26) return null
    const closes=bars.map(d=>d.close),last=closes[closes.length-1]
    const rsiA=calcRSI(closes,14),e9A=calcEMA(closes,9),e21A=calcEMA(closes,21)
    const {upper,middle,lower}=calcBollinger(closes,20,2)
    const {histogram}=calcMACD(closes)
    const atrA=calcATR(bars,14),{k}=calcStochastic(bars,14,3)
    return {last,rsi:rsiA[rsiA.length-1],ema9:e9A[e9A.length-1],ema21:e21A[e21A.length-1],
      bbU:upper[upper.length-1],bbM:middle[middle.length-1],bbL:lower[lower.length-1],
      hist:histogram[histogram.length-1],atr:atrA[atrA.length-1],stochK:k[k.length-1],
      h52:Math.max(...bars.map(d=>d.high)),l52:Math.min(...bars.map(d=>d.low))}
  },[bars])
  if(!stats) return null
  const ITEMS=[
    {l:'RSI 14',v:stats.rsi?.toFixed(1),c:stats.rsi>70?K.red:stats.rsi<30?K.green:K.text,badge:stats.rsi>70?'OB':stats.rsi<30?'OS':null},
    {l:'EMA 9',v:fmtC(stats.ema9),c:stats.last>stats.ema9?K.green:K.red},
    {l:'EMA 21',v:fmtC(stats.ema21),c:stats.last>stats.ema21?K.green:K.red},
    {l:'BB Upper',v:fmtC(stats.bbU),c:K.dim},{l:'BB Mid',v:fmtC(stats.bbM),c:K.dim},{l:'BB Lower',v:fmtC(stats.bbL),c:K.dim},
    {l:'MACD Hist',v:stats.hist?.toFixed(3),c:stats.hist>0?K.green:K.red},
    {l:'ATR 14',v:stats.atr?.toFixed(2),c:K.dim},
    {l:'Stoch %K',v:stats.stochK?.toFixed(1),c:stats.stochK>80?K.red:stats.stochK<20?K.green:K.dim},
    {l:'52W High',v:fmtC(stats.h52),c:K.amber},{l:'52W Low',v:fmtC(stats.l52),c:K.amber},
  ]
  return (
    <div style={{display:'flex',flexWrap:'wrap',background:K.panel,borderBottom:`1px solid ${K.border}`}}>
      {ITEMS.map((it,i)=>(
        <div key={i} style={{padding:'5px 12px',borderRight:`1px solid ${K.border}`}}>
          <div style={{fontSize:9,color:K.muted,marginBottom:2,letterSpacing:'0.05em'}}>{it.l}</div>
          <div style={{display:'flex',alignItems:'center',gap:3}}>
            <span style={{fontSize:12,fontFamily:'monospace',fontWeight:700,color:it.c}}>{it.v??'—'}</span>
            {it.badge&&<span style={{fontSize:9,background:it.c+'33',color:it.c,padding:'0 3px',borderRadius:2,fontWeight:800}}>{it.badge}</span>}
          </div>
        </div>
      ))}
    </div>
  )
}

// ── MainChart (FIX: overlays use applyOptions not full rebuild) ─────────────
function MainChart({bars,overlays,showSignals,strategy,onChartReady}) {
  const el    = useRef(null)
  const cr    = useRef(null)
  const seriesRef = useRef({})
  const [ohlcHover,setOhlcHover] = useState(null)

  // Full rebuild only when bars change (symbol/timeframe switch)
  useEffect(()=>{
    if(!el.current||!bars?.length) return
    cr.current?.remove(); cr.current=null; seriesRef.current={}

    const chart=createChart(el.current,{
      ...chartBase(el.current.clientWidth,420),
      handleScroll:{mouseWheel:true,pressedMouseMove:true},
      handleScale:{mouseWheel:true,pinch:true,axisPressedMouseMove:true},
    })
    cr.current=chart
    const closes=bars.map(d=>d.close)

    // Volume
    const volS=chart.addHistogramSeries({priceFormat:{type:'volume'},priceScaleId:'vol'})
    chart.priceScale('vol').applyOptions({scaleMargins:{top:0.85,bottom:0}})
    volS.setData(bars.map(d=>({time:d.time,value:d.volume,color:d.close>=d.open?'#26a69a18':'#ef535018'})))

    // Candles
    const candle=chart.addCandlestickSeries({
      upColor:K.green,downColor:K.red,borderUpColor:K.green,borderDownColor:K.red,
      wickUpColor:K.green,wickDownColor:K.red,
    })
    candle.setData(bars)
    seriesRef.current.candle=candle

    // Overlay series (persistent)
    const addOverlay=(id,vals,color,lw,title,style)=>{
      const s=chart.addLineSeries({color,lineWidth:lw,title:title||'',crosshairMarkerVisible:false,lineStyle:style||LineStyle.Solid})
      s.setData(bars.map((d,i)=>vals[i]!=null?{time:d.time,value:vals[i]}:null).filter(Boolean))
      seriesRef.current[id]=s
    }

    addOverlay('ema9',  calcEMA(closes,9),   '#f59e0b',1.5,'EMA9')
    addOverlay('ema21', calcEMA(closes,21),  '#a78bfa',1.5,'EMA21')
    addOverlay('sma50', calcSMA(closes,50),  '#5b8af5',1.5,'SMA50')
    addOverlay('sma200',calcSMA(closes,200), '#ef5350',1.5,'SMA200')
    const {upper,middle,lower}=calcBollinger(closes,20,2)
    addOverlay('bb_upper', upper,  K.cyan+'66',1,'',LineStyle.Dashed)
    addOverlay('bb_mid',   middle, K.cyan,1.5,'BB')
    addOverlay('bb_lower', lower,  K.cyan+'66',1,'',LineStyle.Dashed)
    addOverlay('vwap', calcVWAP(bars), K.pink,1.5,'VWAP',LineStyle.Dashed)

    chart.timeScale().fitContent()
    chart.subscribeCrosshairMove(param=>{
      if(!param.time||!param.seriesData?.size){setOhlcHover(null);return}
      const v=param.seriesData.get(candle)
      if(v) setOhlcHover({...v,time:param.time})
    })

    // Notify parent so pane charts can sync their time scale to this chart
    if(onChartReady) onChartReady(chart)

    const ro=new ResizeObserver(()=>{if(el.current&&cr.current)cr.current.applyOptions({width:el.current.clientWidth})})
    ro.observe(el.current)
    return ()=>{ro.disconnect();setOhlcHover(null);cr.current?.remove();cr.current=null;seriesRef.current={}}
  },[bars]) // only depends on bars — overlays handled separately

  // Show/hide overlays without rebuilding chart
  useEffect(()=>{
    const s=seriesRef.current
    if(!s.candle) return
    const OVERLAY_IDS=['ema9','ema21','sma50','sma200','vwap']
    OVERLAY_IDS.forEach(id=>{
      if(!s[id]) return
      s[id].applyOptions({visible:overlays.includes(id)})
    })
    // BB: three series
    const bbVisible=overlays.includes('bb')
    ;['bb_upper','bb_mid','bb_lower'].forEach(id=>{
      if(s[id]) s[id].applyOptions({visible:bbVisible})
    })
  },[overlays])

  // Signals without rebuilding
  useEffect(()=>{
    const candle=seriesRef.current?.candle
    if(!candle||!bars?.length) return
    if(showSignals){
      const sigs=generateSignals(bars,strategy)
      candle.setMarkers(bars.map((d,i)=>sigs[i]?{
        time:d.time,position:sigs[i]==='BUY'?'belowBar':'aboveBar',
        color:sigs[i]==='BUY'?K.green:K.red,
        shape:sigs[i]==='BUY'?'arrowUp':'arrowDown',size:1,
      }:null).filter(Boolean))
    } else { candle.setMarkers([]) }
  },[showSignals,strategy,bars])

  const show=ohlcHover||bars[bars.length-1]
  return (
    <div style={{position:'relative'}}>
      {show&&(
        <div style={{position:'absolute',top:8,left:10,zIndex:10,display:'flex',gap:14,fontSize:11,fontFamily:'monospace',background:'rgba(14,17,23,0.9)',padding:'4px 10px',borderRadius:4,border:`1px solid ${K.border}`}}>
          {[['O',show.open],['H',show.high],['L',show.low],['C',show.close]].map(([k,v])=>(
            <span key={k}><span style={{color:K.dim}}>{k} </span><span style={{color:show.close>=show.open?K.green:K.red,fontWeight:600}}>{fmt(v)}</span></span>
          ))}
          {show.volume&&<span><span style={{color:K.dim}}>V </span><span style={{color:K.dim}}>{(show.volume/1e5).toFixed(1)}L</span></span>}
        </div>
      )}
      <div ref={el} style={{width:'100%',background:K.bg}}/>
    </div>
  )
}

// ── PaneChart (FIXED: proper key forces remount on symbol+bars change) ──────
function PaneChart({bars,type,height,mainChartRef}) {
  const el=useRef(null), cr=useRef(null)

  useEffect(()=>{
    if(!el.current||!bars?.length) return
    cr.current?.remove(); cr.current=null

    const chart=createChart(el.current,{
      ...chartBase(el.current.clientWidth,height,false),
      handleScroll:{mouseWheel:false,pressedMouseMove:false},
      handleScale:{mouseWheel:false,pinch:false,axisPressedMouseMove:false},
    })
    cr.current=chart
    const closes=bars.map(d=>d.close)

    if(type==='rsi'){
      const rsiV=calcRSI(closes,14)
      const s=chart.addLineSeries({color:K.purple,lineWidth:1.5,crosshairMarkerVisible:false})
      s.setData(bars.map((d,i)=>rsiV[i]!=null?{time:d.time,value:rsiV[i]}:null).filter(Boolean))
      chart.addLineSeries({color:K.red+'66',lineWidth:1,lineStyle:LineStyle.Dashed,crosshairMarkerVisible:false}).setData(bars.map(d=>({time:d.time,value:70})))
      chart.addLineSeries({color:K.green+'66',lineWidth:1,lineStyle:LineStyle.Dashed,crosshairMarkerVisible:false}).setData(bars.map(d=>({time:d.time,value:30})))
    } else if(type==='macd'){
      const {macd,signal,histogram}=calcMACD(closes)
      chart.addHistogramSeries({color:K.green+'99',priceScaleId:'right'}).setData(bars.map((d,i)=>histogram[i]!=null?{time:d.time,value:histogram[i],color:histogram[i]>=0?K.green+'99':K.red+'99'}:null).filter(Boolean))
      chart.addLineSeries({color:K.green,lineWidth:1.5,crosshairMarkerVisible:false}).setData(bars.map((d,i)=>macd[i]!=null?{time:d.time,value:macd[i]}:null).filter(Boolean))
      chart.addLineSeries({color:K.amber,lineWidth:1,crosshairMarkerVisible:false}).setData(bars.map((d,i)=>signal[i]!=null?{time:d.time,value:signal[i]}:null).filter(Boolean))
    } else if(type==='stoch'){
      const {k,d}=calcStochastic(bars,14,3)
      chart.addLineSeries({color:'#fb923c',lineWidth:1.5,crosshairMarkerVisible:false}).setData(bars.map((b,i)=>k[i]!=null?{time:b.time,value:k[i]}:null).filter(Boolean))
      chart.addLineSeries({color:K.blue,lineWidth:1,crosshairMarkerVisible:false}).setData(bars.map((b,i)=>d[i]!=null?{time:b.time,value:d[i]}:null).filter(Boolean))
      chart.addLineSeries({color:K.red+'66',lineWidth:1,lineStyle:LineStyle.Dashed,crosshairMarkerVisible:false}).setData(bars.map(d=>({time:d.time,value:80})))
      chart.addLineSeries({color:K.green+'66',lineWidth:1,lineStyle:LineStyle.Dashed,crosshairMarkerVisible:false}).setData(bars.map(d=>({time:d.time,value:20})))
    } else if(type==='atr'){
      const atrV=calcATR(bars,14)
      chart.addLineSeries({color:'#94a3b8',lineWidth:1.5,crosshairMarkerVisible:false}).setData(bars.map((d,i)=>atrV[i]!=null?{time:d.time,value:atrV[i]}:null).filter(Boolean))
    } else if(type==='obv'){
      chart.addLineSeries({color:'#4ade80',lineWidth:1.5,crosshairMarkerVisible:false}).setData(bars.map((d,i)=>({time:d.time,value:calcOBV(bars)[i]})))
    }

    // ── TIME SCALE SYNC: pane follows main chart exactly ──────────────────
    // Don't call fitContent() — instead sync to main chart's visible range
    const mainChart = mainChartRef?.current
    if (mainChart) {
      // Apply current main chart range immediately
      try {
        const range = mainChart.timeScale().getVisibleLogicalRange()
        if (range) chart.timeScale().setVisibleLogicalRange(range)
        else chart.timeScale().fitContent()
      } catch { chart.timeScale().fitContent() }

      // Subscribe to future range changes from main chart
      const unsub = mainChart.timeScale().subscribeVisibleLogicalRangeChange(range => {
        if (range && cr.current) {
          try { chart.timeScale().setVisibleLogicalRange(range) } catch {}
        }
      })
      // Also propagate scroll/zoom FROM this pane back to main (bidirectional)
      chart.timeScale().subscribeVisibleLogicalRangeChange(range => {
        if (range && mainChart) {
          try { mainChart.timeScale().setVisibleLogicalRange(range) } catch {}
        }
      })
      const ro=new ResizeObserver(()=>{if(el.current&&cr.current)cr.current.applyOptions({width:el.current.clientWidth})})
      ro.observe(el.current)
      return ()=>{ro.disconnect();try{unsub()}catch{};cr.current?.remove();cr.current=null}
    } else {
      chart.timeScale().fitContent()
      const ro=new ResizeObserver(()=>{if(el.current&&cr.current)cr.current.applyOptions({width:el.current.clientWidth})})
      ro.observe(el.current)
      return ()=>{ro.disconnect();cr.current?.remove();cr.current=null}
    }
  },[bars,type,height,mainChartRef])

  const pane=PANES.find(p=>p.id===type)
  return (
    <div style={{borderTop:`1px solid ${K.border}`,background:K.bg}}>
      <div style={{padding:'3px 10px',fontSize:10,color:pane?.color||K.dim,fontWeight:600,letterSpacing:'0.04em',background:K.panel}}>{pane?.label}</div>
      <div ref={el} style={{width:'100%',background:K.bg}}/>
    </div>
  )
}

// ── Sector Heatmap (Bloomberg-style) ────────────────────────────────────────
function SectorHeatmap() {
  const prices  = useMarketStore(s=>s.prices)
  const changes = useMarketStore(s=>s.changes)

  const sectorData = useMemo(()=>{
    const map={}
    niftyData.stocks.filter(s=>!s.symbol.startsWith('^')).forEach(s=>{
      if(!map[s.sector]) map[s.sector]={sector:s.sector,stocks:[],totalChg:0}
      const chg=changes[s.symbol]?.changePct??s.change??0
      map[s.sector].stocks.push({sym:s.symbol.replace('.NS',''),name:s.name,price:prices[s.symbol]||s.price,chg})
      map[s.sector].totalChg+=chg
    })
    return Object.values(map).map(s=>({...s,avgChg:s.totalChg/s.stocks.length})).sort((a,b)=>b.avgChg-a.avgChg)
  },[prices,changes])

  const maxAbs=Math.max(...sectorData.map(s=>Math.abs(s.avgChg)),1)

  return (
    <div style={{padding:16}}>
      <h3 style={{margin:'0 0 16px',color:K.text,fontSize:15,fontWeight:700}}>🗺 Sector Heatmap</h3>
      <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fill,minmax(200px,1fr))',gap:8}}>
        {sectorData.map(sec=>{
          const intensity=Math.min(1,Math.abs(sec.avgChg)/maxAbs)
          const bg=sec.avgChg>=0?`rgba(38,166,154,${0.1+intensity*0.5})`:`rgba(239,83,80,${0.1+intensity*0.5})`
          const border=sec.avgChg>=0?K.green:K.red
          return (
            <div key={sec.sector} style={{background:bg,border:`1px solid ${border}30`,borderRadius:8,padding:'10px 14px'}}>
              <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:6}}>
                <span style={{fontSize:12,fontWeight:700,color:K.text}}>{sec.sector}</span>
                <span style={{fontSize:13,fontFamily:'monospace',fontWeight:800,color:sec.avgChg>=0?K.green:K.red}}>{fmtP(sec.avgChg)}</span>
              </div>
              <div style={{display:'flex',flexWrap:'wrap',gap:3}}>
                {sec.stocks.slice(0,6).map(st=>(
                  <span key={st.sym} style={{fontSize:10,color:st.chg>=0?K.green:K.red,background:K.card,padding:'1px 5px',borderRadius:3,fontFamily:'monospace'}}
                    title={`${st.name}: ₹${st.price} (${fmtP(st.chg)})`}>
                    {st.sym} {fmtP(st.chg)}
                  </span>
                ))}
              </div>
              <div style={{marginTop:4,fontSize:9,color:K.dim}}>{sec.stocks.length} stocks</div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

// ── Technical Screener (Bloomberg Terminal style) ─────────────────────────
function TechScreener() {
  const prices  = useMarketStore(s=>s.prices)
  const changes = useMarketStore(s=>s.changes)
  const history = useMarketStore(s=>s.history)
  const [filter,setFilter] = useState('all')
  const [sector,setSector] = useState('All')
  const [sortCol,setSortCol] = useState('chg')
  const [sortDir,setSortDir] = useState(-1)

  const screened = useMemo(()=>{
    return niftyData.stocks
      .filter(s=>!s.symbol.startsWith('^'))
      .filter(s=>sector==='All'||s.sector===sector)
      .map(s=>{
        const bars  = history[s.symbol]||[]
        const price = prices[s.symbol]||s.price
        const chg   = changes[s.symbol]?.changePct??s.change??0
        const closes= bars.map(d=>d.close)
        const rsiA  = closes.length>14?calcRSI(closes,14):[]
        const e9A   = closes.length>9? calcEMA(closes,9): []
        const e21A  = closes.length>21?calcEMA(closes,21):[]
        const rsi   = rsiA[rsiA.length-1]
        const ema9  = e9A[e9A.length-1]
        const ema21 = e21A[e21A.length-1]
        const aboveBB = closes.length>20 ? (()=>{const {upper}=calcBollinger(closes,20,2);return price>upper[upper.length-1]})()||false : null
        const signal  = rsi!=null ? (rsi<30?'BUY':rsi>70?'SELL':'HOLD') : '—'
        return {symbol:s.symbol,name:s.name,sector:s.sector,price,chg,rsi,ema9,ema21,aboveBB,signal}
      })
      .filter(s=>{
        if(filter==='buy')  return s.signal==='BUY'
        if(filter==='sell') return s.signal==='SELL'
        if(filter==='hold') return s.signal==='HOLD'
        if(filter==='overbought') return s.rsi!=null&&s.rsi>70
        if(filter==='oversold')   return s.rsi!=null&&s.rsi<30
        if(filter==='aboveEMA')   return s.ema9&&s.ema21&&s.price>s.ema9&&s.price>s.ema21
        return true
      })
      .sort((a,b)=>{
        let va=a[sortCol]??0,vb=b[sortCol]??0
        if(typeof va==='string') va=va.charCodeAt(0)
        if(typeof vb==='string') vb=vb.charCodeAt(0)
        return sortDir*(vb-va)
      })
  },[prices,changes,history,filter,sector,sortCol,sortDir])

  const sortBy=(col)=>{if(sortCol===col)setSortDir(d=>-d);else{setSortCol(col);setSortDir(-1)}}
  const thStyle={padding:'8px 12px',textAlign:'left',color:K.dim,fontSize:11,fontWeight:700,letterSpacing:'0.04em',cursor:'pointer',whiteSpace:'nowrap',userSelect:'none'}

  return (
    <div style={{padding:16}}>
      <div style={{display:'flex',alignItems:'center',gap:10,marginBottom:16,flexWrap:'wrap'}}>
        <h3 style={{margin:0,color:K.text,fontSize:15,fontWeight:700}}>🔬 Technical Screener</h3>
        <div style={{display:'flex',gap:6,flexWrap:'wrap'}}>
          {[['all','All'],['buy','🟢 Buy'],['sell','🔴 Sell'],['oversold','Oversold RSI'],['overbought','Overbought RSI'],['aboveEMA','Above EMA']].map(([v,l])=>(
            <button key={v} onClick={()=>setFilter(v)} style={{padding:'4px 10px',background:filter===v?K.blue+'33':K.card,border:`1px solid ${filter===v?K.blue:K.border}`,borderRadius:5,color:filter===v?K.blue:K.dim,fontSize:12,cursor:'pointer'}}>{l}</button>
          ))}
        </div>
        <select value={sector} onChange={e=>setSector(e.target.value)} style={{padding:'4px 10px',background:K.card,border:`1px solid ${K.border}`,borderRadius:5,color:K.text,fontSize:12,cursor:'pointer',marginLeft:'auto'}}>
          <option>All</option>
          {ALL_SECTORS.map(s=><option key={s}>{s}</option>)}
        </select>
      </div>
      <div style={{fontSize:11,color:K.dim,marginBottom:8}}>{screened.length} stocks matching filter</div>
      <div style={{overflowX:'auto',borderRadius:8,border:`1px solid ${K.border}`}}>
        <table style={{width:'100%',borderCollapse:'collapse',fontSize:12}}>
          <thead>
            <tr style={{background:K.card}}>
              {[['symbol','Symbol'],['name','Company'],['sector','Sector'],['price','Price'],['chg','Change %'],['rsi','RSI'],['signal','Signal']].map(([col,label])=>(
                <th key={col} style={thStyle} onClick={()=>sortBy(col)}>
                  {label} {sortCol===col?(sortDir>0?'↑':'↓'):''}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {screened.slice(0,100).map((s,i)=>(
              <tr key={s.symbol} style={{borderBottom:`1px solid ${K.border}`,background:i%2===0?'transparent':K.card+'44'}}>
                <td style={{padding:'8px 12px',fontFamily:'monospace',fontWeight:700,color:K.blue}}>{s.symbol.replace('.NS','')}</td>
                <td style={{padding:'8px 12px',color:K.text,maxWidth:180,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{s.name}</td>
                <td style={{padding:'8px 12px',color:K.dim,fontSize:11}}>{s.sector}</td>
                <td style={{padding:'8px 12px',fontFamily:'monospace',color:K.text}}>₹{fmt(s.price)}</td>
                <td style={{padding:'8px 12px',fontFamily:'monospace',fontWeight:700,color:s.chg>=0?K.green:K.red}}>{fmtP(s.chg)}</td>
                <td style={{padding:'8px 12px',fontFamily:'monospace',color:s.rsi>70?K.red:s.rsi<30?K.green:K.dim}}>
                  {s.rsi!=null?s.rsi.toFixed(1):'—'}
                </td>
                <td style={{padding:'8px 12px'}}>
                  <span style={{padding:'2px 8px',borderRadius:10,fontSize:11,fontWeight:700,
                    background:s.signal==='BUY'?K.greenBg:s.signal==='SELL'?K.redBg:'#1a1a2e',
                    color:s.signal==='BUY'?K.green:s.signal==='SELL'?K.red:K.dim}}>
                    {s.signal}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

// ── Market Breadth ──────────────────────────────────────────────────────────
function MarketBreadth() {
  const prices  = useMarketStore(s=>s.prices)
  const changes = useMarketStore(s=>s.changes)

  const {advances,declines,unchanged,topGainers,topLosers} = useMemo(()=>{
    const stocks=niftyData.stocks.filter(s=>!s.symbol.startsWith('^')).map(s=>({
      symbol:s.symbol,name:s.name,sector:s.sector,
      price:prices[s.symbol]||s.price,
      chg:changes[s.symbol]?.changePct??s.change??0
    }))
    const adv=stocks.filter(s=>s.chg>0.05).length
    const dec=stocks.filter(s=>s.chg<-0.05).length
    const unc=stocks.length-adv-dec
    const sorted=[...stocks].sort((a,b)=>b.chg-a.chg)
    return {advances:adv,declines:dec,unchanged:unc,topGainers:sorted.slice(0,8),topLosers:sorted.slice(-8).reverse()}
  },[prices,changes])

  const total=advances+declines+unchanged||1
  return (
    <div style={{padding:16}}>
      <h3 style={{margin:'0 0 16px',color:K.text,fontSize:15,fontWeight:700}}>📊 Market Breadth</h3>
      <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:16,marginBottom:24}}>
        {/* A/D ratio bar */}
        <div style={{background:K.panel,border:`1px solid ${K.border}`,borderRadius:8,padding:16}}>
          <div style={{fontSize:13,color:K.dim,marginBottom:12,fontWeight:600}}>Advance / Decline Ratio</div>
          <div style={{display:'flex',gap:16,marginBottom:12}}>
            {[['Advances',advances,K.green],['Declines',declines,K.red],['Unchanged',unchanged,K.dim]].map(([l,v,c])=>(
              <div key={l}>
                <div style={{fontSize:22,fontFamily:'monospace',fontWeight:800,color:c}}>{v}</div>
                <div style={{fontSize:11,color:K.dim}}>{l}</div>
              </div>
            ))}
          </div>
          <div style={{height:12,background:K.card,borderRadius:6,overflow:'hidden',display:'flex'}}>
            <div style={{width:`${(advances/total)*100}%`,background:K.green,transition:'width 0.5s'}}/>
            <div style={{width:`${(declines/total)*100}%`,background:K.red,transition:'width 0.5s'}}/>
            <div style={{width:`${(unchanged/total)*100}%`,background:K.muted}}/>
          </div>
          <div style={{fontSize:10,color:K.dim,marginTop:4}}>{advances} advancing · {declines} declining out of {total} stocks</div>
        </div>
        {/* Summary */}
        <div style={{background:K.panel,border:`1px solid ${K.border}`,borderRadius:8,padding:16}}>
          <div style={{fontSize:13,color:K.dim,marginBottom:12,fontWeight:600}}>Market Sentiment</div>
          {[
            {label:'Bulls', val:`${((advances/total)*100).toFixed(0)}%`, color:K.green, bar:(advances/total)*100},
            {label:'Bears', val:`${((declines/total)*100).toFixed(0)}%`, color:K.red,   bar:(declines/total)*100},
          ].map(item=>(
            <div key={item.label} style={{marginBottom:10}}>
              <div style={{display:'flex',justifyContent:'space-between',marginBottom:4}}>
                <span style={{fontSize:12,color:K.dim}}>{item.label}</span>
                <span style={{fontSize:12,fontFamily:'monospace',fontWeight:700,color:item.color}}>{item.val}</span>
              </div>
              <div style={{height:6,background:K.card,borderRadius:3}}><div style={{height:'100%',width:`${item.bar}%`,background:item.color,borderRadius:3}}/></div>
            </div>
          ))}
          <div style={{fontSize:11,color:advances>declines?K.green:K.red,fontWeight:700,marginTop:8}}>
            {advances>declines?'🟢 Bullish Breadth':'🔴 Bearish Breadth'} · A/D Ratio: {(advances/Math.max(declines,1)).toFixed(2)}
          </div>
        </div>
      </div>
      {/* Top Gainers / Losers */}
      <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:16}}>
        {[['🚀 Top Gainers',topGainers,K.green],['📉 Top Losers',topLosers,K.red]].map(([title,stocks,color])=>(
          <div key={title} style={{background:K.panel,border:`1px solid ${K.border}`,borderRadius:8,overflow:'hidden'}}>
            <div style={{padding:'10px 14px',borderBottom:`1px solid ${K.border}`,fontSize:13,fontWeight:700,color}}>{title}</div>
            {stocks.map(s=>(
              <div key={s.symbol} style={{display:'flex',justifyContent:'space-between',alignItems:'center',padding:'7px 14px',borderBottom:`1px solid ${K.border}22`}}>
                <div>
                  <span style={{fontFamily:'monospace',fontWeight:700,color:K.blue,fontSize:12}}>{s.symbol.replace('.NS','')}</span>
                  <span style={{color:K.dim,fontSize:11,marginLeft:8}}>{s.name.slice(0,20)}</span>
                </div>
                <div style={{textAlign:'right'}}>
                  <div style={{fontFamily:'monospace',fontSize:12,color:K.text}}>₹{fmt(s.price)}</div>
                  <div style={{fontFamily:'monospace',fontSize:11,fontWeight:700,color}}>{fmtP(s.chg)}</div>
                </div>
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  )
}

// ── Patterns Tab ─────────────────────────────────────────────────────────────
function PatternsTab({bars,symbol,tfLabel}) {
  const patterns=useMemo(()=>detectPatterns(bars),[bars])
  const last10=patterns.slice(-10).reverse()
  return (
    <div style={{padding:16}}>
      <div style={{display:'flex',alignItems:'center',gap:12,marginBottom:16}}>
        <h3 style={{margin:0,color:K.text,fontSize:15,fontWeight:700}}>🕯 Pattern Detection — {symbol.replace('.NS','')} · {tfLabel}</h3>
        <span style={{padding:'2px 10px',background:K.blue+'22',borderRadius:10,fontSize:11,color:K.blue}}>{patterns.length} patterns found</span>
      </div>
      {last10.length===0 ? (
        <div style={{color:K.dim,textAlign:'center',padding:40}}>No strong patterns found in recent data. Try 1Y timeframe.</div>
      ) : (
        <div style={{display:'flex',flexDirection:'column',gap:8}}>
          {last10.map((p,i)=>(
            <div key={i} style={{display:'flex',alignItems:'center',gap:16,background:K.panel,border:`1px solid ${K.border}`,borderRadius:8,padding:'10px 16px'}}>
              <div style={{width:10,height:10,borderRadius:'50%',background:p.color,flexShrink:0}}/>
              <div style={{fontFamily:'monospace',fontWeight:700,color:p.color,fontSize:13,minWidth:80}}>{p.label}</div>
              <div style={{color:K.dim,fontSize:12}}>{p.time}</div>
              <div style={{color:K.text,fontSize:13,flex:1}}>{p.desc}</div>
              <span style={{padding:'2px 8px',borderRadius:10,fontSize:10,background:p.color+'22',color:p.color,fontWeight:600}}>
                {p.pos==='belowBar'?'🟢 BULLISH':'🔴 BEARISH'}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

// ── Backtest Tab ─────────────────────────────────────────────────────────────
function BacktestTab({bars,symbol,tfLabel,tfIdx,setTfIdx,strategy,setStrategy}) {
  const result=useMemo(()=>{
    if(!bars||bars.length<50) return null
    return runBacktest(bars, strategy)   // strategy string — runBacktest now calls generateSignals internally
  },[bars,strategy])
  const btEl=useRef(null),btCr=useRef(null)

  useEffect(()=>{
    if(!btEl.current||!result?.equity?.length) return
    btCr.current?.remove();btCr.current=null
    const chart=createChart(btEl.current,{...chartBase(btEl.current.clientWidth,200,false),handleScroll:{mouseWheel:false},handleScale:{mouseWheel:false}})
    btCr.current=chart
    const initial=result.equity[0]?.value||100000
    chart.addLineSeries({color:K.dim,lineWidth:1,lineStyle:LineStyle.Dashed,crosshairMarkerVisible:false}).setData(result.equity.map(e=>({time:e.time,value:initial})))
    const col=result.totalReturn>=0?K.green:K.red
    const area=chart.addAreaSeries({lineColor:col,topColor:col+'44',bottomColor:'transparent',lineWidth:2})
    area.setData(result.equity)
    chart.timeScale().fitContent()
    const ro=new ResizeObserver(()=>{if(btEl.current&&btCr.current)btCr.current.applyOptions({width:btEl.current.clientWidth})})
    ro.observe(btEl.current)
    return ()=>{ro.disconnect();btCr.current?.remove();btCr.current=null}
  },[result])

  return (
    <div style={{padding:16}}>
      <div style={{display:'flex',gap:10,alignItems:'center',marginBottom:16,flexWrap:'wrap'}}>
        <h3 style={{margin:0,color:K.text,fontSize:15,fontWeight:700}}>⚡ Strategy Backtest</h3>
        <div style={{display:'flex',gap:6}}>
          {STRATEGIES.map(s=>(
            <button key={s.id} onClick={()=>setStrategy(s.id)} style={{padding:'4px 10px',background:strategy===s.id?K.blue+'33':K.card,border:`1px solid ${strategy===s.id?K.blue:K.border}`,borderRadius:5,color:strategy===s.id?K.blue:K.dim,fontSize:12,cursor:'pointer'}}>{s.label}</button>
          ))}
        </div>
        <span style={{fontSize:11,color:K.dim,marginLeft:8}}>{symbol.replace('.NS','')} · {tfLabel}</span>
      </div>
      <div style={{color:K.dim,fontSize:12,marginBottom:16,background:K.card,padding:'8px 12px',borderRadius:6}}>
        📋 Strategy: {STRATEGIES.find(s=>s.id===strategy)?.desc}
      </div>
      {!result ? (
        <div style={{color:K.dim,textAlign:'center',padding:40}}>Need at least 50 bars. Select 1Y or 3M timeframe.</div>
      ) : (
        <>
          <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(130px,1fr))',gap:10,marginBottom:16}}>
            {[
              {l:'Total Return',v:`${result.totalReturn>=0?'+':''}${result.totalReturn?.toFixed(2)}%`,c:result.totalReturn>=0?K.green:K.red},
              {l:'Total Trades',v:result.totalTrades,c:K.text},
              {l:'Win Rate',v:`${result.winRate?.toFixed(1)}%`,c:result.winRate>50?K.green:K.red},
              {l:'Max Drawdown',v:`-${result.maxDrawdown?.toFixed(2)}%`,c:K.red},
              {l:'Profit Factor',v:result.profitFactor?.toFixed(2),c:result.profitFactor>1?K.green:K.red},
              {l:'Avg P&L / Trade',v:`₹${result.avgPnlPerTrade?.toFixed(0)}`,c:result.avgPnlPerTrade>=0?K.green:K.red},
            ].map(s=>(
              <div key={s.l} style={{background:K.panel,border:`1px solid ${K.border}`,borderRadius:8,padding:'10px 14px'}}>
                <div style={{fontSize:10,color:K.dim,marginBottom:4,textTransform:'uppercase',letterSpacing:'0.05em'}}>{s.l}</div>
                <div style={{fontSize:18,fontFamily:'monospace',fontWeight:800,color:s.c}}>{s.v}</div>
              </div>
            ))}
          </div>
          <div ref={btEl} style={{width:'100%',background:K.bg,marginBottom:16,borderRadius:4}}/>
          {result.trades?.length>0&&(
            <div style={{overflowX:'auto',border:`1px solid ${K.border}`,borderRadius:8}}>
              <table style={{width:'100%',borderCollapse:'collapse',fontSize:12}}>
                <thead><tr style={{background:K.card}}>{['#','Type','Entry Date','Entry ₹','Exit Date','Exit ₹','P&L','P&L %'].map(h=><th key={h} style={{padding:'8px 12px',textAlign:'left',color:K.dim,fontWeight:600,fontSize:11}}>{h}</th>)}</tr></thead>
                <tbody>
                  {result.trades.slice(-20).reverse().map((t,i)=>(
                    <tr key={i} style={{borderBottom:`1px solid ${K.border}`}}>
                      <td style={{padding:'6px 12px',color:K.dim}}>{result.trades.length-i}</td>
                      <td style={{padding:'6px 12px',color:t.type==='BUY'?K.green:K.red,fontWeight:600}}>{t.type}</td>
                      <td style={{padding:'6px 12px',color:K.dim,fontFamily:'monospace',fontSize:11}}>{t.entryDate}</td>
                      <td style={{padding:'6px 12px',fontFamily:'monospace',color:K.text}}>₹{fmt(t.entryPrice)}</td>
                      <td style={{padding:'6px 12px',color:K.dim,fontFamily:'monospace',fontSize:11}}>{t.exitDate||'Open'}</td>
                      <td style={{padding:'6px 12px',fontFamily:'monospace',color:K.text}}>₹{fmt(t.exitPrice)}</td>
                      <td style={{padding:'6px 12px',fontFamily:'monospace',fontWeight:700,color:t.pnl>=0?K.green:K.red}}>₹{fmt(t.pnl)}</td>
                      <td style={{padding:'6px 12px',fontFamily:'monospace',color:t.pnlPct>=0?K.green:K.red}}>{fmtP(t.pnlPct)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </div>
  )
}

// ── Learn Tab ────────────────────────────────────────────────────────────────
function LearnTab({bars}) {
  const [topic,setTopic]=useState('rsi')
  const topics={
    rsi:{title:'RSI — Relative Strength Index',color:K.purple,content:[
      {h:'What is RSI?',p:'RSI measures the speed and magnitude of recent price changes to evaluate overbought/oversold conditions. Range: 0–100.'},
      {h:'How to read',p:'RSI > 70 = Overbought (potential sell). RSI < 30 = Oversold (potential buy). RSI 50 = Neutral momentum.'},
      {h:'Trading rules',p:'Buy signal: RSI crosses above 30 from below. Sell signal: RSI crosses below 70 from above. Divergence signals trend reversals.'},
      {h:'Formula',p:'RSI = 100 – [100 / (1 + RS)] where RS = Average Gain / Average Loss over N periods (typically 14).'},
    ]},
    macd:{title:'MACD — Moving Avg Convergence Divergence',color:K.green,content:[
      {h:'What is MACD?',p:'MACD shows the relationship between two EMAs. It has three components: MACD line (12-26 EMA diff), Signal line (9 EMA of MACD), and Histogram.'},
      {h:'How to read',p:'MACD above signal = bullish momentum. Histogram positive = bullish. Histogram growing = momentum increasing.'},
      {h:'Trading rules',p:'Buy: MACD crosses above signal line. Sell: MACD crosses below signal line. Zero line crossover confirms trend direction.'},
      {h:'Formula',p:'MACD = EMA(12) – EMA(26). Signal = EMA(9) of MACD. Histogram = MACD – Signal.'},
    ]},
    bb:{title:'Bollinger Bands',color:K.cyan,content:[
      {h:'What are Bollinger Bands?',p:'Three lines: Middle Band (SMA 20), Upper Band (SMA20 + 2σ), Lower Band (SMA20 – 2σ). They expand with volatility and contract when calm.'},
      {h:'How to read',p:'Price touching upper band = overbought. Price touching lower band = oversold. Squeeze (bands narrow) = breakout coming.'},
      {h:'Trading rules',p:'Buy: Price bounces off lower band with RSI < 30. Sell: Price bounces off upper band with RSI > 70. Breakout: Price closes outside bands.'},
    ]},
    stoch:{title:'Stochastic Oscillator',color:'#fb923c',content:[
      {h:'What is Stochastic?',p:'Compares closing price to its price range over a period. Shows momentum. Range 0–100. Fast %K line + Slow %D line.'},
      {h:'How to read',p:'Above 80 = overbought. Below 20 = oversold. %K crossing above %D = bullish. %K crossing below %D = bearish.'},
      {h:'Trading rules',p:'Best used with RSI for confirmation. Look for divergence between price and stochastic for strong signals. Great for sideways markets.'},
    ]},
    ema:{title:'EMA & SMA — Moving Averages',color:K.amber,content:[
      {h:'What are Moving Averages?',p:'SMA = Simple average over N days. EMA = Exponentially Weighted average (more weight to recent prices). EMA reacts faster.'},
      {h:'Golden Cross & Death Cross',p:'Golden Cross: EMA9 crosses above EMA21 = Strong bullish signal. Death Cross: EMA9 crosses below EMA21 = Bearish signal.'},
      {h:'Trend identification',p:'Price above EMA200 = long-term uptrend. Price below = downtrend. EMA50 is medium-term trend gauge. Use multiple EMAs for confluence.'},
    ]},
  }
  const t=topics[topic]
  return (
    <div style={{padding:16}}>
      <div style={{display:'flex',gap:8,marginBottom:20,flexWrap:'wrap'}}>
        {Object.entries(topics).map(([id,t])=>(
          <button key={id} onClick={()=>setTopic(id)} style={{padding:'6px 14px',background:topic===id?t.color+'33':K.card,border:`1px solid ${topic===id?t.color:K.border}`,borderRadius:6,color:topic===id?t.color:K.dim,fontSize:13,cursor:'pointer',fontWeight:600}}>{t.title.split('—')[0].trim()}</button>
        ))}
      </div>
      <div style={{background:K.panel,border:`1px solid ${t.color}33`,borderRadius:10,padding:20}}>
        <h3 style={{margin:'0 0 16px',color:t.color,fontSize:16,fontWeight:800}}>{t.title}</h3>
        <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:12}}>
          {t.content.map((c,i)=>(
            <div key={i} style={{background:K.card,borderRadius:8,padding:'14px 16px',borderLeft:`3px solid ${t.color}66`}}>
              <div style={{fontSize:13,fontWeight:700,color:K.text,marginBottom:6}}>{c.h}</div>
              <div style={{fontSize:13,color:K.dim,lineHeight:1.6}}>{c.p}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

// ── ROOT COMPONENT ────────────────────────────────────────────────────────────
export default function Indicators() {
  const [symbol,        setSymbol]       = useState('RELIANCE.NS')
  const [tfIdx,         setTfIdx]        = useState(4)
  const [activeOverlays,setActiveOverlays]= useState(['ema9','ema21','bb'])
  const [activePanes,   setActivePanes]  = useState(['rsi','stoch'])
  const [tab,           setTab]          = useState('chart')
  const [strategy,      setStrategy]     = useState('rsi_bb')
  const [showSignals,   setShowSignals]  = useState(true)
  const [searchQ,       setSearchQ]      = useState('')
  const [showSearch,    setShowSearch]   = useState(false)
  const [sectorFilter,  setSectorFilter] = useState('All')

  const fetchHistory       = useMarketStore(s=>s.fetchHistory)
  const refreshLivePrices  = useMarketStore(s=>s.refreshLivePrices)
  const historyStore       = useMarketStore(s=>s.history)
  const loadingStore       = useMarketStore(s=>s.loading)
  const prices             = useMarketStore(s=>s.prices)
  const changes            = useMarketStore(s=>s.changes)
  const lastDataSource     = useMarketStore(s=>s.lastDataSource)
  const lastRefresh        = useMarketStore(s=>s.lastRefresh)
  const dataNote           = useMarketStore(s=>s.dataNote)

  // Shared ref — MainChart reports its instance here; PaneCharts sync to it
  const mainChartRef = useRef(null)

  const tf=TIMEFRAMES[tfIdx]

  // Fetch history and live prices on symbol / timeframe change
  useEffect(()=>{ fetchHistory(symbol,tf.period) },[symbol,tf.period])

  // On mount: force-refresh today's prices from backend
  useEffect(()=>{ if(refreshLivePrices) refreshLivePrices() },[])

  const bars      = historyStore[symbol]||[]
  const isLoading = loadingStore[symbol]
  const stockInfo = niftyData.stocks.find(s=>s.symbol===symbol)
  const livePrice = prices[symbol]||stockInfo?.price||0
  const change1d  = changes[symbol]?.changePct??stockInfo?.change??0

  const toggleOverlay = id=>setActiveOverlays(p=>p.includes(id)?p.filter(x=>x!==id):[...p,id])
  const togglePane    = id=>setActivePanes(p=>p.includes(id)?p.filter(x=>x!==id):[...p,id])

  // Search across ALL 141+ stocks
  const filteredStocks = useMemo(()=>{
    let stocks=niftyData.stocks.filter(s=>!s.symbol.startsWith('^'))
    if(sectorFilter!=='All') stocks=stocks.filter(s=>s.sector===sectorFilter)
    if(searchQ) stocks=stocks.filter(s=>
      s.symbol.toLowerCase().includes(searchQ.toLowerCase())||
      s.name.toLowerCase().includes(searchQ.toLowerCase())||
      s.sector?.toLowerCase().includes(searchQ.toLowerCase())
    )
    return stocks.slice(0,50)
  },[searchQ,sectorFilter])

  const TABS=[
    {id:'chart',     label:'📈 Chart'},
    {id:'heatmap',   label:'🗺 Heatmap'},
    {id:'screener',  label:'🔬 Screener'},
    {id:'breadth',   label:'📊 Breadth'},
    {id:'learn',     label:'📚 Learn'},
    {id:'patterns',  label:'🕯 Patterns'},
    {id:'backtest',  label:'⚡ Backtest'},
  ]

  const showSidebar=tab==='chart'||tab==='patterns'||tab==='backtest'

  return (
    <div style={{background:K.bg,minHeight:'calc(100vh - 120px)',color:K.text,fontFamily:"'Inter',system-ui,sans-serif",margin:'-24px -16px'}}>
      <style>{`@keyframes spin{from{transform:rotate(0deg)}to{transform:rotate(360deg)}}`}</style>

      {/* Top toolbar */}
      <div style={{background:K.panel,borderBottom:`1px solid ${K.border}`,padding:'8px 14px',display:'flex',alignItems:'center',gap:10,flexWrap:'wrap'}}>

        {/* Symbol picker */}
        <div style={{position:'relative'}}>
          <button onClick={()=>setShowSearch(!showSearch)}
            style={{display:'flex',alignItems:'center',gap:8,background:K.card,border:`1px solid ${K.border}`,borderRadius:5,padding:'6px 11px',cursor:'pointer',color:K.text,minWidth:200}}>
            <span style={{fontFamily:'monospace',fontWeight:800,color:K.blue,fontSize:14}}>{symbol.replace('.NS','')}</span>
            <span style={{color:K.dim,fontSize:11,flex:1}}>{stockInfo?.name?.slice(0,18)}</span>
            <svg width="10" height="6" viewBox="0 0 10 6"><path d="M1 1l4 4 4-4" stroke={K.dim} strokeWidth="1.5" fill="none" strokeLinecap="round"/></svg>
          </button>
          {showSearch&&(
            <div style={{position:'absolute',top:'110%',left:0,width:380,background:K.panel,border:`1px solid ${K.border}`,borderRadius:8,boxShadow:'0 12px 40px rgba(0,0,0,0.7)',zIndex:999}}>
              <div style={{padding:8,borderBottom:`1px solid ${K.border}`,display:'flex',gap:6}}>
                <input autoFocus value={searchQ} onChange={e=>setSearchQ(e.target.value)} placeholder={`Search all ${niftyData.stocks.filter(s=>!s.symbol.startsWith('^')).length} NSE stocks…`}
                  style={{flex:1,background:K.card,border:`1px solid ${K.border}`,borderRadius:4,padding:'6px 10px',color:K.text,fontSize:12,outline:'none'}}/>
                <select value={sectorFilter} onChange={e=>setSectorFilter(e.target.value)} style={{background:K.card,border:`1px solid ${K.border}`,borderRadius:4,padding:'4px 8px',color:K.text,fontSize:11,cursor:'pointer'}}>
                  <option>All</option>
                  {ALL_SECTORS.map(s=><option key={s}>{s}</option>)}
                </select>
              </div>
              <div style={{padding:'4px 8px',fontSize:10,color:K.dim,borderBottom:`1px solid ${K.border}`}}>
                Showing {filteredStocks.length} stocks · Type to search by name, symbol, or sector
              </div>
              <div style={{maxHeight:300,overflowY:'auto'}}>
                {filteredStocks.map(s=>{
                  const chg=changes[s.symbol]?.changePct??s.change??0
                  return (
                    <div key={s.symbol} onClick={()=>{setSymbol(s.symbol);setShowSearch(false);setSearchQ('');setSectorFilter('All')}}
                      style={{display:'flex',justifyContent:'space-between',alignItems:'center',padding:'8px 12px',cursor:'pointer',borderBottom:`1px solid ${K.border}22`}}
                      onMouseEnter={e=>e.currentTarget.style.background=K.hover}
                      onMouseLeave={e=>e.currentTarget.style.background='transparent'}>
                      <div>
                        <span style={{fontFamily:'monospace',fontWeight:700,color:K.blue,fontSize:13}}>{s.symbol.replace('.NS','')}</span>
                        <span style={{color:K.dim,fontSize:11,marginLeft:8}}>{s.name}</span>
                      </div>
                      <div style={{textAlign:'right'}}>
                        <div style={{fontSize:11,fontFamily:'monospace',color:K.text}}>₹{fmt(s.price)}</div>
                        <div style={{fontSize:10,fontFamily:'monospace',color:chg>=0?K.green:K.red,fontWeight:600}}>{fmtP(chg)}</div>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          )}
        </div>

        {/* Price */}
        <div style={{display:'flex',alignItems:'baseline',gap:6}}>
          <span style={{fontFamily:'monospace',fontWeight:800,fontSize:18,color:K.text}}>₹{fmt(livePrice)}</span>
          <span style={{fontFamily:'monospace',fontSize:12,color:change1d>=0?K.green:K.red,fontWeight:600}}>
            {change1d>=0?'▲':'▼'} {Math.abs(change1d).toFixed(2)}%
          </span>
          <span style={{fontSize:11,color:K.dim,background:K.card,padding:'2px 8px',borderRadius:4}}>{stockInfo?.sector}</span>
        </div>

        {/* Timeframes */}
        <div style={{display:'flex',gap:4,marginLeft:8}}>
          {TIMEFRAMES.map((t,i)=>(
            <button key={t.label} onClick={()=>setTfIdx(i)} style={{padding:'4px 10px',background:tfIdx===i?K.blue+'33':K.card,border:`1px solid ${tfIdx===i?K.blue:K.border}`,borderRadius:5,color:tfIdx===i?K.blue:K.dim,fontSize:12,cursor:'pointer',fontWeight:600}}>{t.label}</button>
          ))}
        </div>

        {/* Overlay toggles */}
        {tab==='chart'&&<>
          <div style={{width:1,height:20,background:K.border}}/>
          <div style={{display:'flex',gap:4,flexWrap:'wrap'}}>
            {OVERLAYS.map(ov=>{
              const on=activeOverlays.includes(ov.id)
              return <button key={ov.id} onClick={()=>toggleOverlay(ov.id)} style={{padding:'3px 9px',background:on?ov.color+'22':K.card,border:`1px solid ${on?ov.color:K.border}`,borderRadius:12,color:on?ov.color:K.dim,fontSize:11,cursor:'pointer',fontWeight:on?700:400,transition:'all 0.15s'}}>
                {on&&<span style={{width:6,height:6,borderRadius:'50%',background:ov.color,display:'inline-block',marginRight:5}}/>}{ov.label}
              </button>
            })}
          </div>
          <div style={{width:1,height:20,background:K.border}}/>
          <span style={{fontSize:11,color:K.dim}}>PANE</span>
          <div style={{display:'flex',gap:4,flexWrap:'wrap'}}>
            {PANES.map(p=>{
              const on=activePanes.includes(p.id)
              return <button key={p.id} onClick={()=>togglePane(p.id)} style={{padding:'3px 9px',background:on?p.color+'22':K.card,border:`1px solid ${on?p.color:K.border}`,borderRadius:12,color:on?p.color:K.dim,fontSize:11,cursor:'pointer',fontWeight:on?700:400}}>
                {on&&<span style={{width:6,height:6,borderRadius:'50%',background:p.color,display:'inline-block',marginRight:5}}/>}{p.label.split(' ')[0]}
              </button>
            })}
          </div>
          <button onClick={()=>setShowSignals(s=>!s)} style={{padding:'3px 10px',background:showSignals?K.green+'22':K.card,border:`1px solid ${showSignals?K.green:K.border}`,borderRadius:5,color:showSignals?K.green:K.dim,fontSize:12,cursor:'pointer',marginLeft:4,fontWeight:showSignals?700:400}}>
            {showSignals?'● Signals':'○ Signals'}
          </button>
        </>}

        {/* Tab selector */}
        <div style={{marginLeft:'auto',display:'flex',gap:3}}>
          {TABS.map(t=>(
            <button key={t.id} onClick={()=>setTab(t.id)} style={{padding:'5px 10px',background:tab===t.id?K.blue+'22':K.card,border:`1px solid ${tab===t.id?K.blue:K.border}`,borderRadius:5,color:tab===t.id?K.blue:K.dim,fontSize:12,cursor:'pointer',fontWeight:600,whiteSpace:'nowrap'}}>{t.label}</button>
          ))}
        </div>
      </div>

      {/* Main body */}
      <div style={{display:'flex'}}>
        {showSidebar&&<WatchlistSidebar selected={symbol} onSelect={sym=>{setSymbol(sym);setShowSearch(false)}}/>}

        <div style={{flex:1,overflow:'hidden'}}>
          {tab==='chart'&&(
            <>
              <StatsStrip bars={bars}/>
              <div style={{display:'flex',alignItems:'center',gap:10,padding:'4px 12px',background:'#0f1520',borderBottom:`1px solid ${K.border}`,fontSize:11}}>
                {isLoading && <span style={{color:K.blue}}>⟳ Fetching data from Yahoo Finance…</span>}
                {!isLoading && (
                  <span style={{color:lastDataSource==='live'?K.green:K.amber}}>
                    {lastDataSource==='live'?'✓':'⚡'} {dataNote||'Using seed prices'}
                    {lastRefresh&&` · Refreshed ${new Date(lastRefresh).toLocaleTimeString('en-IN',{hour:'2-digit',minute:'2-digit'})}`}
                  </span>
                )}
                <button onClick={()=>{if(refreshLivePrices)refreshLivePrices();fetchHistory(symbol,tf.period)}}
                  style={{marginLeft:'auto',padding:'2px 10px',background:K.card,border:`1px solid ${K.border}`,borderRadius:4,color:K.dim,fontSize:11,cursor:'pointer'}}>
                  ↻ Refresh Prices
                </button>
              </div>
              <MainChart key={`${symbol}-${tf.period}`} bars={bars} overlays={activeOverlays} showSignals={showSignals} strategy={strategy} onChartReady={chart=>{mainChartRef.current=chart}}/>
              {bars.length>0&&activePanes.length>0&&(
                <div style={{background:K.bg}}>
                  {PANES.filter(p=>activePanes.includes(p.id)).map(p=>(
                    <PaneChart key={`${p.id}-${symbol}-${tf.period}`} bars={bars} type={p.id} height={p.height} mainChartRef={mainChartRef}/>
                  ))}
                </div>
              )}
            </>
          )}
          {tab==='heatmap'  &&<SectorHeatmap/>}
          {tab==='screener' &&<TechScreener/>}
          {tab==='breadth'  &&<MarketBreadth/>}
          {tab==='learn'    &&<LearnTab bars={bars}/>}
          {tab==='patterns' &&<PatternsTab bars={bars} symbol={symbol} tfLabel={tf.label}/>}
          {tab==='backtest' &&<BacktestTab bars={bars} symbol={symbol} tfLabel={tf.label} tfIdx={tfIdx} setTfIdx={setTfIdx} strategy={strategy} setStrategy={setStrategy}/>}
        </div>
      </div>
    </div>
  )
}
