import { useEffect, useState, useSyncExternalStore, type ReactNode, type ButtonHTMLAttributes, type InputHTMLAttributes, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowLeft, Check, ChevronLeft, ChevronRight, X, Inbox, AlertTriangle } from 'lucide-react'
import { store } from '../lib/db'

/** Re-render whenever the store changes. */
export function useStore() {
  useSyncExternalStore(store.subscribe, store.getVersion)
  return store
}

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ')

// ---------- layout primitives ----------
export function Page({ title, subtitle, back, actions, children, icon }: { title: string; subtitle?: string; back?: string | boolean; actions?: ReactNode; children: ReactNode; icon?: ReactNode }) {
  const nav = useNavigate()
  return (
    <div className="w-full px-4 pt-4 pb-24 anim-in sm:px-6 sm:pt-5 lg:px-8 md:pb-12">
      {back && (
        <button
          type="button"
          onClick={() => (typeof back === 'string' ? nav(back) : nav(-1))}
          className="mb-3 inline-flex cursor-pointer items-center gap-1.5 rounded-[10px] border border-[var(--border-soft)] bg-[var(--card)] px-2.5 py-1 text-xs font-medium text-[var(--ink)] transition hover:border-[var(--border-hover)] hover:bg-[var(--tile)]"
        >
          <ArrowLeft size={14} /> Back
        </button>
      )}
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-2.5">
          {icon && <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-[12px] border border-[var(--border-soft)] bg-[var(--tile)] text-[var(--ink)]">{icon}</div>}
          <div className="min-w-0">
            <h1 className="text-[22px] font-semibold leading-tight tracking-[-0.015em] text-[var(--ink)] sm:text-[26px]">{title}</h1>
            {subtitle && <p className="mt-0.5 text-[14px] text-[var(--muted)]">{subtitle}</p>}
          </div>
        </div>
        {actions && <div className="flex max-w-full flex-wrap items-center gap-2">{actions}</div>}
      </div>
      {children}
    </div>
  )
}

export function Card({ children, className, title, action, pad = true }: { children: ReactNode; className?: string; title?: ReactNode; action?: ReactNode; pad?: boolean }) {
  return (
    <section className={cx('min-w-0 rounded-[16px] border border-[var(--border-soft)] bg-[var(--card)] shadow-[var(--shadow-card)] transition-colors', pad && 'p-4 sm:p-5', className)}>
      {(title || action) && (
        <div className={cx('mb-3 flex flex-wrap items-center justify-between gap-2', !pad && 'px-4 pt-4 sm:px-5 sm:pt-5')}>
          <h2 className="text-[16px] font-semibold text-[var(--ink)]">{title}</h2>
          {action}
        </div>
      )}
      {children}
    </section>
  )
}

export type BtnVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'success' | 'warning' | 'outline'
export function Button({ variant = 'primary', size = 'md', className, icon, children, block, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: BtnVariant; size?: 'sm' | 'md' | 'lg'; icon?: ReactNode; block?: boolean }) {
  const v: Record<BtnVariant, string> = {
    primary: 'bg-[var(--brand-btn)] text-[var(--ink-on-action)] border border-transparent hover:bg-[var(--brand-btn-hover)] shadow-xs',
    success: 'bg-[var(--emerald-btn)] text-white border border-transparent hover:bg-[var(--emerald-btn-hover)] shadow-xs',
    warning: 'bg-[var(--orange-bg)] text-[var(--orange-fg)] border border-[var(--orange-border)] hover:bg-[var(--orange-btn)] hover:text-white hover:border-[var(--orange-btn)]',
    danger: 'bg-[var(--low-bg)] text-[var(--low-fg)] border border-[var(--low-border)] hover:bg-[var(--red-btn)] hover:text-white hover:border-[var(--red-btn)]',
    secondary: 'bg-[var(--panel)] text-[var(--ink)] border border-[var(--border-hover)] hover:bg-[var(--tile)] hover:border-[var(--ink-soft)]/30 shadow-2xs',
    outline: 'bg-[var(--card)] text-[var(--ink)] border border-[var(--border-hover)] hover:bg-[var(--tile)] hover:border-[var(--brand-btn)]/45',
    ghost: 'bg-[var(--tile)]/55 text-[var(--ink)] border border-[var(--border-soft)] hover:border-[var(--border-hover)] hover:bg-[var(--tile)]',
  }
  const s = { sm: 'min-h-9 px-3.5 py-1.5 text-[13px] rounded-[10px]', md: 'min-h-10 px-4 py-2 text-[14px] rounded-[10px]', lg: 'min-h-11 px-5 py-2.5 text-[15px] rounded-[10px]' }[size]
  return (
    <button type="button" {...rest} className={cx('inline-flex cursor-pointer items-center justify-center gap-2 whitespace-nowrap font-medium transition active:scale-[.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-btn)] disabled:cursor-not-allowed disabled:opacity-45', v[variant], s, block && 'w-full', className)}>
      {icon}
      {children}
    </button>
  )
}

export function Field({ label, required, hint, error, children, className, asGroup }: { label?: ReactNode; required?: boolean; hint?: ReactNode; error?: string | null; children: ReactNode; className?: string; asGroup?: boolean }) {
  const inner = (
    <>
      {label && (
        <span className="mb-1.5 block text-[13px] font-medium text-[var(--ink)]">
          {label} {required && <span className="text-[var(--low-fg)]">*</span>}
        </span>
      )}
      {children}
      {hint && <span className="mt-1 block text-xs text-[var(--muted)]">{hint}</span>}
      {error && <span className="mt-1 block text-xs font-medium text-[var(--low-fg)]">{error}</span>}
    </>
  )
  return asGroup
    ? <div role="group" aria-label={typeof label === 'string' ? label : undefined} className={cx('block', className)}>{inner}</div>
    : <label className={cx('block', className)}>{inner}</label>
}

const wOf = (c?: string) => (c && /(^|\s)!?w-/.test(c) ? '' : 'w-full')
const inputCls = 'rounded-[10px] border border-[var(--border-soft)] bg-[var(--tile)] px-3.5 text-[14px] text-[var(--ink)] outline-none transition placeholder:text-[var(--muted-2)] focus:border-[var(--brand-btn)] focus:bg-[var(--card)] focus:ring-2 focus:ring-[var(--brand-btn)]/15 disabled:opacity-50'

export function Input(p: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...p} className={cx(inputCls, wOf(p.className), 'h-10', p.className)} />
}
export function Select({ children, ...p }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select {...p} className={cx(inputCls, wOf(p.className), 'h-10 appearance-none bg-[url("data:image/svg+xml;utf8,<svg xmlns=%27http://www.w3.org/2000/svg%27 width=%2712%27 height=%2712%27 viewBox=%270 0 24 24%27 fill=%27none%27 stroke=%27%2364748B%27 stroke-width=%272.2%27><path d=%27m6 9 6 6 6-6%27/></svg>")] bg-[length:14px] bg-[right_12px_center] bg-no-repeat pr-9', p.className)}>
      {children}
    </select>
  )
}
export function Textarea(p: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea rows={3} {...p} className={cx(inputCls, wOf(p.className), 'py-2.5', p.className)} />
}

export function Segmented<T extends string>({ value, onChange, options, className, size = 'md' }: { value: T; onChange: (v: T) => void; options: (T | { value: T; label: ReactNode })[]; className?: string; size?: 'sm' | 'md' }) {
  return (
    <div className={cx('flex flex-wrap gap-2', className)}>
      {options.map((o) => {
        const val = typeof o === 'string' ? o : o.value
        const label = typeof o === 'string' ? o : o.label
        const on = val === value
        return (
          <button type="button" key={val} onClick={() => onChange(val)}
            className={cx('cursor-pointer rounded-[10px] border font-medium transition active:scale-[.98]', size === 'sm' ? 'h-9 px-3 text-[13px]' : 'h-10 px-4 text-[14px]', on ? 'border-[var(--brand-btn)] bg-[var(--brand-btn)] text-[var(--ink-on-action)] shadow-2xs' : 'border-[var(--border-soft)] bg-[var(--card)] text-[var(--ink)] hover:bg-[var(--tile)] hover:border-[var(--border-hover)]')}>
            {label}
          </button>
        )
      })}
    </div>
  )
}

export function Tabs<T extends string>({ value, onChange, tabs }: { value: T; onChange: (v: T) => void; tabs: { value: T; label: ReactNode }[] }) {
  return (
    <div role="tablist" className="no-scrollbar mb-4 flex gap-1.5 overflow-x-auto border-b border-[var(--border-soft)] pb-2">
      {tabs.map((t) => {
        const active = value === t.value
        return (
          <button type="button" role="tab" aria-selected={active} key={t.value} onClick={() => onChange(t.value)}
            className={cx('shrink-0 cursor-pointer rounded-[10px] border px-3.5 py-2 text-[14px] font-medium transition', active ? 'border-[var(--medium-border)] bg-[var(--medium-bg)] font-semibold text-[var(--medium-fg)]' : 'border-transparent text-[var(--muted)] hover:border-[var(--border-soft)] hover:bg-[var(--tile)] hover:text-[var(--ink)]')}>
            {t.label}
          </button>
        )
      })}
    </div>
  )
}

export type PillTone = 'orange' | 'red' | 'green' | 'amber' | 'indigo' | 'muted' | 'sky' | 'violet' | (string & {})

const PILL: Record<string, string> = {
  orange: 'bg-[var(--orange-bg)] text-[var(--orange-fg)] border border-[var(--orange-border)]',
  red: 'bg-[var(--low-bg)] text-[var(--low-fg)] border border-[var(--low-border)]',
  green: 'bg-[var(--high-bg)] text-[var(--high-fg)] border border-[var(--high-border)]',
  amber: 'bg-[var(--warn-bg)] text-[var(--warn-fg)] border border-[var(--warn-border)]',
  indigo: 'bg-[var(--medium-bg)] text-[var(--medium-fg)] border border-[var(--medium-border)]',
  sky: 'bg-[var(--medium-bg)] text-[var(--medium-fg)] border border-[var(--medium-border)]',
  violet: 'bg-[var(--medium-bg)] text-[var(--medium-fg)] border border-[var(--medium-border)]',
  muted: 'bg-[var(--tile)] text-[var(--muted)] border border-[var(--border-soft)]',
  Pending: 'bg-[var(--orange-bg)] text-[var(--orange-fg)] border border-[var(--orange-border)]',
  Approved: 'bg-[var(--high-bg)] text-[var(--high-fg)] border border-[var(--high-border)]',
  Rejected: 'bg-[var(--low-bg)] text-[var(--low-fg)] border border-[var(--low-border)]',
  Open: 'bg-[var(--medium-bg)] text-[var(--medium-fg)] border border-[var(--medium-border)]',
  'In Progress': 'bg-[var(--medium-bg)] text-[var(--medium-fg)] border border-[var(--medium-border)]',
  Resolved: 'bg-[var(--high-bg)] text-[var(--high-fg)] border border-[var(--high-border)]',
  Closed: 'bg-[var(--tile)] text-[var(--muted)] border border-[var(--border-soft)]',
  Active: 'bg-[var(--high-bg)] text-[var(--high-fg)] border border-[var(--high-border)]',
  Offboarded: 'bg-[var(--tile)] text-[var(--muted)] border border-[var(--border-soft)]',
  Archived: 'bg-[var(--tile)] text-[var(--muted)] border border-[var(--border-soft)]',
  'On Track': 'bg-[var(--high-bg)] text-[var(--high-fg)] border border-[var(--high-border)]',
  'At Risk': 'bg-[var(--warn-bg)] text-[var(--warn-fg)] border border-[var(--warn-border)]',
  'Over Budget': 'bg-[var(--low-bg)] text-[var(--low-fg)] border border-[var(--low-border)]',
  Completed: 'bg-[var(--high-bg)] text-[var(--high-fg)] border border-[var(--high-border)]',
  Locked: 'bg-[var(--tile)] text-[var(--muted)] border border-[var(--border-soft)]',
  'Pending Sync': 'bg-[var(--orange-bg)] text-[var(--orange-fg)] border border-[var(--orange-border)]',
  High: 'bg-[var(--high-bg)] text-[var(--high-fg)] border border-[var(--high-border)]',
  Medium: 'bg-[var(--medium-bg)] text-[var(--medium-fg)] border border-[var(--medium-border)]',
  Low: 'bg-[var(--low-bg)] text-[var(--low-fg)] border border-[var(--low-border)]',
}
export function Pill({ children, tone }: { children: ReactNode; tone?: PillTone }) {
  const key = tone ?? (typeof children === 'string' ? children : '')
  return <span className={cx('inline-flex h-7 items-center gap-1.5 whitespace-nowrap rounded-[10px] px-2.5 text-[13px] font-medium', PILL[key] ?? 'border border-[var(--border-soft)] bg-[var(--tile)] text-[var(--ink)]')}>{children}</span>
}

const AV = ['#2563EB', '#059669', '#4F46E5', '#D97706', '#0891B2', '#E11D48', '#334155', '#7C3AED']
export function Avatar({ name, src, size = 36, className }: { name: string; src?: string; size?: number; className?: string }) {
  const initials = name.split(' ').map((p) => p[0]).slice(0, 2).join('').toUpperCase()
  const h = [...name].reduce((a, c) => a + c.charCodeAt(0), 0)
  if (src) {
    return (
      <img
        src={src}
        alt={name}
        width={size}
        height={size}
        className={cx('inline-block shrink-0 rounded-full border border-[var(--border-soft)] object-cover', className)}
        style={{ width: size, height: size }}
      />
    )
  }
  return (
    <span className={cx('inline-flex shrink-0 items-center justify-center rounded-full font-semibold text-white', className)}
      style={{ width: size, height: size, fontSize: size * 0.38, background: AV[h % AV.length] }}>
      {initials}
    </span>
  )
}

export function Empty({ title, text, icon, action }: { title: string; text?: string; icon?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center px-4 py-12 text-center">
      <div className="mb-3 flex h-16 w-16 items-center justify-center rounded-full bg-[var(--tile)] text-[var(--muted-2)]">{icon ?? <Inbox size={26} strokeWidth={1.6} />}</div>
      <p className="text-[16px] font-medium text-[var(--ink)]">{title}</p>
      {text && <p className="mt-1 max-w-xs text-[14px] text-[var(--muted)]">{text}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}

export function Stat({ icon, value, label, tone = 'brand', onClick }: { icon: ReactNode; value: ReactNode; label: string; tone?: 'brand' | 'violet' | 'green' | 'amber' | 'orange' | 'red' | 'sky'; onClick?: () => void }) {
  const t = {
    brand: 'bg-[var(--tile)] text-[var(--ink)]',
    violet: 'bg-[var(--medium-bg)] text-[var(--medium-fg)]',
    green: 'bg-[var(--high-bg)] text-[var(--high-fg)]',
    amber: 'bg-[var(--warn-bg)] text-[var(--warn-fg)]',
    orange: 'bg-[var(--orange-bg)] text-[var(--orange-fg)]',
    red: 'bg-[var(--low-bg)] text-[var(--low-fg)]',
    sky: 'bg-[var(--medium-bg)] text-[var(--medium-fg)]',
  }[tone]
  return (
    <button type="button" onClick={onClick} disabled={!onClick}
      className={cx('rounded-[20px] border border-[var(--border-soft)] bg-[var(--card)] p-4 text-left shadow-[var(--shadow-card)] transition disabled:cursor-default disabled:hover:translate-y-0', onClick && 'cursor-pointer hover:-translate-y-0.5 hover:border-[var(--border-hover)]')}>
      <div className="mb-3 flex items-center gap-2">
        <span className={cx('flex h-8 w-8 items-center justify-center rounded-[10px]', t)}>{icon}</span>
        <span className="text-[12px] text-[var(--muted-2)]">{label}</span>
      </div>
      <div className="font-mono-num text-[24px] font-medium leading-none text-[var(--ink)]">{value}</div>
    </button>
  )
}

export function Modal({ open, onClose, title, children, footer, wide }: { open: boolean; onClose: () => void; title: ReactNode; children: ReactNode; footer?: ReactNode; wide?: boolean }) {
  useEffect(() => {
    if (!open) return
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [open, onClose])
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center" role="dialog" aria-modal="true">
      <button type="button" aria-label="Close modal" onClick={onClose} className="fixed inset-0 cursor-default bg-black/40" />
      <div className={cx('anim-in relative z-10 flex max-h-[92vh] w-full flex-col rounded-t-[28px] border border-[var(--border-soft)] bg-[var(--card)] shadow-[var(--shadow-pop)] motion-reduce:animate-none sm:rounded-[28px]', wide ? 'sm:max-w-2xl' : 'sm:max-w-md')}>
        <div className="flex items-center justify-between border-b border-[var(--border-soft)] px-6 py-4">
          <h3 className="text-[18px] font-medium text-[var(--ink)]">{title}</h3>
          <button type="button" onClick={onClose} className="flex h-9 w-9 items-center justify-center rounded-full text-[var(--muted)] transition hover:bg-[var(--tile)] hover:text-[var(--ink)] motion-reduce:transition-none" aria-label="Close"><X size={18} /></button>
        </div>
        <div className="scroll-thin overflow-y-auto px-6 py-4">{children}</div>
        {footer && <div className="safe-b flex gap-3 border-t border-[var(--border-soft)] px-6 py-3.5">{footer}</div>}
      </div>
    </div>
  )
}

// ---------- toast & confirm ----------
type Toast = { id: number; text: string; tone: 'ok' | 'err' | 'warn' }
let toasts: Toast[] = []
const toastListeners = new Set<() => void>()
export function toast(text: string, tone: Toast['tone'] = 'ok') {
  const t = { id: Date.now() + Math.random(), text, tone }
  toasts = [...toasts, t]
  toastListeners.forEach((l) => l())
  setTimeout(() => {
    toasts = toasts.filter((x) => x.id !== t.id)
    toastListeners.forEach((l) => l())
  }, tone === 'err' ? 4500 : 3500)
}
export function Toaster() {
  const list = useSyncExternalStore((l) => { toastListeners.add(l); return () => toastListeners.delete(l) }, () => toasts)
  return (
    <div role="status" aria-live="polite" className="pointer-events-none fixed right-5 top-5 z-[60] flex flex-col items-end gap-2.5">
      {list.map((t) => (
        <div key={t.id} className="anim-in pointer-events-auto flex max-w-sm items-center gap-3 rounded-[16px] border border-[var(--border-soft)] bg-[var(--card)] p-3.5 shadow-[var(--shadow-toast)]">
          <span className={cx('flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-white', t.tone === 'ok' ? 'bg-[var(--emerald-btn)]' : t.tone === 'warn' ? 'bg-[var(--orange-btn)]' : 'bg-[var(--red-btn)]')}>
            {t.tone === 'ok' ? <Check size={15} strokeWidth={2.5} /> : <AlertTriangle size={14} />}
          </span>
          <div className="min-w-0">
            <div className={cx('text-[14px] font-semibold leading-tight', t.tone === 'ok' ? 'text-[var(--high-fg)]' : t.tone === 'warn' ? 'text-[var(--orange-fg)]' : 'text-[var(--low-fg)]')}>
              {t.tone === 'ok' ? 'Done' : t.tone === 'warn' ? 'Notice' : 'Error'}
            </div>
            <div className="text-[13px] text-[var(--muted)]">{t.text}</div>
          </div>
        </div>
      ))}
    </div>
  )
}
export function run(fn: () => void, ok?: string) {
  try {
    fn()
    if (ok) toast(ok)
    return true
  } catch (e) {
    toast((e as Error).message, 'err')
    return false
  }
}

export function Confirm({ open, title, text, confirmLabel = 'Confirm', danger, onConfirm, onClose, children }: { open: boolean; title: string; text: ReactNode; confirmLabel?: string; danger?: boolean; onConfirm: () => void; onClose: () => void; children?: ReactNode }) {
  return (
    <Modal open={open} onClose={onClose} title={title}
      footer={<><Button variant="secondary" block onClick={onClose}>Cancel</Button><Button variant={danger ? 'danger' : 'primary'} block onClick={onConfirm}>{confirmLabel}</Button></>}>
      <div className="text-[14px] text-[var(--muted)]">{text}</div>
      {children}
    </Modal>
  )
}

export function Pager({ page, pages, onPage, total, size }: { page: number; pages: number; onPage: (p: number) => void; total: number; size: number }) {
  if (total === 0) return null
  return (
    <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-[13px] text-[var(--muted)]">
      <span className="font-mono-num">Showing {Math.min(total, (page - 1) * size + 1)}–{Math.min(total, page * size)} of {total}</span>
      <div className="flex items-center gap-1.5">
        <button type="button" aria-label="Previous page" disabled={page <= 1} onClick={() => onPage(page - 1)} className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-[var(--border-soft)] bg-[var(--card)] text-[var(--ink)] transition hover:border-[var(--border-hover)] hover:bg-[var(--tile)] disabled:cursor-not-allowed disabled:opacity-35"><ChevronLeft size={16} /></button>
        <span className="font-mono-num rounded-[10px] bg-[var(--brand-btn)] px-2.5 py-1 text-xs font-semibold text-[var(--ink-on-action)]">{page}</span>
        <span className="font-mono-num">/ {pages}</span>
        <button type="button" aria-label="Next page" disabled={page >= pages} onClick={() => onPage(page + 1)} className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-[var(--border-soft)] bg-[var(--card)] text-[var(--ink)] transition hover:border-[var(--border-hover)] hover:bg-[var(--tile)] disabled:cursor-not-allowed disabled:opacity-35"><ChevronRight size={16} /></button>
      </div>
    </div>
  )
}
export function usePaged<T>(rows: T[], size = 10) {
  const [page, setPage] = useState(1)
  const pages = Math.max(1, Math.ceil(rows.length / size))
  const p = Math.min(page, pages)
  return { slice: rows.slice((p - 1) * size, p * size), pager: <Pager page={p} pages={pages} onPage={setPage} total={rows.length} size={size} />, setPage }
}

export function Row({ children, onClick, className }: { children: ReactNode; onClick?: () => void; className?: string }) {
  const cls = cx('flex w-full items-center gap-3 border-b border-[var(--border-soft)] px-1 py-3 text-left last:border-0', onClick && 'cursor-pointer transition hover:bg-[var(--tile)]/50 motion-reduce:transition-none', className)
  return onClick ? <button type="button" onClick={onClick} className={cls}>{children}</button> : <div className={cls}>{children}</div>
}

export function Info({ children, tone = 'blue', icon }: { children: ReactNode; tone?: 'blue' | 'amber' | 'orange' | 'red' | 'green'; icon?: ReactNode }) {
  const t = {
    blue: 'bg-[var(--medium-bg)] text-[var(--medium-fg)] border-[var(--medium-border)]',
    amber: 'bg-[var(--warn-bg)] text-[var(--warn-fg)] border-[var(--warn-border)]',
    orange: 'bg-[var(--orange-bg)] text-[var(--orange-fg)] border-[var(--orange-border)]',
    red: 'bg-[var(--low-bg)] text-[var(--low-fg)] border-[var(--low-border)]',
    green: 'bg-[var(--high-bg)] text-[var(--high-fg)] border-[var(--high-border)]',
  }[tone]
  return <div className={cx('flex items-start gap-2.5 rounded-[14px] border px-3.5 py-2.5 text-[13px]', t)}>{icon}<div className="min-w-0 flex-1">{children}</div></div>
}

export function Toggle({ checked, onChange, disabled }: { checked: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  return (
    <button type="button" role="switch" aria-checked={checked} disabled={disabled} onClick={() => onChange(!checked)}
      className={cx('relative h-6 w-11 shrink-0 cursor-pointer rounded-full transition disabled:cursor-not-allowed disabled:opacity-50', checked ? 'bg-[var(--brand-btn)]' : 'bg-[var(--muted-2)]/40')}>
      <span className={cx('absolute top-0.5 h-5 w-5 rounded-full bg-[var(--card)] shadow transition', checked ? 'left-[22px]' : 'left-0.5')} />
    </button>
  )
}

export function Progress({ value, color = 'var(--medium-fg)', className }: { value: number; color?: string; className?: string }) {
  const pct = Math.min(100, Math.max(0, Math.round(value * 100)))
  return (
    <div role="progressbar" aria-label="Progress" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} className={cx('h-2 overflow-hidden rounded-full bg-[var(--tile)]', className)}>
      <div className="h-full rounded-full transition-all motion-reduce:transition-none" style={{ width: `${pct}%`, background: color }} />
    </div>
  )
}

export function Drawer({
  open, onClose, title, subtitle, children, footer,
}: {
  open: boolean; onClose: () => void; title: ReactNode; subtitle?: ReactNode; children: ReactNode; footer?: ReactNode
}) {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true">
      <button type="button" aria-label="Close drawer" onClick={onClose} className="fixed inset-0 cursor-default bg-black/35" />
      <div
        className="anim-in relative z-10 flex h-full w-full max-w-[480px] flex-col border-l border-[var(--border-soft)] bg-[var(--panel)] shadow-[var(--shadow-pop)] motion-reduce:animate-none"
      >
        <div className="flex items-start justify-between gap-3 border-b border-[var(--border-soft)] px-5 py-4">
          <div className="min-w-0">
            <h2 className="truncate text-base font-semibold text-[var(--ink)]">{title}</h2>
            {subtitle && <div className="mt-0.5 text-xs text-[var(--muted)]">{subtitle}</div>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close details drawer"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--border-soft)] bg-[var(--card)] text-[var(--muted)] transition hover:border-[var(--border-hover)] hover:text-[var(--ink)] active:scale-[0.98] motion-reduce:transition-none"
          >
            <X size={16} />
          </button>
        </div>
        <div className="scroll-thin flex-1 overflow-y-auto p-5">{children}</div>
        {footer && <div className="border-t border-[var(--border-soft)] bg-[var(--card)] px-5 py-3.5">{footer}</div>}
      </div>
    </div>
  )
}

export function Sparkline({ points, color = 'var(--emerald)', width = 88, height = 28 }: { points: number[]; color?: string; width?: number; height?: number }) {
  if (!points.length) return null
  const min = Math.min(...points)
  const max = Math.max(...points)
  const span = max - min || 1
  const pad = 3
  const stepX = points.length > 1 ? (width - pad * 2) / (points.length - 1) : 0
  const coords = points.map((v, i) => {
    const x = pad + i * stepX
    const y = height - pad - ((v - min) / span) * (height - pad * 2)
    return `${x.toFixed(1)},${y.toFixed(1)}`
  })
  const last = coords[coords.length - 1].split(',')
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden="true" className="shrink-0 overflow-visible">
      <polyline fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" points={coords.join(' ')} />
      <circle cx={last[0]} cy={last[1]} r="2.75" fill={color} />
    </svg>
  )
}

export function StatusDot({ mode }: { mode: string }) {
  const m = mode.toLowerCase()
  const cfg = m.includes('home') || m === 'wfh'
    ? { color: 'var(--indigo)', label: 'Work From Home' }
    : m.includes('college')
      ? { color: 'var(--warn-fg)', label: 'College' }
      : m.includes('leave')
        ? { color: 'var(--muted-2)', label: 'On Leave' }
        : m.includes('missing') || m.includes('block')
          ? { color: 'var(--low-fg)', label: 'Missing / Blocked' }
          : { color: 'var(--emerald)', label: 'Office' }
  return <span title={cfg.label} aria-label={cfg.label} className="inline-block h-2 w-2 shrink-0 rounded-full" style={{ background: cfg.color }} />
}
