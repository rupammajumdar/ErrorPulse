import type { LucideIcon } from 'lucide-react'

type Accent = 'indigo' | 'emerald' | 'rose'

interface StatCardProps {
  label: string
  value: string | number
  subtitle: string
  icon: LucideIcon
  accent: Accent
}

const ACCENT_STYLES: Record<Accent, { iconBg: string; iconText: string; ring: string }> = {
  indigo: {
    iconBg: 'bg-indigo-500/10',
    iconText: 'text-indigo-400',
    ring: 'border-indigo-500/20',
  },
  emerald: {
    iconBg: 'bg-emerald-500/10',
    iconText: 'text-emerald-400',
    ring: 'border-emerald-500/20',
  },
  rose: {
    iconBg: 'bg-rose-500/10',
    iconText: 'text-rose-400',
    ring: 'border-rose-500/20',
  },
}

export function StatCard({ label, value, subtitle, icon: Icon, accent }: StatCardProps) {
  const styles = ACCENT_STYLES[accent]

  return (
    <div className="rounded-2xl border border-zinc-800/80 bg-zinc-900/60 p-5 transition-colors hover:border-zinc-700/80">
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-1">
          <p className="text-xs font-medium uppercase tracking-wider text-zinc-400">{label}</p>
          <p className="text-2xl font-semibold tracking-tight text-zinc-100">{value}</p>
        </div>
        <div className={`rounded-xl border p-2.5 ${styles.iconBg} ${styles.iconText} ${styles.ring}`}>
          <Icon className="h-5 w-5" />
        </div>
      </div>
      <p className="mt-3 text-xs text-zinc-400">{subtitle}</p>
    </div>
  )
}
