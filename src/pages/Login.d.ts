import type { AuthUser } from '../lib/api'

interface LoginProps {
  onLoginSuccess?: (user: AuthUser) => void
  onContinueGuest?: () => void
}

export function Login(props: LoginProps): React.ReactElement
