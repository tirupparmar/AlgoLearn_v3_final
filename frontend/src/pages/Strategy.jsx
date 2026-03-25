// ─────────────────────────────────────────────────────────────────────────────
// AlgoLearn India — Strategy Builder (Phase 4)
// Sessions AT6–AT10 — Visual IF/THEN rule builder + Backtest + Equity curve
// ─────────────────────────────────────────────────────────────────────────────
import { useState, useMemo, useRef, useEffect } from 'react'
import { createChart, LineStyle } from 'lightweight-charts'
import { useMarketStore }     from '../store/marketStore'
import { usePortfolioStore }  from '../store/portfolioStore'
import { calcEMA, calcSMA, calcRSI, calcBollinger, calcMACD, calcATR, calcStochastic, generateSignals, runBacktest } from '../utils/indicators'
import niftyData from '../data/nifty50.json'

const K = { bg:'#0e1117', panel:'#161b27', card:'#1c2333', hover:'#222d42', border:'#2a3347', borderH:'#3d4f6e', text:'#d1d8e8', dim:'#6b7a99', muted:'#3a4560', green:'#26a69a', greenBg:'#0d2a28', red:'#ef5350', redBg:'#2a0d0d', blue:'#5b8af5', amber:'#f59e0b', purple:'#a78bfa', navy:'#0C447C' }
const fmt  = (n, d=2) => n == null ? '—' : Number(n).toLocaleString('en-IN', { minimumFractionDigits:d, maximumFractionDigits:d })
const fmtP = n => `${n>=0?'+':''}${Number(n).toFixed(2)}%`
const fmtL = n => `₹${(n/1e5).toFixed(1)}L`

// ── Strategy templates ───────────────────────────────────────────
const TEMPLATES = [
  {
    id: 'rsi_bb', name: 'RSI + Bollinger Mean Reversion', category: 'Mean Reversion', difficulty: 'Beginner',
    description: 'Buy when RSI is oversold and price touches lower Bollinger Band. Sell when RSI is overbought and price touches upper band.',
    rules: {
      entry:  [{ indicator: 'RSI', condition: '<', value: '30', logic: 'AND' }, { indicator: 'BB_LOWER', condition: '>', value: 'PRICE', logic: '' }],
      exit:   [{ indicator: 'RSI', condition: '>', value: '70', logic: 'AND' }, { indicator: 'BB_UPPER', condition: '<', value: 'PRICE', logic: '' }],
      stopLoss: '2', target: '4', positionSize: '20',
    },
    sessions: ['AT6','AT7'],
  },
  {
    id: 'ema_cross', name: 'EMA Crossover Trend Following', category: 'Trend Following', difficulty: 'Beginner',
    description: 'Buy when the fast EMA (9) crosses above the slow EMA (21). Sell on reverse crossover. Classic trend-following strategy.',
    rules: {
      entry:  [{ indicator: 'EMA9', condition: 'CROSS_ABOVE', value: 'EMA21', logic: '' }],
      exit:   [{ indicator: 'EMA9', condition: 'CROSS_BELOW', value: 'EMA21', logic: '' }],
      stopLoss: '1.5', target: '3', positionSize: '20',
    },
    sessions: ['AT8'],
  },
  {
    id: 'macd', name: 'MACD Histogram Momentum', category: 'Momentum', difficulty: 'Intermediate',
    description: 'Buy when MACD histogram turns positive (momentum shift bullish). Sell when it turns negative.',
    rules: {
      entry:  [{ indicator: 'MACD_HIST', condition: 'CROSS_ABOVE', value: '0', logic: '' }],
      exit:   [{ indicator: 'MACD_HIST', condition: 'CROSS_BELOW', value: '0', logic: '' }],
      stopLoss: '2', target: '4', positionSize: '20',
    },
    sessions: ['AT9'],
  },
  {
    id: 'dual_ma', name: 'Dual MA + RSI Confirmation', category: 'Trend Following', difficulty: 'Intermediate',
    description: 'Buy when EMA50 > SMA200 (uptrend confirmed) AND RSI is between 40-60 (not extended). Sell on trend reversal.',
    rules: {
      entry:  [{ indicator: 'EMA50', condition: '>', value: 'SMA200', logic: 'AND' }, { indicator: 'RSI', condition: '>', value: '40', logic: 'AND' }, { indicator: 'RSI', condition: '<', value: '60', logic: '' }],
      exit:   [{ indicator: 'EMA50', condition: '<', value: 'SMA200', logic: '' }],
      stopLoss: '3', target: '6', positionSize: '15',
    },
    sessions: ['AT10'],
  },
]

const INDICATORS_LIST = ['RSI','EMA9','EMA21','EMA50','SMA50','SMA200','MACD_LINE','MACD_HIST','BB_UPPER','BB_LOWER','BB_MID','ATR','STOCH_K','PRICE','VOLUME']
const CONDITIONS       = ['>', '<', '>=', '<=', '=', 'CROSS_ABOVE', 'CROSS_BELOW']

// ── Equity curve chart ───────────────────────────────────────────
function EquityChart({ equity, initialCapital }) {
  const el = useRef(null); const cr = useRef(null)
  useEffect(() => {
    if (!el.current || !equity?.length) return
    cr.current?.remove(); cr.current = null
    const chart = createChart(el.current, {
      width: el.current.clientWidth, height: 200,
      layout: { background: { color: K.bg }, textColor: K.dim, fontSize: 11 },
      grid:   { vertLines: { color: '#1a2236', style: LineStyle.Dotted }, horzLines: { color: '#1a2236', style: LineStyle.Dotted } },
      rightPriceScale: { borderColor: K.border, minimumWidth: 70 },
      timeScale: { borderColor: K.border, timeVisible: true },
      crosshair: { mode: 1 },
    })
    cr.current = chart
    const isP = equity[equity.length-1]?.value >= initialCapital
    chart.addLineSeries({ color: K.borderH, lineWidth: 1, lineStyle: LineStyle.Dashed })
      .setData(equity.map(e => ({ time: e.time, value: initialCapital })))
    chart.addAreaSeries({ topColor: (isP?K.green:K.red)+'44', bottomColor:(isP?K.green:K.red)+'08', lineColor: isP?K.green:K.red, lineWidth: 2 })
      .setData(equity)
    chart.timeScale().fitContent()
    const ro = new ResizeObserver(() => { if (el.current && cr.current) cr.current.applyOptions({ width: el.current.clientWidth }) })
    ro.observe(el.current)
    return () => { ro.disconnect(); cr.current?.remove(); cr.current = null }
  }, [equity, initialCapital])
  return <div ref={el} style={{ width: '100%', background: K.bg }} />
}

// ── Rule row ─────────────────────────────────────────────────────
function RuleRow({ rule, idx, onChange, onRemove, isLast }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
      <div style={{ width: 4, height: 4, borderRadius: '50%', background: K.blue, flexShrink: 0 }} />
      <select value={rule.indicator} onChange={e => onChange(idx, 'indicator', e.target.value)} className="k-select" style={{ fontSize: 12 }}>
        {INDICATORS_LIST.map(i => <option key={i}>{i}</option>)}
      </select>
      <select value={rule.condition} onChange={e => onChange(idx, 'condition', e.target.value)} className="k-select" style={{ fontSize: 12, width: 120 }}>
        {CONDITIONS.map(c => <option key={c}>{c}</option>)}
      </select>
      <input value={rule.value} onChange={e => onChange(idx, 'value', e.target.value)}
        style={{ width: 80, background: K.card, border: `1px solid ${K.border}`, borderRadius: 4, color: K.text, padding: '6px 8px', fontSize: 12, fontFamily: 'monospace', outline: 'none' }} />
      {!isLast && (
        <select value={rule.logic} onChange={e => onChange(idx, 'logic', e.target.value)} className="k-select" style={{ fontSize: 11, width: 60 }}>
          <option>AND</option><option>OR</option>
        </select>
      )}
      <button onClick={() => onRemove(idx)} style={{ background: 'none', border: 'none', color: K.dim, cursor: 'pointer', fontSize: 16, lineHeight: 1, padding: '0 4px' }}>×</button>
    </div>
  )
}

// ── Main ─────────────────────────────────────────────────────────
export default function Strategy() {
  const [tab,          setTab]         = useState('builder')
  const [selectedTmpl, setSelectedTmpl]= useState(null)
  const [symbol,       setSymbol]      = useState('RELIANCE.NS')
  const [tfIdx,        setTfIdx]       = useState(4)
  const [stratName,    setStratName]   = useState('My Strategy')
  const [entryRules,   setEntryRules]  = useState([{ indicator: 'RSI', condition: '<', value: '30', logic: 'AND' }, { indicator: 'BB_LOWER', condition: '>', value: 'PRICE', logic: '' }])
  const [exitRules,    setExitRules]   = useState([{ indicator: 'RSI', condition: '>', value: '70', logic: '' }])
  const [stopLoss,     setStopLoss]    = useState('2')
  const [target,       setTarget]      = useState('4')
  const [posSize,      setPosSize]     = useState('20')
  const [btResult,     setBtResult]    = useState(null)
  const [btRunning,    setBtRunning]   = useState(false)

  const history      = useMarketStore(s => s.history)
  const fetchHistory = useMarketStore(s => s.fetchHistory)
  const saveStrategy = usePortfolioStore(s => s.saveStrategy)

  const TIMEFRAMES = [{ label:'1D',period:'1d' },{ label:'1W',period:'5d' },{ label:'1M',period:'1mo' },{ label:'3M',period:'3mo' },{ label:'1Y',period:'1y' }]
  const tf   = TIMEFRAMES[tfIdx]
  const bars = history[symbol] || []

  useEffect(() => { fetchHistory(symbol, tf.period) }, [symbol, tf.period])

  const loadTemplate = (tmpl) => {
    setSelectedTmpl(tmpl.id)
    setStratName(tmpl.name)
    setEntryRules(tmpl.rules.entry)
    setExitRules(tmpl.rules.exit)
    setStopLoss(tmpl.rules.stopLoss)
    setTarget(tmpl.rules.target)
    setPosSize(tmpl.rules.positionSize)
  }

  const addRule = (type) => {
    const blank = { indicator: 'RSI', condition: '<', value: '50', logic: 'AND' }
    if (type === 'entry') setEntryRules(r => [...r, blank])
    else setExitRules(r => [...r, blank])
  }

  const updateRule = (type, idx, field, val) => {
    const setter = type === 'entry' ? setEntryRules : setExitRules
    setter(rules => rules.map((r, i) => i === idx ? { ...r, [field]: val } : r))
  }

  const removeRule = (type, idx) => {
    const setter = type === 'entry' ? setEntryRules : setExitRules
    setter(rules => rules.filter((_, i) => i !== idx))
  }

  // Map our visual rules to strategy ID for generateSignals
  const getStrategyId = () => {
    if (selectedTmpl) return selectedTmpl
    if (entryRules.some(r => r.indicator === 'MACD_HIST')) return 'macd'
    if (entryRules.some(r => r.indicator.startsWith('EMA') && r.condition.includes('CROSS'))) return 'ema_cross'
    return 'rsi_bb'
  }

  const runBt = () => {
    if (!bars?.length || bars.length < 50) return
    setBtRunning(true)
    setTimeout(() => {
      const stratId = getStrategyId()
      const signals = generateSignals(bars, stratId)
      const cap     = 1_000_000
      const result  = runBacktest(bars, signals, cap, parseFloat(posSize) / 100)
      setBtResult({ ...result, stratId, capital: cap })
      setBtRunning(false)
    }, 500)
  }

  const handleSave = () => {
    saveStrategy({ name: stratName, entryRules, exitRules, stopLoss, target, posSize, strategyId: getStrategyId(), symbol, savedAt: new Date().toISOString() })
    alert(`Strategy "${stratName}" saved to portfolio!`)
  }

  const CAP = 1_000_000
  const grade = (v, g, ok) => v >= g ? K.green : v >= ok ? K.amber : K.red

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <h1 style={{ fontSize: 22, fontWeight: 800, color: K.text, margin: 0 }}>Strategy Builder</h1>
          <p style={{ fontSize: 12, color: K.dim, marginTop: 3 }}>Sessions AT6–AT10 — Visual IF/THEN builder · Backtest on NSE data</p>
        </div>
        <div style={{ display: 'flex', gap: 6 }}>
          {[{ id:'builder',label:'⚙️ Builder' },{ id:'backtest',label:'⚡ Backtest' },{ id:'library',label:'📚 Library' }].map(t => (
            <button key={t.id} onClick={() => setTab(t.id)}
              style={{ padding:'7px 14px', borderRadius:5, border:`1px solid ${tab===t.id?K.blue:K.border}`, background:tab===t.id?K.hover:'transparent', color:tab===t.id?K.blue:K.dim, fontSize:12, fontWeight:600, cursor:'pointer' }}>
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* ── BUILDER TAB ─────────────────────────────────────────── */}
      {tab === 'builder' && (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 340px', gap: 12 }}>
          {/* Left: rule builder */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {/* Templates */}
            <div style={{ background: K.card, border: `1px solid ${K.border}`, borderRadius: 8 }}>
              <div style={{ padding: '10px 14px', borderBottom: `1px solid ${K.border}` }}>
                <span style={{ fontSize: 10, fontWeight: 800, color: K.dim, letterSpacing: '0.08em' }}>STRATEGY TEMPLATES — AT6</span>
              </div>
              <div style={{ padding: 12, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                {TEMPLATES.map(tmpl => (
                  <div key={tmpl.id} onClick={() => loadTemplate(tmpl)}
                    style={{ background: selectedTmpl===tmpl.id ? K.hover : K.panel, border: `1px solid ${selectedTmpl===tmpl.id ? K.blue : K.border}`, borderRadius: 6, padding: '10px 12px', cursor: 'pointer', transition: 'all 0.15s' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                      <span style={{ fontSize: 12, fontWeight: 700, color: selectedTmpl===tmpl.id ? K.blue : K.text }}>{tmpl.name}</span>
                    </div>
                    <div style={{ display: 'flex', gap: 5, marginBottom: 5 }}>
                      <span style={{ fontSize: 9, background: K.card, color: K.blue, padding: '1px 6px', borderRadius: 3, fontWeight: 700 }}>{tmpl.category}</span>
                      <span style={{ fontSize: 9, background: tmpl.difficulty==='Beginner'?K.greenBg:K.amber+'22', color: tmpl.difficulty==='Beginner'?K.green:K.amber, padding: '1px 6px', borderRadius: 3, fontWeight: 700 }}>{tmpl.difficulty}</span>
                      {tmpl.sessions.map(s => <span key={s} style={{ fontSize: 9, background: '#1a2a50', color: K.blue, padding: '1px 5px', borderRadius: 3, fontWeight: 700 }}>{s}</span>)}
                    </div>
                    <p style={{ margin: 0, fontSize: 10, color: K.dim, lineHeight: 1.4 }}>{tmpl.description}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Strategy name */}
            <div style={{ background: K.card, border: `1px solid ${K.border}`, borderRadius: 8, padding: '14px 16px' }}>
              <div style={{ fontSize: 10, fontWeight: 800, color: K.dim, marginBottom: 8, letterSpacing: '0.08em' }}>STRATEGY NAME</div>
              <input value={stratName} onChange={e => setStratName(e.target.value)} className="k-input" placeholder="My Strategy Name" />
            </div>

            {/* Entry rules */}
            <div style={{ background: K.card, border: `1px solid ${K.border}`, borderRadius: 8, padding: '14px 16px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                <div>
                  <span style={{ fontSize: 10, fontWeight: 800, color: K.dim, letterSpacing: '0.08em' }}>BUY / ENTRY RULES</span>
                  <span style={{ marginLeft: 8, fontSize: 9, background: K.greenBg, color: K.green, padding: '1px 6px', borderRadius: 3, fontWeight: 700 }}>IF ALL TRUE → BUY</span>
                </div>
                <button onClick={() => addRule('entry')}
                  style={{ padding: '4px 10px', borderRadius: 4, background: K.greenBg, color: K.green, border: `1px solid ${K.green}`, fontSize: 11, fontWeight: 700, cursor: 'pointer' }}>
                  + Add Rule
                </button>
              </div>
              <div style={{ background: '#0a1505', border: `1px solid ${K.green}33`, borderRadius: 6, padding: '10px 12px' }}>
                {entryRules.map((rule, idx) => (
                  <RuleRow key={idx} rule={rule} idx={idx} isLast={idx===entryRules.length-1}
                    onChange={(i, f, v) => updateRule('entry', i, f, v)}
                    onRemove={i => removeRule('entry', i)} />
                ))}
                {entryRules.length === 0 && <div style={{ fontSize: 12, color: K.muted, fontStyle: 'italic' }}>No entry rules. Add one above.</div>}
              </div>
            </div>

            {/* Exit rules */}
            <div style={{ background: K.card, border: `1px solid ${K.border}`, borderRadius: 8, padding: '14px 16px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                <div>
                  <span style={{ fontSize: 10, fontWeight: 800, color: K.dim, letterSpacing: '0.08em' }}>SELL / EXIT RULES</span>
                  <span style={{ marginLeft: 8, fontSize: 9, background: K.redBg, color: K.red, padding: '1px 6px', borderRadius: 3, fontWeight: 700 }}>IF ANY TRUE → SELL</span>
                </div>
                <button onClick={() => addRule('exit')}
                  style={{ padding: '4px 10px', borderRadius: 4, background: K.redBg, color: K.red, border: `1px solid ${K.red}`, fontSize: 11, fontWeight: 700, cursor: 'pointer' }}>
                  + Add Rule
                </button>
              </div>
              <div style={{ background: '#150a0a', border: `1px solid ${K.red}33`, borderRadius: 6, padding: '10px 12px' }}>
                {exitRules.map((rule, idx) => (
                  <RuleRow key={idx} rule={rule} idx={idx} isLast={idx===exitRules.length-1}
                    onChange={(i, f, v) => updateRule('exit', i, f, v)}
                    onRemove={i => removeRule('exit', i)} />
                ))}
              </div>
            </div>
          </div>

          {/* Right: parameters */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {/* Risk params */}
            <div style={{ background: K.card, border: `1px solid ${K.border}`, borderRadius: 8, padding: '14px 16px' }}>
              <div style={{ fontSize: 10, fontWeight: 800, color: K.dim, marginBottom: 12, letterSpacing: '0.08em' }}>RISK PARAMETERS — AT7</div>
              {[
                { label: 'STOP LOSS (%)', val: stopLoss, set: setStopLoss, color: K.red, desc: 'Exit if price falls this % below entry' },
                { label: 'TARGET (%)', val: target, set: setTarget, color: K.green, desc: 'Exit if price rises this % above entry' },
                { label: 'POSITION SIZE (%)', val: posSize, set: setPosSize, color: K.blue, desc: '% of capital per trade' },
              ].map(p => (
                <div key={p.label} style={{ marginBottom: 14 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 5 }}>
                    <span style={{ fontSize: 10, fontWeight: 700, color: p.color }}>{p.label}</span>
                    <span style={{ fontFamily: 'monospace', fontSize: 14, fontWeight: 800, color: p.color }}>{p.val}%</span>
                  </div>
                  <input type="range" min="0.5" max={p.label.includes('POSITION') ? '50' : '20'} step="0.5" value={p.val} onChange={e => p.set(e.target.value)}
                    style={{ width: '100%', accentColor: p.color }} />
                  <div style={{ fontSize: 10, color: K.muted, marginTop: 2 }}>{p.desc}</div>
                </div>
              ))}

              {/* R:R display */}
              <div style={{ background: K.panel, borderRadius: 5, padding: '10px 12px', marginTop: 4 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 3 }}>
                  <span style={{ fontSize: 11, color: K.dim }}>Risk:Reward Ratio</span>
                  <span style={{ fontFamily: 'monospace', fontWeight: 800, fontSize: 14, color: parseFloat(target)/parseFloat(stopLoss) >= 2 ? K.green : K.amber }}>
                    1 : {(parseFloat(target)/parseFloat(stopLoss)).toFixed(1)}
                  </span>
                </div>
                <div style={{ fontSize: 10, color: parseFloat(target)/parseFloat(stopLoss) >= 2 ? K.green : K.amber }}>
                  {parseFloat(target)/parseFloat(stopLoss) >= 2 ? '✓ Good R:R (≥ 1:2 recommended)' : '⚠ Low R:R — increase target or tighten stop'}
                </div>
              </div>
            </div>

            {/* Backtest symbol */}
            <div style={{ background: K.card, border: `1px solid ${K.border}`, borderRadius: 8, padding: '14px 16px' }}>
              <div style={{ fontSize: 10, fontWeight: 800, color: K.dim, marginBottom: 10, letterSpacing: '0.08em' }}>BACKTEST UNIVERSE</div>
              <select value={symbol} onChange={e => setSymbol(e.target.value)} className="k-select" style={{ width: '100%', marginBottom: 10 }}>
                {niftyData.stocks.map(s => <option key={s.symbol} value={s.symbol}>{s.symbol.replace('.NS','')} — {s.name}</option>)}
              </select>
              <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginBottom: 12 }}>
                {TIMEFRAMES.map((t, i) => (
                  <button key={t.label} onClick={() => setTfIdx(i)}
                    style={{ padding: '4px 9px', borderRadius: 3, border: `1px solid ${tfIdx===i?K.blue:K.border}`, background: tfIdx===i?K.hover:'transparent', color: tfIdx===i?K.blue:K.dim, fontSize: 11, fontWeight: 600, cursor: 'pointer' }}>
                    {t.label}
                  </button>
                ))}
              </div>
              <button onClick={runBt} disabled={btRunning || bars?.length < 50}
                style={{ width: '100%', padding: '10px', background: btRunning?K.panel:K.navy, border: `1px solid ${K.borderH}`, borderRadius: 5, color: btRunning?K.dim:'white', fontSize: 13, fontWeight: 700, cursor: btRunning||bars?.length<50?'not-allowed':'pointer' }}>
                {btRunning ? '⚙ Running…' : '▶ Run Backtest'}
              </button>
              {bars?.length < 50 && <div style={{ fontSize: 11, color: K.amber, marginTop: 6 }}>⚠ Switch to 1Y for enough data</div>}
            </div>

            {/* Quick results */}
            {btResult && (
              <div style={{ background: K.card, border: `1px solid ${K.border}`, borderRadius: 8, padding: '14px 16px' }}>
                <div style={{ fontSize: 10, fontWeight: 800, color: K.dim, marginBottom: 10, letterSpacing: '0.08em' }}>QUICK RESULTS</div>
                {[
                  { l:'Return',      v:fmtP(btResult.totalReturn),    c:grade(btResult.totalReturn,15,0) },
                  { l:'Trades',      v:btResult.totalTrades,           c:K.text },
                  { l:'Win Rate',    v:`${btResult.winRate.toFixed(1)}%`, c:grade(btResult.winRate,55,40) },
                  { l:'Max DD',      v:`-${btResult.maxDrawdown}%`,    c:btResult.maxDrawdown<=10?K.green:btResult.maxDrawdown<=20?K.amber:K.red },
                  { l:'Sharpe',      v:btResult.sharpe,                c:grade(btResult.sharpe,1.5,0.5) },
                  { l:'Final',       v:fmtL(btResult.finalValue),      c:K.text },
                ].map((item, i) => (
                  <div key={i} style={{ display: 'flex', justifyContent: 'space-between', padding: '5px 0', borderBottom: `1px solid ${K.border}22` }}>
                    <span style={{ fontSize: 12, color: K.dim }}>{item.l}</span>
                    <span style={{ fontFamily: 'monospace', fontWeight: 700, fontSize: 13, color: item.c }}>{item.v}</span>
                  </div>
                ))}
                <button onClick={handleSave} style={{ width:'100%', marginTop:12, padding:'8px', background:K.greenBg, border:`1px solid ${K.green}`, borderRadius:5, color:K.green, fontSize:12, fontWeight:700, cursor:'pointer' }}>
                  💾 Save Strategy
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── BACKTEST TAB ─────────────────────────────────────────── */}
      {tab === 'backtest' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {!btResult ? (
            <div style={{ background: K.card, border: `1px solid ${K.border}`, borderRadius: 8, padding: '48px 24px', textAlign: 'center' }}>
              <div style={{ fontSize: 40, marginBottom: 12 }}>⚡</div>
              <div style={{ fontSize: 16, fontWeight: 700, color: K.text, marginBottom: 6 }}>No backtest results yet</div>
              <div style={{ fontSize: 13, color: K.dim, marginBottom: 16 }}>Go to Builder tab, configure your strategy, and click Run Backtest</div>
              <button onClick={() => setTab('builder')}
                style={{ padding: '9px 20px', background: K.navy, border: 'none', borderRadius: 5, color: 'white', fontSize: 13, fontWeight: 700, cursor: 'pointer' }}>
                Go to Builder
              </button>
            </div>
          ) : (
            <>
              {/* KPIs */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: 8 }}>
                {[
                  { l:'Total Return',   v:fmtP(btResult.totalReturn),    c:grade(btResult.totalReturn,15,0),   note:'vs Nifty ~12%' },
                  { l:'Final Capital',  v:fmtL(btResult.finalValue),      c:K.text,                             note:`from ${fmtL(CAP)}` },
                  { l:'Total Trades',   v:btResult.totalTrades,           c:K.text,                             note:'round trips' },
                  { l:'Win Rate',       v:`${btResult.winRate.toFixed(1)}%`,c:grade(btResult.winRate,55,40),   note:'≥55% ideal' },
                  { l:'Max Drawdown',   v:`-${btResult.maxDrawdown}%`,    c:btResult.maxDrawdown<=10?K.green:btResult.maxDrawdown<=20?K.amber:K.red, note:'≤10% ideal' },
                  { l:'Sharpe Ratio',   v:btResult.sharpe,                c:grade(btResult.sharpe,1.5,0.5),    note:'≥1.5 ideal' },
                ].map((k, i) => (
                  <div key={i} style={{ background: K.card, border: `1px solid ${K.border}`, borderRadius: 7, padding: '12px 14px' }}>
                    <div style={{ fontSize: 10, color: K.dim, marginBottom: 4 }}>{k.l}</div>
                    <div style={{ fontSize: 18, fontFamily: 'monospace', fontWeight: 800, color: k.c }}>{k.v}</div>
                    <div style={{ fontSize: 10, color: K.muted, marginTop: 2 }}>{k.note}</div>
                  </div>
                ))}
              </div>

              {/* Equity curve */}
              <div style={{ background: K.card, border: `1px solid ${K.border}`, borderRadius: 8 }}>
                <div style={{ padding: '10px 14px', borderBottom: `1px solid ${K.border}` }}>
                  <span style={{ fontSize: 10, fontWeight: 800, color: K.dim, letterSpacing: '0.08em' }}>EQUITY CURVE — {stratName}</span>
                </div>
                <EquityChart equity={btResult.equity} initialCapital={CAP} />
              </div>

              {/* Trade log */}
              <div style={{ background: K.card, border: `1px solid ${K.border}`, borderRadius: 8, overflow: 'hidden' }}>
                <div style={{ padding: '10px 14px', borderBottom: `1px solid ${K.border}` }}>
                  <span style={{ fontSize: 10, fontWeight: 800, color: K.dim, letterSpacing: '0.08em' }}>TRADE LOG ({btResult.trades.length} trades)</span>
                </div>
                <div style={{ maxHeight: 300, overflowY: 'auto' }}>
                  <table className="k-table">
                    <thead><tr>{['#','TYPE','DATE','PRICE','QTY','P&L'].map(h=><th key={h}>{h}</th>)}</tr></thead>
                    <tbody>
                      {btResult.trades.slice(-40).map((t, i) => (
                        <tr key={i}>
                          <td style={{ color: K.muted }}>{i+1}</td>
                          <td><span className={t.type==='BUY'?'tag-buy':'tag-sell'}>{t.type}</span></td>
                          <td style={{ fontFamily: 'monospace', fontSize: 11, color: K.dim }}>{t.date}</td>
                          <td style={{ fontFamily: 'monospace', fontWeight: 700 }}>₹{fmt(t.price)}</td>
                          <td style={{ fontFamily: 'monospace', color: K.dim }}>{t.shares}</td>
                          <td style={{ fontFamily: 'monospace', fontWeight: 700, color: t.pnl==null?K.dim:t.pnl>=0?K.green:K.red }}>
                            {t.pnl==null?'—':`₹${fmt(t.pnl)}`}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <button onClick={handleSave} style={{ padding: '10px 24px', background: K.greenBg, border: `1px solid ${K.green}`, borderRadius: 6, color: K.green, fontSize: 13, fontWeight: 700, cursor: 'pointer', alignSelf: 'flex-start' }}>
                💾 Save Strategy to Portfolio
              </button>
            </>
          )}
        </div>
      )}

      {/* ── LIBRARY TAB ──────────────────────────────────────────── */}
      {tab === 'library' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {/* AT9/AT10 education cards */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            {[
              { session:'AT6', title:'Strategy Design Principles', color:K.blue, icon:'🎯', points:['Define clear entry AND exit rules before coding','Every strategy needs a defined stop-loss — no exceptions','Position sizing determines survival more than win rate','Backtest ≥ 1 year of data across different market conditions'] },
              { session:'AT7', title:'Risk Management Framework', color:K.red, icon:'🛡', points:['Never risk more than 1-2% of capital per trade','Risk:Reward ratio must be ≥ 1:2 for positive expectancy','Maximum portfolio drawdown limit: 10-15%','Use ATR-based stops rather than fixed percentage stops'] },
              { session:'AT8', title:'Trend Following Strategies', color:K.green, icon:'📈', points:['Trade in direction of the dominant trend (SMA200)','EMA crossovers work best in trending markets','False signals increase in sideways/choppy markets','Add volume confirmation to reduce false crossovers'] },
              { session:'AT9', title:'Mean Reversion Strategies', color:K.purple, icon:'↩️', points:['RSI + Bollinger Band combination is highly reliable','Mean reversion works best in range-bound markets','Avoid mean reversion during strong trending phases','Combine with support/resistance for better entries'] },
              { session:'AT10', title:'Strategy Combination & Filters', color:K.amber, icon:'🔧', points:['Never use a single indicator — always use confirmations','Market regime filter (trending vs ranging) improves results','Volume as confirmation reduces false signals by 30-40%','SEBI requires documented strategy logic for algo registration'] },
              { session:'AT6-10', title:'Common Strategy Mistakes', color:K.red, icon:'⚠️', points:['Overfitting: strategy works on historical data but fails live','Data snooping: testing too many variations on same data','Survivorship bias: only using stocks that survived','Ignoring transaction costs — can eliminate profitability'] },
            ].map((card, i) => (
              <div key={i} style={{ background: K.card, border: `1px solid ${K.border}`, borderRadius: 8, padding: '16px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
                  <span style={{ fontSize: 20 }}>{card.icon}</span>
                  <div>
                    <div style={{ fontSize: 13, fontWeight: 800, color: card.color }}>{card.title}</div>
                    <span style={{ fontSize: 10, background: '#1a2a50', color: K.blue, padding: '1px 6px', borderRadius: 3, fontWeight: 700 }}>{card.session}</span>
                  </div>
                </div>
                <ul style={{ margin: 0, padding: '0 0 0 16px', display: 'flex', flexDirection: 'column', gap: 4 }}>
                  {card.points.map((p, j) => (
                    <li key={j} style={{ fontSize: 12, color: K.dim, lineHeight: 1.5 }}>{p}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
