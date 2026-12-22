import type { MistakeEntry, NavTab } from '../types'

interface DashboardProps {
  mistakes: MistakeEntry[]
  onNavigate?: (tab: NavTab) => void
}

export function Dashboard(props: DashboardProps): React.ReactElement
