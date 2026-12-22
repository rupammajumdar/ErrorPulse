/**
 * Frontend API client for the ErrorPulse Express + MongoDB backend.
 * Automatically attaches the JWT Bearer token for authenticated requests.
 */

const API_BASE = import.meta.env.VITE_API_BASE_URL
  ? `${import.meta.env.VITE_API_BASE_URL.replace(/\/$/, '')}/api`
  : '/api'
const TOKEN_KEY = 'errorpulse_auth_token'

export function getStoredToken() {
  try {
    return localStorage.getItem(TOKEN_KEY) || ''
  } catch {
    return ''
  }
}

export function setStoredToken(token) {
  try {
    if (token) {
      localStorage.setItem(TOKEN_KEY, token)
    } else {
      localStorage.removeItem(TOKEN_KEY)
    }
  } catch {
    // Ignore storage errors
  }
}

export function clearStoredToken() {
  setStoredToken('')
}

function authHeaders(extra = {}) {
  const token = getStoredToken()
  return token
    ? { ...extra, Authorization: `Bearer ${token}` }
    : { ...extra }
}

export async function checkBackendHealth() {
  const res = await fetch(`${API_BASE}/health`)
  if (!res.ok) throw new Error(`Health check failed (${res.status})`)
  return res.json()
}

export async function loginWithGoogle(credential) {
  const res = await fetch(`${API_BASE}/auth/google`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ credential }),
  })
  const body = await res.json().catch(() => null)
  if (!res.ok) {
    throw new Error(body?.error || `Google login failed (${res.status})`)
  }
  if (body?.token) {
    setStoredToken(body.token)
  }
  return body
}

export async function fetchCurrentUser() {
  const token = getStoredToken()
  if (!token) return null
  const res = await fetch(`${API_BASE}/auth/me`, {
    headers: authHeaders(),
  })
  if (res.status === 401) {
    clearStoredToken()
    return null
  }
  if (!res.ok) throw new Error(`Failed to fetch user (${res.status})`)
  const body = await res.json()
  return body?.user || null
}

export async function fetchMistakes() {
  const res = await fetch(`${API_BASE}/mistakes`, {
    headers: authHeaders(),
  })
  if (!res.ok) throw new Error(`Failed to fetch mistakes (${res.status})`)
  return res.json()
}

export async function createMistake(payload) {
  const res = await fetch(`${API_BASE}/mistakes`, {
    method: 'POST',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(payload),
  })
  if (!res.ok) {
    const body = await res.json().catch(() => null)
    throw new Error(body?.error || `Failed to save mistake (${res.status})`)
  }
  return res.json()
}

export async function updateMistake(id, patch) {
  const res = await fetch(`${API_BASE}/mistakes/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(patch),
  })
  if (!res.ok) {
    const body = await res.json().catch(() => null)
    throw new Error(body?.error || `Failed to update mistake (${res.status})`)
  }
  return res.json()
}

export async function deleteMistake(id) {
  const res = await fetch(`${API_BASE}/mistakes/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: authHeaders(),
  })
  if (!res.ok) {
    const body = await res.json().catch(() => null)
    throw new Error(body?.error || `Failed to delete mistake (${res.status})`)
  }
  return res.json()
}
