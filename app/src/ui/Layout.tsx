import { useMemo, useState, type ReactNode } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import {
  Home, CalendarDays, BarChart3, Trophy, LifeBuoy, MoreHorizontal, Bell, LayoutDashboard, Users, FolderKanban,
  Link2, Clock, Plane, GanttChart, Settings, Plus, CloudOff, Cloud, RefreshCw, LogOut, User,
  Layers, Moon, Sun, CircleHelp, ChevronDown,
} from 'lucide-react'
import { Avatar, cx, useStore } from './kit'
import { currentUser, logout } from '../lib/actions'
import { computedReminders } from '../lib/reminders'

export function Logo({ small = false }: { dark?: boolean; small?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <div className={cx('flex shrink-0 items-center justify-center rounded-[10px] bg-[var(--brand-btn)] text-[var(--ink-on-action)] shadow-xs', small ? 'h-8 w-8' : 'h-9 w-9')}>
        <Layers size={small ? 16 : 18} strokeWidth={2} />
      </div>
      {!small && (
        <div className="leading-tight">
          <div className="text-[15px] font-semibold tracking-tight text-[var(--ink)]">Digifluence</div>
          <div className="text-xs text-[var(--muted)]">Work Tracker</div>
        </div>
      )}
    </div>
  )
}

type NavAccent = 'blue' | 'emerald' | 'orange'
type NavItem = {
  to: string
  label: string
  icon: ReactNode
  end?: boolean
  match?: string[]
  section?: 'ops' | 'insights'
  accent?: NavAccent
  badgeKey?: 'corrections' | 'leaves' | 'tickets'
}

const NAV_ACTIVE: Record<NavAccent, string> = {
  blue: 'border-[var(--medium-border)] bg-[var(--medium-bg)] font-semibold text-[var(--medium-fg)]',
  emerald: 'border-[var(--high-border)] bg-[var(--high-bg)] font-semibold text-[var(--high-fg)]',
  orange: 'border-[var(--orange-border)] bg-[var(--orange-bg)] font-semibold text-[var(--orange-fg)]',
}

const NAV_BADGE: Record<NavAccent, string> = {
  blue: 'bg-[var(--brand-btn)] text-white',
  emerald: 'bg-[var(--emerald-btn)] text-white',
  orange: 'bg-[var(--orange-btn)] text-white',
}

const EMP_NAV: NavItem[] = [
  { to: '/', label: 'Home', icon: <Home size={18} strokeWidth={1.75} />, end: true, match: ['/week', '/add', '/day', '/correction'], accent: 'blue' },
  { to: '/projects', label: 'Projects', icon: <FolderKanban size={18} strokeWidth={1.75} />, match: ['/projects', '/helpdesk', '/faq'], accent: 'emerald' },
  { to: '/calendar', label: 'Calendar', icon: <CalendarDays size={18} strokeWidth={1.75} />, match: ['/calendar', '/analytics'], accent: 'blue' },
  { to: '/achievements', label: 'Awards', icon: <Trophy size={18} strokeWidth={1.75} />, accent: 'orange' },
  { to: '/more', label: 'More', icon: <MoreHorizontal size={18} strokeWidth={1.75} />, match: ['/more', '/leave', '/export', '/profile', '/notifications'], accent: 'blue' },
]

const EMP_GROUPS: { to: string; label: string; icon: ReactNode; paths: string[] }[][] = [
  [{ to: '/projects', label: 'Projects', icon: <FolderKanban size={15} />, paths: ['/projects'] }, { to: '/helpdesk', label: 'Helpdesk', icon: <LifeBuoy size={15} />, paths: ['/helpdesk', '/faq'] }],
  [{ to: '/calendar', label: 'Calendar', icon: <CalendarDays size={15} />, paths: ['/calendar'] }, { to: '/analytics', label: 'Analytics', icon: <BarChart3 size={15} />, paths: ['/analytics'] }],
]

function GroupTabs({ path }: { path: string }) {
  const nav = useNavigate()
  const grp = EMP_GROUPS.find((g) => g.some((t) => t.paths.some((p) => path === p || path.startsWith(p + '/'))))
  if (!grp) return null
  return (
    <div className="mx-auto w-full max-w-[1440px] px-4 pt-4 sm:px-6 sm:pt-5 md:px-8">
      <div role="tablist" className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-1">
        {grp.map((t) => {
          const on = t.paths.some((p) => path === p || path.startsWith(p + '/'))
          return (
            <button
              key={t.to}
              type="button"
              role="tab"
              aria-selected={on}
              onClick={() => nav(t.to)}
              className="folder-tab shrink-0"
            >
              {t.icon}
              <span>{t.label}</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}

const ADMIN_NAV: NavItem[] = [
  { to: '/admin', label: 'Command Center', icon: <LayoutDashboard size={18} strokeWidth={1.75} />, end: true, section: 'ops', accent: 'blue' },
  { to: '/admin/employees', label: 'People', icon: <Users size={18} strokeWidth={1.75} />, match: ['/admin/employees', '/admin/calendar'], section: 'ops', accent: 'blue' },
  { to: '/admin/projects', label: 'Projects', icon: <FolderKanban size={18} strokeWidth={1.75} />, match: ['/admin/projects', '/admin/templates', '/admin/archive'], section: 'ops', accent: 'emerald' },
  { to: '/admin/assignments', label: 'Assignments', icon: <Link2 size={18} strokeWidth={1.75} />, section: 'ops', accent: 'blue' },
  { to: '/admin/hours', label: 'Time Logs', icon: <Clock size={18} strokeWidth={1.75} />, match: ['/admin/hours', '/admin/corrections'], section: 'ops', accent: 'orange', badgeKey: 'corrections' },
  { to: '/admin/leave', label: 'Leave', icon: <Plane size={18} strokeWidth={1.75} />, section: 'ops', accent: 'orange', badgeKey: 'leaves' },
  { to: '/admin/gantt', label: 'Stage Gantt', icon: <GanttChart size={18} strokeWidth={1.75} />, section: 'ops', accent: 'emerald' },
  { to: '/admin/analytics', label: 'Analytics', icon: <BarChart3 size={18} strokeWidth={1.75} />, section: 'insights', accent: 'blue' },
  { to: '/admin/achievements', label: 'Awards', icon: <Trophy size={18} strokeWidth={1.75} />, section: 'insights', accent: 'orange' },
  { to: '/admin/helpdesk', label: 'Helpdesk', icon: <LifeBuoy size={18} strokeWidth={1.75} />, match: ['/admin/helpdesk', '/admin/faq'], section: 'insights', accent: 'blue', badgeKey: 'tickets' },
  { to: '/admin/settings', label: 'Settings', icon: <Settings size={18} strokeWidth={1.75} />, section: 'insights', accent: 'blue' },
  { to: '/admin/more', label: 'More', icon: <MoreHorizontal size={18} strokeWidth={1.75} />, match: ['/admin/more', '/admin/profile'], section: 'insights', accent: 'blue' },
]

export function SyncBadge() {
  const s = useStore().status
  if (s.mode === 'local') return <span title="Local mode: data is stored on this device only" className="hidden items-center gap-1.5 rounded-full border border-[var(--border-soft)] bg-[var(--tile)] px-2.5 py-1 text-xs font-medium text-[var(--muted)] sm:flex"><CloudOff size={12} /> Local</span>
  if (!s.online) return <span title="Offline — changes will sync automatically" className="flex items-center gap-1.5 rounded-full border border-[var(--low-border)] bg-[var(--low-bg)] px-2.5 py-1 text-xs font-medium text-[var(--low-fg)]"><CloudOff size={12} /> Offline{s.pending ? ` · ${s.pending}` : ''}</span>
  if (s.syncing || s.pending) return <span title="Syncing" className="flex items-center gap-1.5 rounded-full border border-[var(--medium-border)] bg-[var(--medium-bg)] px-2.5 py-1 text-xs font-medium text-[var(--medium-fg)]"><RefreshCw size={12} className="animate-spin" /> {s.pending ? `Sync ${s.pending}` : 'Sync'}</span>
  if (s.error) return <span title={s.error} className="flex items-center gap-1.5 rounded-full border border-[var(--low-border)] bg-[var(--low-bg)] px-2.5 py-1 text-xs font-medium text-[var(--low-fg)]"><CloudOff size={12} /> Sync error</span>
  return <span title={`Synced ${s.lastSync ? new Date(s.lastSync).toLocaleTimeString() : ''}`} className="hidden items-center gap-1.5 rounded-full border border-[var(--high-border)] bg-[var(--high-bg)] px-2.5 py-1 text-xs font-medium text-[var(--high-fg)] sm:flex"><Cloud size={12} /> Synced</span>
}

export default function Layout({ admin }: { admin?: boolean }) {
  const store = useStore()
  const user = currentUser()
  const nav = useNavigate()
  const loc = useLocation()
  const [menu, setMenu] = useState(false)
  const [dark, setDark] = useState(() => document.documentElement.getAttribute('data-theme') === 'dark')

  const setTheme = (nextDark: boolean) => {
    setDark(nextDark)
    if (nextDark) {
      document.documentElement.setAttribute('data-theme', 'dark')
      localStorage.setItem('wt-theme', 'dark')
    } else {
      document.documentElement.removeAttribute('data-theme')
      localStorage.setItem('wt-theme', 'light')
    }
  }

  const items = admin ? ADMIN_NAV : EMP_NAV
  const version = store.getVersion()
  const unread = useMemo(() => (user ? store.all('notifications').filter((n) => n.user_id === user.id && !n.read).length : 0), [store, user, version])
  const badges = useMemo(() => {
    if (!admin) return { corrections: 0, leaves: 0, tickets: 0 }
    return {
      corrections: store.all('corrections').filter((c) => c.status === 'Pending').length,
      leaves: store.all('leaves').filter((l) => l.status === 'Pending').length,
      tickets: store.all('tickets').filter((t) => t.status === 'Open' || t.status === 'In Progress').length,
    }
  }, [admin, store, version])
  const reminders = user ? computedReminders(user).length : 0
  if (!user) return null

  const alertCount = unread + reminders
  const pendingAdminReviews = badges.corrections + badges.leaves

  const isActive = (it: NavItem) => {
    const p = loc.pathname
    if (it.end && p === it.to) return true
    return (it.match ?? (it.end ? [] : [it.to])).some((m) => p === m || p.startsWith(m + '/'))
  }

  const renderNavLink = (it: NavItem) => {
    const active = isActive(it)
    const accent: NavAccent = it.accent ?? 'blue'
    const count = it.badgeKey ? badges[it.badgeKey] : 0
    return (
      <NavLink
        key={it.to}
        to={it.to}
        end={it.end}
        className={cx(
          'flex items-center gap-2.5 rounded-[10px] border px-3 py-2 text-[13.5px] font-medium transition',
          active
            ? NAV_ACTIVE[accent]
            : 'border-transparent text-[var(--muted)] hover:border-[var(--border-soft)] hover:bg-[var(--tile)] hover:text-[var(--ink)]',
        )}
      >
        <span className="shrink-0">{it.icon}</span>
        <span className="min-w-0 flex-1 truncate">{it.label}</span>
        {count > 0 && (
          <span className={cx('font-mono-num inline-flex h-5 min-w-[20px] shrink-0 items-center justify-center rounded-full px-1.5 text-xs font-semibold', active ? NAV_BADGE[accent] : 'border border-[var(--orange-border)] bg-[var(--orange-bg)] text-[var(--orange-fg)]')}>
            {count > 99 ? '99+' : count}
          </span>
        )}
      </NavLink>
    )
  }

  return (
    <div className="flex min-h-dvh bg-[var(--canvas)]">
      {/* Labeled Desktop Sidebar */}
      <aside className="hidden w-[236px] shrink-0 flex-col border-r border-[var(--border-soft)] bg-[var(--panel)] md:sticky md:top-0 md:flex md:h-dvh">
        <div className="flex h-14 items-center border-b border-[var(--border-soft)] px-4">
          <button
            type="button"
            onClick={() => nav(admin ? '/admin' : '/')}
            aria-label="Digifluence Work Tracker Home"
            className="flex w-full cursor-pointer items-center text-left focus-visible:outline-none"
          >
            <Logo />
          </button>
        </div>

        <nav className="scroll-thin flex-1 space-y-1 overflow-y-auto px-3 py-3" aria-label="Primary navigation">
          {admin ? (
            <>
              <div className="px-2 pb-1 text-xs font-semibold uppercase tracking-wider text-[var(--muted-2)]">Operations</div>
              {items.filter((x) => x.section === 'ops').map(renderNavLink)}
              <div className="px-2 pb-1 pt-4 text-xs font-semibold uppercase tracking-wider text-[var(--muted-2)]">Insights &amp; Workspace</div>
              {items.filter((x) => x.section === 'insights').map(renderNavLink)}
            </>
          ) : (
            <>
              <div className="px-2 pb-1 text-xs font-semibold uppercase tracking-wider text-[var(--muted-2)]">Workspace</div>
              {items.map(renderNavLink)}
            </>
          )}
        </nav>

        <div className="border-t border-[var(--border-soft)] p-3">
          <div className="flex items-center justify-between gap-2 rounded-[10px] border border-[var(--border-soft)] bg-[var(--tile)] p-1">
            <button
              type="button"
              onClick={() => setTheme(false)}
              aria-label="Light mode"
              aria-pressed={!dark}
              className={cx('flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-[8px] py-1.5 text-xs font-medium transition', !dark ? 'bg-[var(--card)] text-[var(--ink)] shadow-xs' : 'text-[var(--muted)] hover:text-[var(--ink)]')}
            >
              <Sun size={14} /> Light
            </button>
            <button
              type="button"
              onClick={() => setTheme(true)}
              aria-label="Dark mode"
              aria-pressed={dark}
              className={cx('flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-[8px] py-1.5 text-xs font-medium transition', dark ? 'bg-[var(--card)] text-[var(--ink)] shadow-xs' : 'text-[var(--muted)] hover:text-[var(--ink)]')}
            >
              <Moon size={14} /> Dark
            </button>
          </div>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Clean Top Header Bar */}
        <header className="safe-t sticky top-0 z-30 flex h-14 shrink-0 items-center justify-between gap-3 border-b border-[var(--border-soft)] bg-[var(--panel)] px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => nav(admin ? '/admin' : '/')}
              aria-label="Go home"
              className="cursor-pointer md:hidden"
            >
              <Logo small />
            </button>
            <div className="truncate text-[15px] font-semibold text-[var(--ink)] sm:text-[16px]">
              {admin ? 'Admin Workspace' : 'Employee Workspace'}
            </div>
            <span
              className={cx(
                'hidden shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium sm:inline-flex',
                admin
                  ? 'border-[var(--medium-border)] bg-[var(--medium-bg)] text-[var(--medium-fg)]'
                  : 'border-[var(--high-border)] bg-[var(--high-bg)] text-[var(--high-fg)]',
              )}
            >
              <span className={cx('h-1.5 w-1.5 rounded-full', admin ? 'bg-[var(--brand-btn)]' : 'bg-[var(--emerald)]')} />
              {admin ? 'Operations' : 'Daily Log'}
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <SyncBadge />

            {!admin && loc.pathname !== '/leave/apply' && (
              <button
                type="button"
                onClick={() => nav('/leave/apply')}
                className="hidden h-9 cursor-pointer items-center gap-1.5 rounded-[10px] border border-[var(--orange-border)] bg-[var(--orange-bg)] px-3 text-[13px] font-medium text-[var(--orange-fg)] transition hover:border-[var(--orange-btn)] hover:bg-[var(--orange-btn)] hover:text-white active:scale-[.98] lg:inline-flex"
              >
                <Plane size={14} />
                <span>Leave</span>
              </button>
            )}

            {!admin && loc.pathname !== '/' && loc.pathname !== '/add' && (
              <button
                type="button"
                onClick={() => nav('/add')}
                className="hidden h-9 cursor-pointer items-center gap-1.5 rounded-[10px] bg-[var(--brand-btn)] px-3 text-[13px] font-semibold text-[var(--ink-on-action)] shadow-xs transition hover:bg-[var(--brand-btn-hover)] active:scale-[.98] md:inline-flex"
              >
                <Plus size={15} strokeWidth={2.25} />
                <span>Log work</span>
              </button>
            )}

            {admin && pendingAdminReviews > 0 && (
              <button
                type="button"
                onClick={() => nav(badges.corrections > 0 ? '/admin/corrections' : '/admin/leave')}
                className="hidden h-9 cursor-pointer items-center gap-1.5 rounded-[10px] border border-[var(--orange-border)] bg-[var(--orange-bg)] px-3 text-[13px] font-medium text-[var(--orange-fg)] transition hover:border-[var(--orange-btn)] hover:bg-[var(--orange-btn)] hover:text-white active:scale-[.98] lg:inline-flex"
              >
                <Clock size={14} />
                <span className="font-mono-num">{pendingAdminReviews} Pending</span>
              </button>
            )}

            {admin && loc.pathname !== '/admin' && !loc.pathname.startsWith('/admin/projects') && (
              <button
                type="button"
                onClick={() => nav('/admin/projects/new')}
                className="hidden h-9 cursor-pointer items-center gap-1.5 rounded-[10px] bg-[var(--brand-btn)] px-3 text-[13px] font-semibold text-[var(--ink-on-action)] shadow-xs transition hover:bg-[var(--brand-btn-hover)] active:scale-[.98] md:inline-flex"
              >
                <Plus size={15} strokeWidth={2.25} />
                <span>New project</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => nav(admin ? '/admin/faq' : '/faq')}
              aria-label="Help & FAQ"
              title="Help & FAQ"
              className="hidden h-9 w-9 cursor-pointer items-center justify-center rounded-[10px] border border-[var(--border-soft)] bg-[var(--card)] text-[var(--ink)] transition hover:border-[var(--border-hover)] hover:bg-[var(--tile)] sm:flex"
            >
              <CircleHelp size={17} strokeWidth={1.75} />
            </button>

            <button
              type="button"
              onClick={() => nav('/notifications')}
              aria-label={alertCount > 0 ? `Notifications (${alertCount} unread)` : 'Notifications'}
              title="Notifications"
              className="relative flex h-9 w-9 cursor-pointer items-center justify-center rounded-[10px] border border-[var(--border-soft)] bg-[var(--card)] text-[var(--ink)] transition hover:border-[var(--border-hover)] hover:bg-[var(--tile)]"
            >
              <Bell size={17} strokeWidth={1.75} />
              {alertCount > 0 && (
                <span className="font-mono-num absolute -right-1.5 -top-1.5 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[var(--red-btn)] px-1 text-xs font-semibold leading-none text-white ring-2 ring-[var(--panel)]">
                  {alertCount > 9 ? '9+' : alertCount}
                </span>
              )}
            </button>

            {/* User Pill */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setMenu((m) => !m)}
                aria-label="Account menu"
                className="flex h-9 cursor-pointer items-center gap-2 rounded-[10px] border border-[var(--border-soft)] bg-[var(--card)] px-2 pr-2.5 transition hover:border-[var(--border-hover)] hover:bg-[var(--tile)]"
              >
                <Avatar name={user.name} size={24} />
                <span className="hidden text-[13.5px] font-medium text-[var(--ink)] sm:inline">{user.name}</span>
                <ChevronDown size={14} className="text-[var(--muted)]" />
              </button>
              {menu && (
                <>
                  <button type="button" aria-label="Close menu" className="fixed inset-0 z-40 cursor-default bg-transparent" onClick={() => setMenu(false)} />
                  <div className="anim-in absolute right-0 top-11 z-50 w-60 rounded-[14px] border border-[var(--border-soft)] bg-[var(--card)] p-1.5 shadow-[var(--shadow-pop)]">
                    <div className="border-b border-[var(--border-soft)] px-3 pb-2.5 pt-1.5">
                      <div className="text-[13.5px] font-semibold text-[var(--ink)]">{user.name}</div>
                      <div className="text-xs text-[var(--muted)]">{user.code} · <span className="capitalize">{user.role}</span></div>
                    </div>
                    <button
                      type="button"
                      onClick={() => { setMenu(false); setTheme(!dark) }}
                      className="mt-1 flex w-full cursor-pointer items-center gap-2.5 rounded-[10px] px-3 py-2 text-[13.5px] text-[var(--ink)] hover:bg-[var(--tile)] md:hidden"
                    >
                      {dark ? <Sun size={15} /> : <Moon size={15} />} {dark ? 'Light mode' : 'Dark mode'}
                    </button>
                    <button
                      type="button"
                      onClick={() => { setMenu(false); nav(admin ? '/admin/more' : '/profile') }}
                      className="mt-1 flex w-full cursor-pointer items-center gap-2.5 rounded-[10px] px-3 py-2 text-[13.5px] text-[var(--ink)] hover:bg-[var(--tile)]"
                    >
                      <User size={15} /> {admin ? 'More options' : 'Profile & Settings'}
                    </button>
                    <button
                      type="button"
                      onClick={() => { logout(); nav('/login') }}
                      className="flex w-full cursor-pointer items-center gap-2.5 rounded-[10px] px-3 py-2 text-[13.5px] text-[var(--low-fg)] hover:bg-[var(--low-bg)]"
                    >
                      <LogOut size={15} /> Sign out
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </header>

        {/* Full-Bleed Clean Content Canvas */}
        <main className="min-w-0 flex-1 bg-[var(--canvas)] pb-20 md:pb-8">
          <GroupTabs path={loc.pathname} />
          <Outlet />
        </main>
      </div>

      {/* Mobile Bottom Tab Bar */}
      <nav className="safe-b fixed inset-x-0 bottom-0 z-30 flex items-center justify-around border-t border-[var(--border-soft)] bg-[var(--panel)]/95 px-2 py-1.5 md:hidden" aria-label="Mobile navigation">
        {(admin ? ADMIN_NAV.slice(0, 5) : EMP_NAV).map((it) => {
          const active = isActive(it)
          const accent: NavAccent = it.accent ?? 'blue'
          const activeText = accent === 'emerald' ? 'text-[var(--high-fg)]' : accent === 'orange' ? 'text-[var(--orange-fg)]' : 'text-[var(--medium-fg)]'
          const activeChip = accent === 'emerald' ? 'bg-[var(--high-bg)] text-[var(--high-fg)]' : accent === 'orange' ? 'bg-[var(--orange-bg)] text-[var(--orange-fg)]' : 'bg-[var(--medium-bg)] text-[var(--medium-fg)]'
          return (
            <NavLink
              key={it.to}
              to={it.to}
              end={it.end}
              className={cx('flex min-w-0 flex-1 flex-col items-center gap-0.5 rounded-[10px] px-1.5 py-1 text-xs font-medium transition', active ? activeText : 'text-[var(--muted)]')}
            >
              <span className={cx('flex h-7 w-7 items-center justify-center rounded-[8px] transition', active ? activeChip : '')}>
                {it.icon}
              </span>
              <span className="truncate">{it.label === 'Command Center' ? 'Ops' : it.label === 'Time Logs' ? 'Hours' : it.label}</span>
            </NavLink>
          )
        })}
        {!admin && loc.pathname !== '/add' && (
          <button
            type="button"
            onClick={() => nav('/add')}
            aria-label="Add work"
            className="fixed bottom-20 right-4 z-30 flex h-12 w-12 cursor-pointer items-center justify-center rounded-full bg-[var(--brand-btn)] text-[var(--ink-on-action)] shadow-[var(--shadow-toast)] transition hover:bg-[var(--brand-btn-hover)] active:scale-95"
          >
            <Plus size={22} />
          </button>
        )}
        {admin && loc.pathname !== '/admin/projects/new' && (
          <button
            type="button"
            onClick={() => nav('/admin/projects/new')}
            aria-label="New project"
            className="fixed bottom-20 right-4 z-30 flex h-12 w-12 cursor-pointer items-center justify-center rounded-full bg-[var(--brand-btn)] text-[var(--ink-on-action)] shadow-[var(--shadow-toast)] transition hover:bg-[var(--brand-btn-hover)] active:scale-95"
          >
            <Plus size={22} />
          </button>
        )}
      </nav>
    </div>
  )
}
