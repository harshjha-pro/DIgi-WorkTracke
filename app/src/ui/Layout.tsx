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

type NavItem = { to: string; label: string; icon: ReactNode; end?: boolean; match?: string[]; section?: 'ops' | 'insights' }

const EMP_NAV: NavItem[] = [
  { to: '/', label: 'Home', icon: <Home size={18} strokeWidth={1.75} />, end: true, match: ['/week', '/add', '/day', '/correction'] },
  { to: '/projects', label: 'Projects', icon: <FolderKanban size={18} strokeWidth={1.75} />, match: ['/projects', '/helpdesk', '/faq'] },
  { to: '/calendar', label: 'Calendar', icon: <CalendarDays size={18} strokeWidth={1.75} />, match: ['/calendar', '/analytics'] },
  { to: '/achievements', label: 'Awards', icon: <Trophy size={18} strokeWidth={1.75} /> },
  { to: '/more', label: 'More', icon: <MoreHorizontal size={18} strokeWidth={1.75} />, match: ['/more', '/leave', '/export', '/profile', '/notifications'] },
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
    <div className="mx-auto w-full max-w-[1400px] px-4 pt-5 sm:px-6 md:px-8">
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
  { to: '/admin', label: 'Command Center', icon: <LayoutDashboard size={18} strokeWidth={1.75} />, end: true, section: 'ops' },
  { to: '/admin/employees', label: 'People', icon: <Users size={18} strokeWidth={1.75} />, match: ['/admin/employees', '/admin/calendar'], section: 'ops' },
  { to: '/admin/projects', label: 'Projects', icon: <FolderKanban size={18} strokeWidth={1.75} />, match: ['/admin/projects', '/admin/templates', '/admin/archive'], section: 'ops' },
  { to: '/admin/assignments', label: 'Assignments', icon: <Link2 size={18} strokeWidth={1.75} />, section: 'ops' },
  { to: '/admin/hours', label: 'Time Logs', icon: <Clock size={18} strokeWidth={1.75} />, match: ['/admin/hours', '/admin/corrections'], section: 'ops' },
  { to: '/admin/leave', label: 'Leave', icon: <Plane size={18} strokeWidth={1.75} />, section: 'ops' },
  { to: '/admin/gantt', label: 'Stage Gantt', icon: <GanttChart size={18} strokeWidth={1.75} />, section: 'ops' },
  { to: '/admin/analytics', label: 'Analytics', icon: <BarChart3 size={18} strokeWidth={1.75} />, section: 'insights' },
  { to: '/admin/achievements', label: 'Awards', icon: <Trophy size={18} strokeWidth={1.75} />, section: 'insights' },
  { to: '/admin/helpdesk', label: 'Helpdesk', icon: <LifeBuoy size={18} strokeWidth={1.75} />, match: ['/admin/helpdesk', '/admin/faq'], section: 'insights' },
  { to: '/admin/settings', label: 'Settings', icon: <Settings size={18} strokeWidth={1.75} />, section: 'insights' },
  { to: '/admin/more', label: 'More', icon: <MoreHorizontal size={18} strokeWidth={1.75} />, match: ['/admin/more', '/admin/profile'], section: 'insights' },
]

export function SyncBadge() {
  const s = useStore().status
  if (s.mode === 'local') return <span title="Local mode: data is stored on this device only" className="hidden items-center gap-1.5 rounded-full border border-[var(--border-soft)] bg-[var(--tile)] px-2.5 py-1 text-xs font-medium text-[var(--muted)] sm:flex"><CloudOff size={12} /> Local</span>
  if (!s.online) return <span title="Offline — changes will sync automatically" className="flex items-center gap-1.5 rounded-full bg-[var(--low-bg)] px-2.5 py-1 text-xs font-medium text-[var(--low-fg)]"><CloudOff size={12} /> Offline{s.pending ? ` · ${s.pending}` : ''}</span>
  if (s.syncing || s.pending) return <span title="Syncing" className="flex items-center gap-1.5 rounded-full bg-[var(--medium-bg)] px-2.5 py-1 text-xs font-medium text-[var(--medium-fg)]"><RefreshCw size={12} className="animate-spin" /> {s.pending ? `Sync ${s.pending}` : 'Sync'}</span>
  if (s.error) return <span title={s.error} className="flex items-center gap-1.5 rounded-full bg-[var(--low-bg)] px-2.5 py-1 text-xs font-medium text-[var(--low-fg)]"><CloudOff size={12} /> Sync error</span>
  return <span title={`Synced ${s.lastSync ? new Date(s.lastSync).toLocaleTimeString() : ''}`} className="hidden items-center gap-1.5 rounded-full bg-[var(--high-bg)] px-2.5 py-1 text-xs font-medium text-[var(--high-fg)] sm:flex"><Cloud size={12} /> Synced</span>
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
  const unread = useMemo(() => (user ? store.all('notifications').filter((n) => n.user_id === user.id && !n.read).length : 0), [store, user, store.getVersion()])
  const reminders = user ? computedReminders(user).length : 0
  if (!user) return null

  const isActive = (it: NavItem) => {
    const p = loc.pathname
    if (it.end && p === it.to) return true
    return (it.match ?? (it.end ? [] : [it.to])).some((m) => p === m || p.startsWith(m + '/'))
  }

  const renderNavLink = (it: NavItem) => {
    const active = isActive(it)
    return (
      <NavLink
        key={it.to}
        to={it.to}
        end={it.end}
        className={cx(
          'flex items-center gap-2.5 rounded-[10px] px-3 py-2 text-[13.5px] font-medium transition',
          active
            ? 'bg-[var(--medium-bg)] font-semibold text-[var(--medium-fg)]'
            : 'text-[var(--muted)] hover:bg-[var(--tile)] hover:text-[var(--ink)]',
        )}
      >
        <span className="shrink-0">{it.icon}</span>
        <span className="truncate">{it.label}</span>
      </NavLink>
    )
  }

  return (
    <div className="flex h-full bg-[var(--canvas)]">
      {/* Labeled Desktop Sidebar */}
      <aside className="hidden w-[236px] shrink-0 flex-col border-r border-[var(--border-soft)] bg-[var(--panel)] md:flex">
        <div className="flex h-14 items-center border-b border-[var(--border-soft)] px-4">
          <button
            type="button"
            onClick={() => nav(admin ? '/admin' : '/')}
            aria-label="Digifluence Work Tracker Home"
            className="flex w-full items-center text-left focus-visible:outline-none"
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
              className={cx('flex flex-1 items-center justify-center gap-1.5 rounded-[8px] py-1.5 text-xs font-medium transition', !dark ? 'bg-[var(--card)] text-[var(--ink)] shadow-xs' : 'text-[var(--muted)] hover:text-[var(--ink)]')}
            >
              <Sun size={14} /> Light
            </button>
            <button
              type="button"
              onClick={() => setTheme(true)}
              aria-label="Dark mode"
              aria-pressed={dark}
              className={cx('flex flex-1 items-center justify-center gap-1.5 rounded-[8px] py-1.5 text-xs font-medium transition', dark ? 'bg-[var(--card)] text-[var(--ink)] shadow-xs' : 'text-[var(--muted)] hover:text-[var(--ink)]')}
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
              className="md:hidden"
            >
              <Logo small />
            </button>
            <div className="truncate text-[15px] font-semibold text-[var(--ink)] sm:text-[16px]">
              {admin ? 'Admin Workspace' : 'Employee Workspace'}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <SyncBadge />

            <button
              type="button"
              onClick={() => nav(admin ? '/admin/faq' : '/faq')}
              aria-label="Help & FAQ"
              title="Help & FAQ"
              className="hidden h-9 w-9 items-center justify-center rounded-[10px] border border-[var(--border-soft)] bg-[var(--card)] text-[var(--ink)] transition hover:bg-[var(--tile)] sm:flex"
            >
              <CircleHelp size={17} strokeWidth={1.75} />
            </button>

            <button
              type="button"
              onClick={() => nav('/notifications')}
              aria-label="Notifications"
              title="Notifications"
              className="relative flex h-9 w-9 items-center justify-center rounded-[10px] border border-[var(--border-soft)] bg-[var(--card)] text-[var(--ink)] transition hover:bg-[var(--tile)]"
            >
              <Bell size={17} strokeWidth={1.75} />
              {unread + reminders > 0 && (
                <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-[var(--low-fg)] ring-2 ring-[var(--card)]" />
              )}
            </button>

            {/* User Pill */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setMenu((m) => !m)}
                aria-label="Account menu"
                className="flex h-9 items-center gap-2 rounded-[10px] border border-[var(--border-soft)] bg-[var(--card)] px-2 pr-2.5 transition hover:bg-[var(--tile)]"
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
                      className="mt-1 flex w-full items-center gap-2.5 rounded-[10px] px-3 py-2 text-[13.5px] text-[var(--ink)] hover:bg-[var(--tile)] md:hidden"
                    >
                      {dark ? <Sun size={15} /> : <Moon size={15} />} {dark ? 'Light mode' : 'Dark mode'}
                    </button>
                    <button
                      type="button"
                      onClick={() => { setMenu(false); nav(admin ? '/admin/more' : '/profile') }}
                      className="mt-1 flex w-full items-center gap-2.5 rounded-[10px] px-3 py-2 text-[13.5px] text-[var(--ink)] hover:bg-[var(--tile)]"
                    >
                      <User size={15} /> {admin ? 'More options' : 'Profile & Settings'}
                    </button>
                    <button
                      type="button"
                      onClick={() => { logout(); nav('/login') }}
                      className="flex w-full items-center gap-2.5 rounded-[10px] px-3 py-2 text-[13.5px] text-[var(--low-fg)] hover:bg-[var(--low-bg)]"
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
        <main className="scroll-thin min-h-0 flex-1 overflow-y-auto bg-[var(--canvas)]">
          <GroupTabs path={loc.pathname} />
          <Outlet />
        </main>
      </div>

      {/* Mobile Bottom Tab Bar */}
      <nav className="safe-b fixed inset-x-0 bottom-0 z-30 flex items-center justify-around border-t border-[var(--border-soft)] bg-[var(--panel)]/95 px-2 py-1.5 md:hidden" aria-label="Mobile navigation">
        {(admin ? ADMIN_NAV.slice(0, 5) : EMP_NAV).map((it) => {
          const active = isActive(it)
          return (
            <NavLink
              key={it.to}
              to={it.to}
              end={it.end}
              className={cx('flex min-w-[56px] flex-col items-center gap-0.5 rounded-[10px] px-2 py-1 text-xs font-medium transition', active ? 'text-[var(--medium-fg)]' : 'text-[var(--muted)]')}
            >
              <span className={cx('flex h-7 w-7 items-center justify-center rounded-[8px] transition', active ? 'bg-[var(--medium-bg)] text-[var(--medium-fg)]' : '')}>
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
            className="fixed bottom-20 right-4 z-30 flex h-12 w-12 items-center justify-center rounded-full bg-[var(--brand-btn)] text-[var(--ink-on-action)] shadow-[var(--shadow-toast)] active:scale-95"
          >
            <Plus size={22} />
          </button>
        )}
      </nav>
    </div>
  )
}
