import { create } from 'zustand'
import { persist } from 'zustand/middleware'

const BACKEND = import.meta.env.VITE_BACKEND_URL || 'http://localhost:4000'

export const useAuthStore = create(
  persist(
    (set, get) => ({
      user:    null,   // { id, username, name, role, batch }
      token:   null,
      loading: false,
      error:   null,

      login: async (username, password) => {
        set({ loading: true, error: null })
        try {
          const res  = await fetch(`${BACKEND}/auth/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, password })
          })
          const data = await res.json()
          if (!res.ok) { set({ loading: false, error: data.error }); return { ok: false, error: data.error } }
          set({ user: data.user, token: data.token, loading: false, error: null })
          return { ok: true }
        } catch (e) {
          const msg = 'Server offline. Check if backend is running.'
          set({ loading: false, error: msg })
          return { ok: false, error: msg }
        }
      },

      register: async (fields) => {
        set({ loading: true, error: null })
        try {
          const res  = await fetch(`${BACKEND}/auth/register`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(fields)
          })
          const data = await res.json()
          if (!res.ok) { set({ loading: false, error: data.error }); return { ok: false, error: data.error } }
          set({ user: data.user, token: data.token, loading: false, error: null })
          return { ok: true }
        } catch (e) {
          const msg = 'Server offline. Check if backend is running.'
          set({ loading: false, error: msg })
          return { ok: false, error: msg }
        }
      },

      logout: () => set({ user: null, token: null, error: null }),

      // Auth header for API calls
      authHeader: () => {
        const t = get().token
        return t ? { Authorization: `Bearer ${t}` } : {}
      },

      isAdmin: () => get().user?.role === 'admin',
      isLoggedIn: () => !!get().token,
    }),
    { name: 'algolearn-auth', version: 1 }
  )
)
