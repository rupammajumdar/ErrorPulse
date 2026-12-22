import { useState } from 'react'
import { GoogleLogin } from '@react-oauth/google'
import { Activity, AlertCircle, CheckCircle2, ShieldCheck, Sparkles, UserCheck } from 'lucide-react'
import { loginWithGoogle } from '../lib/api.js'

const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID || ''

export function Login({ onLoginSuccess, onContinueGuest }) {
  const [errorMsg, setErrorMsg] = useState('')
  const [isLoading, setIsLoading] = useState(false)

  const handleGoogleSuccess = async (credentialResponse) => {
    setErrorMsg('')
    const credential = credentialResponse?.credential
    if (!credential) {
      setErrorMsg('Google did not return a sign-in credential. Please try again.')
      return
    }

    setIsLoading(true)
    try {
      const data = await loginWithGoogle(credential)
      if (data?.user && typeof onLoginSuccess === 'function') {
        onLoginSuccess(data.user)
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Google sign-in failed.')
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-zinc-950 px-4 py-12 text-zinc-100">
      {/* Subtle background glow */}
      <div className="pointer-events-none absolute -top-28 left-1/2 h-72 w-[36rem] -translate-x-1/2 rounded-full bg-indigo-500/10 blur-3xl" />
      <div className="pointer-events-none absolute right-0 bottom-0 h-64 w-64 rounded-full bg-emerald-500/10 blur-3xl" />

      <div className="relative w-full max-w-md space-y-6 rounded-3xl border border-zinc-800/80 bg-zinc-900/70 p-8 shadow-2xl backdrop-blur-md">
        {/* Brand */}
        <div className="flex flex-col items-center text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-indigo-500/30 bg-indigo-500/15 text-indigo-400">
            <Activity className="h-7 w-7" />
          </div>
          <h1 className="mt-4 text-2xl font-semibold tracking-tight text-zinc-100">
            Welcome to ErrorPulse
          </h1>
          <p className="mt-1.5 text-sm text-zinc-400">
            Sign in with Google to save your JEE mistakes, screenshots, and custom test PDFs across devices.
          </p>
        </div>

        {/* Highlights */}
        <div className="space-y-2 rounded-2xl border border-zinc-800/80 bg-zinc-950/60 p-4 text-xs text-zinc-300">
          <div className="flex items-center gap-2.5">
            <Sparkles className="h-4 w-4 shrink-0 text-indigo-400" />
            <span>AI diagnosis for Physics, Chemistry &amp; Maths slips</span>
          </div>
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-400" />
            <span>Private MongoDB Atlas vault synced to your Google account</span>
          </div>
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-rose-400" />
            <span>1-click Revision Sheets &amp; blank Re-Test PDFs</span>
          </div>
        </div>

        {errorMsg && (
          <div className="flex items-start gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-300">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Google Sign-In Section */}
        <div className="space-y-4">
          {GOOGLE_CLIENT_ID ? (
            <div className="flex flex-col items-center gap-3">
              {isLoading ? (
                <div className="rounded-xl border border-indigo-500/30 bg-indigo-500/10 px-4 py-2.5 text-xs font-medium text-indigo-300">
                  Verifying your Google account...
                </div>
              ) : (
                <GoogleLogin
                  onSuccess={handleGoogleSuccess}
                  onError={() =>
                    setErrorMsg('Google sign-in popup was closed or failed. Please try again.')
                  }
                  theme="filled_black"
                  shape="pill"
                  size="large"
                  text="continue_with"
                  width="320"
                />
              )}
            </div>
          ) : (
            <div className="space-y-2 rounded-2xl border border-amber-500/25 bg-amber-500/10 p-4 text-xs text-amber-200">
              <p className="font-semibold text-amber-300">Google Client ID needed</p>
              <p className="leading-relaxed text-amber-100/80">
                Add your Google OAuth Client ID to enable live Google Sign-In:
              </p>
              <div className="rounded-lg border border-amber-500/20 bg-zinc-950/80 p-2.5 font-mono text-[11px] text-zinc-300">
                <div>.env.local → VITE_GOOGLE_CLIENT_ID=...</div>
                <div>server/.env → GOOGLE_CLIENT_ID=...</div>
              </div>
            </div>
          )}

          <div className="relative flex items-center py-1">
            <div className="flex-1 border-t border-zinc-800" />
            <span className="px-3 text-[11px] uppercase tracking-wider text-zinc-500">or</span>
            <div className="flex-1 border-t border-zinc-800" />
          </div>

          <button
            type="button"
            onClick={() => onContinueGuest?.()}
            className="flex w-full items-center justify-center gap-2 rounded-full border border-zinc-700 bg-zinc-950 px-4 py-2.5 text-xs font-medium text-zinc-200 transition-colors hover:border-zinc-600 hover:bg-zinc-900"
          >
            <UserCheck className="h-4 w-4 text-emerald-400" />
            Continue in Local Guest Mode
          </button>
        </div>
      </div>
    </div>
  )
}
