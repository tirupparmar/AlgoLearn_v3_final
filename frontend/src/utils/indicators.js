// ─────────────────────────────────────────────────────────────────
// AlgoLearn — Technical Indicator Library (pure JS, no dependencies)
// All functions accept array of close prices (or OHLCV objects)
// and return arrays aligned to input length (nulls for warmup period)
// ─────────────────────────────────────────────────────────────────

// ── EMA ─────────────────────────────────────────────────────────
export function calcEMA(closes, period) {
  const k      = 2 / (period + 1)
  const result = new Array(closes.length).fill(null)
  let   ema    = closes.slice(0, period).reduce((a, b) => a + b, 0) / period
  result[period - 1] = +ema.toFixed(2)
  for (let i = period; i < closes.length; i++) {
    ema = closes[i] * k + ema * (1 - k)
    result[i] = +ema.toFixed(2)
  }
  return result
}

// ── SMA ─────────────────────────────────────────────────────────
export function calcSMA(closes, period) {
  return closes.map((_, i) => {
    if (i < period - 1) return null
    const slice = closes.slice(i - period + 1, i + 1)
    return +(slice.reduce((a, b) => a + b, 0) / period).toFixed(2)
  })
}

// ── RSI ─────────────────────────────────────────────────────────
export function calcRSI(closes, period = 14) {
  const result = new Array(closes.length).fill(null)
  if (closes.length < period + 1) return result

  let gains = 0, losses = 0
  for (let i = 1; i <= period; i++) {
    const d = closes[i] - closes[i - 1]
    if (d > 0) gains += d; else losses -= d
  }
  let avgGain = gains / period
  let avgLoss = losses / period

  for (let i = period; i < closes.length; i++) {
    if (i > period) {
      const d  = closes[i] - closes[i - 1]
      avgGain  = (avgGain  * (period - 1) + (d > 0 ? d : 0)) / period
      avgLoss  = (avgLoss  * (period - 1) + (d < 0 ? -d : 0)) / period
    }
    const rs  = avgLoss === 0 ? 100 : avgGain / avgLoss
    result[i] = +(100 - 100 / (1 + rs)).toFixed(2)
  }
  return result
}

// ── Bollinger Bands ──────────────────────────────────────────────
export function calcBollinger(closes, period = 20, stdMult = 2) {
  const upper = [], middle = [], lower = []
  for (let i = 0; i < closes.length; i++) {
    if (i < period - 1) { upper.push(null); middle.push(null); lower.push(null); continue }
    const slice  = closes.slice(i - period + 1, i + 1)
    const sma    = slice.reduce((a, b) => a + b, 0) / period
    const variance = slice.reduce((a, b) => a + (b - sma) ** 2, 0) / period
    const std    = Math.sqrt(variance)
    middle.push(+sma.toFixed(2))
    upper.push(+(sma + stdMult * std).toFixed(2))
    lower.push(+(sma - stdMult * std).toFixed(2))
  }
  return { upper, middle, lower }
}

// ── MACD ────────────────────────────────────────────────────────
export function calcMACD(closes, fast = 12, slow = 26, signal = 9) {
  const emaFast   = calcEMA(closes, fast)
  const emaSlow   = calcEMA(closes, slow)
  const macdLine  = closes.map((_, i) =>
    emaFast[i] !== null && emaSlow[i] !== null
      ? +(emaFast[i] - emaSlow[i]).toFixed(2) : null
  )
  // Signal line = EMA of MACD
  const validMacd  = macdLine.filter(v => v !== null)
  const sigEMA     = calcEMA(validMacd, signal)
  let   sigIdx     = 0
  const signalLine = macdLine.map(v => {
    if (v === null) return null
    return sigEMA[sigIdx++] ?? null
  })
  const histogram  = macdLine.map((v, i) =>
    v !== null && signalLine[i] !== null ? +(v - signalLine[i]).toFixed(2) : null
  )
  return { macd: macdLine, signal: signalLine, histogram }
}

// ── ATR (Average True Range) ────────────────────────────────────
export function calcATR(ohlcv, period = 14) {
  const tr     = ohlcv.map((bar, i) => {
    if (i === 0) return bar.high - bar.low
    const prev  = ohlcv[i - 1].close
    return Math.max(bar.high - bar.low, Math.abs(bar.high - prev), Math.abs(bar.low - prev))
  })
  const result = new Array(ohlcv.length).fill(null)
  let   atr    = tr.slice(0, period).reduce((a, b) => a + b, 0) / period
  result[period - 1] = +atr.toFixed(2)
  for (let i = period; i < ohlcv.length; i++) {
    atr = (atr * (period - 1) + tr[i]) / period
    result[i] = +atr.toFixed(2)
  }
  return result
}

// ── Stochastic ──────────────────────────────────────────────────
export function calcStochastic(ohlcv, kPeriod = 14, dPeriod = 3) {
  const kLine = ohlcv.map((bar, i) => {
    if (i < kPeriod - 1) return null
    const slice   = ohlcv.slice(i - kPeriod + 1, i + 1)
    const highest = Math.max(...slice.map(b => b.high))
    const lowest  = Math.min(...slice.map(b => b.low))
    if (highest === lowest) return 50
    return +((bar.close - lowest) / (highest - lowest) * 100).toFixed(2)
  })
  const dLine = calcSMA(kLine.map(v => v ?? 0), dPeriod).map((v, i) =>
    kLine[i] !== null ? v : null
  )
  return { k: kLine, d: dLine }
}

// ── OBV (On Balance Volume) ─────────────────────────────────────
export function calcOBV(ohlcv) {
  let obv = 0
  return ohlcv.map((bar, i) => {
    if (i === 0) return 0
    const prev = ohlcv[i - 1].close
    if (bar.close > prev)      obv += bar.volume
    else if (bar.close < prev) obv -= bar.volume
    return obv
  })
}

// ── Signal generation ────────────────────────────────────────────
export function generateSignals(ohlcv, strategy = 'rsi_bb') {
  const closes = ohlcv.map(b => b.close)
  const signals = new Array(ohlcv.length).fill(null)  // 'BUY' | 'SELL' | null

  if (strategy === 'rsi_bb') {
    const rsi  = calcRSI(closes, 14)
    const bb   = calcBollinger(closes, 20, 2)
    for (let i = 1; i < ohlcv.length; i++) {
      if (rsi[i] !== null && bb.lower[i] !== null) {
        if (rsi[i] < 30 && closes[i] < bb.lower[i])  signals[i] = 'BUY'
        if (rsi[i] > 70 && closes[i] > bb.upper[i])  signals[i] = 'SELL'
      }
    }
  }

  if (strategy === 'ema_cross') {
    const ema9  = calcEMA(closes, 9)
    const ema21 = calcEMA(closes, 21)
    for (let i = 1; i < ohlcv.length; i++) {
      if (ema9[i] && ema21[i] && ema9[i-1] && ema21[i-1]) {
        if (ema9[i-1] < ema21[i-1] && ema9[i] > ema21[i]) signals[i] = 'BUY'
        if (ema9[i-1] > ema21[i-1] && ema9[i] < ema21[i]) signals[i] = 'SELL'
      }
    }
  }

  if (strategy === 'macd') {
    const { histogram } = calcMACD(closes)
    for (let i = 1; i < ohlcv.length; i++) {
      if (histogram[i] !== null && histogram[i-1] !== null) {
        if (histogram[i-1] < 0 && histogram[i] > 0) signals[i] = 'BUY'
        if (histogram[i-1] > 0 && histogram[i] < 0) signals[i] = 'SELL'
      }
    }
  }

  return signals
}

// ── Backtest engine ──────────────────────────────────────────────
// Accepts either: runBacktest(ohlcv, 'macd')  — strategy string (auto-generates signals)
//             or: runBacktest(ohlcv, signalsArray) — pre-computed signals array
export function runBacktest(ohlcv, signalsOrStrategy = 'rsi_bb', initialCapital = 100000, positionSize = 1.0) {
  if (!ohlcv || ohlcv.length < 20) return null

  // Accept strategy name string OR pre-built signals array
  const signals = typeof signalsOrStrategy === 'string'
    ? generateSignals(ohlcv, signalsOrStrategy)
    : signalsOrStrategy

  let   cash       = initialCapital
  let   shares     = 0
  let   entryPrice = 0
  let   entryDate  = null
  const equity     = []
  const trades     = []

  for (let i = 0; i < ohlcv.length; i++) {
    const price = ohlcv[i].close
    const date  = ohlcv[i].time

    if (signals[i] === 'BUY' && shares === 0) {
      const amount = cash * positionSize
      shares       = Math.floor(amount / price)
      if (shares < 1) shares = 1
      entryPrice   = price
      entryDate    = date
      cash        -= shares * price
      trades.push({ type: 'BUY', entryPrice: price, entryDate: date, shares })
    } else if (signals[i] === 'SELL' && shares > 0) {
      const proceeds = shares * price
      const pnl      = (price - entryPrice) * shares
      const pnlPct   = ((price - entryPrice) / entryPrice * 100)
      cash          += proceeds
      trades.push({
        type: 'SELL', entryPrice, entryDate,
        exitPrice: price, exitDate: date,
        shares, pnl: +pnl.toFixed(2), pnlPct: +pnlPct.toFixed(2)
      })
      shares = 0
    }
    equity.push({ time: date, value: +(cash + shares * price).toFixed(2) })
  }

  // Close any open position at last bar
  if (shares > 0) {
    const lastPrice = ohlcv[ohlcv.length - 1].close
    const pnl = (lastPrice - entryPrice) * shares
    trades.push({
      type: 'SELL', entryPrice, entryDate,
      exitPrice: lastPrice, exitDate: ohlcv[ohlcv.length-1].time,
      shares, pnl: +pnl.toFixed(2), pnlPct: +((lastPrice-entryPrice)/entryPrice*100).toFixed(2),
      open: true
    })
    cash += shares * lastPrice
    shares = 0
  }

  const finalValue    = cash
  const totalReturn   = +((finalValue - initialCapital) / initialCapital * 100).toFixed(2)
  const closedTrades  = trades.filter(t => t.type === 'SELL')
  const winTrades     = closedTrades.filter(t => t.pnl > 0)
  const lossTrades    = closedTrades.filter(t => t.pnl <= 0)
  const grossProfit   = winTrades.reduce((s, t) => s + t.pnl, 0)
  const grossLoss     = Math.abs(lossTrades.reduce((s, t) => s + t.pnl, 0))
  const profitFactor  = grossLoss > 0 ? +(grossProfit / grossLoss).toFixed(2) : grossProfit > 0 ? 999 : 0
  const avgPnlPerTrade = closedTrades.length > 0
    ? +(closedTrades.reduce((s, t) => s + t.pnl, 0) / closedTrades.length).toFixed(2) : 0
  const maxDD         = calcMaxDrawdown(equity.map(e => e.value))
  const sharpe        = calcSharpe(equity.map(e => e.value))
  const winRate       = closedTrades.length > 0 ? +(winTrades.length / closedTrades.length * 100).toFixed(1) : 0

  return {
    equity, trades: closedTrades,
    finalValue: +finalValue.toFixed(2),
    totalReturn, totalTrades: closedTrades.length,
    winRate, winTrades: winTrades.length, lossTrades: lossTrades.length,
    maxDrawdown: maxDD, sharpe,
    profitFactor, avgPnlPerTrade,
    grossProfit: +grossProfit.toFixed(2),
    grossLoss: +grossLoss.toFixed(2),
  }
}

function calcMaxDrawdown(values) {
  let peak = values[0], maxDD = 0
  for (const v of values) {
    if (v > peak) peak = v
    const dd = (peak - v) / peak * 100
    if (dd > maxDD) maxDD = dd
  }
  return +maxDD.toFixed(2)
}

function calcSharpe(values, riskFree = 0.065) {
  const returns = values.slice(1).map((v, i) => (v - values[i]) / values[i])
  const avg     = returns.reduce((a, b) => a + b, 0) / returns.length
  const std     = Math.sqrt(returns.reduce((a, b) => a + (b - avg) ** 2, 0) / returns.length)
  const annualised = (avg * 252 - riskFree) / (std * Math.sqrt(252))
  return +annualised.toFixed(2)
}
