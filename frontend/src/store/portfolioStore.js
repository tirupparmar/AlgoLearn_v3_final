import { create } from 'zustand'
import { persist } from 'zustand/middleware'

const BACKEND      = import.meta.env.VITE_BACKEND_URL || 'http://localhost:4000'
const INITIAL_CASH = 1_000_000

export const usePortfolioStore = create(
  persist(
    (set, get) => ({
      cash:       INITIAL_CASH,
      holdings:   {},
      trades:     [],
      orders:     [],
      strategies: [],
      synced:     false,

      // Load from server after login
      syncFromServer: async (token) => {
        if (!token) return
        try {
          const res  = await fetch(`${BACKEND}/portfolio`, { headers: { Authorization: `Bearer ${token}` } })
          if (!res.ok) return
          const data = await res.json()
          if (data.portfolio) {
            set({
              cash:     data.portfolio.cash     ?? INITIAL_CASH,
              holdings: data.portfolio.holdings  ?? {},
              trades:   data.portfolio.trades    ?? [],
              orders:   data.portfolio.orders    ?? [],
              synced:   true
            })
          }
        } catch {}
      },

      getTotalInvested: () => Object.values(get().holdings).reduce((s, h) => s + h.qty * h.avgPrice, 0),
      getHoldingPnL:    (symbol, currentPrice) => { const h = get().holdings[symbol]; return h ? (currentPrice - h.avgPrice) * h.qty : 0 },

      // Place order — calls backend, updates local state from response
      placeOrder: async ({ symbol, name, side, type, qty, price, slPrice, targetPrice }, token) => {
        const livePrice = price
        const numQty    = parseInt(qty) || 1

        // Optimistic local update for instant UI feedback
        const localResult = get()._localOrder({ symbol, name, side: side||type, qty: numQty, price: livePrice })
        if (!localResult.ok) return localResult

        // Sync to server
        if (token) {
          try {
            const res = await fetch(`${BACKEND}/portfolio/order`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
              body: JSON.stringify({ symbol, side: side||type, type: 'MARKET', qty: numQty, price: livePrice, slPrice, targetPrice })
            })
            const data = await res.json()
            if (!res.ok) {
              // Revert optimistic update by resyncing
              get().syncFromServer(token)
              return { ok: false, msg: data.error || 'Order rejected by server' }
            }
            // Sync fresh portfolio from server
            get().syncFromServer(token)
          } catch {
            // Keep optimistic update if network fails
          }
        }
        return localResult
      },

      // Local order execution (immediate, offline-capable)
      _localOrder: ({ symbol, name, side, qty, price }) => {
        const state   = get()
        const cost    = qty * price
        const charges = Math.round(cost * 0.0003)

        if (side === 'BUY') {
          if (state.cash < cost + charges) return { ok: false, msg: `Insufficient funds. Need ₹${(cost+charges).toLocaleString('en-IN')}` }
          const existing = state.holdings[symbol]
          const newQty   = (existing?.qty || 0) + qty
          const newAvg   = existing ? ((existing.qty * existing.avgPrice) + cost) / newQty : price
          set(s => ({
            cash:     s.cash - cost - charges,
            holdings: { ...s.holdings, [symbol]: { qty: newQty, avgPrice: +newAvg.toFixed(2), name: name||symbol } },
            trades:   [ ...s.trades, { id: Date.now()+'', symbol, side:'BUY', qty, price, charges, time: new Date().toISOString(), pnl: null } ]
          }))
          return { ok: true, msg: `Bought ${qty} × ${symbol.replace('.NS','')} @ ₹${price.toFixed(2)}` }
        }

        if (side === 'SELL') {
          const holding = state.holdings[symbol]
          if (!holding || holding.qty < qty) return { ok: false, msg: `Insufficient holdings. Have ${holding?.qty||0} shares` }
          const pnl    = (price - holding.avgPrice) * qty - charges
          const newQty = holding.qty - qty
          const nh     = { ...state.holdings }
          if (newQty === 0) delete nh[symbol]; else nh[symbol] = { ...holding, qty: newQty }
          set(s => ({
            cash:     s.cash + (qty * price) - charges,
            holdings: nh,
            trades:   [ ...s.trades, { id: Date.now()+'', symbol, side:'SELL', qty, price, charges, pnl: Math.round(pnl), time: new Date().toISOString() } ]
          }))
          return { ok: true, msg: `Sold ${qty} × ${symbol.replace('.NS','')} @ ₹${price.toFixed(2)} | P&L: ₹${Math.round(pnl).toLocaleString('en-IN')}` }
        }

        return { ok: false, msg: 'Unknown order type' }
      },

      placeBasket: async (orders, token) => {
        return Promise.all(orders.map(o => get().placeOrder(o, token)))
      },

      resetPortfolio: () => set({ cash: INITIAL_CASH, holdings: {}, trades: [], orders: [], strategies: [], synced: false }),

      saveStrategy: (strategy) => set(s => ({
        strategies: [ ...s.strategies, { ...strategy, id: Date.now()+'', savedAt: new Date().toISOString() } ]
      })),
    }),
    { name: 'algolearn-portfolio-v3', version: 3 }
  )
)
