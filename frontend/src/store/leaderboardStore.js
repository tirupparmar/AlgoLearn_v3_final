import { create } from 'zustand'
import { persist } from 'zustand/middleware'

const STORAGE_KEY = 'algolearn-leaderboard-v1'

export const useLeaderboardStore = create(
  persist(
    (set, get) => ({
      myName:  '',
      entries: [],   // [{ name, portfolioValue, pnl, pnlPct, trades, bestTrade, strategy, updatedAt }]

      setMyName: (name) => set({ myName: name }),

      submitScore: (scoreData) => {
        const name    = get().myName || 'Anonymous'
        const entries = get().entries.filter(e => e.name !== name)
        const entry   = { name, ...scoreData, updatedAt: new Date().toISOString() }
        const sorted  = [...entries, entry].sort((a, b) => b.pnlPct - a.pnlPct)
        set({ entries: sorted.slice(0, 50) })  // keep top 50
      },

      getMyRank: () => {
        const name    = get().myName
        const entries = get().entries
        const idx     = entries.findIndex(e => e.name === name)
        return idx === -1 ? null : idx + 1
      },
    }),
    { name: STORAGE_KEY, version: 1 }
  )
)
