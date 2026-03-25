# AlgoLearn India v3 — Complete Deployment Guide
## BSE Institute PGDFT 2024-26

---

## Architecture Overview

```
Students (browser) ──── Vercel (Frontend, React/Vite) ──────┐
                                                              ├──► Railway/Render (Backend, Node.js)
Admin (browser) ─────── Vercel (same frontend) ─────────────┘         │
                                                                  Yahoo Finance API
                                                              (live NSE prices, options)
```

**Total cost: FREE** (Railway free tier: 500 hrs/month, Vercel: unlimited hobby)

---

## STEP 1 — Prepare Your Code

### 1.1 Unzip & open the project
```bash
unzip AlgoLearn_v3.zip
cd algolearn_v3
```

### 1.2 Create a GitHub repository
1. Go to https://github.com/new
2. Create a **private** repo named `algolearn-india`
3. Push the code:
```bash
git init
git add .
git commit -m "AlgoLearn India v3 — BSE PGDFT"
git remote add origin https://github.com/YOUR_USERNAME/algolearn-india.git
git push -u origin main
```

---

## STEP 2 — Deploy Backend to Railway

Railway gives you a **persistent disk** (critical for storing student data in JSON).

### 2.1 Create Railway account
1. Go to https://railway.app
2. Sign up with GitHub

### 2.2 Create a new project
1. Click **New Project** → **Deploy from GitHub repo**
2. Select your `algolearn-india` repo
3. When asked which folder: select **`backend`** (or set Root Directory to `backend`)

### 2.3 Set environment variables
In Railway dashboard → your service → **Variables** tab, add:

| Variable | Value |
|---|---|
| `NODE_ENV` | `production` |
| `PORT` | `4000` |
| `JWT_SECRET` | `any-long-random-string-min-32-chars` |
| `ADMIN_CODE` | `BSE2024` (or your preferred code) |
| `FRONTEND_URL` | *(leave blank for now, fill after Vercel deploy)* |

### 2.4 Add persistent storage (IMPORTANT — student data survives restarts)
1. Railway dashboard → your service → **Volumes** tab
2. Click **Add Volume**
3. Mount path: `/app/data`
4. This ensures `users.json` and `sessions.json` persist

### 2.5 Get your backend URL
After deployment, Railway gives you a URL like:
`https://algolearn-backend-production.up.railway.app`

**Save this URL — you need it for the frontend.**

### 2.6 Test the backend
Open in browser: `https://your-railway-url.up.railway.app/health`
You should see: `{"ok":true,"ts":"2026-..."}`

---

## STEP 3 — Deploy Frontend to Vercel

### 3.1 Create Vercel account
1. Go to https://vercel.com
2. Sign up with GitHub

### 3.2 Import project
1. Click **Add New Project** → **Import Git Repository**
2. Select your `algolearn-india` repo
3. Set **Root Directory** to `frontend`

### 3.3 Set environment variables in Vercel
In Vercel project settings → **Environment Variables**, add:

| Variable | Value |
|---|---|
| `VITE_BACKEND_URL` | `https://your-railway-url.up.railway.app` |

### 3.4 Deploy settings
Vercel auto-detects Vite. Settings should be:
- **Framework Preset**: Vite
- **Build Command**: `npm run build`
- **Output Directory**: `dist`
- **Install Command**: `npm install`

Click **Deploy**.

### 3.5 Get your frontend URL
Vercel gives you: `https://algolearn-india.vercel.app`

---

## STEP 4 — Connect Frontend ↔ Backend

### 4.1 Update Railway FRONTEND_URL
Go back to Railway → Variables → set:
```
FRONTEND_URL = https://algolearn-india.vercel.app
```
Railway auto-redeploys.

### 4.2 Test the full flow
1. Open `https://algolearn-india.vercel.app`
2. Login with: `admin` / `admin123`
3. You should see live NSE prices loading

---

## STEP 5 — First-Time Setup (Admin)

### 5.1 Change admin password immediately
1. Register a new admin account using the `ADMIN_CODE` you set
2. Or change password directly in Railway shell:
```bash
# In Railway → your service → Shell tab:
node -e "
const bcrypt = require('bcryptjs');
const fs = require('fs');
const db = JSON.parse(fs.readFileSync('./data/users.json'));
db.users[0].password = bcrypt.hashSync('YOUR_NEW_PASSWORD', 10);
fs.writeFileSync('./data/users.json', JSON.stringify(db, null, 2));
console.log('Password updated');
"
```

### 5.2 Create student accounts
**Option A — One at a time (Admin Dashboard)**
1. Go to `/admin` → Add Students tab
2. Fill name, username, password, batch
3. Click Add

**Option B — Bulk CSV import**
In Admin → Add Students → Bulk Import tab, paste CSV:
```csv
username,name,email,password,batch
student1,Rahul Sharma,rahul@bse.edu,bse2024,PGDFT 2024-26
student2,Priya Singh,priya@bse.edu,bse2024,PGDFT 2024-26
...
```

### 5.3 Share student credentials
Send each student:
- URL: `https://algolearn-india.vercel.app`
- Username: (as set)
- Password: (as set, advise them to not share it)

---

## STEP 6 — Running a Live Trading Session

### In-class workflow:
1. **Before class**: Login as admin → Sessions tab → Create session
   - Set name: "AT11 Session 3 — Momentum Strategies"
   - Set duration: 60 minutes
2. **During class**: Monitor live leaderboard in Admin dashboard
3. **Mid-session pause** (e.g., for teaching): Click 🔒 Lock Trading
   - Students see a banner: "Trading Locked by Admin"
4. **Resume**: Click 🔓 Unlock Trading
5. **End of class**: Click 🏁 End Session & Snapshot
   - System saves everyone's portfolio at that moment
   - Shows final leaderboard ranked by P&L

---

## STEP 7 — Custom Domain (Optional)

### Vercel custom domain
1. Vercel dashboard → your project → Settings → Domains
2. Add `algolearn.bseinstitute.ac.in` (or similar)
3. Add DNS records as instructed by Vercel

---

## Troubleshooting

### "Prices not loading" / Shows old prices
- Check Railway service is running (green status)
- Visit `/health` endpoint
- Check Railway logs for Yahoo Finance errors
- Yahoo Finance may be rate-limited — wait 5 minutes

### "CORS error" in browser console
- Ensure `FRONTEND_URL` in Railway matches your exact Vercel URL (no trailing slash)
- Check `NODE_ENV=production` is set in Railway

### "Login not working"
- Check `JWT_SECRET` is set in Railway
- Clear browser localStorage: DevTools → Application → Local Storage → Clear All

### Student data lost after Railway restart
- Ensure you added a **Volume** in Railway (Step 2.4)
- Without a volume, Railway resets the filesystem on each deploy

### Options chain shows synthetic data
- Yahoo Finance options are only available for NIFTY, BANKNIFTY, and large-cap stocks
- Indices (^NSEI) may not return options — use symbol names like RELIANCE, TCS instead
- Synthetic data uses Black-Scholes with real spot prices, so Greeks are still accurate

---

## Environment Variables Summary

### Backend (Railway)
```env
NODE_ENV=production
PORT=4000
JWT_SECRET=<generate at https://randomkeygen.com/ — use 256-bit key>
ADMIN_CODE=BSE2024
FRONTEND_URL=https://your-app.vercel.app
```

### Frontend (Vercel)
```env
VITE_BACKEND_URL=https://your-backend.up.railway.app
```

---

## Security Checklist Before Going Live

- [ ] Changed default `admin123` password
- [ ] Set a strong `JWT_SECRET` (not the default)
- [ ] Set `ADMIN_CODE` to something students don't know
- [ ] Verified Railway volume is mounted (data persists)
- [ ] Tested login/logout with a student account
- [ ] Tested placing a paper trade
- [ ] Tested session lock/unlock as admin

---

## Alternative: Deploy Backend to Render (Free)

If Railway free tier runs out:

1. Go to https://render.com → New → Web Service
2. Connect GitHub repo, set root to `backend`
3. Build: `npm install`, Start: `node index.js`
4. Add environment variables (same as Railway)
5. Add a **Disk** under Advanced: mount at `/opt/render/project/src/data`
6. Note: Render free tier spins down after 15min inactivity (first request is slow)

---

*AlgoLearn India v3 — Built for BSE Institute PGDFT 2024-26*
*Last updated: March 2026*
