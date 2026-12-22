import { useState, type ReactNode } from 'react'
import {
  Activity,
  Archive,
  LayoutDashboard,
  LogOut,
  Menu,
  PlusCircle,
  Sparkles,
  Database,
  X,
} from 'lucide-react'
import type { NavTab } from '../types'
import type { AuthUser } from '../lib/api'
import { isGeminiConfigured } from '../lib/gemini'

interface LayoutProps {
  activeTab: NavTab
  onTabChange: (tab: NavTab) => void
  totalMistakes: number
  unresolvedCount: number
  dbConnected?: boolean
  user?: AuthUser | null
  onLogout?: () => void
  children: ReactNode
}

const NAV_ITEMS: { id: NavTab; label: string; description: string; icon: typeof LayoutDashboard }[] = [
  {
    id: 'dashboard',
    label: 'Dashboard',
    description: 'Analytics & trends',
    icon: LayoutDashboard,
  },
  {
    id: 'log',
    label: 'Log Mistake',
    description: 'Record a mock slip',
    icon: PlusCircle,
  },
  {
    id: 'vault',
    label: 'Mistake Vault',
    description: 'Review & resolve',
    icon: Archive,
  },
]

export function Layout({
  activeTab,
  onTabChange,
  totalMistakes,
  unresolvedCount,
  dbConnected = false,
  user = null,
  onLogout,
  children,
}: LayoutProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const geminiConnected = isGeminiConfigured()

  const handleSelect = (tab: NavTab) => {
    onTabChange(tab)
    setMobileMenuOpen(false)
  }

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 lg:flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:shrink-0 lg:flex-col lg:border-r lg:border-zinc-800/80 lg:bg-zinc-950/90">
        <div className="flex h-16 items-center gap-2.5 border-b border-zinc-800/80 px-5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-indigo-500/30 bg-indigo-500/15 text-indigo-400">
            <Activity className="h-5 w-5" />
          </div>
          <div>
            <p className="text-sm font-semibold tracking-tight text-zinc-100">ErrorPulse</p>
            <p className="text-[11px] text-zinc-400">JEE Mistake Diagnostics</p>
          </div>
        </div>

        <nav className="flex-1 space-y-1.5 p-3">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon
            const isActive = activeTab === item.id
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelect(item.id)}
                className={`group flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition-all ${
                  isActive
                    ? 'border-indigo-500/30 bg-indigo-500/10 text-zinc-100'
                    : 'border-transparent text-zinc-400 hover:border-zinc-800 hover:bg-zinc-900/70 hover:text-zinc-200'
                }`}
              >
                <Icon
                  className={`h-4 w-4 shrink-0 ${
                    isActive ? 'text-indigo-400' : 'text-zinc-500 group-hover:text-zinc-300'
                  }`}
                />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium leading-tight">{item.label}</p>
                  <p className="truncate text-[11px] text-zinc-500">{item.description}</p>
                </div>
                {item.id === 'vault' && unresolvedCount > 0 && (
                  <span className="rounded-full bg-rose-500/15 px-2 py-0.5 text-[11px] font-medium text-rose-400">
                    {unresolvedCount}
                  </span>
                )}
              </button>
            )
          })}
        </nav>

        <div className="space-y-2 border-t border-zinc-800/80 p-4">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
            Integrations
          </p>
          <div className="flex items-center justify-between rounded-lg border border-zinc-800/80 bg-zinc-900/50 px-3 py-2 text-xs">
            <span className="flex items-center gap-2 text-zinc-300">
              <Database className="h-3.5 w-3.5 text-zinc-400" />
              MongoDB
            </span>
            <span
              className={`inline-flex items-center gap-1.5 text-[11px] font-medium ${
                dbConnected ? 'text-emerald-400' : 'text-zinc-500'
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  dbConnected ? 'bg-emerald-400' : 'bg-zinc-600'
                }`}
              />
              {dbConnected ? 'Live' : 'Local'}
            </span>
          </div>
          <div className="flex items-center justify-between rounded-lg border border-zinc-800/80 bg-zinc-900/50 px-3 py-2 text-xs">
            <span className="flex items-center gap-2 text-zinc-300">
              <Sparkles className="h-3.5 w-3.5 text-zinc-400" />
              Gemini AI
            </span>
            <span
              className={`inline-flex items-center gap-1.5 text-[11px] font-medium ${
                geminiConnected ? 'text-indigo-400' : 'text-zinc-500'
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  geminiConnected ? 'bg-indigo-400' : 'bg-zinc-600'
                }`}
              />
              {geminiConnected ? 'Ready' : 'Stub'}
            </span>
          </div>

          {user && (
            <div className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-zinc-800/80 bg-zinc-900/60 p-2.5">
              <div className="flex min-w-0 items-center gap-2.5">
                {user.picture ? (
                  <img
                    src={user.picture}
                    alt={user.name}
                    className="h-8 w-8 shrink-0 rounded-full border border-zinc-700 object-cover"
                  />
                ) : (
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-indigo-500/30 bg-indigo-500/15 text-xs font-semibold text-indigo-300">
                    {(user.name || 'G').charAt(0).toUpperCase()}
                  </div>
                )}
                <div className="min-w-0">
                  <p className="truncate text-xs font-medium text-zinc-100">{user.name}</p>
                  <p className="truncate text-[10px] text-zinc-500">{user.email}</p>
                </div>
              </div>
              {onLogout && (
                <button
                  type="button"
                  onClick={onLogout}
                  title="Sign out"
                  aria-label="Sign out"
                  className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-zinc-400 transition-colors hover:bg-zinc-800 hover:text-rose-400"
                >
                  <LogOut className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          )}
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Bar (Mobile menu + Desktop context bar) */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-zinc-800/80 bg-zinc-950/85 px-4 backdrop-blur-md sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label="Toggle navigation menu"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-800 bg-zinc-900 text-zinc-300 hover:border-zinc-700 hover:text-zinc-100 lg:hidden"
            >
              {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>

            <div className="flex items-center gap-2 lg:hidden">
              <Activity className="h-4 w-4 text-indigo-400" />
              <span className="text-sm font-semibold text-zinc-100">ErrorPulse</span>
            </div>

            <div className="hidden lg:block">
              <h1 className="text-base font-semibold tracking-tight text-zinc-100">
                {NAV_ITEMS.find((i) => i.id === activeTab)?.label}
              </h1>
            </div>
          </div>

          {/* Mobile / Tablet Inline Tabs */}
          <nav className="hidden sm:flex sm:items-center sm:gap-1 lg:hidden">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon
              const isActive = activeTab === item.id
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelect(item.id)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                    isActive
                      ? 'bg-indigo-500/15 text-indigo-300'
                      : 'text-zinc-400 hover:bg-zinc-900 hover:text-zinc-200'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {item.label}
                </button>
              )
            })}
          </nav>

          <div className="flex items-center gap-3">
            <span className="hidden rounded-full border border-zinc-800 bg-zinc-900/70 px-3 py-1 text-xs text-zinc-400 sm:inline-flex">
              {totalMistakes} logged ·{' '}
              <span className="ml-1 font-medium text-emerald-400">
                {totalMistakes - unresolvedCount} fixed
              </span>
            </span>
            {activeTab !== 'log' && (
              <button
                type="button"
                onClick={() => handleSelect('log')}
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-500 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-indigo-400"
              >
                <PlusCircle className="h-3.5 w-3.5" />
                Log Slip
              </button>
            )}
          </div>
        </header>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="border-b border-zinc-800 bg-zinc-950 p-3 sm:hidden">
            <div className="space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon
                const isActive = activeTab === item.id
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelect(item.id)}
                    className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium ${
                      isActive
                        ? 'bg-indigo-500/15 text-indigo-300'
                        : 'text-zinc-400 hover:bg-zinc-900 hover:text-zinc-200'
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon className="h-4 w-4" />
                      {item.label}
                    </span>
                    {item.id === 'vault' && unresolvedCount > 0 && (
                      <span className="rounded-full bg-rose-500/15 px-2 py-0.5 text-[11px] text-rose-400">
                        {unresolvedCount}
                      </span>
                    )}
                  </button>
                )
              })}
            </div>
          </div>
        )}

        {/* Page Content */}
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {children}
        </main>
      </div>
    </div>
  )
}
