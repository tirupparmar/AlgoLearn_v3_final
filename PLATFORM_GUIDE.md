# AlgoLearn India v2.0 — Complete Platform Guide
### BSE Institute · PGDFT 2024-26 · Algorithmic Trading Lab

---

## TABLE OF CONTENTS
1. Platform Overview
2. All Features — Purpose & How to Use
3. Login & Accounts
4. Admin Powers (Professor)
5. Leaderboard System
6. Live Data Explained
7. Stock Universe (141+ NSE Stocks)
8. Bloomberg-style Features Added
9. Technical Indicators Guide
10. Troubleshooting

---

## 1. PLATFORM OVERVIEW

AlgoLearn India is a **real-feel paper trading & algo education platform** designed for PGDFT 2024-26 at BSE Institute. It mimics professional platforms like Zerodha Kite and Bloomberg Terminal with:

- Dark terminal UI (`#0e1117` background, teal/red palette)
- Real NSE stock prices via Yahoo Finance (15-min delayed, free)
- ₹10,00,000 virtual capital per student
- Full order types: Market, Limit, Stop-Loss, Bracket
- Strategy builder, backtester, and arbitrage lab
- Server-synced portfolios (survive browser refresh, work across devices)

**AT Sessions covered:** AT1 through AT20 (all 20 sessions)

---

## 2. ALL FEATURES — PURPOSE, HOW TO USE, WHERE TO USE

### 📊 DASHBOARD (`/`)
**Purpose:** Central command center showing portfolio health, market overview, quick actions.
**How to use:**
- See your total portfolio value, P&L, invested amount at a glance
- Nifty 50 chart (1 month) shows market direction
- Holdings table shows all open positions with live P&L
- Quick action buttons: jump to any module
**Use in sessions:** AT1 (orientation), AT17 (portfolio review)

---

### 📈 MARKET (`/market`)
**Purpose:** Real-time market feed for all NSE stocks, sector-wise view, indices.
**How to use:**
- **Indices tab:** Nifty 50, Bank Nifty, India VIX live values
- **Watchlist tab:** Track your 5 saved stocks
- **All Stocks tab:** Browse all 141+ stocks with prices, change %, volume
- **Sector tab:** Group stocks by Banking, IT, Pharma etc.
- Click any stock → see its details
**Use in sessions:** AT2 (Market Mechanics), AT3 (Order types), AT4 (Liquidity)

---

### 📈 INDICATORS LAB (`/indicators`) ⭐ MOST UPGRADED
**Purpose:** Professional charting with indicators — learn by doing.

#### Chart Tab
**How to use:**
- Click symbol picker → search any of 141+ NSE stocks (type name/symbol/sector)
- Select timeframe: 1D · 1W · 1M · 3M · 1Y
- Toggle overlays: EMA 9/21 · SMA 50/200 · Bollinger Bands · VWAP
- Toggle indicator panes: RSI · MACD · Stochastic · ATR · OBV
- Click "Signals" → see automated BUY/SELL markers on chart

#### 🗺 Heatmap Tab (Bloomberg-style, NEW)
**Purpose:** Visual sector performance overview — see which sectors are hot.
**How to use:** Each tile = one sector. Green = sector up, Red = sector down. Darker = stronger move. Hover stock chips for individual prices.

#### 🔬 Screener Tab (Bloomberg-style, NEW)
**Purpose:** Filter all 141+ stocks by technical criteria — find trade setups.
**How to use:**
- Filter by: All · Buy Signals · Sell Signals · Oversold RSI · Overbought RSI · Above EMA
- Filter by sector dropdown
- Sort any column (click header)
- Signal column shows RSI-based BUY/SELL/HOLD for every stock

#### 📊 Market Breadth Tab (Bloomberg-style, NEW)
**Purpose:** See advance/decline ratio — market health check.
**How to use:** A/D bar shows ratio. Top Gainers/Losers tables auto-populated. Sentiment indicator shows bull/bear balance.

#### 📚 Learn Tab
**Purpose:** Education on each indicator with formulas and trading rules.
**How to use:** Click RSI / MACD / BB / Stochastic / EMA → read concise cards with what it is, how to read it, trading rules, formula.

#### 🕯 Patterns Tab
**Purpose:** Auto-detect candlestick patterns on any stock/timeframe.
**How to use:** Switch to 1Y or 3M for more data. Patterns shown: Doji, Hammer, Shooting Star, Bullish/Bearish Engulfing, Morning Star, Evening Star. Each with date and description.

#### ⚡ Backtest Tab
**Purpose:** Test any strategy on historical data with real performance metrics.
**How to use:**
1. Select strategy: RSI+BB / EMA Cross / MACD
2. Results show: Total Return, Win Rate, Max Drawdown, Profit Factor
3. Equity curve chart
4. Trade-by-trade log

**Use in sessions:** AT6 (Technical Analysis), AT7 (RSI/MACD), AT8 (Bollinger/Stoch), AT9 (Patterns), AT10 (Strategy Building)

---

### ⚙️ STRATEGY BUILDER (`/strategy`)
**Purpose:** Build trading rules visually — no coding needed.
**How to use:**
- Select entry condition: RSI < 30, EMA crossover, MACD signal etc.
- Select exit condition: Target %, Stop Loss %, indicator signal
- Set position sizing (% of capital)
- Click "Generate Strategy" → auto-creates rule set
- Click "Backtest" → runs on any stock with performance metrics
- Click "Save" → saves to your account
**Use in sessions:** AT10 (Strategy Design), AT11 (Implementation)

---

### 💹 TRADING ENGINE (`/trading`)
**Purpose:** Paper trade with real NSE prices — zero risk, real experience.
**How to use:**
- **Trade tab:** Select stock → enter qty → choose Market/Limit/SL/Bracket → click Buy/Sell
- **Orders tab:** See all pending and executed orders
- **Portfolio tab:** Holdings with live P&L, close positions
- **Trades tab:** Full history of all trades
- **Basket tab:** Place multiple orders at once (portfolio rebalancing)
**Order types:**
- Market: Executes at current price immediately
- Limit: Executes only at your specified price
- Stop-Loss: Triggers sell if price drops to SL price
- Bracket: Entry + Target + Stop-Loss in one order

**Use in sessions:** AT11 (Order Execution), AT12 (Risk Management)

---

### ⚡ ARBITRAGE & HFT LAB (`/arbitrage`)
**Purpose:** Advanced strategies — cash-futures arb, pairs trading, triangular arb, HFT simulation.
**How to use:**
- **Cash-Futures Arb:** Compare NSE spot vs F&O price. Exploit basis.
- **Pairs Trading:** Cointegration between two stocks. Z-score signals.
- **Triangular Arb:** Multi-leg currency/commodity arb.
- **HFT Simulator:** Latency-based order flow simulation, market microstructure.
**Use in sessions:** AT13 (Arbitrage), AT14 (Pairs), AT15 (HFT), AT16 (Microstructure)

---

### 🏆 LEADERBOARD (`/leaderboard`)
**Purpose:** Class-wide P&L competition — drive engagement and real learning.
**How it works:**
- Rankings pulled LIVE from server every 30 seconds
- Students ranked by: Portfolio Value (default), P&L %, Total Trades
- Shows actual portfolios of all students in the class
- Top 3 get 🥇🥈🥉 medals
- Performance tab: distribution charts, class statistics
- Sortable by different metrics

**Student view:** Can see how they rank vs classmates, motivation to improve.
**Professor view:** Same as students — use Admin Dashboard for full control.

**Use in sessions:** AT17 (Performance Review), AT18-AT20 (Capstone Competition)

---

### ⚙️ ADMIN DASHBOARD (`/admin`) — PROFESSOR ONLY
*(Full details in Section 4 below)*

---

## 3. LOGIN & ACCOUNTS

### Can Students Create Accounts?
**YES** — students can self-register on the login screen.

Registration fields: Full Name, Username, Email (optional), Batch, Password

**On registration, students automatically get:**
- ₹10,00,000 virtual capital
- Access to all platform modules
- Server-synced portfolio (survives browser refresh)
- Visible on class leaderboard

**What students CANNOT do when self-registering:**
- Create admin accounts (need professor's admin code: `BSE2024`)
- Change other students' balances
- See the Admin Dashboard

### Student Login Flow
1. Open `http://localhost:5173/algolearn`
2. Click "Register" tab → fill details → Submit
3. Immediately gets ₹10L and access to platform
4. OR use username/password given by professor

### Session Duration
JWT token valid for 7 days — students stay logged in unless they log out.

---

## 4. ADMIN POWERS (PROFESSOR)

Access: Top navbar → ⚙ Admin (only visible to admin accounts)

### Overview Tab
- Backend health status (cache size, last data refresh, uptime)
- Market status indicator
- Quick action buttons

### Students Tab — Full Class Management
| Action | How | Effect |
|---|---|---|
| View all students | Students tab | See name, portfolio, trades, last login |
| Block student | Click "Block" | Student can't login (shows error) |
| Unblock student | Click "Unlock" | Restores access |
| Reset individual portfolio | Click "Reset ₹" | Wipes holdings+trades, sets new balance (default ₹10L) |
| Delete student | Click "Del" | Permanent deletion (confirm dialog) |

### Add Students Tab
**Single student:** Fill name, username, password, batch → Create
**Bulk CSV import:** Paste CSV, one student per line:
```
username, Full Name, email@bse.edu
```
Default password: `bse2024` (students can change after login)

### Reset ALL Portfolios
Quick Actions → "Reset ALL Student Portfolios → ₹10,00,000"
Useful at: start of new trading session, after capstone competition, semester reset.

### Set Custom Balance
Students tab → "Reset ₹" → enter custom amount (e.g., ₹5,00,000 or ₹25,00,000)
Useful for: different risk scenarios, midterm adjustments.

### Announcements Tab
Type message → "Send to All Students"
Students see it via 🔔 bell icon in navbar. Last 10 announcements stored.
Example uses: "Session AT-07 starts at 10 AM", "Trading competition starts Monday"

### Leaderboard Tab (Admin view)
Real-time full class rankings with P&L. For professor monitoring during sessions.

---

## 5. LEADERBOARD SYSTEM — HOW IT WORKS

```
Student places trade
     ↓
Trade saved to server (Node.js + users.json)
     ↓
Admin leaderboard endpoint reads all portfolios
     ↓
Leaderboard page polls every 30 seconds
     ↓
Rankings update automatically
```

**Ranking metric:** Total Portfolio Value = Cash + (Holdings × Current Price)
**P&L = Total Value – Starting ₹10,00,000**

**Tie-breaking:** Higher trades count breaks ties.

**Important:** Leaderboard shows current portfolio values. A student with more trades but same P&L may show below a student who made one perfect trade. This teaches capital efficiency.

---

## 6. LIVE DATA EXPLAINED

### How Data Gets to Students' Screens

```
Yahoo Finance (NSE data, free, no API key)
        ↓ every 5 min (market hours) / 30 min (closed)
Backend Node.js server (price cache)
        ↓ Server-Sent Events (SSE) every 2 seconds  
Student browsers (live streaming)
        ↓
Charts update, P&L updates, portfolio values update
```

### Market Status Badges
| Badge | Meaning |
|---|---|
| ● LIVE | Market open 9:15 AM – 3:30 PM IST |
| ◎ PRE-OPEN | Call auction 9:00 – 9:15 AM IST |
| ○ CLOSED | Market closed (weekdays after 3:30, weekends) |
| ⚠ Simulation | Backend offline, using synthetic prices |

### Why Prices Don't Move When Market is Closed
This is **correct and intentional** — just like Zerodha Kite. NSE is closed. The prices shown are the LAST TRADED PRICES from the previous session. Yahoo Finance always returns this data.

When market is OPEN: Prices update every 5 minutes from Yahoo Finance (15-min delayed = industry standard for free tier).

### Simulation Mode (Backend Offline)
If backend is not running, frontend shows ⚠ Simulation badge. Prices use synthetic tick simulation for demo purposes. All data is fake but realistic. Student trades still work (locally saved).

---

## 7. STOCK UNIVERSE

### How Many Stocks Can Students See?
**141+ NSE stocks** across all major sectors. Students can search ALL of them in Indicators Lab.

### Which Stocks Are Available?
Complete list by sector:

| Sector | Examples |
|---|---|
| Banking (15 stocks) | HDFCBANK, ICICIBANK, SBIN, KOTAKBANK, AXISBANK, BANDHANBNK, FEDERALBNK, PNB, BANKBARODA... |
| IT (10 stocks) | TCS, INFY, WIPRO, HCLTECH, TECHM, MPHASIS, LTIM, PERSISTENT, COFORGE, TATAELXSI |
| Auto (9 stocks) | MARUTI, TATAMOTORS, BAJAJ-AUTO, TVSMOTOR, EICHERMOT, HEROMOTOCO, ASHOKLEY, MRF... |
| Pharma (8 stocks) | SUNPHARMA, DRREDDY, CIPLA, DIVISLAB, AUROPHARMA, LUPIN, TORNTPHARM, BIOCON |
| FMCG (9 stocks) | ITC, HINDUNILVR, NESTLEIND, BRITANNIA, MARICO, DABUR, GODREJCP, COLPAL, VBL |
| Metals (6 stocks) | TATASTEEL, JSWSTEEL, HINDALCO, VEDL, SAIL, JINDALSTEL |
| Energy (7 stocks) | RELIANCE, ONGC, BPCL, GAIL, IOC, HINDPETRO, ADANIGREEN |
| NBFC/Finance (8 stocks) | BAJFINANCE, BAJAJFINSV, MUTHOOTFIN, CHOLAFIN, LICHSGFIN, SBICARD, HDFCAMC |
| Insurance (5 stocks) | SBILIFE, HDFCLIFE, ICICIGI, ICICIPRULI, STARHEALTH |
| Chemicals (6 stocks) | ASIANPAINT, PIDILITIND, NAVINFLUOR, DEEPAKNTR, BERGEPAINT, FLUOROCHEM |
| Realty (4 stocks) | DLF, GODREJPROP, PRESTIGE, OBEROIRLTY |
| Defence/PSU (5 stocks) | HAL, BEL, BHEL, IRFC, COALINDIA |
| Internet/Tech (4 stocks) | ZOMATO, PAYTM, NYKAA, POLICYBZR |
| Power (6 stocks) | NTPC, POWERGRID, TATAPOWER, TORNTPOWER, ADANITRANS, CESC |
| ...and more |

### Want ALL NSE Stocks (5000+)?
For all stocks visible in a real demat account, you'd need:
1. NSE India API (free but requires registration) → `https://www.nseindia.com/api/equity-stockIndices`
2. Or add the backend `/api/search` endpoint — already implemented! Type any symbol in the search box, it queries Yahoo Finance directly.

The 141 stocks are pre-loaded for instant display. Search finds any NSE stock via Yahoo Finance.

---

## 8. BLOOMBERG-STYLE FEATURES ADDED

| Feature | Location | Bloomberg Equivalent |
|---|---|---|
| Sector Heatmap | Indicators → Heatmap | Bloomberg Heat Maps |
| Technical Screener | Indicators → Screener | Bloomberg Equity Screener |
| Market Breadth A/D | Indicators → Breadth | Bloomberg Market Breadth |
| Top Gainers/Losers | Indicators → Breadth | Bloomberg Movers |
| Pattern Detection | Indicators → Patterns | Bloomberg Pattern Recognition |
| Options Chain | Trading → Options | Bloomberg Options Monitor |
| Strategy Backtester | Indicators → Backtest | Bloomberg BTST |
| Order Book | Trading → Orders | Bloomberg Order Management |
| Arbitrage Calculator | Arbitrage lab | Bloomberg Arb Monitor |
| HFT Simulator | Arbitrage → HFT | Bloomberg HF Microstructure |
| Admin Control Panel | Admin → Dashboard | Bloomberg BTERM Admin |
| Live P&L Streaming | All pages | Bloomberg Real-time |

---

## 9. QUICK REFERENCE — INDICATORS

| Indicator | Range | BUY Signal | SELL Signal |
|---|---|---|---|
| RSI (14) | 0–100 | RSI < 30 (oversold) | RSI > 70 (overbought) |
| MACD | Unbounded | MACD crosses above signal | MACD crosses below signal |
| Stochastic | 0–100 | %K < 20 + crosses up | %K > 80 + crosses down |
| Bollinger Bands | Price range | Price touches lower band | Price touches upper band |
| EMA 9/21 Cross | Price | EMA9 crosses above EMA21 | EMA9 crosses below EMA21 |
| VWAP | Price | Price above VWAP | Price below VWAP |

---

## 10. TROUBLESHOOTING

| Problem | Fix |
|---|---|
| All prices showing +0.00% | Backend offline — simulation mode. Start backend with `node index.js` |
| Chart not loading | Reload browser. Check if backend is running. |
| Student can't login | Check Admin → Students → is account Active? |
| Trade not saving | Check browser console. Make sure backend is running. |
| Live prices not updating | Check `http://localhost:4000/health` — are 48 symbols cached? |
| Market showing as closed during hours | Backend IST timezone detection. Check your server clock. |
| Forgot admin password | Delete `backend/data/users.json` — creates fresh admin/admin123 |
| SSE Simulation badge | Start backend server. Platform works offline but shows warning. |

---

## SETUP COMMANDS

```bash
# Install & start backend
cd backend && npm install && node index.js

# Install & start frontend  
cd frontend && npm install && npm run dev

# Access platform
http://localhost:5173/algolearn

# Default admin login
Username: admin
Password: admin123

# Admin registration code (for professors)
BSE2024
```

---

*AlgoLearn India v2.0 · Built for BSE Institute PGDFT 2024-26*
*Stack: React + Vite + Zustand + Lightweight Charts + Node.js + Yahoo Finance*
*100% free stack — no paid APIs, no subscription required*
