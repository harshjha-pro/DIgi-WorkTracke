import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { BarChart3, CheckCircle2, Clock, Download, FolderKanban, Lock, LogOut, MapPin, Plane, ShieldCheck, Trophy } from 'lucide-react'
import { Avatar, Button, Card, Info, Page, Pill, cx, run, useStore } from '../../ui/kit'
import { currentUser, logout, updateOwnLocation } from '../../lib/actions'
import { fmtDate, monthStart, today } from '../../lib/dates'
import { assignedProjects, entriesOf, fmtH, leaveDays, settings, sumH } from '../../lib/logic'
import { SyncBadge } from '../../ui/Layout'

export default function Profile() {
  const store = useStore()
  const u = currentUser()!
  const nav = useNavigate()
  const [loc, setLoc] = useState(u.default_location)
  const locs = [...new Set([...settings().locations, u.default_location])]

  const t = today()
  const year = t.slice(0, 4)
  const projects = assignedProjects(u.id)
  const monthHours = sumH(entriesOf(u.id, monthStart(t), t))
  const approvedLeave = store
    .all('leaves')
    .filter((l) => l.employee_id === u.id && l.status === 'Approved' && l.start_date.startsWith(year))
    .reduce((a, l) => a + leaveDays(l), 0)
  const awardsCount = store.all('applause').filter((a) => a.employee_id === u.id).length
  const isDark = typeof document !== 'undefined' && document.documentElement.getAttribute('data-theme') === 'dark'

  return (
    <Page title="Profile & Settings" subtitle="Manage your identity, default work location, and workspace sync" back>
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left 6 cols: Profile Identity + Default Work Location */}
        <div className="space-y-4 lg:col-span-6">
          <Card title="Profile Identity & Work Info" className="space-y-4">
            <div className="flex flex-wrap items-center gap-4">
              <Avatar name={u.name} size={64} />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-lg font-semibold text-[var(--ink)]">{u.name}</h2>
                  <Pill tone="Active">Active</Pill>
                </div>
                <div className="truncate text-sm text-[var(--muted)]">{u.email}</div>
              </div>
            </div>

            <dl className="grid grid-cols-2 gap-3 rounded-[12px] border border-[var(--border-soft)] bg-[var(--tile)] p-3.5 text-sm">
              <div>
                <dt className="text-xs text-[var(--muted)]">Employee ID</dt>
                <dd className="font-mono-num mt-0.5 font-semibold text-[var(--ink)]">{u.code}</dd>
              </div>
              <div>
                <dt className="text-xs text-[var(--muted)]">Joined</dt>
                <dd className="mt-0.5 font-semibold text-[var(--ink)]">{fmtDate(u.join_date, true)}</dd>
              </div>
              <div className="col-span-2">
                <dt className="text-xs text-[var(--muted)]">Assigned Projects</dt>
                <dd className="mt-1.5 flex flex-wrap gap-1.5">
                  {projects.length === 0 ? (
                    <span className="text-xs font-medium text-[var(--muted)]">Allocations pending</span>
                  ) : (
                    projects.map((p) => (
                      <span
                        key={p.id}
                        className="inline-flex items-center gap-1 rounded-[8px] border border-[var(--border-soft)] bg-[var(--card)] px-2.5 py-1 text-xs font-semibold text-[var(--ink)]"
                      >
                        <span className="font-mono-num text-[var(--medium-fg)]">{p.code}</span>
                        <span>{p.name}</span>
                      </span>
                    ))
                  )}
                </dd>
              </div>
            </dl>
          </Card>

          <Card
            title={
              <span className="flex items-center gap-2">
                <MapPin size={17} className="text-[var(--brand-btn)]" />
                <span>Default Work Location</span>
              </span>
            }
            className="space-y-3"
          >
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              {locs.map((l) => (
                <label
                  key={l}
                  className={cx(
                    'flex cursor-pointer items-center gap-2.5 rounded-[12px] border px-3 py-2.5 text-sm font-medium transition',
                    loc === l
                      ? 'border-[var(--brand-btn)] bg-[var(--medium-bg)] text-[var(--medium-fg)]'
                      : 'border-[var(--border-soft)] bg-[var(--panel)] text-[var(--ink)] hover:border-[var(--border-hover)] hover:bg-[var(--tile)]',
                    !u.location_editable && 'cursor-not-allowed opacity-60',
                  )}
                >
                  <input
                    type="radio"
                    name="loc"
                    checked={loc === l}
                    disabled={!u.location_editable}
                    onChange={() => setLoc(l)}
                    className="accent-[var(--brand-btn)]"
                  />
                  <span className="truncate">{l}</span>
                </label>
              ))}
            </div>

            {u.location_editable ? (
              <Button
                type="button"
                variant="success"
                block
                icon={<CheckCircle2 size={16} />}
                disabled={loc === u.default_location}
                onClick={() => run(() => updateOwnLocation(loc), 'Default location saved')}
              >
                Save Default Location
              </Button>
            ) : (
              <Info icon={<Lock size={14} className="mt-0.5 shrink-0" />}>
                Set by Admin — work location can&apos;t be changed here.
              </Info>
            )}
          </Card>
        </div>

        {/* Right 6 cols: Quick Stats + Account Preferences & Sync */}
        <div className="space-y-4 lg:col-span-6">
          <Card title="Workspace Snapshot" className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-[12px] border border-[var(--border-soft)] bg-[var(--tile)] p-3.5">
                <div className="flex items-center gap-2 text-xs text-[var(--muted)]">
                  <Clock size={14} className="text-[var(--brand-btn)]" />
                  <span>Hours This Month</span>
                </div>
                <div className="font-mono-num mt-1.5 text-2xl font-semibold text-[var(--ink)]">{fmtH(monthHours)}</div>
              </div>

              <div className="rounded-[12px] border border-[var(--border-soft)] bg-[var(--tile)] p-3.5">
                <div className="flex items-center gap-2 text-xs text-[var(--muted)]">
                  <FolderKanban size={14} className="text-[var(--emerald)]" />
                  <span>Active Projects</span>
                </div>
                <div className="font-mono-num mt-1.5 text-2xl font-semibold text-[var(--ink)]">{projects.length}</div>
              </div>

              <div className="rounded-[12px] border border-[var(--border-soft)] bg-[var(--tile)] p-3.5">
                <div className="flex items-center gap-2 text-xs text-[var(--muted)]">
                  <Plane size={14} className="text-[var(--orange-fg,var(--warn-fg))]" />
                  <span>Approved Leave ({year})</span>
                </div>
                <div className="font-mono-num mt-1.5 text-2xl font-semibold text-[var(--ink)]">{approvedLeave}d</div>
              </div>

              <div className="rounded-[12px] border border-[var(--border-soft)] bg-[var(--tile)] p-3.5">
                <div className="flex items-center gap-2 text-xs text-[var(--muted)]">
                  <Trophy size={14} className="text-[var(--high-fg)]" />
                  <span>Awards Received</span>
                </div>
                <div className="font-mono-num mt-1.5 text-2xl font-semibold text-[var(--ink)]">{awardsCount}</div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              <Button type="button" size="sm" variant="outline" icon={<BarChart3 size={14} />} onClick={() => nav('/analytics')}>
                Analytics
              </Button>
              <Button type="button" size="sm" variant="outline" icon={<Plane size={14} />} onClick={() => nav('/leave/history')}>
                Leave History
              </Button>
              <Button type="button" size="sm" variant="outline" icon={<Download size={14} />} onClick={() => nav('/export')}>
                Export Data
              </Button>
            </div>
          </Card>

          <Card
            title={
              <span className="flex items-center gap-2">
                <ShieldCheck size={17} className="text-[var(--emerald)]" />
                <span>Preferences, Sync &amp; Security</span>
              </span>
            }
            className="space-y-4"
          >
            <div className="space-y-2.5 rounded-[12px] border border-[var(--border-soft)] bg-[var(--tile)] p-3.5 text-sm">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-[var(--muted)]">Sync Status</span>
                <SyncBadge />
              </div>
              <div className="flex items-center justify-between gap-2 border-t border-[var(--border-soft)] pt-2.5">
                <span className="text-xs font-medium text-[var(--muted)]">Appearance Theme</span>
                <span className="text-xs font-semibold text-[var(--ink)]">{isDark ? 'Dark Mode' : 'Light Mode'}</span>
              </div>
              <div className="flex items-center justify-between gap-2 border-t border-[var(--border-soft)] pt-2.5">
                <span className="text-xs font-medium text-[var(--muted)]">Location Self-Edit</span>
                <span className="text-xs font-semibold text-[var(--ink)]">{u.location_editable ? 'Enabled' : 'Managed by Admin'}</span>
              </div>
            </div>

            <p className="text-xs text-[var(--muted)]">
              Tap-to-login is enabled for this pilot, so there&apos;s no password to change yet. Use the sidebar switcher to toggle Light / Dark theme anytime.
            </p>

            <Button
              type="button"
              variant="danger"
              block
              icon={<LogOut size={16} />}
              onClick={() => {
                logout()
                nav('/login')
              }}
            >
              Switch User / Log Out
            </Button>
          </Card>
        </div>
      </div>
    </Page>
  )
}
