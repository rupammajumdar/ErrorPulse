import type { NavTab, NewMistakeInput } from '../types'

interface LogMistakeProps {
  onAddMistake?: (entry: NewMistakeInput, aiDiagnosis?: string) => void | Promise<void>
  onNavigate?: (tab: NavTab) => void
  dbConnected?: boolean
}

export function LogMistake(props: LogMistakeProps): React.ReactElement
