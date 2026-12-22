import { useEffect, useState } from 'react'
import { Layout } from './components/Layout'
import {
  checkBackendHealth,
  clearStoredToken,
  createMistake,
  deleteMistake as deleteMistakeApi,
  fetchCurrentUser,
  fetchMistakes,
  getStoredToken,
  updateMistake as updateMistakeApi,
  type AuthUser,
} from './lib/api.js'
import { INITIAL_MISTAKES } from './lib/mockData'
import { Dashboard } from './pages/Dashboard.jsx'
import { LogMistake } from './pages/LogMistake.jsx'
import { Login } from './pages/Login.jsx'
import { MistakeVault } from './pages/MistakeVault.jsx'
import type { MistakeEntry, NavTab, NewMistakeInput } from './types'

const STORAGE_KEY = 'errorpulse_mistakes_v1'
const GUEST_KEY = 'errorpulse_guest_mode'

const GUEST_USER: AuthUser = {
  id: 'guest',
  googleId: 'guest',
  name: 'Guest Student',
  email: 'Local browser session',
  isGuest: true,
}

function loadLocalMistakes(): MistakeEntry[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return INITIAL_MISTAKES
    const parsed = JSON.parse(raw) as MistakeEntry[]
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : INITIAL_MISTAKES
  } catch {
    return INITIAL_MISTAKES
  }
}

export function App() {
  const [activeTab, setActiveTab] = useState<NavTab>('dashboard')
  const [user, setUser] = useState<AuthUser | null>(null)
  const [authChecked, setAuthChecked] = useState(false)
  const [mistakes, setMistakes] = useState<MistakeEntry[]>(loadLocalMistakes)
  const [dbConnected, setDbConnected] = useState<boolean>(false)

  // Restore Google session or guest mode on load
  useEffect(() => {
    let cancelled = false

    async function initAuth() {
      const token = getStoredToken()
      if (token) {
        try {
          const [health, currentUser] = await Promise.all([
            checkBackendHealth().catch(() => null),
            fetchCurrentUser(),
          ])

          if (!cancelled && currentUser) {
            setUser(currentUser)
            if (health?.mongoConnected) {
              setDbConnected(true)
              const remoteMistakes = await fetchMistakes().catch(() => null)
              if (!cancelled && Array.isArray(remoteMistakes)) {
                setMistakes(remoteMistakes)
              }
            }
            setAuthChecked(true)
            return
          }
        } catch {
          // Invalid or expired session; fall through to login screen
        }
      }

      const isGuest = (() => {
        try {
          return localStorage.getItem(GUEST_KEY) === 'true'
        } catch {
          return false
        }
      })()

      if (!cancelled) {
        if (isGuest) {
          setUser(GUEST_USER)
        }
        setAuthChecked(true)
      }
    }

    initAuth()
    return () => {
      cancelled = true
    }
  }, [])

  // Keep localStorage synced as offline cache/fallback
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(mistakes))
    } catch {
      // Ignore storage quota errors
    }
  }, [mistakes])

  const handleLoginSuccess = async (loggedInUser: AuthUser) => {
    try {
      localStorage.removeItem(GUEST_KEY)
    } catch {
      // Ignore storage errors
    }
    setUser(loggedInUser)
    setActiveTab('dashboard')

    try {
      const health = await checkBackendHealth()
      if (health?.mongoConnected) {
        setDbConnected(true)
        const remoteMistakes = await fetchMistakes()
        if (Array.isArray(remoteMistakes)) {
          setMistakes(remoteMistakes)
        }
      }
    } catch {
      setDbConnected(false)
    }
  }

  const handleContinueGuest = () => {
    try {
      localStorage.setItem(GUEST_KEY, 'true')
    } catch {
      // Ignore storage errors
    }
    setDbConnected(false)
    setUser(GUEST_USER)
    setActiveTab('dashboard')
  }

  const handleLogout = () => {
    clearStoredToken()
    try {
      localStorage.removeItem(GUEST_KEY)
    } catch {
      // Ignore storage errors
    }
    setDbConnected(false)
    setUser(null)
    setMistakes(loadLocalMistakes())
    setActiveTab('dashboard')
  }

  const handleAddMistake = async (input: NewMistakeInput, aiDiagnosis?: string) => {
    const payload = {
      ...input,
      date: new Date().toISOString().slice(0, 10),
      aiDiagnosis,
      resolved: false,
    }

    if (dbConnected && user && !user.isGuest) {
      try {
        const saved = await createMistake(payload)
        setMistakes((prev) => [saved, ...prev])
        return
      } catch (err) {
        console.error('MongoDB save failed, falling back to local state:', err)
      }
    }

    const localEntry: MistakeEntry = {
      id: `err-${Date.now()}`,
      ...payload,
    }
    setMistakes((prev) => [localEntry, ...prev])
  }

  const handleToggleResolved = async (id: string) => {
    const target = mistakes.find((item) => item.id === id)
    const nextResolved = target ? !target.resolved : true

    setMistakes((prev) =>
      prev.map((item) => (item.id === id ? { ...item, resolved: nextResolved } : item))
    )

    if (dbConnected && user && !user.isGuest && !id.startsWith('err-')) {
      try {
        await updateMistakeApi(id, { resolved: nextResolved })
      } catch (err) {
        console.error('MongoDB toggle failed:', err)
      }
    }
  }

  const handleDelete = async (id: string) => {
    setMistakes((prev) => prev.filter((item) => item.id !== id))

    if (dbConnected && user && !user.isGuest && !id.startsWith('err-')) {
      try {
        await deleteMistakeApi(id)
      } catch (err) {
        console.error('MongoDB delete failed:', err)
      }
    }
  }

  const handleUpdateMistake = async (id: string, patch: Partial<MistakeEntry>) => {
    setMistakes((prev) =>
      prev.map((item) => (item.id === id ? { ...item, ...patch } : item))
    )

    if (dbConnected && user && !user.isGuest && !id.startsWith('err-')) {
      try {
        await updateMistakeApi(id, patch)
      } catch (err) {
        console.error('MongoDB update failed:', err)
      }
    }
  }

  if (!authChecked) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-zinc-950 text-xs text-zinc-400">
        Loading ErrorPulse...
      </div>
    )
  }

  if (!user) {
    return (
      <Login
        onLoginSuccess={handleLoginSuccess}
        onContinueGuest={handleContinueGuest}
      />
    )
  }

  const unresolvedCount = mistakes.filter((m) => !m.resolved).length

  return (
    <Layout
      activeTab={activeTab}
      onTabChange={setActiveTab}
      totalMistakes={mistakes.length}
      unresolvedCount={unresolvedCount}
      dbConnected={dbConnected}
      user={user}
      onLogout={handleLogout}
    >
      {activeTab === 'dashboard' && (
        <Dashboard mistakes={mistakes} onNavigate={setActiveTab} />
      )}
      {activeTab === 'log' && (
        <LogMistake
          onAddMistake={handleAddMistake}
          onNavigate={setActiveTab}
          dbConnected={dbConnected && !user.isGuest}
        />
      )}
      {activeTab === 'vault' && (
        <MistakeVault
          mistakes={mistakes}
          onToggleResolved={handleToggleResolved}
          onDelete={handleDelete}
          onUpdateMistake={handleUpdateMistake}
        />
      )}
    </Layout>
  )
}

export default App
