import type { MistakeEntry } from '../types'

interface MistakeVaultProps {
  mistakes: MistakeEntry[]
  onToggleResolved?: (id: string) => void
  onDelete?: (id: string) => void
  onUpdateMistake?: (id: string, patch: Partial<MistakeEntry>) => void
}

export function MistakeVault(props: MistakeVaultProps): React.ReactElement
