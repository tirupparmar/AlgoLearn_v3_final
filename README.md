# 🚀 AlgoLearn India v2.0 — BSE Institute PGDFT 2024-26

Professional-grade Algorithmic Trading Platform with live market data, student login, and admin control panel.

## ✅ What's New in v2.0

| Feature | Details |
|---|---|
| 🔐 Login System | JWT auth for students + admin |
| 👤 Admin Dashboard | Create/block/delete students, reset portfolios |
| 💰 ₹10L Per Student | Auto-assigned on registration, server-synced |
| 📡 Live SSE Prices | Server-Sent Events push real Yahoo Finance prices every 2s |
| 🟢 Market Status | LIVE / PRE-OPEN / CLOSED badge with IST clock |
| 🔔 Announcements | Admin broadcasts messages to all students |
| 🏆 Server Leaderboard | Real-time ranking from actual server portfolio data |
| 📱 Zero-install DB | Flat JSON file — no MongoDB/Postgres needed |

---

## 🛠 QUICK START (3 steps)

### Step 1 — Backend
```bash
cd backend
npm install
node index.js
```
Runs at http://localhost:4000
Creates admin: username=admin  password=admin123

### Step 2 — Frontend
```bash
cd frontend
npm install
npm run dev
```
Runs at http://localhost:5173/algolearn

### Step 3 — Login
Open browser → Login with admin/admin123 → Go to ⚙ Admin to add students

---

## 👤 User Management

### Add Students (Admin Dashboard → Add Students tab)
Single student: fill form
Bulk CSV:
```
username, Full Name, email@bse.edu
rahul123, Rahul Sharma, rahul@bse.edu  
priya456, Priya Patel
```
Default password: bse2024

### Admin Powers
- Reset individual portfolio (any amount)
- Reset ALL portfolios at once (great for new sessions)
- Block/unblock students
- Send announcements (students see 🔔 bell)
- View live leaderboard

### Register as Professor
During self-registration → "I am a professor" → enter code: BSE2024

---

## 📊 Live Data

Yahoo Finance → Backend cache (every 5 min) → SSE → Browser (every 2s)

Market Hours IST:
- 🟡 Pre-Open: 9:00–9:15 AM
- 🟢 LIVE: 9:15 AM–3:30 PM  
- 🔴 Closed: after 3:30 PM, weekends

When CLOSED: Shows last session prices — correct, just not changing.
No paid APIs. No API keys. 100% free stack.

---

## 🔧 Environment Variables

Backend (.env):
```
PORT=4000
JWT_SECRET=change-this-in-production
ADMIN_CODE=BSE2024
```

Frontend (.env):
```
VITE_BACKEND_URL=http://localhost:4000
```

---

## 🚀 Production Deploy

Backend → Railway / Render / any VPS
Frontend → Vercel / Netlify (set VITE_BACKEND_URL to backend URL)
Database → backend/data/users.json (just backup this file)

