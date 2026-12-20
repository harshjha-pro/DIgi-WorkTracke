import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowLeft, CheckCircle2, Eye, EyeOff, KeyRound, Mail, ShieldCheck } from 'lucide-react'
import { loginWithEmail, requestPasswordResetOtp, resetPasswordWithOtp, setupFirstAdmin } from '../lib/actions'
import { useStore } from '../ui/kit'

type AuthView = 'login' | 'forgot-email' | 'forgot-otp'

export default function Login() {
  const store = useStore()
  const nav = useNavigate()

  const [view, setView] = useState<AuthView>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPw, setShowPw] = useState(false)

  const [setupName, setSetupName] = useState('')
  const [setupOrg, setSetupOrg] = useState('Digifluence')
  const [setupConfirm, setSetupConfirm] = useState('')

  const [otp, setOtp] = useState('')
  const [previewOtp, setPreviewOtp] = useState<string | null>(null)
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')

  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [notice, setNotice] = useState('')

  const employees = store.all('employees')
  const needsSetup = employees.length === 0

  const handleLogin = async (ev: FormEvent) => {
    ev.preventDefault()
    setErr('')
    setNotice('')
    setBusy(true)
    try {
      const emp = await loginWithEmail(email, password)
      nav(emp.role === 'admin' ? '/admin' : '/')
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Unable to sign in.')
    } finally {
      setBusy(false)
    }
  }

  const handleSetupAdmin = async (ev: FormEvent) => {
    ev.preventDefault()
    setErr('')
    setNotice('')
    if (password !== setupConfirm) {
      setErr('Passwords do not match.')
      return
    }
    setBusy(true)
    try {
      await setupFirstAdmin({ name: setupName, email, password, orgName: setupOrg })
      nav('/admin')
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Unable to create admin account.')
    } finally {
      setBusy(false)
    }
  }

  const handleSendOtp = async (ev: FormEvent) => {
    ev.preventDefault()
    setErr('')
    setNotice('')
    setBusy(true)
    try {
      const res = await requestPasswordResetOtp(email)
      setPreviewOtp(res.otp)
      setOtp('')
      setNewPassword('')
      setConfirmPassword('')
      setNotice(`A 6-digit OTP has been sent for ${res.email} (valid for ${res.expiresInMinutes} min).`)
      setView('forgot-otp')
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Unable to send OTP.')
    } finally {
      setBusy(false)
    }
  }

  const handleResetPassword = async (ev: FormEvent) => {
    ev.preventDefault()
    setErr('')
    if (newPassword !== confirmPassword) {
      setErr('Passwords do not match.')
      return
    }
    setBusy(true)
    try {
      await resetPasswordWithOtp(email, otp, newPassword)
      setPassword('')
      setOtp('')
      setPreviewOtp(null)
      setNewPassword('')
      setConfirmPassword('')
      setNotice('Password updated successfully. Sign in with your new password.')
      setView('login')
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Unable to reset password.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex min-h-dvh items-center justify-center bg-[#E8ECF2] p-4 sm:p-6">
      <div className="grid w-full max-w-[960px] overflow-hidden rounded-[24px] border border-[#CBD5E1]/70 bg-white shadow-[0_24px_60px_rgba(15,23,42,0.12)] md:grid-cols-2">
        {/* Left Artistic Welcome Panel */}
        <div className="relative flex min-h-[240px] flex-col justify-between overflow-hidden bg-[#051338] p-7 text-white sm:p-10 md:min-h-[580px]">
          <img
            src="/login-welcome-art.jpg"
            alt="Digifluence welcome landscape"
            className="absolute inset-0 h-full w-full object-cover object-center"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-[#040E2D]/70 via-[#040E2D]/15 to-[#040E2D]/50" />

          <div className="relative z-10 flex items-center gap-3">
            <img
              src="/dfologo1_opt.webp"
              alt="Digifluence Logo"
              width={128}
              height={128}
              className="h-8 w-8 shrink-0 object-contain"
            />
            <div className="leading-tight">
              <div className="text-[15px] font-bold tracking-tight text-white">Digifluence</div>
              <div className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[#FBBF24]">
                Work Tracker
              </div>
            </div>
          </div>

          <div className="relative z-10 my-auto py-8 text-center md:text-left">
            <h1 className="text-[28px] font-semibold tracking-[0.28em] text-white drop-shadow-sm sm:text-[34px]">
              WELCOME
            </h1>
            <p className="mt-2 max-w-xs text-xs leading-relaxed text-white/80 sm:text-[13px]">
              Daily check-ins, project hours, and team operations in one workspace.
            </p>
          </div>

          <div className="relative z-10 hidden text-xs text-white/65 md:block">
            Digifluence Online · Team Operations Portal
          </div>
        </div>

        {/* Right Clean Login / Forgot OTP Panel */}
        <div className="flex flex-col justify-center bg-white p-7 sm:p-12">
          <div className="mx-auto w-full max-w-[340px]">
            <div className="mb-7 flex items-center justify-center gap-2.5 md:justify-start">
              <img
                src="/dfologo1_opt.webp"
                alt="Digifluence Logo"
                width={128}
                height={128}
                className="brand-logo-img h-7 w-7 shrink-0 object-contain"
              />
              <div className="leading-tight">
                <span className="text-sm font-bold tracking-tight text-[#0F172A]">Digifluence </span>
                <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[#2563EB]">
                  Work Tracker
                </span>
              </div>
            </div>

            {needsSetup && (
              <>
                <div className="inline-flex items-center gap-1.5 rounded-full bg-[#EFF6FF] px-2.5 py-1 text-[11px] font-semibold text-[#1D4ED8]">
                  <ShieldCheck size={13} /> First-Run Admin Setup
                </div>
                <h2 className="mt-2.5 text-center text-[24px] font-bold tracking-tight text-[#0F172A] md:text-left">
                  Create Admin Account
                </h2>
                <p className="mt-1 text-center text-xs leading-relaxed text-[#64748B] md:text-left">
                  Fresh database connected with zero dummy data. Create your primary Admin account to begin.
                </p>

                <form onSubmit={handleSetupAdmin} className="mt-5 space-y-4" noValidate>
                  <div>
                    <label htmlFor="setup-org" className="block text-xs font-medium text-[#64748B]">
                      Organization Name
                    </label>
                    <input
                      id="setup-org"
                      type="text"
                      value={setupOrg}
                      onChange={(e) => { setSetupOrg(e.target.value); setErr('') }}
                      placeholder="Digifluence"
                      className="input-underline mt-1 w-full border-b border-[#CBD5E1] bg-transparent py-2 text-[15px] text-[#0F172A] placeholder-[#94A3B8] transition"
                    />
                  </div>
                  <div>
                    <label htmlFor="setup-name" className="block text-xs font-medium text-[#64748B]">
                      Admin Full Name
                    </label>
                    <input
                      id="setup-name"
                      type="text"
                      value={setupName}
                      onChange={(e) => { setSetupName(e.target.value); setErr('') }}
                      placeholder="Your full name"
                      className="input-underline mt-1 w-full border-b border-[#CBD5E1] bg-transparent py-2 text-[15px] text-[#0F172A] placeholder-[#94A3B8] transition"
                    />
                  </div>
                  <div>
                    <label htmlFor="setup-email" className="block text-xs font-medium text-[#64748B]">
                      Admin Work Email
                    </label>
                    <input
                      id="setup-email"
                      type="email"
                      value={email}
                      onChange={(e) => { setEmail(e.target.value); setErr('') }}
                      placeholder="admin@digifluence.in"
                      className="input-underline mt-1 w-full border-b border-[#CBD5E1] bg-transparent py-2 text-[15px] text-[#0F172A] placeholder-[#94A3B8] transition"
                    />
                  </div>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label htmlFor="setup-pw" className="block text-xs font-medium text-[#64748B]">
                        Password
                      </label>
                      <input
                        id="setup-pw"
                        type="password"
                        value={password}
                        onChange={(e) => { setPassword(e.target.value); setErr('') }}
                        placeholder="Min 6 characters"
                        className="input-underline mt-1 w-full border-b border-[#CBD5E1] bg-transparent py-2 text-[15px] text-[#0F172A] placeholder-[#94A3B8] transition"
                      />
                    </div>
                    <div>
                      <label htmlFor="setup-confirm" className="block text-xs font-medium text-[#64748B]">
                        Confirm Password
                      </label>
                      <input
                        id="setup-confirm"
                        type="password"
                        value={setupConfirm}
                        onChange={(e) => { setSetupConfirm(e.target.value); setErr('') }}
                        placeholder="Repeat password"
                        className="input-underline mt-1 w-full border-b border-[#CBD5E1] bg-transparent py-2 text-[15px] text-[#0F172A] placeholder-[#94A3B8] transition"
                      />
                    </div>
                  </div>

                  {err && (
                    <div role="alert" className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 text-xs font-medium text-[#991B1B]">
                      {err}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full cursor-pointer rounded-full bg-[#071B4B] py-3 text-[15px] font-semibold text-white shadow-sm transition hover:bg-[#0D2766] disabled:opacity-50"
                  >
                    {busy ? 'Creating Workspace…' : 'Create Admin & Start'}
                  </button>
                </form>
              </>
            )}

            {!needsSetup && view === 'login' && (
              <>
                <h2 className="text-center text-[28px] font-bold tracking-tight text-[#0F172A] md:text-left">
                  Login
                </h2>

                {notice && (
                  <div className="mt-4 flex items-start gap-2 rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] px-3.5 py-2.5 text-xs font-medium text-[#065F46]">
                    <CheckCircle2 size={15} className="mt-0.5 shrink-0" />
                    <span>{notice}</span>
                  </div>
                )}

                <form onSubmit={handleLogin} className="mt-7 space-y-6" noValidate>
                  <div>
                    <label htmlFor="login-email" className="block text-xs font-medium text-[#64748B]">
                      Email
                    </label>
                    <input
                      id="login-email"
                      type="email"
                      autoComplete="email"
                      value={email}
                      onChange={(e) => { setEmail(e.target.value); setErr('') }}
                      placeholder="name@digifluence.com"
                      className="input-underline mt-1 w-full border-b border-[#CBD5E1] bg-transparent py-2 text-[15px] text-[#0F172A] placeholder-[#94A3B8] transition"
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <label htmlFor="login-password" className="block text-xs font-medium text-[#64748B]">
                        Password
                      </label>
                      <button
                        type="button"
                        onClick={() => { setErr(''); setNotice(''); setView('forgot-email') }}
                        className="cursor-pointer text-xs font-semibold text-[#071B4B] transition hover:text-[#2563EB] hover:underline"
                      >
                        Forgot password?
                      </button>
                    </div>
                    <div className="relative mt-1">
                      <input
                        id="login-password"
                        type={showPw ? 'text' : 'password'}
                        autoComplete="current-password"
                        value={password}
                        onChange={(e) => { setPassword(e.target.value); setErr('') }}
                        placeholder="Enter password"
                        className="input-underline w-full border-b border-[#CBD5E1] bg-transparent py-2 pr-9 text-[15px] text-[#0F172A] placeholder-[#94A3B8] transition"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPw((v) => !v)}
                        aria-label={showPw ? 'Hide password' : 'Show password'}
                        className="absolute right-0 top-1/2 -translate-y-1/2 cursor-pointer p-1.5 text-[#64748B] hover:text-[#0F172A]"
                      >
                        {showPw ? <EyeOff size={16} /> : <Eye size={16} />}
                      </button>
                    </div>
                  </div>

                  {err && (
                    <div role="alert" className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 text-xs font-medium text-[#991B1B]">
                      {err}
                    </div>
                  )}

                  <button
                    type="submit"
                    className="w-full cursor-pointer rounded-full bg-[#071B4B] py-3 text-[15px] font-semibold text-white shadow-sm transition hover:bg-[#0D2766] active:scale-[0.99]"
                  >
                    Login
                  </button>
                </form>
              </>
            )}

            {!needsSetup && view === 'forgot-email' && (
              <>
                <h2 className="text-center text-[24px] font-bold tracking-tight text-[#0F172A] md:text-left">
                  Forgot Password
                </h2>
                <p className="mt-1.5 text-center text-xs leading-relaxed text-[#64748B] md:text-left">
                  Enter your registered work email to receive a 6-digit verification OTP.
                </p>

                <form onSubmit={handleSendOtp} className="mt-7 space-y-6" noValidate>
                  <div>
                    <label htmlFor="forgot-email" className="block text-xs font-medium text-[#64748B]">
                      Work Email
                    </label>
                    <div className="relative mt-1">
                      <input
                        id="forgot-email"
                        type="email"
                        autoComplete="email"
                        value={email}
                        onChange={(e) => { setEmail(e.target.value); setErr('') }}
                        placeholder="name@digifluence.com"
                        className="input-underline w-full border-b border-[#CBD5E1] bg-transparent py-2 pr-8 text-[15px] text-[#0F172A] placeholder-[#94A3B8] transition"
                      />
                      <Mail size={16} className="pointer-events-none absolute right-1 top-1/2 -translate-y-1/2 text-[#94A3B8]" />
                    </div>
                  </div>

                  {err && (
                    <div role="alert" className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 text-xs font-medium text-[#991B1B]">
                      {err}
                    </div>
                  )}

                  <button
                    type="submit"
                    className="w-full cursor-pointer rounded-full bg-[#071B4B] py-3 text-[15px] font-semibold text-white shadow-sm transition hover:bg-[#0D2766] active:scale-[0.99]"
                  >
                    Send OTP
                  </button>

                  <button
                    type="button"
                    onClick={() => { setErr(''); setNotice(''); setView('login') }}
                    className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 text-xs font-semibold text-[#64748B] transition hover:text-[#0F172A]"
                  >
                    <ArrowLeft size={14} /> Back to Login
                  </button>
                </form>
              </>
            )}

            {!needsSetup && view === 'forgot-otp' && (
              <>
                <h2 className="text-center text-[24px] font-bold tracking-tight text-[#0F172A] md:text-left">
                  Reset with Email OTP
                </h2>
                <p className="mt-1.5 text-center text-xs leading-relaxed text-[#64748B] md:text-left">
                  Enter the 6-digit OTP sent to <span className="font-semibold text-[#0F172A]">{email}</span> and choose a new password.
                </p>

                {previewOtp && (
                  <div className="mt-4 rounded-xl border border-[#FED7AA] bg-[#FFF7ED] px-3.5 py-2.5 text-xs text-[#9A3412]">
                    <div className="font-semibold">Email OTP Preview (Local Mode)</div>
                    <div className="mt-0.5">
                      Code: <span className="font-mono-num rounded bg-white px-1.5 py-0.5 text-sm font-bold tracking-widest text-[#071B4B]">{previewOtp}</span>
                    </div>
                  </div>
                )}

                <form onSubmit={handleResetPassword} className="mt-5 space-y-5" noValidate>
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <label htmlFor="reset-otp" className="block text-xs font-medium text-[#64748B]">
                        6-Digit OTP
                      </label>
                      <button
                        type="button"
                        onClick={async () => {
                          setErr('')
                          try {
                            const res = await requestPasswordResetOtp(email)
                            setPreviewOtp(res.otp)
                            setNotice(`New OTP sent for ${res.email}.`)
                          } catch (e) {
                            setErr(e instanceof Error ? e.message : 'Unable to resend OTP.')
                          }
                        }}
                        className="cursor-pointer text-xs font-semibold text-[#071B4B] hover:underline"
                      >
                        Resend OTP
                      </button>
                    </div>
                    <div className="relative mt-1">
                      <input
                        id="reset-otp"
                        type="text"
                        inputMode="numeric"
                        maxLength={6}
                        value={otp}
                        onChange={(e) => { setOtp(e.target.value.replace(/\D/g, '').slice(0, 6)); setErr('') }}
                        placeholder="6-digit code"
                        className="input-underline font-mono-num w-full border-b border-[#CBD5E1] bg-transparent py-2 pr-8 text-[15px] tracking-[0.2em] text-[#0F172A] placeholder-[#94A3B8] transition"
                      />
                      <KeyRound size={15} className="pointer-events-none absolute right-1 top-1/2 -translate-y-1/2 text-[#94A3B8]" />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="new-password" className="block text-xs font-medium text-[#64748B]">
                      New Password
                    </label>
                    <input
                      id="new-password"
                      type="password"
                      autoComplete="new-password"
                      value={newPassword}
                      onChange={(e) => { setNewPassword(e.target.value); setErr('') }}
                      placeholder="At least 4 characters"
                      className="input-underline mt-1 w-full border-b border-[#CBD5E1] bg-transparent py-2 text-[15px] text-[#0F172A] placeholder-[#94A3B8] transition"
                    />
                  </div>

                  <div>
                    <label htmlFor="confirm-password" className="block text-xs font-medium text-[#64748B]">
                      Confirm New Password
                    </label>
                    <input
                      id="confirm-password"
                      type="password"
                      autoComplete="new-password"
                      value={confirmPassword}
                      onChange={(e) => { setConfirmPassword(e.target.value); setErr('') }}
                      placeholder="Re-enter password"
                      className="input-underline mt-1 w-full border-b border-[#CBD5E1] bg-transparent py-2 text-[15px] text-[#0F172A] placeholder-[#94A3B8] transition"
                    />
                  </div>

                  {err && (
                    <div role="alert" className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 text-xs font-medium text-[#991B1B]">
                      {err}
                    </div>
                  )}

                  <button
                    type="submit"
                    className="w-full cursor-pointer rounded-full bg-[#047857] py-3 text-[15px] font-semibold text-white shadow-sm transition hover:bg-[#065F46] active:scale-[0.99]"
                  >
                    Reset Password
                  </button>

                  <button
                    type="button"
                    onClick={() => { setErr(''); setNotice(''); setView('login') }}
                    className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 text-xs font-semibold text-[#64748B] transition hover:text-[#0F172A]"
                  >
                    <ArrowLeft size={14} /> Back to Login
                  </button>
                </form>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
