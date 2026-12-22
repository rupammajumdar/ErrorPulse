import type { MistakeEntry, NewMistakeInput } from '../types'

export interface AuthUser {
  id: string
  googleId: string
  email: string
  name: string
  picture?: string
  isGuest?: boolean
}

export interface HealthResponse {
  ok: boolean
  mongoConnected: boolean
  database: string | null
  googleAuthConfigured?: boolean
}

export function getStoredToken(): string
export function setStoredToken(token: string): void
export function clearStoredToken(): void
export function checkBackendHealth(): Promise<HealthResponse>
export function loginWithGoogle(credential: string): Promise<{ token: string; user: AuthUser }>
export function fetchCurrentUser(): Promise<AuthUser | null>
export function fetchMistakes(): Promise<MistakeEntry[]>
export function createMistake(
  payload: NewMistakeInput & { date?: string; aiDiagnosis?: string; resolved?: boolean }
): Promise<MistakeEntry>
export function updateMistake(id: string, patch: Partial<MistakeEntry>): Promise<MistakeEntry>
export function deleteMistake(id: string): Promise<{ ok: boolean; id: string }>
