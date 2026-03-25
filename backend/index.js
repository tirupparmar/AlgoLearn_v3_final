require('dotenv').config()
const express = require('express')
const cors    = require('cors')
const bcrypt  = require('bcryptjs')
const jwt     = require('jsonwebtoken')
const fs      = require('fs')
const path    = require('path')
const { v4: uuidv4 } = require('uuid')

// ─── Yahoo Finance Direct HTTP with Cookie/Crumb Auth ──────────────────────
const YF_QUOTE_URL  = 'https://query2.finance.yahoo.com/v7/finance/quote'
const YF_CHART_URL  = 'https://query1.finance.yahoo.com/v8/finance/chart'
const YF_SEARCH_URL = 'https://query1.finance.yahoo.com/v1/finance/search'
const YF_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'

let yfCookie = ''
let yfCrumb  = ''

// Initialize Yahoo Finance session (cookie + crumb)
async function initYahooSession() {
  try {
    // Step 1: Get cookie from Yahoo
    const r1 = await fetch('https://fc.yahoo.com/', {
      headers: { 'User-Agent': YF_UA },
      redirect: 'manual',
      signal: AbortSignal.timeout(10000),
    })
    const setCookieHeader = r1.headers.get('set-cookie') || ''
    yfCookie = setCookieHeader.split(';')[0]

    // Step 2: Get crumb using cookie
    const r2 = await fetch('https://query2.finance.yahoo.com/v1/test/getcrumb', {
      headers: { 'User-Agent': YF_UA, 'Cookie': yfCookie },
      signal: AbortSignal.timeout(10000),
    })
    if (!r2.ok) throw new Error(`Crumb fetch HTTP ${r2.status}`)
    yfCrumb = await r2.text()
    console.log('✅ Yahoo Finance session initialized (cookie + crumb obtained)')
    return true
  } catch (e) {
    console.error('⚠️  Yahoo session init failed:', e.message, '— will use chart-based fallback')
    return false
  }
}

// Fetch quotes with cookie/crumb auth + auto-retry
async function yfQuote(symbols) {
  const syms = Array.isArray(symbols) ? symbols.join(',') : symbols

  // Try v7 quote API with crumb (fast, bulk)
  if (yfCrumb) {
    try {
      const url = `${YF_QUOTE_URL}?symbols=${encodeURIComponent(syms)}&crumb=${encodeURIComponent(yfCrumb)}`
      const res = await fetch(url, { headers: { 'User-Agent': YF_UA, 'Cookie': yfCookie }, signal: AbortSignal.timeout(15000) })
      if (res.ok) {
        const json = await res.json()
        const results = json?.quoteResponse?.result || []
        if (results.length) return results
      }
      // If 401/403 try to refresh session once
      if (res.status === 401 || res.status === 403) {
        console.log('🔄 Yahoo session expired, refreshing...')
        await initYahooSession()
        const url2 = `${YF_QUOTE_URL}?symbols=${encodeURIComponent(syms)}&crumb=${encodeURIComponent(yfCrumb)}`
        const res2 = await fetch(url2, { headers: { 'User-Agent': YF_UA, 'Cookie': yfCookie }, signal: AbortSignal.timeout(15000) })
        if (res2.ok) {
          const json2 = await res2.json()
          return json2?.quoteResponse?.result || []
        }
      }
    } catch (e) { console.log('v7 quote failed:', e.message, '— falling back to chart') }
  }

  // Fallback: Extract current price from v8 chart endpoint (no crumb needed)
  const symList = syms.split(',').map(s => s.trim())
  const results = []
  for (const sym of symList) {
    try {
      const url = `${YF_CHART_URL}/${encodeURIComponent(sym)}?range=1d&interval=1d`
      const res = await fetch(url, { headers: { 'User-Agent': YF_UA }, signal: AbortSignal.timeout(10000) })
      if (!res.ok) continue
      const json = await res.json()
      const meta = json?.chart?.result?.[0]?.meta
      if (!meta?.regularMarketPrice) continue
      results.push({
        symbol: meta.symbol || sym,
        regularMarketPrice: meta.regularMarketPrice,
        regularMarketOpen: meta.regularMarketOpen || meta.previousClose,
        regularMarketDayHigh: meta.regularMarketDayHigh || meta.regularMarketPrice,
        regularMarketDayLow: meta.regularMarketDayLow || meta.regularMarketPrice,
        regularMarketPreviousClose: meta.previousClose || meta.chartPreviousClose,
        regularMarketChange: +(meta.regularMarketPrice - (meta.previousClose || meta.chartPreviousClose || meta.regularMarketPrice)).toFixed(2),
        regularMarketChangePercent: meta.previousClose ? +((meta.regularMarketPrice - meta.previousClose) / meta.previousClose * 100).toFixed(3) : 0,
        regularMarketVolume: meta.regularMarketVolume || 0,
        longName: meta.longName || meta.shortName || sym,
        shortName: meta.shortName || sym,
      })
    } catch {}
  }
  return results
}

// Fetch chart/historical data via Yahoo Finance v8 REST (no crumb needed)
async function yfChart(symbol, range = '3mo', interval = '1d') {
  const url = `${YF_CHART_URL}/${encodeURIComponent(symbol)}?range=${range}&interval=${interval}&events=div,split`
  const res = await fetch(url, { headers: { 'User-Agent': YF_UA }, signal: AbortSignal.timeout(15000) })
  if (!res.ok) throw new Error(`Yahoo chart HTTP ${res.status}`)
  const json = await res.json()
  const result = json?.chart?.result?.[0]
  if (!result) return []
  const ts = result.timestamp || []
  const q  = result.indicators?.quote?.[0] || {}
  return ts.map((t, i) => ({
    time:   interval.includes('h') || interval.includes('m') ? t : new Date(t * 1000).toISOString().split('T')[0],
    open:   q.open?.[i] != null   ? +q.open[i].toFixed(2)  : null,
    high:   q.high?.[i] != null   ? +q.high[i].toFixed(2)  : null,
    low:    q.low?.[i]  != null   ? +q.low[i].toFixed(2)   : null,
    close:  q.close?.[i] != null  ? +q.close[i].toFixed(2) : null,
    volume: q.volume?.[i] || 0,
  })).filter(d => d.open != null && d.close != null)
}

// Search Yahoo Finance
async function yfSearch(query) {
  const url = `${YF_SEARCH_URL}?q=${encodeURIComponent(query)}&quotesCount=10&newsCount=0`
  const res = await fetch(url, { headers: { 'User-Agent': YF_UA }, signal: AbortSignal.timeout(10000) })
  if (!res.ok) return []
  const json = await res.json()
  return (json?.quotes || []).filter(r => r.symbol?.endsWith('.NS') || r.symbol?.endsWith('.BO')).map(r => ({ symbol: r.symbol, name: r.longname || r.shortname || r.symbol, exchange: r.exchange }))
}

console.log('🌐 Yahoo Finance Direct HTTP layer loaded')

const app  = express()
const PORT = process.env.PORT || 4000
const JWT_SECRET   = process.env.JWT_SECRET  || 'algolearn-bse-secret-2024'
const ADMIN_CODE   = process.env.ADMIN_CODE  || 'BSE2024'
const INITIAL_CASH = 1_000_000

const allowedOrigins = [
  'http://localhost:5173', 'http://localhost:3000',
  process.env.FRONTEND_URL
].filter(Boolean)

app.use(cors({
  origin: (origin, cb) => {
    if (!origin) return cb(null, true)
    if (process.env.NODE_ENV !== 'production') return cb(null, true)
    const ok = allowedOrigins.some(o => o === origin) || /\.vercel\.app$/.test(origin) || /\.netlify\.app$/.test(origin)
    cb(ok ? null : new Error('CORS'), ok)
  },
  credentials: true
}))
app.use(express.json())
app.get('/health', (_, res) => res.json({ ok: true, ts: new Date().toISOString() }))

const DATA_DIR      = path.join(__dirname, 'data')
const USERS_FILE    = path.join(DATA_DIR, 'users.json')
const SESSIONS_FILE = path.join(DATA_DIR, 'sessions.json')
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true })

async function seedAdmin() {
  if (!fs.existsSync(USERS_FILE)) {
    const hash = await bcrypt.hash('admin123', 10)
    fs.writeFileSync(USERS_FILE, JSON.stringify({ users: [{ id:uuidv4(), username:'admin', email:'admin@bse.edu', password:hash, role:'admin', name:'Professor (Admin)', batch:'PGDFT 2024-26', createdAt:new Date().toISOString(), isActive:true, lastLogin:null, portfolio:{ cash:INITIAL_CASH, holdings:{}, trades:[], orders:[] } }], announcements:[] }, null, 2))
    console.log('✅ Default admin created')
  }
  if (!fs.existsSync(SESSIONS_FILE)) {
    fs.writeFileSync(SESSIONS_FILE, JSON.stringify({ sessions:[], active:null }, null, 2))
  }
}

function readDB()      { return JSON.parse(fs.readFileSync(USERS_FILE, 'utf8')) }
function writeDB(d)    { fs.writeFileSync(USERS_FILE, JSON.stringify(d, null, 2)) }
function readSessions(){ try { return JSON.parse(fs.readFileSync(SESSIONS_FILE,'utf8')) } catch { return { sessions:[],active:null } } }
function writeSessions(d){ fs.writeFileSync(SESSIONS_FILE, JSON.stringify(d, null, 2)) }

function auth(req, res, next) {
  const token = req.headers.authorization?.split(' ')[1]
  if (!token) return res.status(401).json({ error:'Token required. Please login.' })
  try { req.user = jwt.verify(token, JWT_SECRET); next() }
  catch { res.status(401).json({ error:'Session expired. Please login again.' }) }
}
function adminOnly(req, res, next) {
  if (req.user?.role !== 'admin') return res.status(403).json({ error:'Admin access only' })
  next()
}

const priceCache = {}
let lastRefresh  = null
const SYMBOLS = ['RELIANCE.NS','TCS.NS','HDFCBANK.NS','INFY.NS','ICICIBANK.NS','HINDUNILVR.NS','SBIN.NS','BHARTIARTL.NS','ITC.NS','KOTAKBANK.NS','LT.NS','AXISBANK.NS','ASIANPAINT.NS','MARUTI.NS','SUNPHARMA.NS','TITAN.NS','BAJFINANCE.NS','WIPRO.NS','ULTRACEMCO.NS','ONGC.NS','POWERGRID.NS','NTPC.NS','JSWSTEEL.NS','TATASTEEL.NS','TATAMOTORS.NS','ADANIENT.NS','ADANIPORTS.NS','COALINDIA.NS','DIVISLAB.NS','DRREDDY.NS','BAJAJFINSV.NS','EICHERMOT.NS','GRASIM.NS','HCLTECH.NS','HEROMOTOCO.NS','HINDALCO.NS','INDUSINDBK.NS','NESTLEIND.NS','CIPLA.NS','TECHM.NS','BPCL.NS','BRITANNIA.NS','TATACONSUM.NS','SBILIFE.NS','HDFCLIFE.NS','APOLLOHOSP.NS','UPL.NS','ZOMATO.NS','PAYTM.NS','DMART.NS','M&M.NS','^NSEI','^NSEBANK']

async function refreshPriceCache() {
  const BATCH = 15
  for (let i = 0; i < SYMBOLS.length; i += BATCH) {
    const batch = SYMBOLS.slice(i, i + BATCH)
    try {
      const quotes = await yfQuote(batch)
      quotes.forEach(q => {
        if (!q?.regularMarketPrice) return
        const sym = q.symbol
        priceCache[sym] = {
          symbol: sym, price: q.regularMarketPrice,
          open: q.regularMarketOpen, high: q.regularMarketDayHigh, low: q.regularMarketDayLow,
          prevClose: q.regularMarketPreviousClose,
          change: q.regularMarketChange || 0, changePct: q.regularMarketChangePercent || 0,
          volume: q.regularMarketVolume, name: q.longName || q.shortName || sym,
          marketCap: q.marketCap, pe: q.trailingPE,
          week52High: q.fiftyTwoWeekHigh, week52Low: q.fiftyTwoWeekLow,
          updatedAt: Date.now()
        }
      })
    } catch (e) { console.error(`Batch ${i} refresh error:`, e.message) }
    if (i + BATCH < SYMBOLS.length) await new Promise(r => setTimeout(r, 400))
  }
  lastRefresh = new Date().toISOString()
  broadcastPrices()
  console.log(`📊 ${Object.keys(priceCache).length} symbols cached @ ${lastRefresh}`)
}

async function warmupPriceCache() {
  const P = ['RELIANCE.NS','TCS.NS','HDFCBANK.NS','INFY.NS','ICICIBANK.NS','SBIN.NS','MARUTI.NS','^NSEI','^NSEBANK']
  try {
    const quotes = await yfQuote(P)
    quotes.forEach(q => {
      if (!q?.regularMarketPrice) return
      const sym = q.symbol
      priceCache[sym] = {
        symbol: sym, price: q.regularMarketPrice,
        open: q.regularMarketOpen, high: q.regularMarketDayHigh, low: q.regularMarketDayLow,
        prevClose: q.regularMarketPreviousClose,
        change: q.regularMarketChange || 0, changePct: q.regularMarketChangePercent || 0,
        volume: q.regularMarketVolume, name: q.longName || q.shortName || sym,
        updatedAt: Date.now()
      }
    })
  } catch (e) { console.error('Warmup error:', e.message) }
  lastRefresh = new Date().toISOString(); broadcastPrices()
  console.log(`⚡ Warmup: ${Object.keys(priceCache).length} symbols`)
}

function scheduleRefresh() {
  refreshPriceCache().catch(e=>console.error('Refresh error:',e.message))
  const d = getMarketStatus()==='open'? 30*1000 : 30*60000 // 30 sec live, 30 min closed
  setTimeout(scheduleRefresh, d)
}

const sseClients = new Set()
function broadcastPrices() {
  if(!sseClients.size) return
  const sess = readSessions()
  const p = JSON.stringify({type:'prices',data:priceCache,marketStatus:getMarketStatus(),lastRefresh,time:new Date().toISOString(),activeSession:sess.active})
  sseClients.forEach(res=>{try{res.write(`data: ${p}\n\n`)}catch{sseClients.delete(res)}})
}
function broadcastSession(session) {
  if(!sseClients.size) return
  const p=JSON.stringify({type:'session',activeSession:session})
  sseClients.forEach(res=>{try{res.write(`data: ${p}\n\n`)}catch{sseClients.delete(res)}})
}

// Fake fluctuation removed. Real prices will be served from YAHOO API natively via scheduleRefresh

app.get('/api/stream',(req,res)=>{
  res.setHeader('Content-Type','text/event-stream')
  res.setHeader('Cache-Control','no-cache')
  res.setHeader('Connection','keep-alive')
  res.setHeader('X-Accel-Buffering','no')
  res.flushHeaders(); sseClients.add(res)
  const sess=readSessions()
  res.write(`data: ${JSON.stringify({type:'init',data:priceCache,marketStatus:getMarketStatus(),lastRefresh,activeSession:sess.active})}\n\n`)
  req.on('close',()=>sseClients.delete(res))
})

app.post('/auth/register', async(req,res)=>{
  const{username,password,name,email,batch,adminCode}=req.body
  if(!username||!password||!name) return res.status(400).json({error:'username, password and name required'})
  const db=readDB()
  if(db.users.find(u=>u.username===username)) return res.status(409).json({error:'Username taken'})
  const role=adminCode===ADMIN_CODE?'admin':'student'
  const hash=await bcrypt.hash(password,10)
  const user={id:uuidv4(),username,email:email||'',password:hash,role,name,batch:batch||'PGDFT 2024-26',createdAt:new Date().toISOString(),isActive:true,lastLogin:null,portfolio:{cash:INITIAL_CASH,holdings:{},trades:[],orders:[]}}
  db.users.push(user); writeDB(db)
  const token=jwt.sign({id:user.id,username,role,name},JWT_SECRET,{expiresIn:'7d'})
  res.json({token,user:{id:user.id,username,role,name,batch:user.batch,email:user.email}})
})

app.post('/auth/login', async(req,res)=>{
  const{username,password}=req.body
  if(!username||!password) return res.status(400).json({error:'username and password required'})
  const db=readDB(); const user=db.users.find(u=>u.username===username)
  if(!user) return res.status(401).json({error:'Invalid credentials'})
  if(!user.isActive) return res.status(403).json({error:'Account disabled by admin'})
  if(!await bcrypt.compare(password,user.password)) return res.status(401).json({error:'Invalid credentials'})
  user.lastLogin=new Date().toISOString(); writeDB(db)
  const token=jwt.sign({id:user.id,username,role:user.role,name:user.name},JWT_SECRET,{expiresIn:'7d'})
  res.json({token,user:{id:user.id,username,role:user.role,name:user.name,batch:user.batch,email:user.email}})
})

app.get('/auth/me',auth,(req,res)=>{
  const db=readDB(); const user=db.users.find(u=>u.id===req.user.id)
  if(!user) return res.status(404).json({error:'User not found'})
  res.json({user:{id:user.id,username:user.username,role:user.role,name:user.name,batch:user.batch,email:user.email,lastLogin:user.lastLogin,createdAt:user.createdAt}})
})

app.get('/portfolio',auth,(req,res)=>{
  const db=readDB(); const user=db.users.find(u=>u.id===req.user.id)
  if(!user) return res.status(404).json({error:'User not found'})
  res.json({portfolio:user.portfolio})
})

app.post('/portfolio/order',auth,async(req,res)=>{
  const{symbol,type,side,qty,price,slPrice,targetPrice}=req.body
  if(!symbol||!side||!qty) return res.status(400).json({error:'symbol, side and qty required'})
  const db=readDB(); const user=db.users.find(u=>u.id===req.user.id)
  if(!user) return res.status(404).json({error:'User not found'})
  const sess=readSessions()
  if(sess.active?.locked) return res.status(403).json({error:'Trading session is locked by admin'})
  const liveData=priceCache[symbol]
  const execPrice=(type==='MARKET'||!price)?(liveData?.price||parseFloat(price)||0):parseFloat(price)
  if(!execPrice) return res.status(400).json({error:'Cannot determine execution price'})
  const numQty=parseInt(qty), brokerage=Math.round(execPrice*numQty*0.0003)
  const portfolio=user.portfolio
  if(side==='BUY'){
    const totalCost=execPrice*numQty+brokerage
    if(portfolio.cash<totalCost) return res.status(400).json({error:`Insufficient funds. Need ₹${totalCost.toLocaleString('en-IN')}, have ₹${portfolio.cash.toLocaleString('en-IN')}`})
    portfolio.cash-=totalCost
    if(!portfolio.holdings[symbol]) portfolio.holdings[symbol]={qty:0,avgPrice:0}
    const h=portfolio.holdings[symbol]
    h.avgPrice=((h.avgPrice*h.qty)+(execPrice*numQty))/(h.qty+numQty)
    h.qty+=numQty; h.name=liveData?.name||symbol
  } else {
    const h=portfolio.holdings[symbol]
    if(!h||h.qty<numQty) return res.status(400).json({error:`Insufficient holdings. Have ${h?.qty||0} shares`})
    const pnl=(execPrice-h.avgPrice)*numQty-brokerage
    portfolio.cash+=execPrice*numQty-brokerage
    h.qty-=numQty; if(h.qty===0) delete portfolio.holdings[symbol]
    portfolio.trades.push({id:uuidv4(),symbol,side:'SELL',qty:numQty,price:execPrice,pnl,time:new Date().toISOString(),orderType:type||'MARKET'})
    writeDB(db); return res.json({ok:true,cash:portfolio.cash})
  }
  portfolio.trades.push({id:uuidv4(),symbol,side:'BUY',qty:numQty,price:execPrice,pnl:null,time:new Date().toISOString(),orderType:type||'MARKET',slPrice:slPrice||null,targetPrice:targetPrice||null})
  writeDB(db); res.json({ok:true,cash:portfolio.cash})
})

app.post('/portfolio/reset',auth,adminOnly,(req,res)=>{
  const db=readDB(); const user=db.users.find(u=>u.id===req.user.id)
  if(!user) return res.status(404).json({error:'User not found'})
  user.portfolio={cash:INITIAL_CASH,holdings:{},trades:[],orders:[]}; writeDB(db)
  res.json({ok:true})
})

app.get('/portfolio/profile',auth,(req,res)=>{
  const db=readDB(); const user=db.users.find(u=>u.id===req.user.id)
  if(!user) return res.status(404).json({error:'User not found'})
  const p=user.portfolio
  const sells=p.trades.filter(t=>t.side==='SELL'&&t.pnl!=null)
  const wins=sells.filter(t=>t.pnl>0); const losses=sells.filter(t=>t.pnl<=0)
  const pnlByDay={}; sells.forEach(t=>{const d=t.time.split('T')[0];pnlByDay[d]=(pnlByDay[d]||0)+t.pnl})
  const holdTimes=[]; const buyMap={}
  p.trades.forEach(t=>{if(t.side==='BUY'){if(!buyMap[t.symbol])buyMap[t.symbol]=[];buyMap[t.symbol].push(t)}if(t.side==='SELL'&&buyMap[t.symbol]?.length){const bt=new Date(buyMap[t.symbol].shift().time);holdTimes.push((new Date(t.time)-bt)/(1000*60*60))}})
  const invested=Object.entries(p.holdings).reduce((s,[sym,h])=>s+h.qty*h.avgPrice,0)
  res.json({name:user.name,batch:user.batch,username:user.username,totalValue:p.cash+invested,cash:p.cash,invested,pnl:sells.reduce((s,t)=>s+t.pnl,0),winRate:sells.length?Math.round((wins.length/sells.length)*100):0,avgWin:wins.length?wins.reduce((s,t)=>s+t.pnl,0)/wins.length:0,avgLoss:losses.length?losses.reduce((s,t)=>s+t.pnl,0)/losses.length:0,bestTrade:sells.length?sells.reduce((a,b)=>a.pnl>b.pnl?a:b):null,worstTrade:sells.length?sells.reduce((a,b)=>a.pnl<b.pnl?a:b):null,avgHoldHours:holdTimes.length?holdTimes.reduce((a,b)=>a+b,0)/holdTimes.length:0,tradesCount:p.trades.length,sellsCount:sells.length,pnlByDay,holdings:p.holdings})
})

app.get('/leaderboard',auth,(req,res)=>{
  const db=readDB()
  const board=db.users.filter(u=>u.role==='student'&&u.isActive).map(u=>{const inv=Object.values(u.portfolio.holdings).reduce((s,h)=>s+h.qty*h.avgPrice,0);const sells=u.portfolio.trades.filter(t=>t.side==='SELL'&&t.pnl!=null);return{id:u.id,name:u.name,username:u.username,batch:u.batch,cash:u.portfolio.cash,invested:inv,totalValue:u.portfolio.cash+inv,pnl:u.portfolio.cash+inv-INITIAL_CASH,tradesCount:u.portfolio.trades.length,winRate:sells.length?Math.round((sells.filter(t=>t.pnl>0).length/sells.length)*100):0,lastLogin:u.lastLogin}}).sort((a,b)=>b.totalValue-a.totalValue)
  res.json({board})
})

// Admin routes
app.get('/admin/students',auth,adminOnly,(req,res)=>{
  const db=readDB()
  res.json({students:db.users.filter(u=>u.role==='student').map(u=>({id:u.id,username:u.username,name:u.name,batch:u.batch,email:u.email,isActive:u.isActive,lastLogin:u.lastLogin,createdAt:u.createdAt,tradesCount:u.portfolio.trades.length,totalValue:u.portfolio.cash+Object.values(u.portfolio.holdings).reduce((s,h)=>s+h.qty*h.avgPrice,0)}))})
})
app.post('/admin/student',auth,adminOnly,async(req,res)=>{
  const{username,password,name,email,batch}=req.body
  if(!username||!password||!name) return res.status(400).json({error:'username, password, name required'})
  const db=readDB()
  if(db.users.find(u=>u.username===username)) return res.status(409).json({error:'Username taken'})
  const hash=await bcrypt.hash(password,10)
  const user={id:uuidv4(),username,email:email||'',password:hash,role:'student',name,batch:batch||'PGDFT 2024-26',createdAt:new Date().toISOString(),isActive:true,lastLogin:null,portfolio:{cash:INITIAL_CASH,holdings:{},trades:[],orders:[]}}
  db.users.push(user); writeDB(db)
  res.json({ok:true,user:{id:user.id,username,name,batch:user.batch}})
})
app.put('/admin/student/:id',auth,adminOnly,(req,res)=>{
  const db=readDB(); const u=db.users.find(u=>u.id===req.params.id)
  if(!u) return res.status(404).json({error:'Not found'})
  const{name,batch,email,isActive}=req.body
  if(name!=null)u.name=name;if(batch!=null)u.batch=batch;if(email!=null)u.email=email;if(isActive!=null)u.isActive=isActive
  writeDB(db); res.json({ok:true})
})
app.delete('/admin/student/:id',auth,adminOnly,(req,res)=>{
  const db=readDB(); db.users=db.users.filter(u=>u.id!==req.params.id||u.role==='admin'); writeDB(db); res.json({ok:true})
})
app.post('/admin/reset-portfolio/:id',auth,adminOnly,(req,res)=>{
  const db=readDB(); const u=db.users.find(u=>u.id===req.params.id)
  if(!u) return res.status(404).json({error:'Not found'})
  u.portfolio={cash:INITIAL_CASH,holdings:{},trades:[],orders:[]}; writeDB(db); res.json({ok:true})
})
app.post('/admin/reset-all',auth,adminOnly,(req,res)=>{
  const db=readDB(); db.users.filter(u=>u.role==='student').forEach(u=>{u.portfolio={cash:INITIAL_CASH,holdings:{},trades:[],orders:[]}})
  writeDB(db); res.json({ok:true,reset:db.users.filter(u=>u.role==='student').length})
})
app.get('/admin/leaderboard',auth,adminOnly,(req,res)=>{
  const db=readDB()
  const board=db.users.filter(u=>u.role==='student').map(u=>{const inv=Object.values(u.portfolio.holdings).reduce((s,h)=>s+h.qty*h.avgPrice,0);return{id:u.id,name:u.name,username:u.username,batch:u.batch,cash:u.portfolio.cash,invested:inv,totalValue:u.portfolio.cash+inv,pnl:u.portfolio.cash+inv-INITIAL_CASH,tradesCount:u.portfolio.trades.length,lastLogin:u.lastLogin}}).sort((a,b)=>b.totalValue-a.totalValue)
  res.json({board})
})
app.post('/admin/announce',auth,adminOnly,(req,res)=>{
  const db=readDB(); if(!db.announcements)db.announcements=[]
  db.announcements.unshift({id:uuidv4(),text:req.body.text,from:req.user.name,time:new Date().toISOString()})
  db.announcements=db.announcements.slice(0,10); writeDB(db); res.json({ok:true})
})
app.get('/api/announcements',auth,(req,res)=>{res.json({announcements:(readDB().announcements||[])})})

// Session management
app.get('/admin/sessions',auth,adminOnly,(req,res)=>res.json(readSessions()))
app.get('/api/session',auth,(req,res)=>res.json({active:readSessions().active}))
app.post('/admin/sessions/create',auth,adminOnly,(req,res)=>{
  const{name,durationMinutes}=req.body
  const sess=readSessions()
  const session={id:uuidv4(),name:name||'Trading Session',createdBy:req.user.name,createdAt:new Date().toISOString(),durationMinutes:durationMinutes||60,endsAt:new Date(Date.now()+(durationMinutes||60)*60000).toISOString(),locked:false,ended:false,snapshots:[]}
  sess.sessions.push(session); sess.active=session; writeSessions(sess)
  broadcastSession(session); res.json({ok:true,session})
})
app.post('/admin/sessions/:id/lock',auth,adminOnly,(req,res)=>{
  const sess=readSessions(); const s=sess.sessions.find(x=>x.id===req.params.id)
  if(!s) return res.status(404).json({error:'Not found'})
  s.locked=true; if(sess.active?.id===s.id)sess.active=s; writeSessions(sess); broadcastSession(s); res.json({ok:true})
})
app.post('/admin/sessions/:id/unlock',auth,adminOnly,(req,res)=>{
  const sess=readSessions(); const s=sess.sessions.find(x=>x.id===req.params.id)
  if(!s) return res.status(404).json({error:'Not found'})
  s.locked=false; if(sess.active?.id===s.id)sess.active=s; writeSessions(sess); broadcastSession(s); res.json({ok:true})
})
app.post('/admin/sessions/:id/end',auth,adminOnly,(req,res)=>{
  const sess=readSessions(); const s=sess.sessions.find(x=>x.id===req.params.id)
  if(!s) return res.status(404).json({error:'Not found'})
  s.ended=true; s.endedAt=new Date().toISOString(); s.locked=true
  const db=readDB()
  s.snapshots=db.users.filter(u=>u.role==='student').map(u=>{const inv=Object.values(u.portfolio.holdings).reduce((sum,h)=>sum+h.qty*h.avgPrice,0);return{id:u.id,name:u.name,username:u.username,cash:u.portfolio.cash,invested:inv,totalValue:u.portfolio.cash+inv,pnl:u.portfolio.cash+inv-INITIAL_CASH,tradesCount:u.portfolio.trades.length}}).sort((a,b)=>b.totalValue-a.totalValue)
  if(sess.active?.id===s.id)sess.active=null; writeSessions(sess); broadcastSession(null)
  res.json({ok:true,snapshots:s.snapshots})
})

// Market data — All routes use direct HTTP fetch (no library dependency)
app.get('/api/quote',async(req,res)=>{
  const{symbol}=req.query; if(!symbol) return res.status(400).json({error:'symbol required'})
  const c=priceCache[symbol]; if(c&&Date.now()-c.updatedAt<60000) return res.json({...c,cached:true})
  try {
    const quotes = await yfQuote(symbol)
    const q = quotes[0]
    if (!q?.regularMarketPrice) return c ? res.json({...c,stale:true}) : res.status(404).json({error:'No data for '+symbol})
    const d = { symbol:q.symbol, name:q.longName||q.shortName||symbol, price:q.regularMarketPrice, open:q.regularMarketOpen, high:q.regularMarketDayHigh, low:q.regularMarketDayLow, prevClose:q.regularMarketPreviousClose, change:q.regularMarketChange, changePct:q.regularMarketChangePercent, volume:q.regularMarketVolume, marketCap:q.marketCap, pe:q.trailingPE, week52High:q.fiftyTwoWeekHigh, week52Low:q.fiftyTwoWeekLow, updatedAt:Date.now() }
    priceCache[symbol]=d; res.json(d)
  } catch(err) { if(c) return res.json({...c,stale:true}); res.status(500).json({error:err.message}) }
})

app.get('/api/quotes',async(req,res)=>{
  const{symbols}=req.query; if(!symbols) return res.status(400).json({error:'symbols required'})
  const list=symbols.split(',').map(s=>s.trim()).slice(0,50); const quotes={}
  const fresh=Date.now()-5*60000
  list.forEach(sym=>{const c=priceCache[sym];if(c&&c.updatedAt>fresh)quotes[sym]={price:c.price,change:c.change,changePct:c.changePct,prevClose:c.prevClose,name:c.name,volume:c.volume,high:c.high,low:c.low,open:c.open}})
  const missing=list.filter(s=>!quotes[s])
  if(missing.length){
    try {
      const results = await yfQuote(missing)
      results.forEach(q => {
        if (!q?.regularMarketPrice) return
        const s = q.symbol
        const e = { price:q.regularMarketPrice, change:q.regularMarketChange||0, changePct:q.regularMarketChangePercent||0, prevClose:q.regularMarketPreviousClose, open:q.regularMarketOpen, high:q.regularMarketDayHigh, low:q.regularMarketDayLow, volume:q.regularMarketVolume, name:q.longName||q.shortName||s, updatedAt:Date.now() }
        quotes[s]=e; priceCache[s]=e
      })
    } catch(e) { console.error('quotes batch error:', e.message) }
  }
  res.json({quotes,marketStatus:getMarketStatus(),lastRefresh:new Date().toISOString()})
})

app.get('/api/history',async(req,res)=>{
  const{symbol,period='1y'}=req.query
  if(!symbol) return res.status(400).json({error:'symbol required'})
  // Map period to Yahoo Finance range & interval
  const RM = {'1d':'1d','5d':'5d','1mo':'1mo','3mo':'3mo','6mo':'6mo','1y':'1y','2y':'2y'}
  const IM = {'1d':'5m','5d':'15m','1mo':'1d','3mo':'1d','6mo':'1d','1y':'1d','2y':'1wk'}
  const range = RM[period] || '1y'
  const interval = req.query.interval || IM[period] || '1d'
  try {
    const history = await yfChart(symbol, range, interval)
    if (!history.length) return res.status(404).json({error:'No data',symbol,period,interval})
    // De-duplicate by time key
    const seen = new Set(); const unique = history.filter(d => { const k=String(d.time); if(seen.has(k))return false; seen.add(k); return true })
    unique.sort((a,b) => typeof a.time==='number' ? a.time-b.time : String(a.time).localeCompare(String(b.time)))
    res.json({symbol,period,interval,count:unique.length,history:unique})
  } catch(err) { res.status(500).json({error:err.message,symbol,period,interval}) }
})

app.get('/api/search',async(req,res)=>{
  const{q}=req.query; if(!q||q.length<2) return res.json({results:[]})
  try { const results = await yfSearch(q); res.json({results:results.slice(0,10)}) }
  catch(err) { res.status(500).json({error:err.message}) }
})

// Black-Scholes helpers
function normCDF(x){const a1=0.254829592,a2=-0.284496736,a3=1.421413741,a4=-1.453152027,a5=1.061405429,p=0.3275911;const sign=x<0?-1:1;x=Math.abs(x)/Math.sqrt(2);const t=1/(1+p*x);const y=1-(((((a5*t+a4)*t)+a3)*t+a2)*t+a1)*t*Math.exp(-x*x);return 0.5*(1+sign*y)}
function normPDF(x){return Math.exp(-0.5*x*x)/Math.sqrt(2*Math.PI)}
function blackScholes(S,K,T,r,sigma,type='call'){
  if(T<=0||sigma<=0||S<=0||K<=0)return{price:Math.max(0,type==='call'?S-K:K-S),delta:0,gamma:0,theta:0,vega:0}
  const d1=(Math.log(S/K)+(r+0.5*sigma*sigma)*T)/(sigma*Math.sqrt(T)),d2=d1-sigma*Math.sqrt(T)
  let price,delta
  if(type==='call'){price=S*normCDF(d1)-K*Math.exp(-r*T)*normCDF(d2);delta=normCDF(d1)}
  else{price=K*Math.exp(-r*T)*normCDF(-d2)-S*normCDF(-d1);delta=normCDF(d1)-1}
  const gamma=normPDF(d1)/(S*sigma*Math.sqrt(T))
  const theta=((-S*normPDF(d1)*sigma/(2*Math.sqrt(T)))-r*K*Math.exp(-r*T)*(type==='call'?normCDF(d2):normCDF(-d2)))/365
  const vega=S*normPDF(d1)*Math.sqrt(T)/100
  return{price:Math.max(0,price),delta:+delta.toFixed(4),gamma:+gamma.toFixed(6),theta:+theta.toFixed(4),vega:+vega.toFixed(4)}
}
function impliedVol(mktPrice,S,K,T,r,type='call'){
  if(T<=0||mktPrice<=0)return 0.20
  let sigma=0.25,lo=0.001,hi=5
  for(let i=0;i<100;i++){const{price}=blackScholes(S,K,T,r,sigma,type);const diff=price-mktPrice;if(Math.abs(diff)<1e-5)return sigma;if(diff>0)hi=sigma;else lo=sigma;sigma=(lo+hi)/2}
  return sigma
}

app.get('/api/options',async(req,res)=>{
  const{symbol='NIFTY',expiry}=req.query
  const nseSym=symbol==='NIFTY'?'^NSEI':symbol==='BANKNIFTY'?'^NSEBANK':`${symbol}.NS`
  // Use cached price, then hardcoded fallback (updated March 2026)
  const SPOT_FALLBACK={'NIFTY':22847,'BANKNIFTY':49125,'RELIANCE':1395,'TCS':3485,'INFY':1598,'HDFCBANK':1712}
  const spot=priceCache[nseSym]?.price || SPOT_FALLBACK[symbol] || 22847
  let realChain=null, expiryDates=[]
  // Options chain via synthetic Black-Scholes (Yahoo options API deprecated for India)
  const step=symbol==='NIFTY'?50:(symbol==='BANKNIFTY'?100:Math.round(spot*0.005/10)*10||50)
  const strikes=Array.from({length:13},(_,i)=>Math.round((spot+(i-6)*step)/step)*step)
  const targetExpiry=getNextThursday()
  const T=Math.max(0.001,(new Date(targetExpiry)-new Date())/(365*24*3600*1000))
  const r=0.065, baseIV=0.16
  realChain=strikes.map(strike=>{
    const iv=baseIV*(1+0.15*Math.pow((strike-spot)/spot,2))
    const cBS=blackScholes(spot,strike,T,r,iv,'call'), pBS=blackScholes(spot,strike,T,r,iv,'put')
    const oi=Math.floor(200000+Math.random()*800000)
    return{strike,expiry:targetExpiry,isATM:Math.abs(strike-spot)<step*0.6,call:{ltp:+cBS.price.toFixed(2),iv:+(iv*100).toFixed(2),oi,volume:Math.floor(oi*0.15),bid:+(cBS.price*0.98).toFixed(2),ask:+(cBS.price*1.02).toFixed(2),...cBS},put:{ltp:+pBS.price.toFixed(2),iv:+(iv*100).toFixed(2),oi,volume:Math.floor(oi*0.12),bid:+(pBS.price*0.98).toFixed(2),ask:+(pBS.price*1.02).toFixed(2),...pBS}}
  })
  expiryDates=[targetExpiry]
  const totalCallOI=realChain.reduce((s,r)=>s+(r.call.oi||0),0)
  const totalPutOI=realChain.reduce((s,r)=>s+(r.put.oi||0),0)
  res.json({symbol,spot,expiry:realChain[0]?.expiry||getNextThursday(),expiryDates,chain:realChain,pcr:totalCallOI>0?+(totalPutOI/totalCallOI).toFixed(3):1,totalCallOI,totalPutOI,source:realChain?'yahoo':'synthetic'})
})

app.get('/api/market-status',(req,res)=>{
  const ist=new Date(new Date().toLocaleString('en-US',{timeZone:'Asia/Kolkata'}))
  const status=getMarketStatus()
  res.json({status,istTime:ist.toLocaleTimeString('en-IN',{hour:'2-digit',minute:'2-digit',second:'2-digit'}),istDate:ist.toLocaleDateString('en-IN',{weekday:'short',day:'2-digit',month:'short',year:'numeric'}),note:status==='closed'?'Market closed — Last session prices':'Live — 15-min delayed (Yahoo Finance)',dataSource:'Yahoo Finance'})
})

function getMarketStatus(){const ist=new Date(new Date().toLocaleString('en-US',{timeZone:'Asia/Kolkata'}));const h=ist.getHours(),m=ist.getMinutes(),day=ist.getDay();if(day===0||day===6)return'closed';if(h===9&&m<15)return'pre-open';if(h>=9&&(h<15||(h===15&&m<=30)))return'open';return'closed'}
function getNextThursday(){const d=new Date();const diff=(4-d.getDay()+7)%7||7;d.setDate(d.getDate()+diff);return d.toISOString().split('T')[0]}

app.use((err,req,res,next)=>res.status(500).json({error:err.message}))

// Boot sequence: init Yahoo session, seed DB, warmup prices, start server
initYahooSession().then(() => seedAdmin()).then(()=>{
  app.listen(PORT,()=>{
    console.log(`\n🚀 AlgoLearn India v3 Backend → http://localhost:${PORT}`)
    console.log(`📊 Market: ${getMarketStatus().toUpperCase()} | Admin: admin/admin123 | Code: ${ADMIN_CODE}`)
    console.log(`🌐 Data: Yahoo Finance Direct HTTP (cookie+crumb auth + chart fallback)\n`)
    warmupPriceCache().then(() => scheduleRefresh()).catch(e=>{ console.error('Warmup error:',e.message); scheduleRefresh() })
  })
})
