import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { Eye, EyeOff, Lock, Mail, Moon, RefreshCw, Sun, WifiOff } from 'lucide-react'
import { Button, Field, Input, useStore } from '../ui/kit'
import { loginWithEmail } from '../lib/actions'
import { seed } from '../lib/seed'

function useThemeToggle() {
  const [dark, setDark] = useState(() => document.documentElement.getAttribute('data-theme') === 'dark')
  const toggle = (next: boolean) => {
    setDark(next)
    if (next) {
      document.documentElement.setAttribute('data-theme', 'dark')
      localStorage.setItem('wt-theme', 'dark')
    } else {
      document.documentElement.removeAttribute('data-theme')
      localStorage.setItem('wt-theme', 'light')
    }
  }
  return { dark, toggle }
}

export default function Login() {
  const store = useStore()
  const nav = useNavigate()
  const { dark, toggle } = useThemeToggle()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPass, setShowPass] = useState(false)
  const [remember, setRemember] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  const submit = (ev: FormEvent) => {
    ev.preventDefault()
    setError(null)
    setLoading(true)
    try {
      const emp = loginWithEmail(email, password)
      if (!remember) {
        // Keep session active for current tab; cleared on explicit logout
      }
      nav(emp.role === 'admin' ? '/admin' : '/', { replace: true })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in. Check your credentials.')
    } finally {
      setLoading(false)
    }
  }

  if (store.status.needsFirstSync) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-[var(--canvas)] p-6">
        <div className="w-full max-w-md rounded-[40px] bg-[var(--panel)] p-8 text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-[var(--tile)] text-[var(--muted)]">
            <WifiOff size={22} />
          </div>
          <h1 className="text-[22px] font-medium text-[var(--ink)]">Connect to sign in</h1>
          <p className="mt-1.5 text-sm text-[var(--muted)]">
            The first sign-in on a device needs an internet connection. After that, you can log work offline.
          </p>
          {store.status.error && <p className="mt-3 text-xs font-medium text-[var(--low-fg)]">{store.status.error}</p>}
          <Button className="mt-6" icon={<RefreshCw size={16} />} onClick={() => void store.retryFirstSync(seed)}>
            Retry connection
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="relative flex min-h-dvh items-center justify-center bg-[var(--canvas)] px-4 py-8 sm:p-6">
      {/* Top-right theme pill */}
      <div className="fixed right-5 top-5 z-20 flex items-center gap-1 rounded-full border border-[var(--border-soft)] bg-[var(--panel)] p-1 shadow-[var(--shadow-card)]">
        <button
          type="button"
          onClick={() => toggle(false)}
          aria-label="Light mode"
          aria-pressed={!dark}
          className={`flex h-8 w-8 items-center justify-center rounded-full transition ${!dark ? 'bg-[var(--card)] text-[var(--ink)] shadow-sm' : 'text-[var(--muted)] hover:text-[var(--ink)]'}`}
        >
          <Sun size={15} />
        </button>
        <button
          type="button"
          onClick={() => toggle(true)}
          aria-label="Dark mode"
          aria-pressed={dark}
          className={`flex h-8 w-8 items-center justify-center rounded-full transition ${dark ? 'bg-[var(--tile)] text-[var(--ink)] shadow-sm' : 'text-[var(--muted)] hover:text-[var(--ink)]'}`}
        >
          <Moon size={15} />
        </button>
      </div>

      {/* Main Paper & Sage Auth Panel */}
      <div className="w-full max-w-[460px] rounded-[40px] bg-[var(--panel)] p-5 sm:p-8 anim-in">
        {/* Brand Header */}
        <div className="mb-6 flex items-center justify-between px-1">
          <div className="flex items-center gap-3">
            <img
              src="/dfologo1_opt.webp"
              alt="Digifluence Logo"
              width={128}
              height={128}
              className="brand-logo-img h-9 w-9 shrink-0 object-contain"
            />
            <div>
              <div className="text-[18px] font-semibold leading-tight text-[var(--ink)]">Digifluence</div>
              <div className="text-[13px] text-[var(--muted)]">Work Tracker</div>
            </div>
          </div>
          <span className="rounded-[8px] bg-[var(--medium-bg)] px-2.5 py-1 text-xs font-semibold text-[var(--medium-fg)]">
            Workspace
          </span>
        </div>

        {/* Inner Card */}
        <div className="rounded-[16px] border border-[var(--border-soft)] bg-[var(--card)] p-6 shadow-[var(--shadow-card)] sm:p-7">
          <h1 className="text-[24px] font-semibold leading-tight tracking-[-0.015em] text-[var(--ink)]">
            Sign in to your account
          </h1>
          <p className="mt-1.5 text-[14px] text-[var(--muted)]">
            Track project hours, stages, and team deliverables in one place.
          </p>

          {error && (
            <div
              role="alert"
              className="mt-4 rounded-[12px] border border-[var(--low-border)] bg-[var(--low-bg)] px-3.5 py-2.5 text-[13px] font-medium text-[var(--low-fg)]"
            >
              {error}
            </div>
          )}

          <form onSubmit={submit} className="mt-5 space-y-4" noValidate>
            <Field label="Work email" required>
              <div className="relative">
                <Mail size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--muted)]" />
                <Input
                  type="email"
                  autoComplete="email"
                  placeholder="name@digifluence.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="pl-10"
                  required
                />
              </div>
            </Field>

            <Field label="Password" required>
              <div className="relative">
                <Lock size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--muted)]" />
                <Input
                  type={showPass ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="pl-10 pr-11"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPass((v) => !v)}
                  aria-label={showPass ? 'Hide password' : 'Show password'}
                  className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-[var(--muted)] transition hover:bg-[var(--tile)] hover:text-[var(--ink)]"
                >
                  {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </Field>

            <div className="flex items-center justify-between pt-0.5 text-[13px]">
              <label className="flex cursor-pointer items-center gap-2 text-[var(--muted)] select-none">
                <input
                  type="checkbox"
                  checked={remember}
                  onChange={(e) => setRemember(e.target.checked)}
                  className="h-4 w-4 rounded border-[var(--border-soft)] accent-[var(--brand-btn)]"
                />
                Keep me signed in
              </label>
              <span className="text-[12px] text-[var(--muted-2)]">Contact admin for access</span>
            </div>

            <Button type="submit" block size="lg" disabled={loading} className="mt-2">
              {loading ? 'Signing in…' : 'Sign in'}
            </Button>
          </form>
        </div>

        <p className="mt-4 text-center text-[12px] text-[var(--muted)]">
          Protected workspace · Offline-ready sync
        </p>
      </div>
    </div>
  )
}
